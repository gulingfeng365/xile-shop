import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const [beforeRoot,afterRoot]=process.argv.slice(2);
const importAt=(root,file)=>import(pathToFileURL(root+'/'+file));
const {simulate,region}=await importAt(afterRoot,'city2d-region.js');
const {expand}=await importAt(afterRoot,'city2d-roam.js');
const {blocker}=await importAt(afterRoot,'city2d-geometry.js');
const {pedestrianRoadPlace,pedestrianWalkingPenalty}=await importAt(afterRoot,'city2d-streets.js');
const {findFootPath}=await importAt(afterRoot,'city2d-journey-guide.js');
const {crosstown}=await importAt(afterRoot,'city2d-crosstown.js');
const src=root=>readFileSync(root+'/city2d.js','utf8'),before=src(beforeRoot),after=src(afterRoot);
const part=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function fixture(source,{timer=setTimeout,searchOverride,clockMode='real'}={}){
 const world=expand(region(simulate(0)),0,()=>{});
 const stations=new Map(),cross=crosstown({list:[{city:0,number:1,hub:'总统府站',name:'1路'}]},stations);
 const leg=cross.service('ct329/0|1/1/10'),from={x:7842816,y:8345408};
 assert.equal(leg.from,'总统府·西里东行');assert.equal(leg.to,'总统府·西街东行');
 const p=cross.point(stations.get(leg.from));assert.deepEqual(p,{x:7842370,y:8325234});
 const passable=(u,v)=>!blocker('street',u,v,world,true);
 const scope='a'.repeat(64),trip={state:'verify-approach',scope,leg,longEgress:true};
 const doc={hidden:false},state={scope,rejected:false,live:true,paused:false,sheet:false,footPaused:false,atFeet:true};
 const society={visualReturnScope:()=>state.scope,sessionRejected:()=>state.rejected,live:()=>state.live,roadClockPaused:()=>state.paused};
 const pending=()=>{throw Error('registered crosstown line not found')};
 const matchingBusLine=q=>cross.owns(q.line.route)&&cross.service(q.line.route).from===q.from?cross.service(q.line.route).line:null;
 const transitPlatformPoint=station=>{if(!station)return null;const q=cross.point(station);return passable(q.x,q.y)?q:null};
 const sourceBody=part(source,source.includes('function scheduleRemoteApproach')?'function scheduleRemoteApproach':'function remoteBusApproach','// Rendering an entire dense block');
 const survey=searchOverride??Function('findFootPath',part(source,'function* surveyBoardingWalk','function* surveyBusWalks')+';return surveyBoardingWalk')(findFootPath);
 const make=Function('world','autoTrip','x','y','document','society','campusFederalValidation','regionalBus','matchingBusLine','transitPlatformPoint','transportStops','surveyBoardingWalk','walkable','pedestrianRoadPlace','pedestrianWalkingPenalty','walkingSheetOpen','footRoutePaused','canPlanAtFeet','setTimeout',
 sourceBody+`;return {run:()=>remoteBusApproach(autoTrip),stop:()=>{autoTrip=null},move:()=>{x++},replace:()=>{world={...world}},changeRevision:()=>{world.busGroundRevision=()=>1},trip:()=>autoTrip}`);
 const run=make(world,trip,from.x,from.y,doc,society,{approachService:pending},{approachService:pending},matchingBusLine,transitPlatformPoint,stations,survey,passable,pedestrianRoadPlace,pedestrianWalkingPenalty,()=>state.sheet,()=>state.footPaused,()=>state.atFeet,timer);
 const validate=proof=>{
  assert.equal(proof.x,p.x);assert.equal(proof.y,p.y);
  assert.deepEqual(proof.walkingProof.points.at(-1),[p.x,p.y]);
  let a=[from.x,from.y];
  for(const q of proof.walkingProof.points){const n=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/3));
   for(let i=1;i<=n;i++)assert.ok(passable(a[0]+(q[0]-a[0])*i/n,a[1]+(q[1]-a[1])*i/n),'swept proof invalid');a=q}
  return proof.walkingProof.distance/24;
 };
 return {run,trip,p,from,validate,state,doc};
}
test('reported genuine R509 route requires hundreds of paint-bound slices; candidate timer proves same physical curb',async()=>{
 const prev=fixture(before);let proof,slices=0;
 do{proof=prev.run.run();slices++}while(proof==='validating'&&slices<10000);
 const oldDistance=prev.validate(proof);assert.ok(slices>70,slices);
 const f=fixture(after);const began=performance.now();let frames=0,r=f.run.run();
 assert.equal(r,'validating');assert.equal(f.trip.approachSearch.complete,undefined);
 // Actual timers run between deliberately slow paint callbacks. No fake
 // player movement or timer-triggered arrival: frame alone consumes proof.
 while(r==='validating'&&performance.now()-began<18000){
  await new Promise(ok=>setTimeout(ok,200));frames++;r=f.run.run()
 }
 assert.notEqual(r,'validating');assert.ok(r);
 const elapsed=performance.now()-began,distance=f.validate(r);
 assert.equal(distance,oldDistance);assert.ok(frames<slices/2,JSON.stringify({frames,slices}));
 assert.ok(elapsed<slices*200/2,JSON.stringify({elapsed,slices}));
 assert.equal(f.trip.approachSearch,undefined);
 console.log({oldSlices:slices,oldAt200msFrameMs:slices*200,candidateFrames:frames,candidateActualMs:Math.round(elapsed),metres:distance,curb:f.p});
});
test('exact scheduler halts on auth, scope, scene, hidden, pause, feet, route or ground revision changes',()=>{
 for(const why of ['scope','auth','scene','hidden','pause','feet','footPause','sheet','route','revision','move','cancel']){
  const queue=[];let steps=0;
  const f=fixture(after,{timer:fn=>queue.push(fn),searchOverride:function*(){steps++;yield;steps++;return {points:[],distance:0}}});
  assert.equal(f.run.run(),'validating');assert.equal(f.run.run(),'validating');assert.equal(queue.length,1);assert.equal(steps,0);
  queue.shift()();assert.equal(steps,1);assert.equal(queue.length,1);
  if(why==='scope')f.state.scope='b'.repeat(64);
  if(why==='auth')f.state.rejected=true;
  if(why==='scene')f.run.replace();
  if(why==='hidden')f.doc.hidden=true;
  if(why==='pause')f.state.paused=true;
  if(why==='feet')f.state.atFeet=false;
  if(why==='footPause')f.state.footPaused=true;
  if(why==='sheet')f.state.sheet=true;
  if(why==='route')f.trip.leg={...f.trip.leg};
  if(why==='revision')f.run.changeRevision();
  if(why==='move')f.run.move();
  if(why==='cancel')f.run.stop();
  queue.shift()();assert.equal(steps,1,why);assert.equal(queue.length,0,why);
  assert.equal(f.trip.approachSearch.complete,undefined,why);
 }
});
test('background pause resumes exactly one same live search; scene/ground changes start fresh',()=>{
 for(const reason of ['hidden','clock','scene','ground','route']){
  const tasks=[];let created=0,steps=0;
  const f=fixture(after,{timer:fn=>tasks.push(fn),searchOverride:function*(){created++;steps++;yield;steps++;return {points:[[7842370,8325234]],distance:1}}});
  f.run.run();tasks.shift()();assert.equal(created,1);
  if(reason==='hidden')f.doc.hidden=true;
  if(reason==='clock')f.state.paused=true;
  if(reason==='scene')f.run.replace();
  if(reason==='ground')f.run.changeRevision();
  if(reason==='route')f.trip.leg={...f.trip.leg};
  tasks.shift()();assert.equal(steps,1);
  f.doc.hidden=false;f.state.paused=false;f.run.run();assert.equal(tasks.length,1);
  while(tasks.length)tasks.shift()();
  assert.equal(created,['hidden','clock'].includes(reason)?1:2);
  assert.ok(f.run.run().walkingProof);
 }
});
