import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedAshoreAidRead,isIsolatedVerifiedAshoreRead} from '../../development/society/world63-isolated-ashore-aid-read.mjs';
import {createIsolatedRiskReadLossView} from '../../development/society/world63-isolated-risk-read-loss.mjs';
import {bindSceneCondition,bindWornProtection} from '../../site/city2d-scene-condition.js';
import {createIsolatedConditionReadHarness} from '../../development/society/world63-isolated-condition-read-harness.mjs';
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

test('same charged condition keeps its shield across qualification switches and true ashore clearance',async t=>{
 const f=runtime(t),world=expand(region(simulate(12)),12,()=>{});
 const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
 const edge=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
  const x=mid[0]+dx*(rx+13),y=mid[1]+dy*(ry+13);
  return world.at(x,y)===tile&&!lakeFooting(tile,x,y)&&!blocker('street',x,y,world,true)&&
   Array.from({length:21},(_,i)=>i).every(k=>!blocker('street',x-k*dx,y-k*dy,world,true,true));
 });
 assert.ok(edge);
 const [direction,dx,dy]=edge,returnDirection={west:'east',east:'west',north:'south',south:'north'}[direction];
 const owner=Object.freeze({});
 const starting={uid:who.uid,cid:who.cid,generation:who.generation,worldEpoch:who.worldEpoch,scope:who.scope,
  sessionBinding:session,epochWorldMs:100,topologyVersion:topology,version:7,processedWorldMs:1450,
  blockerRevision:1,clock};
 let head=starting;
 const initialFoot={...head,committed:true,commitId:'fixture-dry-bank',room:'street',mode:'foot',
  x:mid[0]+dx*(rx+13),y:mid[1]+dy*(ry+13)};
 const producer=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,streamId:'fixture-return-to-bank',
  officialWorld:world,readHead:async()=>({...head,initialFoot}),
  captureBlockers:async(pinned,coverage)=>({...pinned,owner,committed:true,coverage,boxes:[]})});
 assert.equal((await producer.seed(owner)).ok,true);
 async function walk(dir,count){
  let result;
  for(let i=0;i<count;i++){
   head={...head,clock:{...head.clock,worldMs:head.clock.worldMs+30,motionMs:head.clock.motionMs+20}};
   result=await producer.step(owner,{direction:dir});assert.equal(result.ok,true);
  }
  return producer.readCommittedFoot(owner,{...head,commitId:result.commitId});
 }
 const water=await walk(direction,19);
 assert.equal(readWorld63LakeSafetyFooting(world,water.motion).completeDeep,true);
 f.db.prepare('UPDATE fixture_vital_clock SET packet=? WHERE world_epoch=?').run(JSON.stringify(water.clock),who.worldEpoch);
 f.event({worldMs:water.clock.worldMs,motionAt:water.motion.at,motionFrom:water.motion.from,
  clockRev:water.clock.revision,frameRev:water.frameRevision,blockerRev:water.blockerRevision,
  commitId:'water-'+Buffer.from(water.commitId).toString('hex')});
 assert.equal(f.issue().ok,true);assert.equal(f.apply().ok,true);
 head={...head,version:8};
 const saved=f.state(),ath=()=>({...who,session,revision:8,worldMs:head.clock.worldMs,committedEffect:nonce});
 let rescue=null,proof=null;
 const down={active:ath(),nonce,source:'isolated-current-aid-state-v1',state:'safe-down-awaiting-aid'};
 const view=createIsolatedAshoreAidRead({owner,env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
   WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}},
  readLifeHead:async()=>head,makeCommittedObserver:isolatedLakeMotionReadWithProvenance,
  readCommittedFoot:async pin=>producer.readCommittedFoot(owner,pin),officialWorld:world,
  detectFooting:readWorld63LakeSafetyFooting,readActiveDown:async()=>down,readLatestRescue:async()=>rescue,
  onVerifiedAshore:read=>{proof=read}
 });
 const ticks=[],meters=['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,parentElement,count};
 });
 const panel={hidden:true,querySelectorAll:()=>meters,querySelector:()=>null},bag={hidden:true,textContent:''};
 const bind=bindSceneCondition(panel),worn=bindWornProtection(bag);
 let qualification='trained';
 const readout=createIsolatedRiskReadLossView({enabled:true,owner,verifyAshoreCompletion:isIsolatedVerifiedAshoreRead,
  readRisk:async()=>Response.json({active:ath(),revision:8,readOnly:true,risk:{mode:'water-advisory',qualification,maySettle:false}}),
  paint:v=>{ticks.push(v);bind(v?.condition);worn.update(v?{me:{sceneCondition:v.condition}}:null,who.scope)}
 });
 readout.activate(owner,ath());
 const request=createIsolatedConditionReadHarness({enabled:true,db:f.db,authorize:async()=>ath(),readAid:pin=>view(owner,pin)});
 const get=async()=>{
  const r=await request(new Request('http://127.0.0.1/scene-condition'));
  assert.equal(r.status,200);return r.json();
 };
 const waiting=await get();
 const currentRead={active:ath(),source:'isolated-current-authorized-read-v1',readOnly:true,revision:8,payload:waiting};
 assert.equal(readout.acceptCommitted(owner,currentRead),true);
 assert.equal(await readout.refreshRisk(owner),true);
 const before=ticks.at(-1);
 assert.equal(before.risk.qualification,'trained');
 assert.equal(before.aid.mode,'safe-down-awaiting-aid');
 assert.equal(waiting.aid.mode,'safe-down-awaiting-aid');
 assert.deepEqual([waiting.me.sceneCondition.health.value,waiting.me.sceneCondition.shield.value,
  waiting.me.sceneCondition.protection.value],[1,6,6]);
 // A stale wet commit cannot serve as return proof once the role has advanced.
 const dry=await walk(returnDirection,19);
 assert.equal(readWorld63LakeSafetyFooting(world,dry.motion).region,'dry');
 assert.equal((await get()).aid.mode,'safe-down-awaiting-aid','dry geometry alone does not settle aid');
 const witnessOf=step=>({source:step.source,commitId:step.commitId,frameRevision:step.frameRevision,
  blockerRevision:step.blockerRevision,motionFromMs:step.motion.from,motionAtMs:step.motion.at,clock:step.clock});
 const exact={active:ath(),nonce,source:'isolated-committed-game-rescue-v1',resultId:'fixture-local-rescue',
  state:'safe-shore-completed',committed:true,topologyVersion:head.topologyVersion,witness:witnessOf(dry)};
 rescue=exact;
 const cleared=await get();
 assert.equal(cleared.aid,undefined);
 assert.ok(proof&&isIsolatedVerifiedAshoreRead(proof));
 assert.equal(readout.clearAshore(owner,{...proof}),false,'plain copy cannot clear explicit aid state');
 assert.equal(ticks.at(-1).aid.mode,'safe-down-awaiting-aid');
 assert.equal(readout.clearAshore(owner,proof),true);
 assert.equal(ticks.at(-1).aid,null);
 assert.strictEqual(ticks.at(-1).risk,before.risk);
 assert.strictEqual(ticks.at(-1).condition,before.condition);
 qualification='unknown';
 assert.equal(await readout.refreshRisk(owner),true);
 assert.equal(ticks.at(-1).risk.qualification,'unknown');
 assert.strictEqual(ticks.at(-1).condition,before.condition);
 assert.equal(ticks.at(-1).aid,null);
 assert.equal(readout.acceptCommitted(owner,currentRead),false,'same-version old read cannot restore waiting');
 assert.deepEqual(meters.map(x=>x.count.textContent),['1/100','6/36','6/6']);
 assert.equal(bag.textContent,'已穿戴防具 · 耐久 6/6');
 assert.deepEqual(cleared.me.sceneCondition,waiting.me.sceneCondition,'only aid status was cleared');
 assert.deepEqual(f.state(),saved);
 assert.deepEqual(f.rows(),[1,1,1,1]);
});
