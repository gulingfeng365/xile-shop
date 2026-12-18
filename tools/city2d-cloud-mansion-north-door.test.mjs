import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const {localFootwaySpan,parkingBays,pedestrianRoadPlace,roadCenter}=await import('../site/city2d-streets.js');
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const ui=read('city2d.js');
const nearExpr=ui.match(/^const near=([\s\S]+?);\nfunction target/m)[1];
const roomExpr=ui.match(/const roomKey=\(\)=>[^;]+;/)[0];
const outsideStmt=ui.match(/\[x,y\]=origin\?\?street\[locationId\];locationId='street';/)[0];
const entryStmt=ui.match(/locationId=lot\.plotId;x=room\.seat\?161:420;y=490;destinations\(\);/)[0];
const id='road-890730573',old=[8932356.5,7697160],gate=[8932356.5,7696842],curb=[8932226.000583362,7696836];
const invokeNear=(tile,[x,y])=>Function('local','pois','x','y','officialHomeBuild', 'indoor', 'return ('+nearExpr+')()')(
 ()=>tile.stops,()=>tile.stops,x,y,null,()=>false);
const map=()=>{
 const registered={};
 const world=expand(region(simulate(0)),0,(tile,add)=>{
  for(const [key,stop] of Object.entries(tile.stops))if(add)registered[key]=stop;else delete registered[key];
 });
 const tile=world.at(...old);
 return {world,tile,registered};
};
test('one ordinary office uses the same north geometry in views, interaction and exit',()=>{
 const {world,tile,registered}=map(),lot=world.venues.get(id);
 assert.deepEqual([lot.address.area.city,tile.key,lot.address.slot],[1,222682643,1]);
 assert.deepEqual(lot.frontage,{side:'north',wall:[636.5,66],apron:[636.5,42],orbitFace:2,eyeFace:0,span:241});
 assert.deepEqual(registered[id].slice(0,2),gate);
 assert.deepEqual(registered[id][4],[8932227,7696866,259,271]);
 assert.equal(invokeNear(tile,old),undefined);
 assert.equal(invokeNear(tile,gate),id);
 assert.equal(invokeNear(tile,[gate[0],gate[1]-30]),undefined);
 assert.ok(read('city2d-art.js').includes("west:Math.PI/2,north:Math.PI"));
 assert.ok(read('city2d-art.js').includes('lot.frontage?{...lot,blind:true}:lot'));
 assert.ok(read('city2d-orbit.js').includes('i===(lot.frontage?.orbitFace??0)'));
 assert.ok(read('city2d-perspective.js').includes('solid.levels,lot.frontage?.eyeFace'));
 const indoor=Function('lot','room','indoor','inStore','destinations',
  'let locationId,x,y,floor=1;'+entryStmt+roomExpr+'return [x,y,roomKey()]')(
   lot,{},()=>true,()=>false,()=>{});
 assert.deepEqual(indoor,[420,490,id+':1']);
 const back=Function('street','locationId','let x,y;const origin=undefined;'+outsideStmt+'return [x,y,locationId]')(registered,id);
 assert.deepEqual(back,[...gate,'street']);
 assert.equal(invokeNear(tile,back),id);
 assert.equal(world.venues.get('road-890730574').frontage,undefined);
});
test('both the existing sidewalk and unchanged old position reach the same north stop',()=>{
 const {world,tile}=map();
 const [u,v]=[curb[0]-tile.x,curb[1]-tile.y],
 span=localFootwaySpan(tile,'vertical',v,Math.sign(u-roadCenter(tile,v)),parkingBays(tile));
 assert.ok(span&&u>=span[0]&&u<=span[1]);
 const passable=(x,y)=>world.at(x,y)&&!blocker('street',x,y,world,true)&&
  !['road','parking'].includes(pedestrianRoadPlace(world.at(x,y),x,y));
 const edgePassable=(x,y,a,b)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-y)/2));
  for(let k=0;k<=n;k++)if(!passable(x+(a-x)*k/n,y+(b-y)*k/n))return false;
  return true;
 };
 for(const from of [curb,old]){
  const steps=findFootPath(from,gate,{width:world.w,cell:6,maxNodes:100000,edgePassable,passable});
  assert.ok(steps.length);
  let at=from;
  for(const next of steps){assert.ok(edgePassable(...at,...next));at=next;}
  assert.ok(edgePassable(...at,...gate));
  assert.equal(invokeNear(world.at(...at),at),id);
 }
});
