import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLakeRiskGate} from '../../development/society/world63-isolated-lake-risk-gate.mjs';
import {initializeIsolatedPinnedWaterConsumer} from '../../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../../development/society/world63-isolated-water-effect-issuer.mjs';
import {readIsolatedCommittedCondition} from '../../development/society/world63-isolated-committed-condition-presenter.mjs';

// Explicit checkout paths to c912, 6fa, and the existing Sol footing detector.
const input=(key,hash)=>{
 const file=process.env[key];assert.ok(file,key+' must point to the pinned local source');
 const url=file.startsWith('file:')?new URL(file):pathToFileURL(file);
 assert.equal(url.protocol,'file:');
 const blob=readFileSync(url);
 assert.equal(createHash('sha1').update('blob '+blob.byteLength+'\0').update(blob).digest('hex'),hash);
 return url;
};
const producerFile=input('XILE_LAKE_PRODUCER','267f80423f7b7ddc13f9e4effe7534e45442a284');
const mobilityFile=input('XILE_LAKE_OBSERVER','cacf930ef11409e6c503d022af0d7be74e054d6c');
const solFile=input('XILE_LAKE_FOOTING','f4adaf118fd49123d24c823e631b8a52f451f6aa');
const {isolatedLakeMotionProducer,isolatedLakeProducerPolicy}=await import(producerFile.href);
const {isolatedLakeMotionReadWithProvenance}=await import(mobilityFile.href);
const {readWorld63LakeSafetyFooting}=await import(solFile.href);
const fromMobility=f=>import(new URL('../../site/'+f,producerFile).href);
const {coreI,coreJ,streetTop}=await fromMobility('city2d-grid.js'),{expand}=await fromMobility('city2d-roam.js');
const {region,simulate,width}=await fromMobility('city2d-region.js'),{blocker,lakeFooting,parkLakeSurface}=await fromMobility('city2d-geometry.js');

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const parent=read('../world63-isolated-water-vitals.test.mjs');
const a=parent.indexOf('const who='),b=parent.indexOf('\ntest(',a);
assert.ok(a>=0&&b>a);
const {fixture,who,nonce,session,topology,sourceRef,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(a,b)+';return {fixture,who,nonce,session,topology,sourceRef,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const producerTest=read('../world63-isolated-water-effect-issuer.test.mjs');
const c=producerTest.indexOf('const issuerOwner='),d=producerTest.indexOf('\ntest(',c);
assert.ok(c>=0&&d>c);
const runtime=Function('fixture','who','nonce','sourceRef','session','topology','clock','assert','initializeIsolatedWaterEffectIssuer',
 producerTest.slice(c,d)+';return runtime;')(fixture,who,nonce,sourceRef,session,topology,clock,assert,initializeIsolatedWaterEffectIssuer);

test('actual c912 safe read distinguishes three education statuses; only a sealed fixture event can enter the existing issuer',async t=>{
 const f=runtime(t),before=f.state();
 const world=expand(region(simulate(12)),12,()=>{});
 const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
 const edge=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
  const x=mid[0]+dx*(rx+13),y=mid[1]+dy*(ry+13);
  return world.at(x,y)===tile&&!lakeFooting(tile,x,y)&&!blocker('street',x,y,world,true)&&
   Array.from({length:21},(_,i)=>i).every(k=>!blocker('street',x-k*dx,y-k*dy,world,true,true));
 });
 assert.ok(edge);
 const [direction,dx,dy]=edge,owner=Object.freeze({});
 const starting={uid:who.uid,cid:who.cid,generation:who.generation,worldEpoch:who.worldEpoch,
  sessionBinding:session,epochWorldMs:100,topologyVersion:topology,version:7,processedWorldMs:1450,
  blockerRevision:1,clock};
 let head=starting;
 const initialFoot={...head,committed:true,commitId:'fixture-dry-bank',room:'street',mode:'foot',
  x:mid[0]+dx*(rx+13),y:mid[1]+dy*(ry+13)};
 const producer=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,streamId:'fixture-lake-path',
  officialWorld:world,readHead:async()=>({...head,initialFoot}),
  captureBlockers:async(pinned,coverage)=>({...pinned,owner,committed:true,coverage,boxes:[]})});
 assert.deepEqual(await producer.seed(owner),{ok:true,maySettle:false});
 let proof;
 for(let i=0;i<19;i++){
  head={...head,clock:{...head.clock,worldMs:head.clock.worldMs+30,motionMs:head.clock.motionMs+20}};
  proof=await producer.step(owner,{direction});assert.equal(proof.ok,true);
 }
 const step=producer.readCommittedFoot(owner,{...head,commitId:proof.commitId});
 assert.equal(readWorld63LakeSafetyFooting(world,step.motion).completeDeep,true);
 const exactCommit=proof.commitId;
 let record=null;
 const gate=createIsolatedLakeRiskGate({owner,env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
   WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}},
  makeCommittedObserver:isolatedLakeMotionReadWithProvenance,readLifeHead:async()=>head,
  readCommittedFoot:async pin=>producer.readCommittedFoot(owner,pin),readQualification:async()=>record,
  officialWorld:world,detectFooting:readWorld63LakeSafetyFooting});
 const staged={...head,source:'isolated-swim-qualification-read-v1',committed:true,revision:2,completedAt:1300};
 for(const [value,qualification] of [
  [{...staged,result:'passed'},'trained'],[null,'unknown'],
  [{...staged,result:'incomplete'},'unknown'],[{...staged,generation:1,result:'passed'},'unknown'],
  [{...staged,completedAt:1600,result:'explicit-not-qualified'},'unknown'],
  [{...staged,result:'explicit-not-qualified'},'not-qualified']
 ]){
  record=value;
  assert.deepEqual(await gate(owner,exactCommit),{mode:'verified-deep-observation',qualification,maySettle:false});
  assert.equal(f.issue().code,'no-approved-completion');assert.deepEqual(f.rows(),[0,0,0,0]);
 }
 assert.deepEqual(f.state(),before);
 // Explicit independent local conclusion: not deduced from any label, swimmer
 // record, motion command, or holding a deep foot. Preserve both pinned clocks.
 f.db.prepare('UPDATE fixture_vital_clock SET packet=? WHERE world_epoch=?').run(JSON.stringify(step.clock),who.worldEpoch);
 const fixtureCommit='water-'+Buffer.from(step.commitId).toString('hex');
 f.event({worldMs:step.clock.worldMs,motionAt:step.motion.at,motionFrom:step.motion.from,
  clockRev:step.clock.revision,frameRev:step.frameRevision,blockerRev:step.blockerRevision,commitId:fixtureCommit});
 assert.deepEqual(f.issue(),{ok:true,replay:false});
 assert.equal(f.apply().ok,true);
 assert.equal(f.apply().replay,true);
 const value=readIsolatedCommittedCondition(f.db,{...who,session,revision:8,worldMs:step.clock.worldMs},nonce);
 assert.deepEqual([value.health.value,value.shield.value,value.protection.value],[1,6,6]);
 assert.deepEqual(f.rows(),[1,1,1,1]);
});
