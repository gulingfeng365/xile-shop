import {originY,width} from './city2d-region.js';
import {installation,instruction} from './city2d-junction.js';
import {apricotBus} from './city2d-physical-bus.js';
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap} from './city2d-traffic.js';

// Both 杏花北苑6路 legs traverse this surveyed eastbound signal. This module
// is a geometry/advance rule for a shared motion owner, not a clock, timetable
// or client renderer. Store the returned leg progress with the same run
// whose position and stop arrivals are published; never feed it timetable time.
const i=9403,j=11616,frameTravelMs=60;
const body=(x,y)=>({...roadVehicleFootprint({x,y,angle:0,bus:true}),level:'surface'});
export function apricotSixEastSignal(world,route){
 if(route?.key!==apricotBus.key||route.legs?.length!==2)return null;
 const node=installation(world?.at(i*width,originY(j)));
 if(!node?.signal||node.key!=='7898520-8363360')return null;
 const y=node.y+36,{halfLength}=body(node.x,y);
 const near=node.x-node.bars[0]-halfLength-1;
 const far=node.x+node.widths[1]+halfLength+1;
 const legs=route.legs.map(leg=>{
  const poses=leg.poses;
  // Require a straight, constant-lane continuous route from our hold line
  // until the rear clears the far side. A changed map/route is not certified.
  const at=poses?.findIndex((p,k)=>k>0&&p.x>=near&&poses[k-1].x<=near&&p.y===y&&poses[k-1].y===y);
  if(!Number.isInteger(at)||at<1)return null;
  let start,end,speed;
  for(let k=at;k<poses.length;k++){
   const a=poses[k-1],b=poses[k],dx=b.x-a.x;
   if(![a,b].every(p=>p.y===y&&Math.abs(p.angle)<1e-7&&Number.isFinite(p.travel))||
      dx<=0||dx>9||b.travel<=a.travel)return null;
   const pace=dx/(b.travel-a.travel);
   if(k===at)speed=pace;
   if(Math.abs(pace-speed)>1e-7)return null;
   if(k===at)start=a.travel+(near-a.x)*(b.travel-a.travel)/dx;
   if(b.x>=far){end=a.travel+(far-a.x)*(b.travel-a.travel)/dx;break}
  }
  if(!Number.isFinite(end)||!(end>start))return null;
  return {start,end};
 });
 return legs.every(Boolean)?{node,y,near,far,legs}:null;
}

// Advance a bounded tick *within this approach*; the authority calls when its
// accepted route cursor reaches leg.start, and keeps that same cursor on hold.
// Occupancy must be the live authoritative street bodies for the junction,
// excluding only the exact current bus. An absent sample is not a clear road.
export function advanceApricotSixEastSignal(gate,{leg,progress,worldMs,elapsedMs,bodies,orders=[],events=[]}={}){
 const section=gate?.legs?.[leg];
 const invalid=()=>({kind:'unverified',progress});
 if(!section||![progress,worldMs,elapsedMs].every(Number.isFinite)||worldMs<0||
    progress<section.start||progress>section.end||elapsedMs<=0||elapsedMs>frameTravelMs||!Array.isArray(bodies)||
    bodies.some(p=>!p||!['surface','underpass'].includes(p.level)||
     ![p.x,p.y,p.c,p.s,p.halfLength,p.halfWidth].every(Number.isFinite)||
     Math.abs(p.c*p.c+p.s*p.s-1)>1e-7||p.halfLength<=0||p.halfWidth<=0))return invalid();
 if(progress===section.end)return {kind:'clear',progress};
 const xAt=t=>gate.near+(gate.far-gate.near)*(t-section.start)/(section.end-section.start);
 const from=body(xAt(progress),gate.y),next=Math.min(section.end,progress+elapsedMs);
 const to=body(xAt(next),gate.y);
 const entering=progress===section.start;
 if(entering&&instruction(gate.node,worldMs,orders,events).lights[0]!==2)return {kind:'signal',progress};
 // At entry, check the full clearance corridor. Already-admitted buses
 // recheck their next swept segment each tick, and may clear on a red.
 const through=entering?body(gate.far,gate.y):to;
 if(bodies.some(p=>stationaryRoadOverlap(from,p))||roadVehicleContact(bodies,from,through))return {kind:'occupied',progress};
 return {kind:next===section.end?'clear':'advance',progress:next};
}
