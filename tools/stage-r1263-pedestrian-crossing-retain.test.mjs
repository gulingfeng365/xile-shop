// Pure source contract: immutable R1263 packed modules, no game/server/browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {stageR1263CrossingRetain,oldWait,newWait,trafficWaitHelper,oldCaller,newCaller,oldProgress,newProgress,originalEntrySHA,originalTrafficSHA} from './stage-r1263-pedestrian-crossing-retain.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const entry=readFileSync(process.argv[2],'utf8');
assert.equal(sha(entry),originalEntrySHA);
const unpack=name=>gunzipSync(Buffer.from(entry.match(new RegExp('"'+name.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"'))[1],'base64')).toString('utf8');
const guide=unpack('/city2d-rebuild-guide.js'),city=unpack('/city2d.js'),traffic=unpack('/city2d-traffic.js'),vehicles=unpack('/city2d-vehicles.js');
assert.equal(sha(traffic),originalTrafficSHA);
const out=stageR1263CrossingRetain(guide,city);
assert.equal(out.guide.replace(newWait,oldWait).replace('  return {follow,wait,priority,progress};','  return {follow,wait,priority};'),guide);
assert.equal(out.city.replace(trafficWaitHelper,'').replace(newCaller,oldCaller).replace(newProgress,oldProgress),city);
assert.throws(()=>stageR1263CrossingRetain(guide+' ',city));
assert.throws(()=>stageR1263CrossingRetain(guide,city+' '));
assert.throws(()=>stageR1263CrossingRetain(out.guide,out.city));
const guard=s=>{
 const a=s.indexOf('function createCrossingGuard(){'),b=s.indexOf('export function finderDoor',a);
 assert(a>=0&&b>a);return Function(s.slice(a,b)+';return createCrossingGuard();')();
};
const old=guard(guide),fixed=guard(out.guide),oldRoute=old.follow([[0,0],[10,0],[20,0]]);
assert.equal(old.wait(oldRoute,0,0,0,()=>{}),true);
assert.equal(old.wait(oldRoute,0,0,30000,()=>{}),false);
let route=fixed.follow([[0,0],[10,0],[20,0]]),notices=[],tell=s=>notices.push(s);
const wait=(t,kind='bounded',x=0,y=0)=>fixed.wait(route,x,y,t,tell,kind);
assert(wait(0,'dynamic'));assert(wait(29999,'dynamic'));assert(wait(30000,'dynamic'));assert(wait(600000,'dynamic'));
assert.equal(notices.length,2);assert.match(notices[1],/已保留步行路线/);
assert.deepEqual(route,[[10,0],[20,0]]);
// A newly persistent or unclassified obstruction gets its own finite budget.
assert(wait(600001,'bounded'));assert(wait(630000,'bounded'));assert.equal(wait(630001,'bounded'),false);
assert.equal(notices.length,3);assert.match(notices[2],/重新导航/);
// Genuine successful movement clears both per-kind clocks, even if returning
// to this coordinate later in the same path. Stale route progress does not.
fixed.progress([...route]);assert.equal(wait(630002,'bounded'),false);
fixed.progress(route);assert(wait(630003,'bounded'));assert(wait(660002,'bounded'));assert.equal(wait(660003,'bounded'),false);
// Bounded time does not disappear if the observed obstruction switches kind.
route=fixed.follow([[0,0],[10,0]]);
assert(wait(0));assert(wait(10000,'dynamic'));assert(wait(60000,'dynamic'));
assert(wait(60001));assert(wait(80000));assert.equal(wait(80001),false);
// Unclassified old caller remains finite, plus a backwards clock/position reset.
route=fixed.follow([[0,0],[10,0]]);
assert.equal(fixed.wait(route,0,0,0,tell),true);
assert.equal(fixed.wait(route,0,0,30000,tell),false);
assert(wait(30001,'unknown',1,0));assert(wait(29999,'unknown',1,0));assert.equal(wait(59999,'unknown',1,0),false);
assert.equal(fixed.wait([],1,0,60000,tell,'dynamic'),false);
assert.equal(fixed.wait([...route],1,0,60000,tell,'dynamic'),false);
const stale=route;route=fixed.follow([[1,0],[2,0]]);
assert.equal(fixed.wait(stale,1,0,60000,tell,'dynamic'),false);assert(wait(60000,'dynamic',1,0));route.shift();assert.equal(wait(60001,'dynamic',1,0),false);
// Extract the actual immutable physical foot sweep, including exact SAT helpers.
const a=traffic.indexOf('const footHalf='),b=traffic.indexOf('function rotatingPose',a);
assert(a>=0&&b>a);
const sweep=Function(traffic.slice(a,b).replaceAll('export function ','function ')+';return pedestrianVehicleBlocked;')();
const classify=Function(trafficWaitHelper+';return crossingTrafficWaitKind;')();
const car={kind:'car',level:'surface',x:10.5,y:0,c:1,s:0,halfLength:2,halfWidth:2,parked:false,selfParked:false};
const bus={...car,kind:'bus'},tram={kind:'tram',level:'surface',x:10.5,y:0,c:1,s:0,halfLength:2,halfWidth:2};
const parked={...car,parked:true},selfParked={...car,selfParked:true},unknown={...car,kind:'two-wheel'},uncertain={...car,parked:undefined},away={...parked,x:100},underpass={...unknown,level:'underpass'};
assert(sweep([car],0,0,2,0));assert(sweep([parked],0,0,2,0));assert(sweep([unknown],0,0,2,0));assert(!sweep([away],0,0,2,0));assert(!sweep([underpass],0,0,2,0));
const cases=[
 [[car],'dynamic'],[[bus],'dynamic'],[[tram],'dynamic'],[[{...car,stopped:true}],'dynamic'],
 [[car,bus,tram],'dynamic'],[[car,away,underpass],'dynamic'],
 [[parked],'bounded'],[[selfParked],'bounded'],[[unknown],'bounded'],[[uncertain],'bounded'],
 [[car,parked],'bounded'],[[car,selfParked],'bounded'],[[car,unknown],'bounded'],
 [[tram,{...tram,parked:true}],'bounded'],[[{...tram,parked:'unknown'}],'bounded'],
 [[away],'bounded'],[[underpass],'bounded'],[[],'bounded']
];
for(const [bodies,want]of cases)assert.equal(classify(bodies,0,0,2,0,sweep,()=>true),want);
assert.equal(classify([car],0,0,2,0,sweep,()=>false),'bounded');
const points=[];
assert.equal(classify([car],0,0,5,0,sweep,(x,y)=>(points.push([x,y]),true)),'dynamic');
assert.deepEqual(points,[[5/3,0],[10/3,0],[5,0]]);
assert.equal(classify([car],0,0,5,0,sweep,x=>x<3),'bounded');
// Actual original constructors/parking markers and actual caller gates.
assert(city.includes("kind:v.bus?'bus':'car',route:v.route,parked:!!(v.parked||v.selfParked),selfParked:!!v.selfParked"));
assert(city.includes("parked:true,selfParked:true"));assert(vehicles.includes("kind:'tram',level:'surface'"));
assert(out.city.includes("const waitKind=waiting&&!yielding&&!detour?"));
assert(out.city.includes("crossingTrafficWaitKind(roadBodies,x,y,u,v,pedestrianVehicleBlocked,walkable):'bounded'"));
assert(out.city.includes("if(!yielding&&!detour)stepAroundParkedCar(i,j,d,u,v);"));
assert(out.city.includes("if(waypoint?.mode==='步行'&&transitGuide?.obstruct(path,"));
assert(out.city.includes("stop();tell(timedOut?'等车超时，步行已停止。车辆通过后请重新导航。':'这里走不通，请换个方向。')"));
assert(out.city.includes("function stop(){if(ruralTerrain){ruralTerrain.cancelRoute();ruralPendingRoute++}path=[];nav='';refresh()}"));
assert(out.city.includes("if(guided)rebuilt.crossing.progress?.(path);"));
const section=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
assert.equal(section(out.city,'function steerPlannedFoot(a,b){','let walkingMarch=0;'),section(city,'function steerPlannedFoot(a,b){','let walkingMarch=0;'));
assert.equal(section(out.city,'function yieldAtZebra','const curbWaits='),section(city,'function yieldAtZebra','const curbWaits='));
assert.equal(section(out.city,'function stepAroundParkedCar','// Classify only the existing physical sweep'),section(city,'function stepAroundParkedCar','function steerPlannedFoot(a,b){'));
assert.equal(section(out.guide,'  function priority(','  return {follow,wait,priority,progress};'),section(guide,'  function priority(','  return {follow,wait,priority};'));
assert.equal(out.city.includes("if(path.length)stop();"),true);
// Compatibility during a mixed document/module-generation fetch: execute the
// actual original/new caller expressions and optional progress statement,
// against the actual original/new extracted guard objects (not the game).
const invocation=(source)=>{const line=source.split('\n').find(s=>s.includes('if(waiting&&rebuilt.crossing.wait('));assert(line);const expr=line.trim().slice(3,-2);return Function('rebuilt','path','x','y','performance','tellCrossingWait','waiting','waitKind','return '+expr);};
const oldInvoke=invocation(oldCaller),newInvoke=invocation(newCaller),oldCompat=guard(guide),newCompat=guard(out.guide);
let mixedRoute=newCompat.follow([[0,0],[10,0]]);
assert.equal(oldInvoke({crossing:newCompat},mixedRoute,0,0,{now:()=>0},()=>{},true,'dynamic'),true);
assert.equal(oldInvoke({crossing:newCompat},mixedRoute,0,0,{now:()=>30000},()=>{},true,'dynamic'),false);
mixedRoute=oldCompat.follow([[0,0],[10,0]]);
assert.equal(newInvoke({crossing:oldCompat},mixedRoute,0,0,{now:()=>0},()=>{},true,'dynamic'),true);
assert.equal(newInvoke({crossing:oldCompat},mixedRoute,0,0,{now:()=>30000},()=>{},true,'dynamic'),false);
const optionalProgress=newProgress.split('\n').find(s=>s.includes('rebuilt.crossing.progress?.(path)'));
assert(optionalProgress);const callProgress=Function('guided','rebuilt','path',optionalProgress);
assert.doesNotThrow(()=>callProgress(true,{crossing:oldCompat},mixedRoute));
mixedRoute=newCompat.follow([[0,0],[10,0]]);
assert.equal(newInvoke({crossing:newCompat},mixedRoute,0,0,{now:()=>0},()=>{},true,'bounded'),true);
assert.equal(newInvoke({crossing:newCompat},mixedRoute,0,0,{now:()=>30000},()=>{},true,'bounded'),false);
callProgress(true,{crossing:newCompat},mixedRoute);
assert.equal(newInvoke({crossing:newCompat},mixedRoute,0,0,{now:()=>30001},()=>{},true,'bounded'),true);
console.log(JSON.stringify({...out,guide:undefined,city:undefined,sourceContract:'PASS',oldTimeoutMs:30000,dynamicRetainedAtMs:600000,finiteMixedAndParked:true,perKindCumulativeTimers:true,actualSweepCases:cases.length+3,progressManualAndPathIdentity:true,mixedOldNewCallerGuideFiniteFallback:true,optionalProgressMixedGeneration:true,physicalPriorityDetourUnchanged:true}));
