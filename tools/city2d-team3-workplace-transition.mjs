// CITY_NATIONAL=1 node tools/city2d-team3-workplace-transition.mjs
// Use an isolated, integrated map with either #581 or the #514 frontage
// candidate, plus the transition patch. Never write the shared entry file.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {national} from '../site/city2d-grid.js';
import {width,originY,column,row,region,simulate} from '../site/city2d-region.js';
import {districtSites,byDoor,builds} from '../site/city2d-development.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {occupiedLanding} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';
import {workplaceDoorApproach} from '../development/society/world63-workplace-door.mjs';

assert.ok(national&&districtSites.length===252,'CITY_NATIONAL=1');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function between(from,to){
 const a=source.indexOf(from),b=source.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a&&a===source.lastIndexOf(from),'apply the transition patch in a copy: '+from);
 return source.slice(a,b);
}
const helper=between('function openingNeighbour(','// Use the same doors and physical stop projections');
const reconcile=between('  const current=world.at(x,y);\n  if(frontage){',"  lastPaint=''");
assert.equal(source.split('const frontage=watchWorkplaceFrontage();\n  world.syncSites(development);').length,2);
const distance=([x,y],[u,v])=>Math.hypot(u-x,v-y);
const absent=()=>false;
const noop=()=>{};
function hooks(world){
 const flags={national,world63OwnerPlay:true,mapEntryPainted:true,canPlanAtFeet:()=>true,
  autoTrip:null,busWait:null,bridgeApproach:null,privateMotionView:null,
  society:{live:()=>true,sessionRejected:absent}};
 const records=[],standing=[],events=[];
 const context={...flags,world,byDoor,districtSites,builds,pedestrianRoadPlace,column,row,occupiedLanding,
  roadBodies:[],x:0,y:0,waypoint:null,car:false,street:{},destinations:noop,refresh:noop,
  tell:s=>events.push(s),rememberStreetView:force=>{assert.equal(force,true);standing.push([context.x,context.y])},
  walkable:(u,v)=>!blocker('street',u,v,world,true)};
 const api=runInNewContext(helper+
  '\n({openingNeighbour,widenedEntrance,workplaceRefuge,capture:watchWorkplaceFrontage,reconcile(frontage){'+reconcile+'}})',context);
 let stops=0;
 const set=(x,y)=>{context.x=x;context.y=y};
 const guide=context.transitGuide=journeyGuide({
   atPlatform:absent,canWalk:()=>true,currentPosition:()=>[context.x,context.y],
   startWalk:p=>[p],walkActive:()=>true,stopWalk:()=>{stops++},
   setMarker:m=>context.waypoint=m,clearMarker:m=>{assert.equal(context.waypoint,m);context.waypoint=null},
   publish:q=>records.push(q?.state??null)
 });
 function aim([x,y],options={},mode='步行'){
  const point={x,y,personalWalk:true,...options};
  assert.equal(guide.start({name:'旧门',point},mode,point),true);
  assert.equal(records.at(-1),'walking');
 }
 return {api,context,flags,records,standing,events,set,aim,guide,stops:()=>stops};
}
// For a non-exact arrival, distance to the *navigation point* can be
// just under 16. Bound the whole walkable part of that disc against
// the interaction circle at the registered door, including fractional
// coordinates. A north door's building blocks the far side of the disc.
// Separately, withinUsableDoor can stop sooner at a raw target once
// the correct entrance already wins the actual strict <29 interaction.
function verifyArrival(tile,q,{point,door}){
 const [x,y]=point,[a,b]=door;
 let radius=16;
 if(distance(point,door)>0){
  assert.equal(tile.lots[q.slot].facing,'N');
  assert.equal(x,a);assert.equal(y,b+18);
  const [l,t,w,h]=tile.stops[q.id][4];
  assert.ok(tile.boxes.some(box=>box[0]===l-tile.x&&box[1]===t-tile.y&&box[2]===w&&box[3]===h));
  // The street collision margin for a pedestrian is 8 on each side.
  assert.ok(l-8<=x-16&&l+w+8>=x+16&&t+h+8>=y+16);
  assert.ok(y-16>b&&t-8>y);
  radius=Math.hypot(16,t-8-b);
  assert.ok(radius<29);
 }
 assert.ok(Object.entries(tile.stops).every(([key,p])=>key===q.id||distance(p,door)>radius*2));
 return radius;
}
const position=q=>[q.i*width,originY(q.j)];
const approach=(world,q)=>workplaceDoorApproach(world,q.id);
const open=kind=>({phase:'open',kind});
const prepare=(slot,k,n)=>Object.fromEntries(districtSites.map(q=>
 [q.id,q.slot===slot?open(k):n==null?{phase:'building',kind:3}:open(n)]));
for(const year of [0,12]){
 const world=expand(region(simulate(0)),year,()=>{});
 const {api,context,flags,set,aim,guide,stops,standing,records,events}=hooks(world);
 const stats={year,doors:0,wall:0,lane:0,goals:0,safe:0,clearance:0,inset:0,maxGap:0,
  passing:0,offsets:0};
 const hash=createHash('sha256');
 for(const slot of [2,3])for(const k of [1,2,3]){
  const group=districtSites.filter(q=>q.slot===slot);
  world.syncSites({});
  world.syncSites(prepare(slot,k,null));
  for(const n of [0,1,2,3]){
   const old=group.map(q=>{
    const t=world.at(...position(q)),gate=approach(world,q);
    assert.ok(gate,'a side-door candidate is required: '+q.id);
    const {point,door}=gate;
    const bound=verifyArrival(t,q,gate);
    stats.maxGap=Math.max(stats.maxGap,bound);
    if(bound!==16)stats.inset++;
    set(...point);
    const prior=api.capture()?.standing;
    assert.ok(prior);
    assert.equal(prior.q.id,q.id);
    assert.equal(api.widenedEntrance(prior,t),false);
    assert.equal(api.openingNeighbour(t,door[0]+29,door[1]),null);
    assert.equal(api.openingNeighbour(t,door[0]+1,door[1],true),null);
    const board=t.stops[prior.other];
    assert.equal(api.openingNeighbour(t,board[0],board[1]),null);
    const target=api.openingNeighbour(t,...point,true);
    assert.equal(target?.q.id,q.id);
    assert.equal(api.openingNeighbour(t,...door,true)?.q.id,q.id);
    // The same coordinates may identify a valid route target and a
    // through pedestrian. A widening must not claim the latter.
    if(bound!==16){
     for(const dx of [-15.75,0,15.75]){
      set(door[0]+dx,door[1]);
      assert.equal(pedestrianRoadPlace(t,context.x,context.y),'road');
      assert.ok(context.walkable(context.x,context.y));
      assert.equal(api.capture(),null,'do not relocate passers-by at '+q.id);
      stats.passing++;
     }
    }
    // A non-exact last step can leave the feet off the centre of the door.
    const offsets=[-15.75,15.75].map(dx=>{
     set(point[0]+dx,point[1]);
     assert.equal(pedestrianRoadPlace(t,context.x,context.y),null);
     assert.ok(context.walkable(context.x,context.y));
     const hit=api.capture()?.standing;
     assert.equal(hit?.q.id,q.id);
     return hit;
    });
    return {prior,gate,offsets};
   });
   const {prior,gate}=old[0];
   const {point,door,approach:run}=gate;
   set(...point);
   // Missing session, active transport, private motion and other scenes
   // must never give the intervention a claim on the character.
   for(const skip of [{national:false},{world63OwnerPlay:false},{mapEntryPainted:false},{canPlanAtFeet:absent},
    {autoTrip:{}},{busWait:{}},{bridgeApproach:{}},{privateMotionView:{active:()=>true}},
    {society:{live:absent}},{society:{live:()=>true,sessionRejected:()=>true}}]){
    Object.assign(context,skip);assert.equal(api.capture(),null);Object.assign(context,flags);
   }
   for(const [p,o,mode] of [[door,{exactBusPoint:true}],[point,{personalWalk:false}],[door,{},'公交'],
    [[door[0]+1,door[1]],{}]]){
    aim(p,o,mode);assert.equal(api.capture().goal,null);guide.cancel();
   }
   // A walk from outside the interaction circle must only lose its stale
   // marker. The controller must not report an arrival or board anything.
   set(run[0]+(slot===2?45:-45),run[1]+12);
   aim(n%2?point:door);
   const walking=api.capture(),before=stops(),where=[context.x,context.y];
   assert.ok(walking?.goal&&!walking.standing);
   world.syncSites(prepare(slot,k,n));
   assert.equal(world.at(...where).key,prior.q.key);
   assert.equal(context.walkable(...where),true);
   api.reconcile(walking);
   assert.equal(stops(),before+1);
   assert.equal(context.waypoint,null);
   assert.equal(records.at(-1),null);
   assert.deepEqual([context.x,context.y],where);
   assert.equal(guide.cancel(),false);
   stats.goals++;
   for(const {prior,gate,offsets} of old){
    const q=prior.q,t=world.at(...position(q)),fresh=approach(world,q);
    const [u,v]=gate.point;
    assert.ok(fresh&&t.fourLane&&api.widenedEntrance(prior,t));
    assert.ok(distance(fresh.door,gate.point)>=29);
    assert.equal(verifyArrival(t,q,fresh),16);
    const wall=blocker('street',u,v,world,true);
    if(wall){assert.equal(wall,'stone');stats.wall++}
    else{assert.equal(pedestrianRoadPlace(t,u,v),'road');stats.lane++}
    const free=context.walkable;
    for(const hit of offsets){
     const safe=api.workplaceRefuge(hit,t,free,absent);
     assert.ok(safe,q.id);
     assert.equal(safe[0],hit.u);
     assert.ok(free(...safe));
     assert.equal(pedestrianRoadPlace(t,...safe),null);
     stats.offsets++;
    }
    const result=api.workplaceRefuge(prior,t,free,absent);
    assert.ok(result,q.id);
    const [x,y]=result;
    assert.equal(x,u);
    assert.equal(y-v,wall?22:77);
    assert.equal(world.at(x,y),t);
    for(const dx of [-6,0,6])for(const dy of [-6,0,6]){
     assert.ok(free(x+dx,y+dy));
     assert.equal(pedestrianRoadPlace(t,x+dx,y+dy),null);
    }
    assert.ok(distance(result,fresh.door)>29);
    assert.ok(distance(result,t.stops['stop'+q.key])>100);
    // Repeat exposure to an already safe point must be inert, including
    // standing on the safe outer apron of the old south door.
    const safe={...prior,u:x,v:y};
    assert.equal(api.workplaceRefuge(safe,t,free,absent),null);
    assert.equal(api.openingNeighbour(t,x,y),null);
    stats.safe++;
    if(q===group[0]){
     const replacement={...t,lots:t.lots.map(l=>l.plotId===q.id?{...l,closed:true}:l)};
     assert.equal(api.widenedEntrance(prior,replacement),false);
     assert.equal(api.widenedEntrance(prior,{...t,key:t.key+1}),false);
     assert.equal(api.workplaceRefuge(prior,t,free,()=>true),null);
     const van=[{x,y,c:1,s:0,halfLength:10,halfWidth:5,level:'surface'}];
     const shifted=api.workplaceRefuge(prior,t,free,(a,b)=>occupiedLanding(van,a,b));
     if(shifted)assert.equal(occupiedLanding(van,...shifted),false);
     stats.clearance++;
    }
    // Evaluate the exact entry-owner block, including its old bus-stop
    // fallback. A second notification must neither save nor move again.
    set(u,v);context.street=t.stops;t.changed=true;
    const saved=standing.length;
    api.reconcile({standing:prior});
    assert.deepEqual([context.x,context.y],[x,y]);
    assert.deepEqual(standing.at(-1),[x,y]);
    assert.equal(standing.length,saved+1);
    assert.equal(api.capture(),null);
    api.reconcile(null);
    assert.equal(standing.length,saved+1);
    assert.deepEqual([context.x,context.y],[x,y]);
    hash.update(JSON.stringify([q.id,k,n,u,v,x,y,fresh.door]));
    stats.doors++;
   }
   world.syncSites(prepare(slot,k,null));
  }
 }
 assert.equal(records.includes('arrived'),false);
 assert.equal(events.length,stats.doors+stats.goals);
 assert.equal(stats.doors,3024);assert.equal(stats.wall,2204);assert.equal(stats.lane,820);
 assert.equal(stats.inset,820);
 assert.equal(stats.passing,stats.inset*3);
 assert.equal(stats.offsets,stats.doors*2);
 console.log(JSON.stringify({...stats,digest:hash.digest('hex')}));
}
