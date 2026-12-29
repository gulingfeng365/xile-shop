export const preboardGroundMethod=`preboardGround(w,key,from,to,revision,closures){
   const r=runs.get(key);
   if(!r||r.p.name!==from||r.q.name!==to||r.p.city!==r.q.city||
      !Number.isSafeInteger(revision)||revision<0||typeof w?.busGroundRevision!=='function'||
      w.busGroundRevision()!==revision||!routeClosureClear(r,closures))return null;
   const proof=checkedRouteGround(w,r,revision);
   return proof?{source:'existing-ct-checked-route-ground-v1',route:key,from,to,city:r.p.city,direction:r.p.d,
    fromPoint:point(r.p),toPoint:point(r.q),groundRevision:revision,groundProof:proof}:null
  },`;
const rideStart='  const a=point(r.p),b=point(r.q),y=localY(r.p.j),d=r.p.d;';
const rideEnd='  // The same-document fast path may reuse static ground only, never';
const insert=' function rideIdentity(w,ride,closures=[]){';
const expose='  book:{list,byKey,numbers,hubs},service,owns:key=>runs.has(key),point,';
export function exposeExistingPreboardGround(source){
 if(typeof source!=='string'||source.includes('preboardGround(w,key'))throw Error('invalid source');
 const i=source.indexOf(rideStart),j=source.indexOf(rideEnd,i);
 if(i<0||j<=i||source.split(rideStart).length!==2||source.split(insert).length!==2||source.split(expose).length!==2)throw Error('source anchor drift');
 const existing=source.slice(i,j);
 if(!existing.endsWith('return null;\n'))throw Error('closure anchor drift');
 // Factor the existing live closure check, rather than inventing a seat or
 // passing synthetic arrival stamps through rideIdentity.
 const helper=' function routeClosureClear(r,closures){\n'+existing.replace('return null;','return false;')+'  return true;\n }\n';
 const patched=source.replace(existing,'  if(!routeClosureClear(r,closures))return null;\n').replace(insert,helper+insert).replace(expose,expose+'\n  '+preboardGroundMethod);
 if(patched.replace(expose+'\n  '+preboardGroundMethod,expose).replace(helper+insert,insert).replace('  if(!routeClosureClear(r,closures))return null;\n',existing)!==source)throw Error('inverse mismatch');
 return patched
}
// No browser session, vehicle ID, fare, clock-derived arrival, or user
// coordinates are accepted by this static route stage. It is not #1616's
// complete official position+destination+route owner proof.
const exactFields=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).sort().join('|')===[...keys].sort().join('|');
const text=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const goodTopology=t=>t&&text(t.id)&&nat(t.groundRevision)&&nat(t.closureRevision)&&Array.isArray(t.closures);
const sameTopology=(a,b)=>goodTopology(a)&&goodTopology(b)&&a.id===b.id&&a.groundRevision===b.groundRevision&&
 a.closureRevision===b.closureRevision&&JSON.stringify(a.closures)===JSON.stringify(b.closures);
export function createCrosstownPreboardStaticVerifier({cross,world,sameRun,readTopology}){
 if(!cross?.book?.byKey||typeof cross.service!=='function'||typeof cross.preboardGround!=='function'||
   typeof sameRun!=='function'||typeof readTopology!=='function'||typeof world?.busGroundRevision!=='function')
  throw TypeError('existing route authority and current map required');
 return function verify(plan){
  try{
  // The topology snapshot and closure feed must be the server map owner's
  // own current data, never a caller-supplied annotation. Unknown fails closed.
  const rawTopology=readTopology();
  if(!goodTopology(rawTopology))return null;
  const topology=structuredClone(rawTopology);
  if(!goodTopology(topology)||!exactFields(plan,['topologyId','groundRevision','itinerary','legs'])||
    !text(plan.itinerary)||plan.topologyId!==topology.id||plan.groundRevision!==topology.groundRevision||
    world.busGroundRevision()!==topology.groundRevision||!Array.isArray(plan.legs)||!plan.legs.length||plan.legs.length>192)return null;
  const directed=[],proofs=[],seen=new Set();
  for(const leg of plan.legs){
   if(!exactFields(leg,['route','from','to'])||![leg.route,leg.from,leg.to].every(text)||leg.from===leg.to||seen.has(leg.route))return null;
   const actual=cross.service(leg.route);
   if(!actual||actual.from!==leg.from||actual.to!==leg.to||actual.line?.mode!=='公交'||actual.line.route!==leg.route)return null;
   const proof=cross.preboardGround(world,leg.route,leg.from,leg.to,topology.groundRevision,topology.closures);
   if(!proof||proof.groundRevision!==topology.groundRevision)return null;
   // Narrow release: existing contiguous same-run proof only. Distinct
   // service connectors and legitimate cross-city transfers need separate
   // existing pedestrian-transfer and service proof; do not invent one.
   if(directed.length&&(!sameRun(cross.book,directed.at(-1),actual)||proof.city!==proofs.at(-1).city||proof.direction!==proofs.at(-1).direction))return null;
   seen.add(leg.route);directed.push(actual);proofs.push(proof);
  }
  if(world.busGroundRevision()!==topology.groundRevision||!sameTopology(topology,readTopology()))return null;
  return {source:'ct-preboard-static-topology-proof-v1',itinerary:plan.itinerary,topologyId:topology.id,groundRevision:topology.groundRevision,
   closureRevision:topology.closureRevision,legs:proofs,positionVerified:false,arrivalVerified:false,fareVerified:false}
  }catch{return null}
 }
}
