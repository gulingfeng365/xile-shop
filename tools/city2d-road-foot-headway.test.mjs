import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {overlaps,contains} from '../site/city2d-rebuild-block.js';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetRow} from '../site/city2d-grid.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {flows,junctionTraffic,responseTraffic,ordinaryApproachGuard,createRoadClearance,createRoadContactEpisodes,footFollowingGap,
 roadVehicleFootprint,stationaryRoadOverlap,pedestrianVehicleBlocked,roadVehicleContact} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9333-11593-foot-headway.json',import.meta.url)));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),raw.sourceDigest);
 const full=JSON.parse(bytes);
 for(const p of raw.places){const matching=full.places.find(v=>v.id===p.id);for(const b of p.blocks) assert.deepEqual(matching.blocks.find(v=>v[0]===b[0]&&v[1]===b[1]),b)}
 for(const key of ['specs','legacy'])for(let i=0;i<raw[key].length;i++)if(raw[key][i]!=null)assert.deepEqual(raw[key][i],full[key][i]);
}
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area=bytes?openDistrict(JSON.parse(bytes)):{district:raw.district,around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),
 at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,native),cache=new Map();
const w=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}});
// Both regression slots are genuine retained roads; the old westbound
// (9335,11593) tile is now surveyed, so its retired route is not reused.
assert.equal(ground.lookup(9335,11593).changed,true);
for(const i of [9337,9339])assert.equal(ground.lookup(i,11593).changed,false);
const [sx,sy]=streetStops.home;
const tiles=[-3,-2,-1,0,1,2,3].map(dx=>w.at(sx+840*dx,sy));
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=w.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(w,[b.halfLength,b.halfWidth],x,y,a)});
const footprint=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',route:v.route,level:'surface'});
const goal=(x,y,roadPlace=pedestrianRoadPlace(w.at(x,y),x,y))=>({x,y,c:1,s:0,halfLength:7,halfWidth:7,
 kind:'pedestrian',level:'surface',roadPlace});

function replay({route,d,side,honorRoad=true,start=4200,follow=36,release=3000}){
 const first=tiles.flatMap(q=>flows(q,start,null,null,w)).find(v=>v.route===route);
 assert.ok(first,'a real fixture vehicle, not a painted prop');
 const choices=tiles.map(crossing).filter(Boolean),walk=first.x+d*105;
 const queues=junctionTraffic(),clear=createRoadClearance(),motion=createAmbientMotion();
 let tight=Infinity,last=null,myFoot=null,near=0,actualAdvance=0,cleared=0,missing=0,alerts=0,maxJump=0,inFence=0,brakeSeen=0,peak=0;
 let asking=false,sawCar=false;
 for(let dt=0;dt<=4300;dt+=40){
  const time=start+dt,footY=first.y+side+Math.max(0,Math.min(76,(dt-release)*.18));
  const footX=walk+d*follow*dt/1000;
  const foot=goal(footX,footY,honorRoad?pedestrianRoadPlace(w.at(footX,footY),footX,footY):null);
  if(myFoot&&last)assert.equal(pedestrianVehicleBlocked([footprint(last)],myFoot.x,myFoot.y,foot.x,foot.y),false,'forward feet never penetrate the visible car');
  myFoot=foot;
  const rules=new Map(choices.map(node=>[node.key,{node,...instruction(node,time*50)}]));
  const target=responseTraffic(queues(tiles.flatMap(q=>flows(q,time,null,null,w)).filter(v=>v.route===route),rules,time,w),[],[],w);
  const render=motion(clear(target,[foot],time,footprint,null,w),time,{
   world:w,footprint,solid:[foot],canAdvance:ordinaryApproachGuard(rules),isVisible:()=>true,resumeGround});
  const car=render.find(v=>v.route===route);
  if(!car){if(sawCar&&dt<release+420)missing++;continue}
  sawCar=true;
  const body=footprint(car);assert.ok(!stationaryRoadOverlap(body,foot));
  const gap=(foot.x-car.x)*d-body.halfLength-foot.halfLength;
  if(dt<release&&Math.abs(foot.y-car.y)<body.halfWidth+7&&gap>=0){
   tight=Math.min(tight,gap);near++;
   if(gap<footFollowingGap+6)inFence++;
  }
  if(car.brake)brakeSeen++;
  if(car.yieldPrompt&&!asking)alerts++;
  asking=Boolean(car.yieldPrompt);
  if(last){
   const delta=(car.x-last.x)*d;assert.ok(delta>=-1e-7,'never snaps backwards');
   maxJump=Math.max(maxJump,Math.hypot(car.x-last.x,car.y-last.y));
   if(delta>.0001&&dt>1500&&dt<release&&gap<footFollowingGap+8)actualAdvance+=delta;
   if(delta>.0001&&dt>release+420)cleared+=delta;
   if(dt>release+420)peak=Math.max(peak,delta);
  }
  last=car;
 }
 return {type:first.shape,color:first.color,tight,near,actualAdvance,cleared,alerts,missing,maxJump,inFence,brakeSeen,peak}
}

test('actual horizontal eastbound game traffic does not hug a walker, follows at foot pace, then passes after clearance',t=>{
 const fixture={route:'h11593/9337/1',d:1,side:9};
 const old=replay({...fixture,honorRoad:false}),corrected=replay(fixture);
 t.diagnostic(JSON.stringify({old,corrected}));
 assert.ok(old.tight<1,'baseline real rectangle only stops at the feet');
 assert.ok(corrected.tight>=footFollowingGap-.4,'maintains a genuine visible bumper gap');
 assert.ok(corrected.actualAdvance>18&&corrected.inFence>=10,'creeps without sticking to the feet/cutting across a lane');
 assert.ok(corrected.cleared>18&&corrected.peak>2,'natural movement after lateral clearance');
 assert.equal(corrected.missing,0);
 assert.ok(corrected.maxJump<10.41&&corrected.alerts<=1&&corrected.brakeSeen>0);
});

test('actual westbound car also keeps the gap, and waits for the pedestrian to clear',t=>{
 // The retired unmeasured 9335 slot no longer exists in the signed map.
 const setup={route:'h11593/9339/-1',d:-1,side:9,start:0};
 const old=replay({...setup,honorRoad:false}),corrected=replay(setup);
 t.diagnostic(JSON.stringify({old,corrected}));
 assert.ok(old.tight<1);
 assert.ok(corrected.tight>=footFollowingGap-.4&&corrected.cleared>18);
 assert.ok(corrected.inFence>=8&&corrected.brakeSeen>0&&corrected.missing===0);
});

test('opposing lane does not receive a fake guard band',t=>{
 const fixture={route:'h11593/9337/1',d:1,side:-60};
 const old=replay({...fixture,honorRoad:false}),corrected=replay(fixture);
 assert.deepEqual(corrected,old);
});

test('persistent actual contact is one local notice; only separation allows a new notice',()=>{
 const vehicle={x:200,y:0,c:1,s:0,halfLength:48,halfWidth:19,level:'surface'};
 const pedestrian={...goal(254,0,'road'),id:'local-pedestrian'};
 const episode=createRoadContactEpisodes();
 assert.ok(roadVehicleContact([pedestrian],vehicle,{...vehicle,x:204}),'hard collision still works');
 assert.equal(episode.enter(pedestrian),true);
 for(let i=0;i<180;i++){
  episode.observe(vehicle,[pedestrian]);
  assert.equal(episode.enter(pedestrian),false)
 }
 episode.observe(vehicle,[]);
 assert.equal(episode.enter(pedestrian),false,'one absent sample is not physical separation');
 const away={...pedestrian,y:48};
 episode.observe(vehicle,[away]);
 assert.equal(episode.enter(pedestrian),true,'genuine departure and return may create another notice');
 assert.equal(episode.enter(pedestrian),false);
});
