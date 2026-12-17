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
const router=Function('world','walkable','pedestrianVehicleBlocked','roadsideWalkingPath','outwardFootSegment',
 'nextFootSegment','nextProvenWalkingChunk','surveyedCurbExit','pedestrianRoadPlace','silverRightSurvey','findFootPath',
 `let x,y,path,nav,curbEgressPath;
 const watching=false,world63OwnerPlay=true,roadBodies=[],roadWalkers=[];
 const refresh=()=>{};
 const route=(u,v,options)=>findFootPath([x,y],[u,v],{width:world.w,...options});
 ${routeBody}
 return (from,target)=>{[x,y]=from;return startFootSegment(target)};`
)(world,walkable,pedestrianVehicleBlocked,roadsideWalkingPath,outwardFootSegment,nextFootSegment,
 nextProvenWalkingChunk,surveyedCurbExit,pedestrianRoadPlace,silverRightSurvey,findFootPath);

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
  if(id==='road-277338719'){
   // The ordinary planner already has a soft road cost, not an absolute
   // curb barrier. Keep this measurable so a screenshot cannot be reported
   // as fully sidewalk-only when the migrated start is on another side.
   assert.ok(roadMetres<=1.8);
  }else assert.equal(roadMetres,0);
  result.push({id,routeMetres:+metresFor(pathDistance).toFixed(2),roadMetres,chunks})
 }
 console.log(JSON.stringify(result))
});
