import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const {metresFor}=await import('../site/city2d-grid.js');
const {yunbuEastVerticalZebraEnds,pedestrianRoadPlace,streetSurface,localFootwaySpan,parkingBays,
 roadSignalGround,signalPhase,onRoad,followLane}=await import('../site/city2d-streets.js');
const {driveSurface}=await import('../site/city2d-drive-ground.js');
const world=expand(region(simulate(0)),0,()=>{}),q=world.at(10642*width,originY(10690));
const base={...q,terminal:{...q.terminal,name:'not a matching terminal'}};
const pt=(u,v)=>[q.x+u,q.y+v],place=(u,v,t=q)=>pedestrianRoadPlace(t,...pt(u,v));
const empty=(x,y)=>!blocker('street',x,y,world,true)&&!parkingBays(q).some(p=>Math.abs(p.x-(x-q.x))<p.length/2+24&&Math.abs(p.y-(y-q.y))<22);
function swept(fn){return (x,y,u,v)=>{
 for(let i=0,n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)*2));i<=n;i++){
  const f=i/n;if(!fn(x+(u-x)*f,y+(v-y)*f))return false;
 }return true;
}}
function pathAt(tile,A,B){
 const safe=(x,y)=>world.at(x,y)===q&&empty(x,y)&&pedestrianRoadPlace(tile,x,y)!=='road';
 const edge=swept(safe),p=findFootPath(A,B,{width:world.w,cell:6,maxNodes:18000,passable:safe,edgePassable:edge});
 if(!p.length)return null;
 let last=A,dist=0;
 for(const next of [...p,B]){assert.ok(edge(...last,...next));dist+=Math.hypot(next[0]-last[0],next[1]-last[1]);last=next;}
 return +metresFor(dist).toFixed(2);
}
test('one existing vertical stripe connects the actual station exit to the next genuine footway',()=>{
 assert.deepEqual(yunbuEastVerticalZebraEnds(q),{left:514,right:522,north:361,south:520,oldN:372,oldS:507.8});
 const exit=q.stops['metro-'+q.key].slice(0,2),side=pt(500,546);
 assert.deepEqual(exit,pt(630,360));
 assert.equal(pathAt(base,exit,side),null);
 const connect=pathAt(q,exit,side);assert.ok(connect&&connect<15);
 for(const u of [514,518,522]){
  assert.ok(swept(empty)(...pt(u,361),...pt(u,520)));
  for(let v=361;v<=520;v+=.5)assert.equal(place(u,v),'zebra');
 }
 assert.equal(blocker('street',...pt(526,520),world,true),'stone');
 assert.equal(place(526,510),'road');
 assert.equal(place(350,334),'road');assert.equal(place(350,546),'road','the separate south proposal is not included');
 console.log({exitToNextFootwayMetres:connect,northWay:localFootwaySpan(q,'horizontal',518,-1),southWay:localFootwaySpan(q,'horizontal',518,1)});
});
function canvasMarks(tile){
 const hits=[];let shape=[];
 const ctx=new Proxy({}, {get(o,k){
  if(k==='roundRect')return (...args)=>{shape=args};
  if(k==='fill')return ()=>{if(shape.length)hits.push([o.fillStyle,...shape]);shape=[]};
  if(k==='beginPath')return ()=>{shape=[]};
  if(k==='measureText')return ()=>({width:50});
  return o[k]??(()=>{});
 }});
 streetSurface(ctx,tile);return hits;
}
test('Canvas emits both short tips; changed or occluded crossing falls back to the existing marks',()=>{
 const westOnly=canvasMarks(q),fallback={...q,boxes:[...q.boxes,[518,515,4,5]]};
 const upper=m=>m[1]===514&&m[2]===361&&m[3]===8&&Math.abs(m[4]-11.2)<.0001;
 const lower=m=>m[1]===514&&Math.abs(m[2]-507.6)<.0001&&m[3]===8&&Math.abs(m[4]-12.4)<.0001;
 assert.ok(westOnly.some(upper)&&westOnly.some(lower));
 assert.equal(yunbuEastVerticalZebraEnds(fallback),null);
 assert.equal(place(518,510,fallback),'road');
 for(const tile of [base,fallback,world.at(10641*width,originY(10690))]){const p=canvasMarks(tile);assert.ok(!p.some(upper)&&!p.some(lower))}
});
test('traffic lanes and signal geometry still follow the same public road',()=>{
 assert.deepEqual(roadSignalGround(base),roadSignalGround(q));
 assert.deepEqual([0,2000,3000,7000].map(signalPhase),[[2,0],[1,0],[0,2],[0,1]]);
 for(let u=508;u<540;u+=2)for(let v=345;v<548;v+=4){
  assert.equal(onRoad(q,...pt(u,v)),onRoad(base,...pt(u,v)));
  assert.deepEqual(driveSurface(q,...pt(u,v)),driveSurface(base,...pt(u,v)));
  assert.deepEqual(followLane(q,u,v,1,0),followLane(base,u,v,1,0));
 }
});
