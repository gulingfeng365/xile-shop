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
 for(const dt of [-1,251,Infinity,NaN])assert.deepEqual(sample(list,dt,zebra),[]);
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
 const {createImpactTracker,vehiclePersonOverlap,IMPACT_CRAWL_SPEED,knockbackPerson,applyImpactVitals,impactCaption}=impact;
 const world63OwnerPlay=true,indoor=()=>false,car=false,crowd=[],world={at:()=>({})},walkable=()=>true,
 silverRide=false,streetTramRide=false,trainRide=false,coastRide=false,cab=false,bridgeRide=false,passage=false,
 inTunnel=()=>false,pedestrianRoadPlace=()=>'road',sidewalkSafeFromTraffic=()=>false,society=null,
 impactTracker=createImpactTracker(),tell=()=>hits++;
 let x=0,y=0,hits=0,roadBodies=[],lastVehiclePose=new Map(),playerImpact=null;
 ${source.slice(source.indexOf('function localRoadBody('),source.indexOf('function drivenStreetStyle('))}
 ${source.slice(source.indexOf('function resolveVehicleImpacts('),source.indexOf('const keepRoadClear='))}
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
 const step=replay();
 for(let i=0;i<65;i++){
  const result=step({x:2*i,y:0,route:'a'},2*i,16*i);
  assert.equal(result.hits,i===0?0:1);
 }
});
test('registered parking draw pass marks all bays even without a self flag',()=>{
 assert.match(source,/addRoadBody\(\{\.\.\.spot,[^}]*parked:true[^}]*depotKey:key/);
});
