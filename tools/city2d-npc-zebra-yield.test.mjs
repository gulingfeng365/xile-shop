import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRoadClearance} from '../site/city2d-traffic.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function crossingWalkers(');
const end=source.indexOf('let lastFootFrame=',start);
const sample=new Function(source.slice(start,end)+';return crossingWalkers')();
const foot={id:'walker',x:91,y:20,halfLength:7,halfWidth:7,c:1,s:0,kind:'pedestrian',level:'surface'};
const zebra=(x,y)=>x===91&&y===20?'zebra':null;

test('only the last visible surface crossing blocks the approaching traffic',()=>{
 const list=[foot,{...foot,x:92},{...foot,level:'underpass'},{...foot,kind:'car'}];
 assert.deepEqual(sample(list,16,zebra),[{...foot,roadPlace:'zebra',halfLength:8.25,halfWidth:8.25}]);
 assert.equal(foot.halfLength,7);
 assert.equal(foot.halfWidth,7);
 assert.equal(sample([{...foot,halfWidth:12}],16,zebra)[0].halfWidth,12);
 assert.equal(foot.roadPlace,undefined);
 // The paint guard retains real feet for one capped same-scene step, even
 // if that frame is late. The separate injury guard still rejects stale frames.
 for(const dt of [-1,Infinity,NaN])assert.deepEqual(sample(list,dt,zebra),[]);
 assert.equal(sample(list,251,zebra,true).length,1);
 assert.deepEqual(sample(list,251,zebra,false),[]);
 assert.deepEqual(sample([],16,zebra),[]);
 assert.match(source,/const solid=\[\.\.\.obstacles,\.\.\.crossers,/);
});
test('an ordinary car yields to an NPC on a zebra crossing',()=>{
 const resolve=createRoadClearance();
 const body=v=>({...v,c:1,s:0,halfLength:30,halfWidth:12,level:'surface',kind:'car'});
 const car={x:91,y:20,route:'h1/1/1',axis:0,angle:0};
 const [held]=resolve([car],sample([foot],16,zebra),0,body);
 assert.ok(held.x+30<foot.x-7);
 assert.equal(held.brake,true);
 assert.equal(held.yieldPrompt,'您先过');
});

import * as impact from '../site/city2d-vehicle-impact.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';
function replay(){
 return new Function('impact','roadVehicleFootprint',`
 const {streetImpactIdentity,createStreetImpactContinuity,createImpactTracker,vehiclePersonOverlap,IMPACT_CRAWL_SPEED,knockbackPerson,applyImpactVitals,impactCaption}=impact;
 const world63OwnerPlay=true,indoor=()=>false,car=false,crowd=[],world={at:()=>({})},walkable=()=>true,
 silverRide=false,streetTramRide=false,trainRide=false,coastRide=false,cab=false,bridgeRide=false,passage=false,
 inTunnel=()=>false,pedestrianRoadPlace=()=>'road',sidewalkSafeFromTraffic=()=>false,society=null,
 document={hidden:false},streetImpactContinuity=createStreetImpactContinuity(),
 impactTracker=createImpactTracker(),tell=()=>hits++;
 let x=0,y=0,hits=0,roadBodies=[],lastVehiclePose=new Map(),playerImpact=null;
 ${source.slice(source.indexOf('function localRoadBody('),source.indexOf('function drivenStreetStyle('))}
 ${source.slice(source.indexOf('const roadsideChecks='),source.indexOf('const keepRoadClear='))}
 return (v,person,now)=>{
  x=person;y=0;
  const body=localRoadBody(v);body.stopped=!!v.stopped;
  roadBodies=[body];resolveVehicleImpacts(now);
  return {hits,x,playerImpact};
 };`)(impact,roadVehicleFootprint);
}
for(const pace of [45,125])for(const fps of [15,30,60,120]){
 test('stationary car stays harmless at foot speed '+pace+' fps '+fps,()=>{
  for(const extra of [{},{stopped:true},{selfParked:true},{depotKey:'bay:7',parked:true}]){
   const step=replay();
   for(let i=0;i<=fps;i++){
    const px=pace*(i/fps-.5);
    assert.deepEqual(step({x:0,y:0,route:'road',...extra},px,i*1000/fps),{hits:0,x:px,playerImpact:null});
   }
  }
 });
 test('parking pose corrections are not driving at '+pace+' fps '+fps,()=>{
  for(const extra of [{selfParked:true},{depotKey:'bay:7',parked:true},{parked:true}]){
   const step=replay(),v={y:0,route:'road',...extra};
   step({...v,x:-4},-pace/fps,0);
   assert.deepEqual(step({...v,x:0},0,1000/fps),{hits:0,x:0,playerImpact:null});
  }
 });
}
test('an actual moving car still hits once through continuous contact',()=>{
 const step=replay(),car={x:0,y:0,route:'a',shape:'sedan'};
 // Approach from one unit outside the collision hull. A player already
 // inside on the first frame or moving at the same speed cannot be hit.
 const foot=roadVehicleFootprint(car).halfLength+8+1;
 for(let i=0;i<65;i++){
  const result=step({...car,x:2*i},foot,16*i);
  assert.equal(result.hits,i===0?0:1);
 }
});
test('registered parking draw pass marks all bays even without a self flag',()=>{
 assert.match(source,/addRoadBody\(\{\.\.\.spot,[^}]*parked:true[^}]*depotKey:key/);
});

function aidFixture(){
 return new Function(`
 let time=0,x=0,y=0,world={},buttons=[],said='',open=false;
 const performance={now:()=>time},car=false,cab=false,passage=false,trainRide=false,bridgeRide=false,
 cycleRide=false,silverRide=false,streetTramRide=false,coastRide=false,indoor=()=>false,path=[],
 clearInput=()=>{},tell=line=>said=line,button=(label,click)=>({label,click}),
 modal={close(){open=false},showModal(){open=true}},
 $=()=>({removeAttribute(){},replaceChildren(...args){buttons=args}});
 ${source.slice(source.indexOf('const roadsideChecks='),source.indexOf('function resolveVehicleImpacts('))}
 return {begin:startRoadCheck,checks:roadsideChecks,near:nearbyRoadCheck,question:roadCheckQuestion,
  open:openRoadCheck,door:roadCheckDoor,buttons:()=>buttons,say:()=>said,
  tick:t=>{time=t;expireRoadChecks(t)},move:u=>x=u};
 `)();
}
const sedan={x:0,y:0,c:1,s:0,halfLength:35,halfWidth:15,ordinary:true,level:'surface',route:'car1'};
test('driver checks door clearance, never steps into a blocked side',()=>{
 const f=aidFixture();
 assert.equal(f.door(sedan,()=>false),null);
 assert.ok(f.door(sedan,()=>true).y<-sedan.halfWidth);
 assert.ok(f.door(sedan,(x,y)=>y>0).y>sedan.halfWidth);
 assert.ok(f.door({...sedan,s:1,c:0},()=>true).x>sedan.halfWidth);
});
test('one local scene per actual ordinary car, no parked, special or underground response',()=>{
 const f=aidFixture(),p={id:'player',player:true},hit={injury:'minor'};
 for(const flag of [{parked:true},{stopped:true},{ordinary:false},{level:'underpass'}])
  f.begin({...sedan,...flag},p,hit,0);
 assert.equal(f.checks.size,0);
 f.begin(sedan,p,hit,0);f.begin(sedan,p,hit,800);
 const q=f.near();assert.equal(q.start,0);
 assert.match(f.question(q),/陪您/);
 f.tick(6000);f.open(q);f.buttons()[0].click();
 assert.match(f.say(),/陪着/);assert.equal(f.near(),null);
 f.tick(14999);assert.equal(f.checks.size,1);
 f.tick(15000);assert.equal(f.checks.size,0);
});
test('witness gets an injury-specific response and stale buttons cannot extend a scene',()=>{
 const f=aidFixture();
 f.begin(sedan,{id:'npc'},{injury:'major'},0);
 const q=f.near();
 assert.match(f.question(q),/很疼/);
 f.open(q);f.move(180);f.buttons()[0].click();
 assert.match(f.say(),/变化/);assert.equal(q.until,10000);
 f.move(0);f.open(q);f.buttons()[1].click();assert.match(f.say(),/谢谢关心/);
 f.move(600);f.tick(3000);assert.equal(f.checks.size,0);
});
