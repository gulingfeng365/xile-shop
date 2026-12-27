import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,localFootwaySpan} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {findFootPath,roadsideWalkingPath,preferPedestrianPath} from '../site/city2d-journey-guide.js';
import {nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(7842768,8346749);
const place=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);
const passable=(u,v)=>!blocker('street',u,v,world,true);
const clear=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=0;i<=n;i++)if(!passable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
 return true
};
const exposure=(start,points)=>{
 let road=0,zebra=0,a=start;
 for(const b of points){
  const dist=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(dist/3));
  for(let j=0;j<n;j++){
   const at=place(a[0]+(b[0]-a[0])*(j+.5)/n,a[1]+(b[1]-a[1])*(j+.5)/n);
   if(at==='road')road+=dist/n;else if(at==='zebra')zebra+=dist/n
  }
  a=b
 }
 return {road,zebra}
};
test('official map tile of reported route: escape to the actual four-lane footway, not 80-unit offsets still in traffic',()=>{
 assert.equal(tile.key,241469104);
 assert.equal(tile.fourLane,true);
 const from=[tile.x+35,tile.y+440],target=[tile.x+650,tile.y+440];
 const path=roadsideWalkingPath(from,target,{roadPlace:place,edgePassable:clear,keepOnSide:true});
 assert.ok(path?.length>=2);
 assert.ok(path.every((p,i)=>clear(...(i?path[i-1]:from),...p)));
 for(const p of [path[0],path.at(-1)]){
  const u=p[0]-tile.x,v=p[1]-tile.y;
  assert.ok([-1,1].some(s=>{const span=localFootwaySpan(tile,'horizontal',u,s);return span&&v>=span[0]&&v<=span[1]}),'endpoints on rendered pavement');
 }
 assert.equal(place(...path.at(-1)),null);
});
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const survey=runInNewContext(src.slice(src.indexOf('function* surveyBoardingWalk('),src.indexOf('function* surveyBusWalks('))+'\nsurveyBoardingWalk',{findFootPath});
test('official four-lane map connector: cross at visible zebra, not directly across 288 units of traffic',()=>{
 const from={x:tile.x+180,y:tile.y+270},to={x:tile.x+180,y:tile.y+610};
 const iterator=survey(from,to,{width:world.w,passable,roadway:(u,v)=>place(u,v)==='road'?1:place(u,v)==='zebra'?.18:0,sliceMs:20});
 let step;do{step=iterator.next()}while(!step.done);
 assert.ok(step.value);
 assert.deepEqual(Array.from(step.value.points.at(-1)),[to.x,to.y]);
 assert.ok(step.value.points.every((p,i)=>clear(...(i?step.value.points[i-1]:[from.x,from.y]),...p)));
 const risk=exposure([from.x,from.y],step.value.points);
 assert.ok(risk.road<12,JSON.stringify(risk));
 assert.ok(risk.zebra>260,JSON.stringify(risk))
});

test('coarse saved proof prefers marked crossing while retaining exact endpoint and cursor; authored crossings stay untouched',()=>{
 const from=[tile.x+180,tile.y+270],end=[tile.x+180,tile.y+610];
 const proof={points:[end],cursor:0};
 const preferPath=points=>preferPedestrianPath(from,points,{roadPlace:place,edgePassable:clear,plan:p=>findFootPath(from,p,{width:world.w,cell:12,maxNodes:4000,passable,edgePassable:clear,costAt:(x,y)=>60*pedestrianWalkingPenalty(world.at(x,y),x,y)})});
 const path=nextProvenWalkingChunk(proof,from,{edgePassable:clear,passable,preferPath});
 assert.deepEqual(path.at(-1),end);
 const risk=exposure(from,path);
 assert.ok(risk.road<12,JSON.stringify(risk));
 assert.ok(risk.zebra>260,JSON.stringify(risk));
 path.splice(0);
 assert.equal(nextProvenWalkingChunk(proof,end,{edgePassable:clear,passable,preferPath}),null);
 assert.equal(proof.cursor,1);
 const authored=nextProvenWalkingChunk({points:[end]},from,{edgePassable:clear,passable,preserveWaypoints:true,preferPath:()=>{throw new Error('authored crossing changed')}});
 assert.deepEqual(authored,[end]);
});

test('reported presidential palace stall: bounded detour around actual building reaches surveyed south entrance',async()=>{
 const {buildingDoorDetour}=await import('../site/city2d-journey-guide.js');
 const from=[7890334,8343426],t=world.at(...from),stop=t.stops['road-965543380'],end=stop.slice(0,2);
 assert.equal(t.key,241385845);assert.deepEqual(end,[7890300,8343720]);
 assert.equal(clear(...from,...end),false);
 assert.equal(findFootPath(from,end,{width:world.w,cell:10,maxNodes:900,passable,edgePassable:clear,costAt:(u,v)=>place(u,v)==='road'?50:0}).length,0);
 const path=buildingDoorDetour(from,end,stop[4],{roadPlace:place,edgePassable:clear});
 assert.ok(path?.length);assert.deepEqual(path.at(-1),end);
 assert.ok(path.every((p,i)=>clear(...(i?path[i-1]:from),...p)));
 assert.ok(exposure(from,path).road<15);
 assert.equal(buildingDoorDetour(from,end,stop[4],{roadPlace:place,edgePassable:()=>false}),null);
});
