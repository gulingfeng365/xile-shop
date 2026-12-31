import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {overlaps,contains,streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetRow} from '../site/city2d-grid.js';
import {layout,onRoad} from '../site/city2d-streets.js';
import {flows} from '../site/city2d-traffic.js';

// Existing signed YX district records from #1705, not invented lane geometry.
// Verify against the retained procedural original at both real northern and
// southern map seams. The signed district contains these exact block records.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const ground=streetGround(area,native),tiles=new Map();
const at=(x,y)=>{
 const i=Math.floor(x/840),j=streetRow(y),key=i+','+j;
 if(!tiles.has(key)){const q=ground.lookup(i,j);tiles.set(key,q.changed?measuredTile(ground,area,i,j):q.tile);}
 return tiles.get(key);
};
const world={at},tiled=(i,j)=>at(streetX(i),streetY(j));
const run=(i,j,t,d,w=world)=>[tiled(i,j),tiled(i,j+1)].flatMap(tile=>flows(tile,t,null,null,w)).filter(v=>v.axis===1&&v.d===d);
const cases=[
  {i:9407,j:11564,d:1,t:7350,id:'v9407/11563/1'},
  {i:9405,j:11557,d:-1,t:350,id:'v9405/11557/-1'},
  {i:9407,j:11564,d:1,t:-8650,id:'v9407/11567/1'},
  {i:9405,j:11557,d:-1,t:-7650,id:'v9405/11555/-1'}
];
for(const {i,j,d,t,id} of cases)test('actual signed mixed-map '+id+' at phase '+t+' has exactly one continuous same-centre slot',()=>{
 const a=tiled(i,j),b=tiled(i,j+1);
 assert.notEqual(!!a.rebuild,!!b.rebuild);
 assert.notEqual(layout(a).signal,layout(b).signal);
 let before=null,count=0,changed=false;
 for(let now=t-300;now<=t+500;now+=50){
  const poses=run(i,j,now,d).filter(v=>v.route===id);
  assert.equal(poses.length,1,'same official route emitted twice or lost at the road seam, phase '+now);
  const v=poses[0],tile=at(v.x,v.y);
  assert.ok(onRoad(tile,v.x,v.y),'actual lawful lane');
  if(before){
   assert.ok((v.y-before.y)*d>=-.001,'nominal car must never move backward');
   assert.ok(Math.abs(v.y-before.y)<=30,'continuous signed cycle, not a phase jump');
   changed ||= streetRow(v.y)!==streetRow(before.y);
  }
  before=v;count++;
 }
 assert.ok(changed&&count===17,'actual route crossed the map boundary');
});
test('missing or wrong live centre is not replaced with a fabricated legacy signal',()=>{
 const i=9407,j=11564,d=1,t=7350;
 // The centre of this civil route slot lies in the measured north tile.
 // At this instant the receiving native tile must not invent a second
 // signal-controlled copy if the current map no longer has that centre.
 const stale=at(streetX(i),streetY(j+1));
 const nativeOnly={at:()=>stale};
 const q=flows(stale,t,null,null,nativeOnly);
 assert.equal(q.some(v=>v.route==='v9407/11563/1'),false);
 const q2=flows(stale,t,null,null,{at:()=>null});
 assert.equal(q2.some(v=>v.route==='v9407/11563/1'),false);
});
test('retained original four-lane pair and horizontal traffic preserve the existing signal/sampler',()=>{
 const a=tiled(9404,11561),b=tiled(9404,11562);
 assert.equal(a.fourLane,true);assert.equal(b.fourLane,true);
 assert.equal(a.rebuild,undefined);assert.equal(b.rebuild,undefined);
 const nativeView={at:(x,y)=>native.at(x,y)};
 for(const tile of [a,b])for(let t=-4000;t<=8000;t+=200){
  const old=flows(tile,t,null,null),next=flows(tile,t,null,null,nativeView);
  assert.deepEqual(next,old,'native-to-native same phases and ordinary four-lane roads');
 }
 const measured=tiled(9407,11564);
 for(let t=-8000;t<=16000;t+=200)
  assert.deepEqual(flows(measured,t).filter(v=>v.axis===0),flows(measured,t,null,null,world).filter(v=>v.axis===0));
});
