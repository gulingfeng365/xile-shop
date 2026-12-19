import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {readWorld63LakeSafetyFooting} from './world63-lake-exposure-candidate.mjs';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';
import {createWorld63SwimPracticeSessions,isolatedSwimPracticePolicy} from './world63-swim-practice.mjs';
import {serveWorld63SwimPractice} from './world63-swim-practice-server.mjs';
import {isolatedResumingLakeSwimEvidence,isolatedLakeResumptionPolicy} from './world63-lake-swim-resumption.mjs';

const world=expand(region(simulate(12)),12,()=>{});
const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
const selected=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
 const x=mid[0]+dx*(rx+13),y=mid[1]+dy*(ry+13);
 return world.at(x,y)===tile&&!lakeFooting(tile,x,y)&&!blocker('street',x,y,world,true)&&
  Array.from({length:21},(_,i)=>i).every(i=>!blocker('street',x-i*dx,y-i*dy,world,true,true));
});
assert.ok(selected,'use the actual lake bank, not client coordinates or history');
const [direction,dx,dy]=selected,bank=[mid[0]+dx*(rx+13),mid[1]+dy*(ry+13)];
const gestures=['start','right','up','right','right','down','down','right','up'];
const slot='joint:live-swim-slot',stream='joint:live-swim-stream';
const role={uid:'practice-account-A',cid:'practice-CID-A',generation:1};
const epoch={worldEpoch:'practice-epoch-A',epochWorldMs:1000};
const normalizePoint=x=>x.join(',');
function harmless(s){
 assert.equal(s.canAsk,false);assert.equal(s.temporarilyDown,false);assert.equal(s.recoveryConfirmed,false);assert.equal(s.maySettle,false);
}
function pending(s){
 harmless(s);assert.equal(s.mode,'pending-proof');assert.equal(s.visible,false);assert.equal(s.qualification,'unknown');
}

export async function checkLiveLakePracticeReconnect({mobility,html,path}){
 const ledger=openWorld63SwimPracticeSqlite(path?{path}:{}),slots=new DatabaseSync(':memory:');
 const sessions=createWorld63SwimPracticeSessions(isolatedSwimPracticePolicy,{ledger});
 const serve=await serveWorld63SwimPractice(html,{sessions}),origin=new URL(serve.url).origin;
 const originalToken=sessions.open('A');
 const roster=async t=>{const r=await fetch(serve.url+'/scene-condition',{headers:{cookie:'practice_role='+t}});
  assert.equal(r.status,200);return (await r.json()).me};
 let watcher;
 try{
  const before=await roster(originalToken);assert.equal(before.sceneCondition.swimTrained,false);
  let proof;
  for(const action of gestures){
   const r=await fetch(serve.url+'/action',{method:'POST',headers:{origin,'content-type':'application/json',cookie:'practice_role='+originalToken},
    body:JSON.stringify({action})});
   assert.equal(r.status,200);proof=(await r.json()).state;
   if(!proof.receipt)assert.equal(proof.qualification,'unknown');
  }
  assert.equal(proof.qualification,'trained');assert.equal(proof.receiptCount,1);assert.equal(proof.receipt.outcome,'passed');
  const trained=await roster(originalToken);assert.equal(trained.sceneCondition.swimTrained,true);
  assert.equal(before.cid,trained.cid);assert.equal(before.generation,trained.generation);

  const owner={},begin={...role,...epoch,sessionBinding:'joint:old-session',topologyVersion:'joint:lake-map',
   version:3,processedWorldMs:2500,blockerRevision:1,
   clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
  let head={...begin},injectedJSON=null;
  const initialFoot={...begin,committed:true,commitId:'joint:dry-foot',room:'street',mode:'foot',x:bank[0],y:bank[1]};
  const options={owner,streamId:stream,policy:mobility.isolatedLakeProducerPolicy,officialWorld:world,
   readHead:async()=>({...head,initialFoot}),
   captureBlockers:async(pin,coverage)=>({...pin,owner,committed:true,coverage,boxes:[]})};
  const producer=mobility.isolatedLakeMotionProducer(options);
  assert.equal((await producer.seed(owner)).ok,true);
  slots.exec(mobility.isolatedLakePointJournalDDL);
  const publishHead=()=>slots.prepare('INSERT INTO isolated_lake_head_fixture VALUES (?,?) ON CONFLICT(slot) DO UPDATE SET pin=excluded.pin')
   .run(slot,JSON.stringify(head));
  publishHead();
  const journal=mobility.isolatedLakePointJournal({policy:mobility.isolatedLakePointJournalPolicy,
   db:slots,owner,slot,stream,readExactCommitted:pin=>producer.readCommittedFoot(owner,pin)});
  const clockEnvironment={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}};
  const paints=[];
  watcher=isolatedResumingLakeSwimEvidence({policy:isolatedLakeResumptionPolicy,owner,
   committedObserver:mobility.isolatedCommittedLakeObservation,
   environment:clockEnvironment,readLifeHead:()=>head,readResumeClock:()=>head.clock,
   producer:{readCommittedFoot:(caller,pin)=>injectedJSON??producer.readCommittedFoot(caller,pin)},
   officialWorld:world,detectFooting:readWorld63LakeSafetyFooting,ledgerInput:path?{path}:{image:ledger.image()},
   render:s=>paints.push(s)});
  const advance=n=>{head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+n,worldMs:head.clock.worldMs+n*1.5}}};
  let prior,deep;
  assert.equal((await watcher.armCurrent(owner)).armed,true);
  for(let i=0;i<19;i++){
   advance(20);publishHead();
   const s=await producer.step(owner,{direction});assert.equal(s.ok,true);assert.equal(s.maySettle,false);
   assert.equal((await journal.publish(owner,s.commitId,prior)).ok,true);
   prior=s.commitId;deep=await watcher.observe(owner,prior);harmless(deep);
  }
  assert.equal(deep.mode,'observed-deep');assert.equal(deep.qualification,'trained');
  const oldHead=head,oldFoot=producer.readCommittedFoot(owner,{...oldHead,commitId:prior});
  const center=oldFoot.motion.segments.at(-1).end;
  assert.equal(lakeFooting(tile,...center).kind,'deep');
  const oldJournal=journal.readLast(owner);assert.equal(oldJournal.source,'isolated-last-foot-history');
  const historyJSON=JSON.parse(JSON.stringify(oldJournal));
  assert.equal(historyJSON.commitId,prior);assert.equal(historyJSON.maySettle,false);

  pending(watcher.invalidate(owner));assert.strictEqual(watcher.status(),paints.at(-1));
  advance(6000);head={...head,sessionBinding:'joint:new-session',version:4};
  const rebase=head;
  assert.equal(rebase.clock.motionMs-oldHead.clock.motionMs,6000);
  assert.equal(rebase.clock.worldMs-oldHead.clock.worldMs,9000);
  const rebound=await producer.reconnect(owner);
  assert.equal(rebound.ok,true);assert.equal(rebound.mode,'current-foot-rebound');assert.equal(rebound.maySettle,false);
  assert.equal(rebound.commitId,undefined);
  assert.equal(producer.readCommittedFoot(owner,{...oldHead,commitId:prior}),null);
  assert.equal(producer.readCommittedFoot(owner,{...head,commitId:prior}),null);
  pending(watcher.status());assert.equal((await watcher.armCurrent(owner)).armed,true);pending(watcher.status());
  pending(await watcher.observe(owner,prior));

  // Both recorded historical position and an ordinary JSON copy of old
  // raw movement are rejected as current evidence on the new connection.
  injectedJSON=historyJSON;pending(await watcher.observe(owner,prior));
  injectedJSON=JSON.parse(JSON.stringify(oldFoot));pending(await watcher.observe(owner,prior));
  injectedJSON=null;
  const cold=mobility.isolatedLakeMotionProducer({...options,readHead:async()=>({...head,initialFoot:historyJSON})});
  assert.equal((await cold.reconnect(owner)).reason,'live-water-entity-required');
  assert.equal((await cold.seed(owner)).ok,false);
  assert.equal((await producer.step(owner,{direction:'hold'})).reason,'motion-gap-or-replay');

  advance(20);
  const stand=await producer.step(owner,{direction:'hold'});assert.equal(stand.ok,true);
  const holding=producer.readCommittedFoot(owner,{...head,commitId:stand.commitId});
  assert.equal(holding.sessionBinding,'joint:new-session');
  assert.equal(holding.motion.segments[0].motion,'held');
  assert.equal(normalizePoint(holding.motion.segments[0].start),normalizePoint(center));
  assert.equal(holding.motion.from,rebase.clock.motionMs);
  pending(await watcher.observe(owner,stand.commitId));

  advance(20);
  const move=await producer.step(owner,{direction});assert.equal(move.ok,true);assert.equal(move.maySettle,false);
  const step=producer.readCommittedFoot(owner,{...head,commitId:move.commitId});
  assert.equal(step.sessionBinding,'joint:new-session');
  assert.equal(step.motion.segments[0].motion,'linear');
  assert.equal(step.motion.from,holding.motion.at);assert.equal(step.motion.at-step.motion.from,20);
  assert.equal(step.clock.worldMs-holding.clock.worldMs,30);
  assert.equal(normalizePoint(step.motion.segments[0].start),normalizePoint(center));
  assert.notEqual(normalizePoint(step.motion.segments[0].end),normalizePoint(center));
  assert.equal(lakeFooting(tile,...step.motion.segments[0].end).kind,'deep');
  const back=await watcher.observe(owner,move.commitId);harmless(back);
  assert.equal(back.mode,'observed-deep');assert.equal(back.qualification,'trained');
  assert.equal(back.receipt,undefined);
  assert.equal(sessions.revoke(originalToken),true);
  const reopened=await roster(sessions.open('A'));
  assert.equal(reopened.sceneCondition.swimTrained,true);assert.equal(reopened.cid,before.cid);
  for(const meter of ['health','shield']){
   assert.equal(reopened.sceneCondition[meter].value,before.sceneCondition[meter].value);
   assert.equal(reopened.sceneCondition[meter].max,before.sceneCondition[meter].max);
  }
  return {httpPractice:true,receiptCount:proof.receiptCount,liveProducerReused:true,oldSession:'pending',
   journalJSON:'pending',oldRawJSON:'pending',coldHistory:'rejected',rebindAlone:'pending',hold:'pending',
   newMovement:'trained',disconnectedMotionMs:6000,disconnectedWorldMs:9000,newMotionMs:20,newWorldMs:30,
   settled:false,health:reopened.sceneCondition.health.value,shield:reopened.sceneCondition.shield.value};
 }finally{watcher?.close();await serve.close();slots.close();ledger.close()}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const source=process.argv[2];if(!source)throw Error('supply the reviewed c9125fd worktree');
 const from=n=>import(pathToFileURL(resolve(source,'development/society',n)).href);
 const mobility={...await from('world63-lake-observation-preview.mjs'),
  ...await from('world63-lake-committed-path-producer.mjs'),...await from('world63-lake-point-journal.mjs')};
 const html=await readFile(fileURLToPath(new URL('./world63-swim-practice.html',import.meta.url)),'utf8');
 console.log(JSON.stringify(await checkLiveLakePracticeReconnect({mobility,html,path:process.env.XILE_SWIM_PRACTICE_DB})));
}
