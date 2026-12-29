// A district-level counterfactual. Do not seal a map, change the approved
// parent or claim the service has opened. The district has to stand on
// its own legs, including the old 12 m galleries and the depot approaches.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {routeMetres} from '../../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {rules} from '../through-plan.mjs';
import {surveyCorridor} from '../through-shape.mjs';
import {adjacentTracks,routeGallery,galleryClear} from '../rail-link-ground.mjs';
import {auditRailClearance} from '../rail-link-check.mjs';
import {planRailLinks} from '../rail-link.mjs';
import {auditRailTimings} from '../rail-link-timing.mjs';
import {planRailYards} from '../rail-yard.mjs';
import {attachTransfers} from '../rail-network.mjs';
import {hash} from '../artifact.mjs';
import {schedule,evaluateService,gatePlan} from './chain-time.mjs';

const segments=path=>path.slice(1).map((p,i)=>[path[i],p]);
const stations=lines=>new Map(lines.flatMap(l=>l.stations.map(s=>[s.id,s])));
const gates=lines=>lines.flatMap(l=>l.stations.flatMap(stop=>
  [stop,...stop.exits??[]].map(g=>({line:l.id,station:stop.id,g}))));
const publicGate=({id,name,district,plotId,point,shaft,rect,facing})=>({id,name,district,plotId,point,shaft,rect,facing});
const strip=line=>({...line,stations:line.stations.map(({transfers,...s})=>s)});
const split=({a,b})=>a+'/'+b;
export function priorLinks(area,ctx){
  const {links}=planRailLinks(area.shard,ctx);
  auditRailTimings(area.shard,links,area.pin);
  return links;
}

// The existing alignment search knows how to detour around an immovable
// 8 m exclusion strip. Reserve the *full* surveyed shape of each operational
// gallery, including doglegs, in addition to adjacent shallow tracks.
export function preserveGalleries(view,lines,links,line){
  const index=stations(lines),keep=adjacentTracks(lines);
  for(const {a,b,via=[]} of links){
    const path=[index.get(a).shaft,...via,index.get(b).shaft];
    if(routeMetres(path)>1e-8)keep.push({id:'occupied/'+a+'/'+b,path,segments:segments(path)});
  }
  for(const s of line.stations)for(const g of s.exits??[]){
    const path=routeGallery(view,g.shaft,s.shaft,keep,line.id,line.id,(u,v)=>galleryClear(view,u,v),rules.concourseM);
    if(!path)return false;
    g.access=[g.point,...path,g.platform];
  }
  return true;
}

export function adapt(area,members,line,lines){
  const old=area.shard,retired=new Map(members.map(l=>[l.id,l]));
  const regional=old.metro.regional.map(r=>{
    const previous=retired.get(r.line);
    if(!previous)return r;
    const [a,b]=previous.stations;
    assert(r.entryId&&r.exitId||previous.stations.length===2);
    return {...r,line:line.id,entryId:r.entryId??a.id,exitId:r.exitId??b.id};
  });
  const routes=old.shopping.routes.map(([id,...route])=>[retired.has(id)?line.id:id,...route]);
  return {...old,metro:{...old.metro,lines,regional},shopping:{...old.shopping,routes}};
}

export function verifyGates(area,members,line,trial){
  const old=gates(members),now=new Map(gates([line]).map(row=>[row.g.id,row]));
  const next=openDistrict(trial),mapping=[];
  assert.equal(old.length,now.size);
  for(const {g,line:previous,station:from} of old){
    const row=now.get(g.id);assert(row&&now.delete(g.id),'lost or duplicate entrance '+g.id);
    assert.deepEqual(publicGate(g),publicGate(row.g));
    assert(next.at(...g.point)?.stations.some(q=>q.id===g.id));
    assert.deepEqual(next.locate(g.plotId),area.view.locate(g.plotId));
    mapping.push({gate:g.id,plotId:g.plotId,previous,from,line:line.id,station:row.station,
      via:row.g.access.slice(2,-2)});
  }
  const target=new Map(mapping.map(r=>[r.gate,r.station]));
  for(const {entryId,exitId} of trial.metro.regional.filter(r=>r.line===line.id)){
    assert(target.has(entryId)&&target.has(exitId)&&target.get(entryId)!==target.get(exitId));
  }
  for(const [id,x,y] of trial.shopping.routes)if(id===line.id){
    assert(target.has(x)&&target.has(y)&&target.get(x)!==target.get(y));
  }
  return mapping;
}

export function inspect(area,proposal,ctx,prior,members,line){
  const {links}=planRailLinks(proposal,ctx);
  const matched=new Map(links.map(t=>[split(t),t]));
  if(!prior.every(t=>same(t,matched.get(split(t)))))return {reason:'lost-interchange'};
  let stats,yard;
  try{
    stats=auditRailClearance(proposal,ctx,links);
    attachTransfers(proposal.metro.lines,links);
    auditRailTimings(proposal,links,area.pin);
    yard=planRailYards(proposal,ctx);
  }catch(e){
    if(e.code!=='ERR_ASSERTION'&&!/no (safe rail yard|physical staff entrance)/.test(e.message))throw e;
    return {reason:'underground-clearance',detail:e.message};
  }
  const retired=new Set(members.map(l=>l.id)),removed=[];
  for(const y of area.shard.metro.yards){
    if(y.feeds.every(([id])=>retired.has(id)))removed.push(y.id);
    else if(!yard.yards.some(q=>same(q,y)))return {reason:'other-yard',detail:y.id};
  }
  proposal.metro.yards=yard.yards;
  const added=yard.yards.filter(y=>y.feeds.some(([id])=>id===line.id)).map(y=>y.id);
  const after=new Map(proposal.metro.lines.map(l=>[l.id,l]));
  for(const old of area.lines.values())if(!retired.has(old.id)){
    const next=after.get(old.id);
    assert.deepEqual(strip(old),strip(next));
    for(const [i,s] of old.stations.entries())for(const t of s.transfers??[])
      assert(next.stations[i].transfers.some(q=>same(q,t)));
  }
  assert.equal(after.size,area.lines.size-members.length+1);
  const text=JSON.stringify(proposal);
  for(const id of retired)if(text.includes('"'+id+'"'))return {reason:'unmapped-dependency',detail:id};
  return {priorLinks:prior.length,interchanges:links.length,links,stats,removed,added,yards:yard.stats};
}

// Reconstruct one concrete, isolated trial. Multiple independent alternatives
// are never assumed safe together. Re-run clearances after their composition.
export function construct(area,candidate,ctx,prior,offer=schedule(area,candidate)){
  if(offer.reason)return offer;
  const {members,groups,shape}=candidate,line=structuredClone(offer.line);
  const retained=[...area.lines.values()].filter(l=>!members.includes(l));
  assert(!area.lines.has(line.id)&&!members.some(l=>l.stations.some(s=>s.transfers?.length)));
  if(!surveyCorridor(ctx.boundary,ctx.water,area.shard)(groups,shape,retained)?.includes(line.depthM))
    return {reason:'incompatible-depth'};
  const lines=retained.map(strip).concat(line);
  if(!preserveGalleries(area.view,lines,prior,line))return {reason:'gallery-conflict'};
  const report=evaluateService(area,members.map(l=>gatePlan(area,l)),line);
  if(report.reason)return report;
  const trial=adapt(area,members,line,lines);
  const geometry=inspect(area,trial,ctx,prior,members,line);
  if(geometry.reason)return geometry;
  const mapping=verifyGates(area,members,line,trial);
  const district=trial.district;
  const route={district,members:members.map(l=>l.id),stops:groups.map(g=>g.map(s=>s.id)),
    depthM:line.depthM,headwayMs:line.headwayMs,id:line.id};
  return {trial,line,plan:{route,mapping,report,geometry,digest:hash(trial)}};
}
