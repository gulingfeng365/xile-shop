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
 const leg=cross.service('ct329/0|1/1/10'),from={x:7842816,y:8345232};
 assert.equal(leg.from,'总统府·西里东行');assert.equal(leg.to,'总统府·西街东行');
 const p=cross.point(stations.get(leg.from));assert.deepEqual(p,{x:7842370,y:8325234});
 const passable=(u,v)=>!state.block?.(u,v)&&!blocker('street',u,v,world,true);
 const scope='a'.repeat(64),trip={state:'verify-approach',scope,leg,longEgress:true};
 const canvas={dataset:{}};const doc={hidden:false},state={scope,rejected:false,live:true,paused:false,sheet:false,footPaused:false,atFeet:true};
 const society={visualReturnScope:()=>state.scope,sessionRejected:()=>state.rejected,live:()=>state.live,roadClockPaused:()=>state.paused};
 const pending=()=>{throw Error('registered crosstown line not found')};
 const matchingBusLine=q=>cross.owns(q.line.route)&&cross.service(q.line.route).from===q.from?cross.service(q.line.route).line:null;
 const transitPlatformPoint=station=>{if(!station)return null;const q=cross.point(station);return passable(q.x,q.y)?q:null};
 const sourceBody=part(source,source.includes('function* verifyRemoteProof')?'// Restored approach searches':source.includes('function scheduleRemoteApproach')?'function scheduleRemoteApproach':'function remoteBusApproach','// Rendering an entire dense block');
 const survey=searchOverride??Function('findFootPath',part(source,'function* surveyBoardingWalk','function* surveyBusWalks')+';return surveyBoardingWalk')(findFootPath);
 const make=Function('world','autoTrip','x','y','document','canvas','society','campusFederalValidation','regionalBus','matchingBusLine','transitPlatformPoint','transportStops','surveyBoardingWalk','walkable','pedestrianRoadPlace','pedestrianWalkingPenalty','walkingSheetOpen','footRoutePaused','canPlanAtFeet','setTimeout',
 sourceBody+`;return {run:()=>remoteBusApproach(autoTrip),stop:()=>{autoTrip=null},move:()=>{x++},replace:()=>{world={...world}},changeRevision:()=>{let r=world.busGroundRevision?.()??0;world.busGroundRevision=()=>r+1},replaceTile:()=>{const base=world.at,old=base(x,y),fresh={...old};world.at=(u,v)=>{const tile=base(u,v);return tile===old?fresh:tile}},trip:()=>autoTrip}`);
 const run=make(world,trip,from.x,from.y,doc,canvas,society,{approachService:pending},{approachService:pending},matchingBusLine,transitPlatformPoint,stations,survey,passable,pedestrianRoadPlace,pedestrianWalkingPenalty,()=>state.sheet,()=>state.footPaused,()=>state.atFeet,timer);
 const validate=proof=>{
  assert.equal(proof.x,p.x);assert.equal(proof.y,p.y);
  assert.deepEqual(proof.walkingProof.points.at(-1),[p.x,p.y]);
  let a=[from.x,from.y];
  for(const q of proof.walkingProof.points){const n=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/3));
   for(let i=1;i<=n;i++)assert.ok(passable(a[0]+(q[0]-a[0])*i/n,a[1]+(q[1]-a[1])*i/n),'swept proof invalid');a=q}
  return proof.walkingProof.distance/24;
 };
 return {run,trip,p,from,validate,state,doc,canvas};
}

test('R511 loses every real long-search job as the nationwide revision advances; no path proof obtained',()=>{
 const tasks=[];const old=fixture(before,{timer:fn=>tasks.push(fn)});
 assert.equal(old.run.run(),'validating');
 for(let n=0;n<8;n++){
  let prev=old.trip.approachSearch;
  assert.equal(tasks.length,1);tasks.shift()();old.run.changeRevision();tasks.shift()();
  assert.equal(old.run.run(),'validating');
  assert.notEqual(old.trip.approachSearch,prev,'R511 should discard same-foot search on unrelated revision');
 }
 assert.equal(old.trip.approachSearch.complete,undefined);
});
test('real route completes with unrelated global revisions every 75ms and slow paints, same legal curb',async()=>{
 const f=fixture(after);const began=performance.now();let frames=0,changes=0,r=f.run.run();
 const rev=setInterval(()=>{changes++;f.run.changeRevision()},75);
 try{
  while(r==='validating'&&performance.now()-began<22000){
   await new Promise(ok=>setTimeout(ok,200));frames++;r=f.run.run()
  }
 }finally{clearInterval(rev)}
 assert.ok(r&&r!=='validating',JSON.stringify(f.canvas.dataset));
 assert.ok(changes>8,changes);assert.equal(f.trip.approachRestarts??0,0);
 const distance=f.validate(r);assert.ok(distance>830&&distance<900,distance);
 assert.equal(f.canvas.dataset.busApproachStage,'consumed');
 console.log({actualMs:Math.round(performance.now()-began),frames,changes,distance,curb:f.p,slices:f.trip.approachSlices});
});
test('completed proof survives unrelated revision before frame; local tile replacement forces revalidation and never stale consumption',()=>{
 const tasks=[],f=fixture(after,{timer:fn=>tasks.push(fn)});
 assert.equal(f.run.run(),'validating');
 for(let i=0;tasks.length&&i<20000;i++)tasks.shift()();
 assert.equal(f.trip.approachSearch.complete,true);assert.ok(f.trip.approachSearch.value);
 const old=f.trip.approachSearch;f.run.changeRevision();f.run.replaceTile();
 assert.equal(f.run.run(),'validating');assert.equal(f.trip.approachSearch,old);assert.equal(old.complete,false);
 assert.equal(old.rechecks,1);
 for(let i=0;tasks.length&&i<20000;i++)tasks.shift()();
 assert.equal(old.complete,true);assert.ok(old.value);
 f.run.changeRevision();const result=f.run.run();assert.ok(result.walkingProof);f.validate(result);
 assert.equal(f.canvas.dataset.busApproachStage,'consumed');
});
test('same exact identity and live clock still required; stale timer cannot move or claim arrival',()=>{
 for(const why of ['scope','auth','scene','hidden','pause','feet','footPause','sheet','route','move','cancel']){
  const tasks=[];let steps=0;
  const f=fixture(after,{timer:fn=>tasks.push(fn),searchOverride:function*(){steps++;yield;steps++;return null}});
  assert.equal(f.run.run(),'validating');assert.equal(f.run.run(),'validating');assert.equal(tasks.length,1);assert.equal(steps,0);
  tasks.shift()();assert.equal(steps,1);assert.equal(tasks.length,1);
  if(why==='scope')f.state.scope='b'.repeat(64);
  if(why==='auth')f.state.rejected=true;
  if(why==='scene')f.run.replace();
  if(why==='hidden')f.doc.hidden=true;
  if(why==='pause')f.state.paused=true;
  if(why==='feet')f.state.atFeet=false;
  if(why==='footPause')f.state.footPaused=true;
  if(why==='sheet')f.state.sheet=true;
  if(why==='route')f.trip.leg={...f.trip.leg};
  if(why==='move')f.run.move();
  if(why==='cancel')f.run.stop();
  tasks.shift()();assert.equal(steps,1,why);assert.equal(tasks.length,0,why);
  assert.equal(f.trip.approachSearch.complete,undefined,why);
 }
});
test('late timer token is invalidated and normal frame performs one safe bounded fallback slice',()=>{
 const tasks=[];let steps=0;
 const f=fixture(after,{timer:fn=>tasks.push(fn),searchOverride:function*(){steps++;yield;steps++;return null}});
 f.run.run();const j=f.trip.approachSearch;assert.equal(tasks.length,1);
 j.scheduledAt=performance.now()-101;
 f.run.run();assert.equal(steps,1);assert.equal(tasks.length,2);
 const stale=tasks.shift();stale();assert.equal(steps,1);
 tasks.shift()();assert.equal(steps,2);assert.equal(j.complete,true);
 assert.equal(f.run.run(),null);
});

test('new actual local obstacle invalidates ready proof, and bounded retry does not return stale walking path',()=>{
 const tasks=[],f=fixture(after,{timer:fn=>tasks.push(fn)});
 f.run.run();for(let i=0;tasks.length&&i<20000;i++)tasks.shift()();
 assert.ok(f.trip.approachSearch.value);
 f.state.block=(u,v)=>Math.hypot(u-f.from.x,v-f.from.y)<10;f.run.replaceTile();
 assert.equal(f.run.run(),'validating');
 for(let i=0;tasks.length&&i<20000;i++)tasks.shift()();
 assert.equal(f.trip.approachSearch.complete,true);assert.ok(!f.trip.approachSearch.value);
 assert.equal(f.run.run(),'validating');assert.equal(f.trip.approachRestarts,1);
 assert.equal(f.run.run(),'validating');
 for(let i=0;tasks.length&&i<20000;i++)tasks.shift()();
 assert.ok(!f.trip.approachSearch.value);
 assert.equal(f.run.run(),null);assert.equal(f.canvas.dataset.busApproachStage,'failed');
});
