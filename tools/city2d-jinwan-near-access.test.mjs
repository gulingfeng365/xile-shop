import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {hitFace,camera,streetscape,streetBearing}=await import('../site/city2d-orbit.js');
const world=expand(region(simulate(0)),0,()=>{});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const i=source.indexOf('const near=()=>')>=0?source.indexOf('const near=()=>'):source.indexOf('function near(){');
const j=source.indexOf('function target(){',i);
const choose=Function('where','world','blocker','pedestrianRoadPlace','options',`
 const [x,y]=where,tile=world.at(x,y);
 const officialHomeBuild=null,room=null,world63OwnerPlay=options.official;
 const indoor=()=>false,local=()=>tile.stops,pois=local;
 const walkable=(u,v)=>!options.blocked&&!blocker('street',u,v,world,true);
 ${source.slice(i,j)}
 return near()
`);
const shop='road-158949941',station='metro-39737485';
const stopFront=[5529621,1373141],officeFront=[5529601,1373144];
const tile=world.at(6582*840+220,originY(1907)+220);
const at39680=[7899160,8355828];
test('at a real safe station approach the quick action distinguishes the earlier listed nearby business',()=>{
 assert.equal(tile.key,39737485);
 assert.equal(tile.avenue.station.name,'锦湾长廊');
 assert.deepEqual(tile.stops[station].slice(0,4),[5529627,1373141,'地铁入口','进入锦湾长廊地铁站']);
 assert.deepEqual(tile.stops[shop].slice(0,4),[5529594,1373144,'锦湾长廊商务广场10号楼','进入锦湾长廊商务广场10号楼']);
 for(let x=stopFront[0];x<=tile.stops[station][0];x++){
  assert.ok(blocker('street',x,stopFront[1],world,true)==null);
  assert.ok(pedestrianRoadPlace(tile,x,stopFront[1])==null);
 }
 const inspect=(point,options={official:true})=>choose(point,world,blocker,pedestrianRoadPlace,options);
 assert.equal(inspect(stopFront),station);
 assert.equal(inspect(officeFront),shop);
 assert.equal(inspect(stopFront,{official:false}),shop);
 assert.equal(inspect(stopFront,{official:true,blocked:true}),shop);
 const road=world.at(...at39680);
 assert.equal(pedestrianRoadPlace(road,...at39680),'road');
 assert.equal(inspect(at39680),'road-966959793');
 assert.match(source,/action\.textContent=path\.length\?'步行中…':k\?pois\(\)\[k\]\[3\]/);
 assert.match(source,/if\(k\.startsWith\('metro-'\)\)\{subway\(world\.at\(x,y\)\);return\}/);
});
test('real orbit polygons demonstrate why a rotated canvas tap is not the same as the safe ground action',()=>{
 const ctx=new Proxy({orbit:0},{get(o,k){return k in o?o[k]:()=>{}}});
 const prior=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const draw=streetscape({treeStamp:()=>({}),frontStamp:()=>({}),trees:[],original:()=>({}),fade:()=>false});
  const [x,y]=stopFront,[u,v]=tile.stops[station];
  function pick(bearing){
   const a=streetBearing(bearing),cam=camera(a,x,y,320,568,1,160-x,284-y);
   const faces=draw(ctx,[tile],cam,x,y,false,320,568,[],0);
   return hitFace(faces,(u-x)*Math.cos(a)-(v-y)*Math.sin(a),
    ((u-x)*Math.sin(a)+(v-y)*Math.cos(a))*cam.pitch);
  }
  assert.equal(pick(0),undefined);
  assert.equal(pick(7),shop);
  // Building-face order remains intact, as does the Finder shortcut: this
  // patch fixes the interaction selected from the actual nearby position.
  assert.match(source,/const face=hitFace\(faces,/);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior}
});
