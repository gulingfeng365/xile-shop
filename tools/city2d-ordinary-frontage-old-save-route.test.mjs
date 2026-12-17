import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {findFootPath,nextFootSegment,roadsideWalkingPath,outwardFootSegment,nextProvenWalkingChunk}=await import('../site/city2d-journey-guide.js');
const {pedestrianRoadPlace,surveyedCurbExit}=await import('../site/city2d-streets.js');
const {silverRightBusSurvey}=await import('../site/city2d-physical-bus.js');
const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const {metresFor}=await import('../site/city2d-grid.js');
const {preferOldWestShopDetour}=await import('../site/city2d-building-frontage.js');

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const fromSource=source.indexOf('function startFootSegment('),toSource=source.indexOf('\nfunction ',fromSource+1);
const routeBody=source.slice(fromSource,toSource);
const nearExpression=source.match(/^const near=(.*);$/m)[1];
const nearAt=(tile,[x,y])=>Function('local','pois','x','y','return ('+nearExpression+')()')(()=>tile.stops,()=>tile.stops,x,y);
const world=expand(region(simulate(0)),0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const silverRightSurvey=silverRightBusSurvey();
// Use the shipped startFootSegment function with only its DOM callbacks and
// moving-traffic scene bound to a deterministic no-vehicle test fixture.
const createRoutingHarness=(preferDetour,tell)=>Function('world','walkable','pedestrianVehicleBlocked','roadsideWalkingPath','outwardFootSegment',
 'nextFootSegment','nextProvenWalkingChunk','surveyedCurbExit','pedestrianRoadPlace','silverRightSurvey','findFootPath',
 'preferOldWestShopDetour','tell',
 `let x,y,path,nav,curbEgressPath;
 const watching=false,world63OwnerPlay=true,roadBodies=[],roadWalkers=[];
 const refresh=()=>{};
 const route=(u,v,options)=>findFootPath([x,y],[u,v],{width:world.w,...options});
 ${routeBody}
 return (from,target)=>{[x,y]=from;return startFootSegment(target)};`
)(world,walkable,pedestrianVehicleBlocked,roadsideWalkingPath,outwardFootSegment,nextFootSegment,
 nextProvenWalkingChunk,surveyedCurbExit,pedestrianRoadPlace,silverRightSurvey,findFootPath,preferDetour,tell);
const router=createRoutingHarness(preferOldWestShopDetour,()=>{});

const cases=[
 ['road-1096601895',[8403990,9476440],[8404141,9476348]],
 ['road-277338719',[4844915,2396840],[4844759,2396748]],
 ['road-890730573',[8932356.5,7697160],[8932356.5,7696842]]
];

test('normal official walking route reaches the new interaction from each unmoved old exterior save position',()=>{
 const result=[];
 for(const [id,old,expectedDoor] of cases){
  // Enter every sample from cold map-generation state (no navigator or
  // prior route state). The saved world coordinate is an input, not a warp.
  for(let n=0;n<260;n++)world.at((9700+n)*width,originY(11598));
  assert.equal(world.venues.has(id),false);
  const tile=world.at(...old),door=tile.stops[id].slice(0,2);
  assert.deepEqual(door,expectedDoor);
  assert.ok(walkable(...old),'the old save point remains physically valid');
  assert.notEqual(nearAt(tile,old),id);
  assert.equal(silverRightSurvey.relevant(...door),false);
  const target={x:door[0],y:door[1]};
  let at=old,pathDistance=0,roadDistance=0,chunks=0;
  while(Math.hypot(at[0]-door[0],at[1]-door[1])>=16&&chunks++<8){
   const steps=router(at,target);
   assert.ok(steps?.length,id+' nominal player walking planner returned no segment');
   for(const next of steps){
    const [x,y]=at,[u,v]=next,length=Math.hypot(u-x,v-y),n=Math.max(1,Math.ceil(length/2));
    for(let j=1;j<=n;j++){
     const px=x+(u-x)*j/n,py=y+(v-y)*j/n;
     assert.ok(walkable(px,py),id+' sweep intersects an actual obstacle');
     if(roadPlace(px,py)==='road')roadDistance+=length/n
    }
    pathDistance+=length;
    at=next;
   }
  }
  assert.ok(Math.hypot(at[0]-door[0],at[1]-door[1])<16,id);
  assert.equal(nearAt(world.at(...at),at),id);
  assert.equal(world.venues.get(id).plotId+':1',id+':1');
  const roadMetres=+metresFor(roadDistance).toFixed(2);
  assert.equal(roadMetres,0,id);
  if(id==='road-277338719')assert.ok(pathDistance>600,'actual preference uses the verified long detour');
  result.push({id,routeMetres:+metresFor(pathDistance).toFixed(2),roadMetres,chunks})
 }
 console.log(JSON.stringify(result))
});


test('old west approach preference is coordinate-scoped and an unavailable detour is disclosed',()=>{
 const [id,old,door]=cases[1],target={x:door[0],y:door[1]};
 world.at(...old);
 const free={passable:walkable,edgePassable:()=>true};
 assert.equal(preferOldWestShopDetour(world,[old[0]+1,old[1]],target,free),null);
 assert.equal(preferOldWestShopDetour(world,old,{...target,x:door[0]+1},free),null);
 assert.deepEqual(preferOldWestShopDetour(world,old,target,{...free,edgePassable:()=>false}),{path:null});
 const warnings=[],route=createRoutingHarness(()=>({path:null}),value=>warnings.push(value));
 const result=route(old,target);
 assert.ok(result?.length);
 assert.ok(metresFor(result.reduce(([p,len],q)=>[q,len+Math.hypot(q[0]-p[0],q[1]-p[1])],[old,0])[1])<12);
 assert.deepEqual(warnings,['避开车道的绕行暂不可用，当前使用普通步行路线，请留意车辆。']);
 assert.deepEqual(world.at(...old).stops[id].slice(0,2),door)
});
