import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {streetTrafficPace,metresFor} from '../site/city2d-grid.js';
import {countryClass,onLocalFootway,pedestrianRoadPlace,pedestrianWalkingPenalty,
 surveyedWideShoulder,surveyedZebraExit} from '../site/city2d-streets.js';
import {localMarkedCrossing,roadsideWalkingPath} from '../site/city2d-journey-guide.js';
import {flows,occupiedLanding,pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {driveSurface} from '../site/city2d-drive-ground.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=expand(region(simulate(0)),0,()=>{});
const from=[8095130,8401240],tile=world.at(...from);
const target=Object.freeze({x:8788730,y:8401240,mode:'步行'});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const groundPassable=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=0;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
 return true;
};
const edge=bodies=>(...args)=>groundPassable(...args)&&!pedestrianVehicleBlocked(bodies,...args);
const sweep=bodies=>({groundPassable,edgePassable:edge(bodies)});
const obstruct=d=>({x:from[0],y:from[1]+d,halfLength:15,halfWidth:8,c:1,s:0,level:'surface'});
const traffic=(tile,phase)=>flows(tile,phase/streetTrafficPace).map(roadVehicleFootprint).filter(Boolean);
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);

test('the 28.9 km walk keeps the real target and leaves a widened road before its cross street',()=>{
 assert.equal(tile.key,243052409);
 assert.equal(tile.fourLane,true);
 assert.equal(metresFor(target.x-from[0]),28900);
 const vehicles=traffic(tile,11800);
 assert.ok(pedestrianVehicleBlocked(vehicles,...from,from[0]+280,from[1]));
 for(const d of [80,-80]){
  assert.equal(roadPlace(from[0],from[1]+d),'road');
  assert.equal(onLocalFootway(tile,from[0],from[1]+d),false);
 }
 const {path}=surveyedWideShoulder(tile,from,target,sweep(vehicles));
 assert.deepEqual(path,[[8095130,8401401],[8095339,8401401]]);
 assert.ok(path.every((p,i)=>edge(vehicles)(...(i?path[i-1]:from),...p)));
 assert.equal(surveyedWideShoulder(tile,path[1],target,sweep([])),null);
 // On a two-lane approach the earlier, narrower walking contract remains.
 const narrow={...tile,fourLane:false},place=(u,v)=>pedestrianRoadPlace(narrow,u,v);
 assert.equal(surveyedWideShoulder(narrow,from,target,sweep([])),null);
 const to=[from[0]+280,from[1]];
 assert.deepEqual(roadsideWalkingPath(from,to,{roadPlace:place,edgePassable:edge([])}),
  [[from[0],from[1]+80],[to[0],to[1]+80],to]);
});

test('no unmarked shortcut around a taper, across a blocked edge or over a protected route',()=>{
 const pick=(bodies,t=target)=>surveyedWideShoulder(tile,from,t,sweep(bodies));
 assert.equal(pick([obstruct(60)]).path[0][1],from[1]-161);
 assert.deepEqual(pick([obstruct(60),obstruct(-60)]),{waiting:true,path:null});
 assert.equal(pick([],{...target,exactFootPoint:true}),null);
 assert.equal(pick([],{...target,station:{point:{exactBusPoint:true}}}),null);
 const taper={...tile,streetSection:(axis,u)=>({half:u<120?144:103})};
 assert.equal(surveyedWideShoulder(taper,from,target,sweep([])),null);
 const rail={...tile,footwayRail:[(u,v)=>u<160]};
 assert.equal(surveyedWideShoulder(rail,from,target,sweep([])),null);
 assert.equal(surveyedWideShoulder(tile,[tile.x+420,tile.y+440],target,sweep([])),null);
 assert.equal(surveyedWideShoulder(tile,from,target,{groundPassable:()=>false,edgePassable:()=>true}),null);
});

test('widened approaches on three types of rural streets match the rendered walking surface in both axes',()=>{
 const kinds=new Set();
 let blocks=0,paths=0;
 for(const [y,kind,key,phase] of [[8401240,'access',243052409,11800],
  [8407000,'gravel',243219041,25000],[8412760,'collector',243385673,0]]){
  assert.equal(world.at(from[0],y).key,key);
  for(let i=-17;i<=17;i++)for(let j=-17;j<=17;j++){
   const t=world.at(from[0]+i*840,y+j*720);
   if(!t.rural||!t.fourLane||countryClass(Math.round(t.y/720))!==kind)continue;
   blocks++;kinds.add(kind);
   const bodies=traffic(t,phase);
   const controls=sweep(bodies);
   for(const [u,v,dx,dy] of [[50,440,1,0],[790,440,-1,0],[420,50,0,1],[420,670,0,-1]]){
    const pos=[t.x+u,t.y+v],dest={x:pos[0]+dx*693600,y:pos[1]+dy*693600};
    const result=surveyedWideShoulder(t,pos,dest,controls);
    assert.ok(result,'block '+t.key+' from '+pos);
    if(result.waiting){
     assert.ok(surveyedWideShoulder(t,pos,dest,sweep([]))?.path);
     continue
    }
    const [a,b]=result.path;
    assert.ok(controls.edgePassable(...pos,...a)&&controls.edgePassable(...a,...b));
    for(let n=0;n<=100;n++){
     const x=a[0]+(b[0]-a[0])*n/100,y=a[1]+(b[1]-a[1])*n/100;
     assert.equal(pedestrianRoadPlace(t,x,y),null);
     assert.ok(onLocalFootway(t,x,y));
     assert.equal(driveSurface(t,x,y),'sidewalk');
    }
    paths++;
   }
  }
 }
 assert.equal(kinds.size,3);assert.ok(blocks>=620&&paths>=2400);
 console.log({blocks,paths,waits:4*blocks-paths});
});

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
test('the owner map waits for both lanes to clear without moving the player or losing the destination',
 {skip:!source.includes('surveyedWideShoulder')&&'apply the team3 wiring in an isolated copy'},()=>{
 const js=source.slice(source.indexOf('function startFootSegment(target){'),source.indexOf('function updateBridgeApproach('));
 const state={world,walkable,watching:false,x:from[0],y:from[1],nav:'',path:[],curbEgressPath:null,
  roadBodies:[obstruct(60)],roadWalkers:[obstruct(-60)],waypoint:target,refresh(){},world63OwnerPlay:true,
  silverRightSurvey:{relevant:()=>false},pedestrianVehicleBlocked,occupiedLanding,pedestrianRoadPlace,
  pedestrianWalkingPenalty,surveyedZebraExit,surveyedWideShoulder,localMarkedCrossing,performance,UI_PATH_SLICE_MS:14};
 const start=runInNewContext(js+'\nstartFootSegment',state);
 assert.equal(start(target),null);
 assert.deepEqual(state.path,[]);
 state.roadWalkers=[];
 const points=start(target);
 assert.deepEqual(JSON.parse(JSON.stringify(points)),[[8095130,8401079],[8095339,8401079]]);
 assert.equal(points,state.curbEgressPath);
 assert.deepEqual([state.x,state.y],from);
 assert.equal(state.waypoint,target);
});
