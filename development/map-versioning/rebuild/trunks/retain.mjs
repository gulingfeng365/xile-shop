import {writeFileSync} from 'node:fs';
import {sources,odHash} from './survey.mjs';
import {hash} from '../artifact.mjs';
import {dist} from '../station-scan.mjs';
import {surveyCorridor} from '../through-shape.mjs';
import {splice} from './splice.mjs';
import {assessOrder,service} from './pattern.mjs';
const inc=(stats,key)=>stats[key]=(stats[key]??0)+1;
function eligible(l,shard,od){
 if(l.undersea||!l.returnTrack||l.stations.some(s=>s.hub))return false;
 return ['rural','local'].includes(od.get(l.id)?.kind)||
  l.id.startsWith('xlr-through-')&&!shard.metro.crossTown?.includes(l.id);
}
export function retained(shard,pin,ctx,od,stats){
 const choices=[],lines=shard.metro.lines.filter(l=>eligible(l,shard,od));
 let survey;
 for(const x of lines)for(const y of lines){
  if(x.id>=y.id||x.depthM!==y.depthM)continue;
  const parts=[x,y],keep=shard.metro.lines.filter(l=>!parts.includes(l));
  if(parts.some(l=>l.stations.some(s=>s.transfers?.some(t=>parts.some(z=>t.lineId===z.id)))))continue;
  for(const a of [false,true])for(const b of [false,true]){
   const sep=dist(x.track.at(a?0:-1),y.track.at(b?-1:0));
   if(sep<500||sep>3200||sep>(x.lengthM+y.lengthM)*.3)continue;
   inc(stats,'endpoints');
   for(const weight of [1/3,.42,.26]){
    const spec={flip:[a,b],weight},built=splice(parts,spec);
    if(!built)continue;
    inc(stats,'curve');
    const {groups,shape,depth,base,add}=built;
    if(!assessOrder(groups,parts))break;
    survey??=surveyCorridor(ctx.boundary,ctx.water,shard);
    const levels=survey(groups,shape,keep);
    if(!levels?.includes(depth))continue;
    inc(stats,'space');
    const offer=service(pin,groups,shape,depth,parts,od,stats,base);
    if(!offer)continue;
    const {line,metrics}=offer;
    choices.push({district:shard.district,id:line.id,members:parts.map(p=>p.id),
     stops:groups.map(g=>g.map(s=>s.id)),levels:[depth],headwayMs:line.headwayMs,
     splice:spec,add,metrics});
    inc(stats,'service');
    break;
   }
  }
 }
 return choices;
}
export function trial(input,output){
 const {registry,od,at,pin}=sources(input),offers=[],stats={};
 let i=0;
 for(const {id} of registry.manifest.districts){
  offers.push(...retained(registry.district(id),pin,at(id),od,stats));
  if(++i%40===0)console.log(i,JSON.stringify(stats));
 }
 const plan={parent:pin,odHash,stats,offers};
 writeFileSync(output,JSON.stringify(plan),{flag:'wx'});
 console.log('retained',JSON.stringify(stats),hash(plan));
}
if(import.meta.main)trial(...process.argv.slice(2));
