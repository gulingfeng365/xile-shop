import test from 'node:test';
import assert from 'node:assert/strict';
import {pedestrianVehicleBlocked as blocked,roadVehicleFootprint,stationaryRoadOverlap,
 streetBusStandingPoint,visibleStreetBusBoarding,createRoadContactEpisodes} from '../site/city2d-traffic.js';
import {transitSize} from '../site/city2d-vehicles.js';
const foot=(x,y)=>({x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface'});
function coach(angle,mode='公交'){
 const c=Math.cos(angle),s=Math.sin(angle),w=transitSize[mode][1]/2;
 const x=8400,y=5600;
 return {x,y,angle,mode,bus:true,stopped:true,atStop:'A',route:'L1',cycle:3,vehicleId:4,
  doorX:x-s*w,doorY:y+c*w,footX:x-s*(w+9),footY:y+c*(w+9)}
}
const body=v=>({...roadVehicleFootprint(v),route:v.route,kind:'bus',level:'surface'});
test('a step cannot enter the actual square presented to traffic at any heading',()=>{
 for(let deg=0;deg<360;deg++){
  const a=deg*Math.PI/180,b=body(coach(a));
  const margin=b.halfWidth+8.25*(Math.abs(b.c)+Math.abs(b.s));
  const pt=r=>[b.x-r*b.s,b.y+r*b.c],start=pt(margin+1);
  for(const inset of [-.2,.2]){
   const end=pt(margin+inset);
   assert.equal(blocked([b],...start,...end),stationaryRoadOverlap(foot(...end),b),'heading '+deg);
  }
 }
});
test('standing points keep the entire body clear and only the target right door opens',()=>{
 for(const mode of ['公交','大巴'])for(let deg=0;deg<360;deg++){
  const bus=coach(deg*Math.PI/180,mode),b=body(bus);
  const p=streetBusStandingPoint(bus);
  assert.ok(p&&!stationaryRoadOverlap(foot(p.x,p.y),b),mode+' '+deg);
  assert.ok(!blocked([b],p.x-4*b.s,p.y+4*b.c,p.x,p.y));
  const board=(bodies,rendered=bus)=>visibleStreetBusBoarding(bus,rendered,p.x,p.y,{walkable:()=>true,bodies});
  assert.equal(board([b]),true);
  assert.equal(board([b,{...b,route:'L2'}]),false);
  assert.equal(board([b],{...bus,cycle:5}),false);
  assert.equal(streetBusStandingPoint({...bus,doorX:2*bus.x-bus.doorX,doorY:2*bus.y-bus.doorY}),null);
  if(!deg)assert.deepEqual(p,{x:bus.footX,y:bus.footY})
 }
});
test('a previous overlap permits a nearest exit but no cut through the bus',()=>{
 const b=body(coach(0)),x=b.x,y=b.y+b.halfWidth+8;
 assert.ok(stationaryRoadOverlap(b,foot(x,y)));
 assert.equal(blocked([b],x,y,x,y+1),false);
 assert.equal(blocked([b],x,y,x,y-1),true);
 assert.equal(blocked([b],x,y,x+1,y),true);
 assert.equal(blocked([b],x,y,x,b.y-100),true);
 assert.equal(blocked([b],x,y,x,y),false);
 assert.equal(blocked([b],x,b.y-120,x,b.y+120),true);
 assert.equal(blocked([{...b,level:'underpass'}],x,b.y-120,x,b.y+120),false)
});
test('continued bumper contact does not re-arm until actual separation',()=>{
 const b=body(coach(.3)),episodes=createRoadContactEpisodes();
 const pose=r=>foot(b.x-b.s*r,b.y+b.c*r);
 assert.equal(episodes.enter(b),true);
 for(let k=0;k<180;k++){
  episodes.observe(pose(b.halfWidth+10),k%2?[b]:[]);
  assert.equal(episodes.enter(b),false)
 }
 episodes.observe(pose(b.halfWidth+24),[b]);
 assert.equal(episodes.enter(b),true)
});
test('crossing probes agree with a continuous chassis sweep, including grazing corners',async()=>{
 const {roadVehicleContact}=await import('../site/city2d-traffic.js');
 let seed=487;
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5);
 let pass=0,stop=0;
 for(let i=0;i<10000;i++){
  const b=body(coach(next()*Math.PI*2,i%2?'公交':'大巴'));
  const a=foot(b.x+next()*340,b.y+next()*340),z=foot(a.x+next()*260,a.y+next()*260);
  if(stationaryRoadOverlap(a,b))continue;
  const hits=blocked([b],a.x,a.y,z.x,z.y);
  assert.equal(hits,!!roadVehicleContact([b],a,z),'sweep '+i);
  if(hits)stop++;else pass++
 }
 assert.ok(stop>500&&pass>4000)
});
