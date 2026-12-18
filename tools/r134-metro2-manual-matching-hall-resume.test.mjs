import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const i=city.indexOf('function updateAutomaticMetro(trip){'),j=city.indexOf('function sampleAutomaticTrip(',i+1);
assert.ok(i>=0&&j>i);
const play=new Function('s','o',(function(){/*
 const document={hidden:false},paused=()=>false,scope='same-scope-fixture';
 const society={visualReturnScope:()=>s.scope,tradeSnapshot:()=>({me:{}})};
 const metro={name:s.name},here=()=>s.room,inMetro=()=>s.room?.startsWith('metro-')??false,indoor=()=>!!s.room;
 const metro2Gate={x:420,y:220,radius:29},journeyHud={hidden:true},journeyStatus={textContent:''};
 const roadBodies=[],pedestrianVehicleBlocked=()=>false;
 const x=7894120,y=8350068,path=s.path,entrance={id:'metro-241573310',x,y,tile:{key:241573310}};
 const metroStreetGate=n=>n==='喜乐市政厅'?entrance:null;
 const transitGuide={cancel:()=>{o.cancel++}},subway=tile=>o.entered.push(tile.key);
 const tell=m=>o.messages.push(m),cancelAutoTrip=()=>o.stopped++;
 const metroIndoorWalk=p=>{o.walk.push(p);return s.walkable};
 const trip={state:'metro-approach',scope,to:'银杏路',from:'喜乐市政厅'};
 KERNEL
 updateAutomaticMetro(trip);
 return trip.state;
 */}).toString().split('/*')[1].split('*/')[0].replace('KERNEL',city.slice(i,j)));
const run=(s={})=>{
 const o={cancel:0,entered:[],walk:[],messages:[],stopped:0};
 return {stage:play({scope:'same-scope-fixture',name:'喜乐市政厅',room:'metro-241573310',path:[],walkable:true,...s},o),...o};
};
test('accept the same surveyed manually entered Metro2 hall after authority returns',()=>{
 const waiting=run({scope:null});assert.equal(waiting.stage,'metro-approach');assert.deepEqual(waiting.walk,[]);
 const ready=run();
 assert.equal(ready.stage,'metro-platform');
 assert.equal(ready.cancel,1);assert.deepEqual(ready.entered,[]);assert.deepEqual(ready.walk,[{x:420,y:220,radius:29,id:'service'}]);
 assert.equal(ready.stopped,0);
 const outdoor=run({room:null});assert.equal(outdoor.stage,'metro-platform');assert.deepEqual(outdoor.entered,[241573310]);
 for(const invalid of [{room:'metro-0'},{name:'银杏路'},{room:'shop'},{path:[[435,435]]}]){
  const r=run(invalid);assert.equal(r.stage,'metro-approach');assert.deepEqual(r.walk,[]);assert.deepEqual(r.entered,[]);
 }
 const changed=run({scope:'another-life'});assert.equal(changed.stopped,1);assert.deepEqual(changed.walk,[]);
 const blocked=run({walkable:false});assert.equal(blocked.stopped,1);
 assert.match(blocked.messages.at(-1),/自行走到站台/);
});
