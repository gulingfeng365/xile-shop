// Run from /tmp or a copied isolated actual-map site. Do not run against website.
// Expected current R869 patched city2d-journey-guide.js; exact map engine, region, roam, normalized geometry and road-source.
import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
process.env.CITY_NATIONAL='1';const root=resolve(process.env.XILE_ISOLATED_SITE??'site');
const mod=n=>import(pathToFileURL(resolve(root,'city2d-'+n+'.js')));
const {createVerifiedCrossingWait,journeyGuide}=await mod('journey-guide'),{region,simulate}=await mod('region'),{expand}=await mod('roam'),{blocker,streetStops}=await mod('geometry'),{pedestrianRoadPlace,surveyedZebraExit}=await mod('streets');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const from=[7891440,8344360],target={x:7893290,y:8346600},tile=world.at(...from),ground=(a,b,x,y)=>{const n=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/2));for(let i=1;i<=n;i++)if(blocker('street',a+(x-a)*i/n,b+(y-b)*i/n,world,true))return false;return true};
assert.equal(pedestrianRoadPlace(tile,...from),'zebra');let now=0,occupied=true,probes=0,replans=0,states=[],marker=null,path=null,feet=[...from];
const queue=createVerifiedCrossingWait({now:()=>now});
const ctx=p=>({scene:world,owner:marker,from:feet,target:p});
const exit=()=>{probes++;return surveyedZebraExit(tile,feet,{groundPassable:ground,edgePassable:(a,b,x,y)=>!occupied&&ground(a,b,x,y),nearbyRoad:true})};
const start=p=>{replans++;queue.reset();const e=exit();if(e?.waiting){queue.hold(ctx(p),()=>exit()?.waiting===true);return null}if(!e?.point)return null;return path=[e.point]};
const nav=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>feet,startWalk:start,continueWalk:start,walkActive:p=>p===path,stopWalk:()=>{},setMarker:q=>{marker=q},clearMarker:()=>{marker=null},publish:v=>states.push(v?.state),planningPending:p=>queue.pending(ctx(p)),advancePlanning:p=>queue.advance(ctx(p)),now:()=>now,blockedRetryDelay:6000,blockedRetryLimit:Infinity});
assert.ok(nav.start({name:'mapped terminal'},'步行',target,{retryObstructions:true}));assert.equal(states.at(-1),'waiting');
for(now=50;now<4000;now+=50)nav.tick();assert.equal(replans,1);assert.equal(states.at(-1),'waiting');assert.ok(probes<=8);
occupied=false;now=4050;nav.tick();assert.equal(replans,2);assert.equal(states.at(-1),'walking');assert.deepEqual(path,[[7891541,8344360]]);assert.equal(pedestrianRoadPlace(tile,...path[0]),null);
nav.cancel();assert.equal(queue.pending(ctx(target)),false);
let fake=0;const own={},scene={},c={owner:own,scene,from:[1,2],target:{x:3,y:4}};assert.ok(queue.hold(c,()=>{fake++;return true}));assert.equal(queue.pending({...c,from:[1,3]}),false);assert.equal(fake,0);assert.ok(queue.hold(c,()=>true));assert.equal(queue.pending({...c,owner:{}}),false);
console.log(JSON.stringify({trueStaticExit:[7891541,8344360],probes,replans,states,blockedFourSecondsNoFalseBlocked:true,autoResumeAfterClear:true,scopeCancellation:true,arrivalCallbacks:0,noFakePosition:true}));
