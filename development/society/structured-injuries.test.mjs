import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {createMotionCommit} from './motion-commit.mjs';
import {readState,writeState} from './storage.mjs';
import {applyVitalProtection,actorVitals} from './vitals.mjs';
import {applyVerifiedInjury,cleanInjuryEnvelope,injurySummary} from './structured-injuries.mjs';

const event=(changes={})=>({eventId:'scene:01',worldMs:100,actorCid:'character:1',scope:'world63',source:'motion',kind:'vehicle-jolt',...changes});
const opts={expectedCid:'character:1'};
test('verified non-graphic injury stores protected gear downgrade and safe private display fields',()=>{
 const actor={health:100,fitness:50};
 applyVitalProtection(actor,{key:'coat-01',max:15,durability:15});
 const r=applyVerifiedInjury(actor,event(),opts);
 assert.equal(r.ok,true);assert.equal(r.record.injury,'bruise');assert.equal(r.record.zone,'torso');
 assert.equal(r.record.severity,'moderate');assert.equal(r.record.shieldLost,14);assert.equal(r.record.healthLost,4);
 assert.deepEqual(r.gearWear,{assetId:'coat-01',points:14});
 assert.equal(actorVitals(actor).protection.durability,1);
 const summary=injurySummary(actor,100);
 assert.deepEqual(summary,[{kind:'bruise',zone:'torso',worldMs:100,severity:'moderate',stage:'active',healthLost:4,shieldLost:14,protectionWear:14}]);
 assert.equal(injurySummary(actor,100+60*60000)[0].stage,'recovering');
 assert.equal(injurySummary(actor,100+90*60000)[0].stage,'recovered');
 assert.ok(!JSON.stringify(summary).includes('scene:01'));
 assert.ok(!JSON.stringify(summary).includes('character:1'));
});
test('different noncombat processes retain typed injuries and submersion bypasses protection',()=>{
 const actor={};
 const defaults={source:'environment'};
 const terrain=applyVerifiedInjury(actor,event({...defaults,kind:'rough-ground'}),opts);
 assert.equal(terrain.record.injury,'sprain');
 const fall=applyVerifiedInjury(actor,event({...defaults,eventId:'scene:02',worldMs:200,kind:'hard-fall'}),opts);
 assert.equal(fall.record.injury,'fracture');
 const water=applyVerifiedInjury(actor,event({...defaults,eventId:'scene:03',worldMs:300,kind:'water-exposure'}),opts);
 assert.equal(water.record.injury,'submersion');assert.equal(water.record.shieldLost,0);assert.equal(water.record.healthLost,25);
 assert.equal(injurySummary(actor,300).length,3);
});
test('rejects wrong identity, body-zone or damage from browser, protected role and repeated evidence',()=>{
 assert.equal(cleanInjuryEnvelope(event({points:100})),null);
 assert.equal(cleanInjuryEnvelope(event({source:'client-collision'})),null);
 assert.equal(cleanInjuryEnvelope(event({source:'environment'})),null);
 assert.equal(cleanInjuryEnvelope(event({worldMs:Number.MAX_SAFE_INTEGER})),null);
 assert.equal(applyVerifiedInjury({},event(),{expectedCid:'other'}).code,'evidence-invalid');
 for(const p of [{child:true},{pregnant:true},{age:70},{protectedRole:true}]){
  const before=structuredClone(p);
  assert.equal(applyVerifiedInjury(p,event(),opts).code,'protected-role');
  assert.deepEqual(p,before);
 }
 const p={};assert.equal(applyVerifiedInjury(p,event(),opts).ok,true);
 const after=structuredClone(p);
 assert.equal(applyVerifiedInjury(p,event(),opts).code,'event-already-recorded');
 assert.deepEqual(p,after);
 assert.equal(applyVerifiedInjury(p,event({eventId:'scene:00',worldMs:99}),opts).code,'event-order-invalid');
});
test('authority adapter commits the fixture injury exactly once; pause and atomic rollback cannot half-write',async()=>{
 const env=sandbox(), {id}=await guest(env.db);
 try{
  let paused=false;
  env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:150,revision:1,paused,rate:paused?0:50})};
  const s=create(100);
  s.people[id]={health:100};
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const read=()=>readState(env.XILE_DB), request='motion:v1:scene:authority:01';
  const record=env.db.prepare('SELECT command FROM society_receipts WHERE request_id=?');
  const expectedCid='player:'+id+':g1';
  const e=event({eventId:'scene:authority:01',worldMs:130,actorCid:expectedCid});
  const settle=createMotionCommit({
   resolveFrame:(key,state,clock)=>key===e.eventId&&state.people[id]?
    {...e,revision:clock.revision,baseVersion:clock.version}:null,
   applyFrame:(state,frame)=>{
    const {revision,baseVersion,...verified}=frame;
    const r=applyVerifiedInjury(state.people[id],verified,{expectedCid});
    return {...r,changed:r.ok};
   }
  });
  const nonexistent=await settle(env,'scene:nonexistent');
  assert.equal(nonexistent.code,'unverified-frame');
  paused=true;assert.equal((await settle(env,e.eventId)).code,'paused');paused=false;
  const before=env.XILE_DB.batch;
  env.XILE_DB.batch=items=>before([...items,env.XILE_DB.prepare('INSERT INTO society_world VALUES(1,999,NULL)').bind()]);
  await assert.rejects(settle(env,e.eventId),/constraint/);
  env.XILE_DB.batch=before;
  assert.equal((await read()).version,1);
  assert.equal((await read()).state.people[id].structuredInjuries,undefined);
  assert.equal(record.get(request),undefined);
  assert.equal((await settle(env,e.eventId)).replayed,false);
  const after=await read();
  assert.equal(after.version,2);
  assert.equal(after.state.now,100);
  assert.equal(after.state.people[id].structuredInjuries.episodes[0].eventId,e.eventId);
  assert.equal(record.get(request).command,'motion.authoritative.frame.v1');
  assert.equal((await settle(env,e.eventId)).replayed,true);
  assert.deepEqual((await read()).state.people[id],after.state.people[id]);
  assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,2000);
 }finally {env.db.close()}
});
