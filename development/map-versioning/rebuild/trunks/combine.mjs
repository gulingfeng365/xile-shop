// Place the actual rail corridors back into a single district. The order
// below is deterministic. Do not assume that independent offers co-exist.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,hash,sha} from '../artifact.mjs';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {approved} from '../corridors/evidence.mjs';
import {terrain} from '../corridors/survey.mjs';
import {odHash} from './survey.mjs';
import {priorLinks,adapt,verifyGates,preserveGalleries} from '../corridors/chain-district.mjs';
import {alignment,buildThrough,surveyCorridor} from '../through-shape.mjs';
import {auditRailClearance} from '../rail-link-check.mjs';
import {planRailLinks} from '../rail-link.mjs';
import {auditRailTimings} from '../rail-link-timing.mjs';
import {planRailYards} from '../rail-yard.mjs';
import {attachTransfers} from '../rail-network.mjs';
import {measured} from './pattern.mjs';
import {splice} from './splice.mjs';

const index=shard=>new Map(shard.metro.lines.map(l=>[l.id,l]));
const pair=t=>[t.a,t.b].sort().join('/');
const strip=l=>({...l,stations:l.stations.map(({transfers,...s})=>s)});
const allGates=l=>l.stations.flatMap(s=>[s,...s.exits??[]]);
const fail=reason=>({reason});
function areaOf(shard){
 return {lines:index(shard),shard,pin:approved,view:openDistrict(shard,{cacheLimit:256})};
}
export function propose(area,ctx,prior,offer){
 const {shard}=area;
 const members=offer.members.map(id=>area.lines.get(id));
 if(members.some(l=>!l))return fail('competing');
 const registry=new Map(members.flatMap(allGates).map(s=>[s.id,s]));
 const groups=offer.stops.map(g=>g.map(id=>registry.get(id)));
 assert(groups.flat().every(Boolean)&&new Set(groups.flat()).size===registry.size);
 const keep=shard.metro.lines.filter(l=>!members.includes(l));
 const existing=offer.splice&&splice(members,offer.splice);
 if(offer.splice){
  assert(existing&&existing.depth===offer.levels[0]&&existing.add===offer.add);
  assert.deepEqual(existing.groups.map(g=>g.map(s=>s.id)),offer.stops);
 }
 const shape=existing?.shape??alignment(groups),levels=surveyCorridor(ctx.boundary,ctx.water,shard)(groups,shape,keep);
 if(!levels?.includes(offer.levels[0]))return fail('other-bore');
 const line=existing?{...existing.base,headwayMs:offer.headwayMs}:buildThrough(groups,shape,offer.levels[0],offer.headwayMs);
 assert.equal(line.id,offer.id);
 const lines=[...keep.map(strip),line];
 const stops=new Map(lines.flatMap(l=>l.stations.map(s=>[s.id,l.id])));
 if(prior.some(({a,b})=>!stops.has(a)||!stops.has(b)||stops.get(a)===stops.get(b)))return fail('internal-interchange');
 if(!preserveGalleries(area.view,lines,prior,line))return fail('exit-gallery');
 const trial=adapt(area,members,line,lines);
 const refs=JSON.stringify(trial,(k,v)=>k==='yards'?undefined:v);
 for(const old of members)if(refs.includes('"'+old.id+'"'))return fail('other-owner');
 const {links}=planRailLinks(trial,ctx);
 const final=new Set(links.map(pair));
 if(!prior.every(link=>final.has(pair(link))))return fail('interchange');
 const mapping=verifyGates(area,members,line,trial);
 auditRailClearance(trial,ctx,links);
 attachTransfers(trial.metro.lines,links);
 auditRailTimings(trial,links,area.pin);
 const yards=planRailYards(trial,ctx);
 trial.metro.yards=yards.yards;
 // Recheck after the last change to an ingress path.
 let worst=-Infinity;
 const after=measured(area.pin,line);
 for(const old of members){
  const before=measured(area.pin,old);
  for(const [x,s] of before.gates)for(const [y,t] of before.gates)if(s!==t){
   const prev=before.journey(x,y),now=after.journey(x,y);
   if(!now)return fail('unserved');
   worst=Math.max(worst,(now.time-prev.time)/1000);
  }
 }
 if(worst>360||worst>offer.metrics.worst+.01)return fail('longer-gallery');
 return {trial,links,mapping};
}
const bump=(s,k)=>s[k]=(s[k]??0)+1;
export function combine(shard,offers,ctx,stats){
 let current=areaOf(shard),prior=priorLinks(current,ctx);
 const accepted=[],originalCount=prior.length;
 const ordered=offers.filter(q=>q.metrics.score>0)
  .sort((a,b)=>b.metrics.score-a.metrics.score||a.id.localeCompare(b.id,'en'));
 for(const offer of ordered){
  let result;
  try{result=propose(current,ctx,prior,offer)}
  catch(e){
   const key=e.code==='ERR_ASSERTION'?e.message.split('\n')[0].slice(0,56):
    /^no (physical staff entrance|safe rail yard)/.test(e.message)?'no-yard':null;
   if(!key)throw e;
   bump(stats,'unverified');
   stats.example??=key;
   continue;
  }
  if(result.reason){bump(stats,result.reason);continue}
  bump(stats,'selected');
  accepted.push({...offer,mapping:result.mapping});
  prior=result.links;
  current=areaOf(result.trial);
 }
 return {accepted,shard:current.shard,additional:prior.length-originalCount};
}
export function run(input,output){
 const bytes=readFileSync(input),options=JSON.parse(bytes);
 assert.deepEqual(options.parent,approved);assert.equal(options.odHash,odHash);
 const byId=Map.groupBy(options.offers,q=>q.district);
 const registry=readArtifact(join(import.meta.dirname,'../rail-map'),approved);
 const at=terrain(),stats={},plan=[];
 mkdirSync(output);mkdirSync(join(output,'districts'));
 let i=0;
 for(const [id,offers] of byId){
  const shard=registry.district(id);
  const result=combine(shard,offers,at(id),stats);
  if(result.accepted.length){
   plan.push({id,before:hash(shard),after:hash(result.shard),items:result.accepted,more:result.additional});
   writeFileSync(join(output,'districts',id+'.json'),JSON.stringify(result.shard));
  }
  if(++i%20===0)console.log(i,JSON.stringify(stats));
 }
 const report={parent:approved,source:sha(bytes),stats,plan};
 writeFileSync(join(output,'proposal.json'),JSON.stringify(report));
 console.log('selected',plan.length,JSON.stringify(stats),hash(report));
}
if(import.meta.main)run(...process.argv.slice(2));
