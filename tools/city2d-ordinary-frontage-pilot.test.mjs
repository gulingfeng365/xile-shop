import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY,row,column}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {apartment}=await import('../site/city2d-atlas.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const {parkingBays,pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {ordinaryFrontagePilot,entranceFaces}=await import('../site/city2d-building-frontage.js');
const {blockArt}=await import('../site/city2d-art.js');
const {streetscape,camera}=await import('../site/city2d-orbit.js');
const {perspectiveView}=await import('../site/city2d-perspective.js');

const registered=new Map();
const world=expand(region(simulate(0)),0,(tile,add)=>{
 for(const [id,point] of Object.entries(tile.stops)){
  if(add)registered.set(id,point);else registered.delete(id)
 }
});
const samples=[
 [10004,13161,'road-1096601895','east',[8404141,9476348],[8403990,9476440]],
 [5767,3328,'road-277338719','west',[4844759,2396748],[4844915,2396840]],
 [10633,10690,'road-890730573','north',[8932356.5,7696842],[8932356.5,7697160]]
];
const get=(i,j,id)=>{
 const tile=world.at(i*width,originY(j));return [tile,tile.lots.find(l=>l.plotId===id)]
};
const atWorld=(tile,[x,y])=>[tile.x+x,tile.y+y];
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const nearExpression=source.match(/^const near=(.*);$/m)[1];
const nearAt=(tile,[x,y])=>Function('local','pois','x','y','return ('+nearExpression+')()')(()=>tile.stops,()=>tile.stops,x,y);

test('three actual door stops register at the certified foot point and preserve original room, name and neighboring stops',()=>{
 const {i,j,id}=apartment(0),[rental,home]=get(i,j,id);
 assert.equal(home.frontage,undefined);
 assert.deepEqual(rental.stops[id].slice(0,2),[rental.x+home.u,rental.y+home.v+30]);
 assert.match(source,/locationId=lot\.plotId/);
 assert.match(source,/const roomKey=\(\)=>indoor\(\)\?locationId\+':'/);
 assert.ok(/\[x,y\]=(?:origin\?\?)?street\[locationId\]/.test(source),'ordinary exit reuses the registered lot door');
 for(const [i,j,id,direction,foot,old] of samples){
  const [tile,lot]=get(i,j,id);
  assert.equal(lot.frontage.side,direction);
  assert.equal(tile.stops[id],registered.get(id));
  assert.deepEqual(tile.stops[id].slice(0,2),foot);
  assert.equal(tile.stops[id][2],lot.name);
  const moved=tile.stops[id][4];
  assert.deepEqual(moved,[tile.x+lot.u-lot.w/2-9,tile.y+lot.v-lot.footprint,lot.w+18,lot.footprint+7]);
  assert.equal(world.venues.get(id),lot);
  assert.equal(nearAt(tile,foot),id);
  assert.notEqual(nearAt(tile,old),id);
  const {dx,dy}=entranceFaces[direction];
  assert.equal(nearAt(tile,[foot[0]+28*dx,foot[1]+28*dy]),id);
  assert.notEqual(nearAt(tile,[foot[0]+30*dx,foot[1]+30*dy]),id);
  // The normal indoor entry level and stock registry still key on id+':1'.
  assert.equal(world.venues.get(nearAt(tile,foot)).plotId+':1',id+':1');
  assert.deepEqual(registered.get(id).slice(0,2),foot); // same ID is the ordinary exit
  for(const other of tile.lots.filter(l=>l.use&&l!==lot)){
   assert.equal(other.frontage,undefined);
   assert.deepEqual(tile.stops[other.plotId].slice(0,2),[tile.x+other.u,tile.y+other.v+30]);
  }
  assert.ok(tile.stops['stop'+tile.key]);
  assert.equal(ordinaryFrontagePilot[tile.key].id,id)
 }
});

test('physical pathfinder traverses all three real sidewalk-to-door approaches, including the exact end point',()=>{
 for(const [i,j,id,side,foot] of samples){
  const [tile,lot]=get(i,j,id),p=ordinaryFrontagePilot[tile.key];
  const curb=atWorld(tile,p.curb),bays=parkingBays(tile);
  function walk(x,y){
   const u=x-tile.x,v=y-tile.y;
   return world.at(x,y)===tile&&!blocker('street',x,y,world,true)&&!pedestrianRoadPlace(tile,x,y)&&
    !bays.some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<22)
  }
  function edge(x,y,u,v){
   const length=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
   for(let n=0;n<=length;n++)if(!walk(x+(u-x)*n/length,y+(v-y)*n/length))return false;
   return true
  }
  assert.ok(walk(...curb)&&walk(...foot),side);
  const path=findFootPath(curb,foot,{width:world.w,passable:walk,edgePassable:edge,cell:6,maxNodes:7000});
  assert.ok(path.length,side);
  for(let n=1;n<path.length;n++)assert.ok(edge(...path[n-1],...path[n]),side);
  assert.ok(edge(...path.at(-1),...foot),side);
  assert.ok(lot.frontage.curb)
 }
});

test('all three actual opening faces paint in rotated and eye views, with a matching pad and no fake flat south door',()=>{
 const savedDoc=globalThis.document,savedDpr=globalThis.devicePixelRatio;
 const commands=[];
 function canvas(){
  const ctx=new Proxy({},{
   get(target,method){
    if(method in target)return target[method];
    if(String(method).startsWith('create')&&String(method).endsWith('Gradient'))return ()=>({addColorStop(){}});
    if(method==='measureText')return ()=>({width:15});
    return (...args)=>{if(method==='fill'||method==='roundRect'||method==='rotate')commands.push([method,target.fillStyle,...args])}
   }
  });
  return {width:0,height:0,dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:980,height:720})}
 }
 globalThis.document={createElement:canvas,documentElement:{dataset:{nation:'63'}}};
 globalThis.devicePixelRatio=1;
 try{
  for(const [i,j,id,side] of samples){
   const [tile,lot]=get(i,j,id),bare={...tile,lots:[lot],trees:[],stops:{}};
   commands.length=0;blockArt(tile,false,1);
   assert.ok(commands.some(([method,color,x,y])=>method==='roundRect'&&color==='#d8c498'&&x===-28&&y===0),side);
   assert.ok(!commands.some(([method,color,x,y,w,h])=>method==='roundRect'&&
    color==='#503e30'&&x===lot.u-21&&y===lot.v-49&&w===42&&h===50),side);
   const stamps=[];
   const orbit=streetscape({fade:()=>false,treeStamp:canvas,frontStamp:l=>{stamps.push([l.plotId,l.w]);return canvas()}});
   const angle={north:Math.PI,east:Math.PI/2,west:3*Math.PI/2}[side],x=tile.x+lot.u,y=tile.y+lot.v;
   const draw=(a)=>orbit(canvas().getContext(),[bare],camera(a,x,y,980,720,1,490-x,360-y),x,y,false,980,720,[],0);
   draw(angle);assert.deepEqual(stamps,[[id,lot.frontage.span]],side);
   draw(angle+Math.PI);assert.equal(stamps.length,1,side);
   // Isolate the marked building (real geometry) from adjacent door paint.
   const isolated={...world,at:(u,v)=>column(u)===i&&row(v)===j?bare:null};
   const {dx,dy}=entranceFaces[side],wall=atWorld(tile,lot.frontage.wall);
   function eye(out){
    commands.length=0;
    const view=perspectiveView(canvas(),{initial:Math.atan2(-dy*out,-dx*out),figure(){},canSee:()=>true});
    view.frame({x:wall[0]+dx*90*out,y:wall[1]+dy*90*out,room:'street',world:isolated,people:[],props:[],night:false,t:100});
    return commands.filter(([method,color])=>method==='fill'&&color==='#4e443b').length
   }
   assert.equal(eye(1),1,side);assert.equal(eye(-1),0,side)
  }
 }finally{
  if(savedDoc===undefined)delete globalThis.document;else globalThis.document=savedDoc;
  if(savedDpr===undefined)delete globalThis.devicePixelRatio;else globalThis.devicePixelRatio=savedDpr
 }
});


test('the actual owner Worker asset bundle includes the same map frontage module',()=>{
 const source=execFileSync('python3',[fileURLToPath(new URL('./build-city2d-worker.py',import.meta.url)),'--world63-owner-rollout'],
  {encoding:'utf8',maxBuffer:20*1024*1024});
 const assets=JSON.parse(source.match(/^const files = (.+);$/m)[1]);
 const extract=file=>gunzipSync(Buffer.from(assets['/'+file],'base64')).toString('utf8');
 assert.match(extract('city2d-roam.js'),/from '\.\/city2d-building-frontage\.js\?v=/);
 assert.match(extract('city2d-building-frontage.js'),/export function installOrdinaryFrontage/);
 assert.match(extract('city2d-perspective.js'),/lot\.frontage\?\.eyeFace/);
 assert.match(extract('city2d-orbit.js'),/lot\.frontage\?\.orbitFace/);
 assert.match(extract('city2d-art.js'),/frontagePad\(lot\)/)
});
