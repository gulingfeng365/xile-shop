import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {readWorld63LakeSafetyFooting} from './world63-lake-exposure-candidate.mjs';
import {createWorld63SwimPracticeSessions,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';
import {serveWorld63SwimPractice} from './world63-swim-practice-server.mjs';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';
import {isolatedLakeSwimEvidence,isolatedLakeSwimEvidencePolicy} from './world63-lake-swim-evidence-preview.mjs';

const world=expand(region(simulate(12)),12,()=>{});
const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
const bank=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
 const x=mid[0]+dx*(rx+13),y=mid[1]+dy*(ry+13);
 return world.at(x,y)===tile&&!lakeFooting(tile,x,y)&&!blocker('street',x,y,world,true)&&
  Array.from({length:20},(_,i)=>i).every(i=>!blocker('street',x-i*dx,y-i*dy,world,true,true));
});
assert.ok(bank,'use a verified dry entry onto this exact lake');
const [direction,dx,dy]=bank,dry=[mid[0]+dx*(rx+13),mid[1]+dy*(ry+13)];
const roleA={uid:'practice-account-A',cid:'practice-CID-A',generation:1},roleB={uid:'practice-account-B',cid:'practice-CID-B',generation:1};
const next={...roleA,generation:2},fakeEpoch={worldEpoch:'practice-epoch-A',epochWorldMs:1000};
const gestures=['start','right','up','right','right','down','down','right','up'];

async function curriculum({html,path}){
 const ledger=openWorld63SwimPracticeSqlite(path?{path}:{});
 const sessions=createWorld63SwimPracticeSessions(isolatedSwimPracticePolicy,{ledger});
 const local=await serveWorld63SwimPractice(html,{sessions}),origin=new URL(local.url).origin;
 const token=sessions.open('A'),cookie='practice_role='+token;
 try{
  let progress;
  for(const action of gestures){
   const res=await fetch(local.url+'/action',{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({action})});
   assert.equal(res.status,200);progress=(await res.json()).state;
  }
  assert.equal(progress.receiptCount,1);assert.equal(progress.receipt.outcome,'passed');
  const view=await (await fetch(local.url+'/scene-condition',{headers:{cookie}})).json();
  assert.equal(view.me.sceneCondition.swimTrained,true);
  assert.equal(view.me.sceneCondition.health.value,74);assert.equal(view.me.sceneCondition.health.max,100);
  assert.equal(view.me.sceneCondition.shield.value,19);assert.equal(view.me.sceneCondition.shield.max,30);
  return path?{path}:{image:ledger.image()};
 }finally{await local.close();ledger.close()}
}

async function movement(mobility,role,label,{processedWorldMs=2500}={}){
 const owner={};
 const initial={...role,...fakeEpoch,sessionBinding:'practice-session:'+label,topologyVersion:'isolation-topology-226868a',
  version:3,processedWorldMs,blockerRevision:1,
  clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
 let head={...initial},replay=null;
 const savedCuts=new Map();
 const realProducer=mobility.isolatedLakeMotionProducer({policy:mobility.isolatedLakeProducerPolicy,owner,
  streamId:'practice-stream:'+label,officialWorld:world,readHead:async()=>({...head,initialFoot:{
   ...initial,committed:true,commitId:'dry:'+label,room:'street',mode:'foot',x:dry[0],y:dry[1]}}),
  captureBlockers:async(h,coverage)=>({...h,owner,committed:true,coverage,boxes:[]})});
 assert.equal((await realProducer.seed(owner)).ok,true);
 const producer={readCommittedFoot(caller,pin){
  return caller===owner&&replay&&pin.commitId===replay.frame.commitId?replay.frame:realProducer.readCommittedFoot(caller,pin);
 }};
 const environment={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
  WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}};
 const step=async()=>{
  head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+20,worldMs:head.clock.worldMs+30}};
  const result=await realProducer.step(owner,{direction});assert.equal(result.ok,true);
  const frame=realProducer.readCommittedFoot(owner,{...head,commitId:result.commitId});assert.ok(frame);
  savedCuts.set(result.commitId,{frame,head});return result.commitId;
 };
 function rewindOneObservedCut(){
  replay=Array.from(savedCuts.values()).at(-2);assert.ok(replay);head=replay.head;return replay.frame.commitId;
 }
 return {owner,head:()=>head,producer,environment,step,rewindOneObservedCut};
}

function projection(mobility,m,ledgerInput,{head=m.head,paints=[]}={}){
 return isolatedLakeSwimEvidence({policy:isolatedLakeSwimEvidencePolicy,owner:m.owner,
  committedObserver:mobility.isolatedCommittedLakeObservation,
  readLifeHead:head,environment:m.environment,producer:m.producer,officialWorld:world,
  detectFooting:readWorld63LakeSafetyFooting,ledgerInput,render:state=>paints.push(state)});
}
function safe(s){
 assert.equal(s.canAsk,false);assert.equal(s.temporarilyDown,false);
 assert.equal(s.recoveryConfirmed,false);assert.equal(s.maySettle,false);
}
async function firstDeep(m,observer){
 let last,view,seenShallow=false;
 for(let i=0;i<19;i++){
  last=await m.step();view=await observer.observe(m.owner,last);safe(view);
  if(view.mode==='observed-shallows'){seenShallow=true;assert.equal(view.qualification,'unknown');}
 }
 assert.equal(seenShallow,true);assert.equal(view.mode,'observed-deep');
 return {last,view};
}

export async function checkLakeSwimEvidence({mobility,html,path}){
 const opened=await curriculum({html,path}),closers=[];
 const make=(...args)=>{const obs=projection(mobility,...args);closers.push(obs);return obs};
 try{
  const a=await movement(mobility,roleA,'A'),paints=[];
  const observer=make(a,opened,{paints});
  const {last,view}=await firstDeep(a,observer);
  assert.equal(view.qualification,'trained');assert.match(view.text,/资格已核实/);
  assert.strictEqual(paints.at(-1),view);assert.equal(view.receipt,undefined);assert.equal(view.life,undefined);
  assert.equal((await observer.observe({},last)).mode,'pending-proof');
  assert.equal((await observer.observe(a.owner,{commitId:last,swimTrained:true})).mode,'pending-proof');
  assert.equal((await observer.observe(a.owner,'stale:commit')).mode,'pending-proof');
  observer.close();

  const restored=await movement(mobility,roleA,'A-reconnected');
  // A changed session cannot reuse A's last committed path, even with a true
  // SQLite qualification. It needs a fresh committed movement observation.
  const crossed=make(a,opened,{head:()=>({...a.head(),sessionBinding:restored.head().sessionBinding})});
  const gap=await crossed.observe(a.owner,last);safe(gap);
  assert.equal(gap.mode,'pending-proof');assert.equal(gap.qualification,'unknown');
  const after=(await firstDeep(restored,make(restored,opened))).view;
  assert.equal(after.qualification,'trained');
  for(const [r,label] of [[next,'A-next-generation'],[roleB,'B-other-cid']]){
   const other=await movement(mobility,r,label);
   const v=(await firstDeep(other,make(other,opened))).view;
   assert.equal(v.qualification,'unknown');assert.match(v.text,/资格未核实/);
  }
  const early=await movement(mobility,roleA,'world-not-yet-processed',{processedWorldMs:1000});
  assert.equal((await firstDeep(early,make(early,opened))).view.qualification,'unknown');
  let samples=0;
  const race=make(restored,opened,{head:()=>++samples<3?restored.head():{...restored.head(),generation:2}});
  // Take one new real movement step; only the identity changes mid-read.
  const newest=await restored.step(),raced=await race.observe(restored.owner,newest);
  safe(raced);assert.equal(raced.mode,'pending-proof');assert.equal(raced.visible,false);
  let rollback='not part of the 226868a interface';
  if(typeof mobility.isolatedLakeMotionReadWithProvenance==='function'){
   const fresh=await movement(mobility,roleA,'monotonic-session'),sameReader=make(fresh,opened);
   assert.equal((await firstDeep(fresh,sameReader)).view.qualification,'trained');
   const older=fresh.rewindOneObservedCut(),rejected=await sameReader.observe(fresh.owner,older);
   safe(rejected);assert.equal(rejected.mode,'pending-proof');assert.equal(rejected.qualification,'unknown');
   rollback='pending';
  }
  return {loopbackTraining:true,realLakeShallowDeep:true,verifiedAfterFreshReconnect:true,
   staleOrOldSession:'pending',differentCid:'unknown',nextGeneration:'unknown',wrongClock:'unknown',
   roleSwitchDuringRead:'pending',sameSessionClockRollback:rollback,settlement:false};
 }finally{for(const o of closers)o.close()}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const pinned=process.argv[2];
 if(!pinned)throw Error('supply the reviewed 226868a or 6fa52a6 Mobility worktree path');
 const from=name=>import(pathToFileURL(resolve(pinned,'development/society',name)).href);
 const mobility={...await from('world63-lake-observation-preview.mjs'),...await from('world63-lake-committed-path-producer.mjs'),
  ...await from('world63-lake-dual-motion-read.mjs')};
 const html=await readFile(fileURLToPath(new URL('./world63-swim-practice.html',import.meta.url)),'utf8');
 console.log(JSON.stringify(await checkLakeSwimEvidence({mobility,html,path:process.env.XILE_SWIM_PRACTICE_DB})));
}
