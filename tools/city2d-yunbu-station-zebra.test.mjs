import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {localFootwaySpan,parkingBays,yunbuEastZebraEnds,pedestrianRoadPlace,streetSurface,
 onRoad,roadCenter,followLane,roadSignalGround,signalPhase}=await import('../site/city2d-streets.js');
const {driveSurface}=await import('../site/city2d-drive-ground.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(10642*width,originY(10690));
const old={...tile,terminal:{...tile.terminal,name:'no matching surveyed station'}};
test('already-painted crossing ends join two genuine footways and are physically sweepable',()=>{
 const patch=yunbuEastZebraEnds(tile);
 assert.deepEqual(patch,{left:342,right:498,y:546,half:12,oldA:352,oldB:488.3});
 const west=localFootwaySpan(tile,'vertical',546,-1),east=localFootwaySpan(tile,'vertical',546,1);
 assert.ok(west[0]<342&&342<west[1]&&east[0]<498&&498<east[1]);
 assert.equal(pedestrianRoadPlace(old,tile.x+350,tile.y+546),'road');
 assert.equal(pedestrianRoadPlace(old,tile.x+491,tile.y+546),'road');
 for(const v of [535,546,557])for(let u=340;u<=500;u+=.5){
  const x=tile.x+u,y=tile.y+v;
  assert.ok(!blocker('street',x,y,world,true));
  assert.ok(!parkingBays(tile).some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<22));
  assert.notEqual(pedestrianRoadPlace(tile,x,y),'road');
 }
});
function fills(tile){
 const hits=[];let shape=[];
 const ctx=new Proxy({}, {get(o,k){
  if(k==='roundRect')return (...args)=>{shape=args};
  if(k==='fill')return ()=>{if(shape.length)hits.push([o.fillStyle,...shape]);shape=[]};
  if(k==='beginPath')return ()=>{shape=[]};
  if(k==='measureText')return ()=>({width:50});
  return o[k]??(()=>{});
 }});
 streetSurface(ctx,tile);
 return hits;
}
test('actual painter shares endpoint extent; altered or obscured thresholds preserve old art and rules',()=>{
 const end=yunbuEastZebraEnds(tile),right=end.oldB-.2,marks=fills(tile);
 for(const [x,w] of [[end.left,end.oldA-end.left+.2],[right,end.right-end.oldB+.2]]){
  assert.ok(marks.some(m=>m[1]===x&&m[2]===end.y-end.half&&Math.abs(m[3]-w)<1e-8&&m[4]===end.half*2));
 }
 assert.equal(yunbuEastZebraEnds({...tile,boxes:[...tile.boxes,[487,540,10,13]]}),null);
 for(const future of [old,{...tile,boxes:[...tile.boxes,[487,540,10,13]]},world.at(10641*width,originY(10690))]){
  assert.ok(!fills(future).some(m=>m[1]===end.left&&m[2]===end.y-end.half));
 }
 assert.equal(pedestrianRoadPlace(tile,tile.x+350,tile.y+334),'road');
});
test('existing road geometry, driving surface, lanes, and signal schedule are identical',()=>{
 assert.deepEqual(roadSignalGround(tile),roadSignalGround(old));
 for(let v=331;v<=560;v+=8)for(let u=325;u<516;u+=7){
  const x=tile.x+u,y=tile.y+v;
  assert.equal(onRoad(tile,x,y),onRoad(old,x,y));
  assert.deepEqual(driveSurface(tile,x,y),driveSurface(old,x,y));
  assert.equal(roadCenter(tile,v),roadCenter(old,v));
  assert.deepEqual(followLane(tile,u,v,0,1),followLane(old,u,v,0,1));
 }
 assert.deepEqual([0,2000,3000,7000].map(signalPhase),[[2,0],[1,0],[0,2],[0,1]]);
});
