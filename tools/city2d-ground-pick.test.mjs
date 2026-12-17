import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {destinationAccess} from '../site/city2d-destination-search.js';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
test('native map handler can bypass roof interception on actual walkable terrain; blocked exact picks cannot snap elsewhere',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const origin=[7895301,8349728];
 assert.ok(world.at(...origin));
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 assert.equal(walkable(...origin),true);
 let blocked;
 for(let x=origin[0]-96;x<=origin[0]+96&&!blocked;x+=2)
  for(let y=origin[1]-96;y<=origin[1]+96&&!blocked;y+=2)
   if(!walkable(x,y)&&destinationAccess([x,y],walkable,{approximate:true}))blocked=[x,y];
 assert.ok(blocked,'real blocked terrain beside a valid nearby point');
 const entrance=[origin[0]+17,origin[1]];
 assert.equal(walkable(...entrance),true);
 const ctx=vm.createContext({walkable,destinationAccess,column,row,world,
  canPlanAtFeet:()=>true,street:{roof:[...entrance,'喜乐城货运站']},
  cam:{sx:0,sy:0,scale:1},faces:[],i:0,j:0,picks:[],notices:[],roofChecks:0});
 vm.runInContext(`let pickingDestination=false,a,b;
  const tell=t=>notices.push(t);
  const hitFace=()=>{roofChecks++;return 'roof'};
  const openDestinationFinder=o=>picks.push(o);
  ${source.slice(source.indexOf('function resolveMapAccess('),source.indexOf('function openCivicRoute('))}
  function tap(point,mode){
   [a,b]=point;pickingDestination=mode;
   ${source.slice(source.indexOf('  if(pickingDestination){'),source.indexOf('  if(armory.aiming())'))}
  }`,ctx);
 ctx.origin=origin;ctx.blocked=blocked;
 vm.runInContext("tap(origin,'ground')",ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.picks[0].selected.point)),origin);
 assert.equal(ctx.picks[0].selected.id,'map-ground');
 assert.equal(ctx.picks[0].selected.approximate,false);
 assert.equal(ctx.roofChecks,0);
 vm.runInContext("tap(blocked,'ground')",ctx);
 assert.equal(ctx.picks.length,1);assert.equal(vm.runInContext('pickingDestination',ctx),'ground');
 assert.match(ctx.notices.at(-1),/不能步行.*不会自动移到附近/);
 ctx.walkable=()=>false;assert.equal(ctx.picks[0].resolve(),null,'same exact point is verified again at confirmation');
 ctx.walkable=walkable;
 vm.runInContext("tap(origin,'places')",ctx);
 assert.equal(ctx.roofChecks,1);assert.equal(ctx.picks[1].selected.id,'roof');
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.picks[1].selected.point)),entrance);
});
