// CITY_NATIONAL=1 node --test development/society/market-npc-provenance-prototype.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox} from './preview.mjs';
import {advanceWithMarketProvenanceTrial,act,create} from './model.mjs';
import {producer,withMarketFoundationTrial} from './market-npc-provenance-prototype.mjs';
import {readState,writeState} from './storage.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {identity} from '../../site/city2d-routine.js';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const persist=async(env,state,version,request,previous)=>env.XILE_DB.batch([
 env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('',request,'isolated-market-fixture',0,version,state.now),
 ...writeState(env.XILE_DB,state,version,previous)
]);
test('market producer emits additive startup provenance that survives current CAS storage',async()=>{
 const env=sandbox();
 try{
  const initial=create(0);
  initial.npcs[10].id='existing-isolated-role';initial.npcs[10].generation=2;initial.npcs[10].deceased=true;
  act(initial,'existing-isolated-person',{type:'stride',run:false});
  initial.people['existing-isolated-person'].cid='existing-isolated-person-life';
  await persist(env,initial,1,'market-baseline');
  const loaded=await readState(env.XILE_DB),start=world63LifeSnapshot(loaded.state),before=loaded.state.npcs.slice();
  const original=JSON.stringify(loaded.state);
  const {state,records}=advanceWithMarketProvenanceTrial(loaded.state,shiftMs);
  assert.equal(JSON.stringify(loaded.state),original,'trial never mutates its source snapshot');
  assert.equal(records.length,63);
  assert.equal(state.npcs.length,before.length+315);
  assert.deepEqual(world63LifeSnapshot(state).npc.slice(0,before.length),start.npc);
  assert.equal(world63LifeUnchanged(start,state),false,'formal no-death worker gate remains strict');
  const expected=new Set(records.flatMap(e=>e.staff.map(w=>w.id)));
  assert.equal(expected.size,315);
  await persist(env,state,2,'market-tested',loaded.previous);
  await assert.rejects(persist(env,state,2,'market-stale-retry',loaded.previous),/society_conflict/);
  const saved=await readState(env.XILE_DB);
  assert.equal(saved.version,2);
  assert.equal(saved.state.npcs[10].id,'existing-isolated-role');
  assert.equal(saved.state.npcs[10].generation,2);
  assert.equal(saved.state.npcs[10].deceased,true);
  const lookup=env.db.prepare("SELECT body FROM society_entities WHERE kind='npcs' AND entity_id=?");
  for(const e of records){
   assert.deepEqual(saved.state.firms[e.firmIndex].marketNpcCreation,e);
   assert.equal(saved.state.firms[e.firmIndex].owner,'npc:'+e.founderIndex);
   for(const {key,id,slot} of e.staff){
    const row=JSON.parse(lookup.get(String(key)).body);
    assert.deepEqual(saved.state.npcs[key],row);
    assert.equal(row.id,id);assert.equal(row.generation,1);
    assert.deepEqual(row.marketNpcOrigin,{producer,firmIndex:e.firmIndex,founderIndex:e.founderIndex,slot,tick:e.tick});
    assert.equal(identity(id),undefined,'a provenance prototype ID must not create a playable role');
   }
  }
  assert.deepEqual(advanceWithMarketProvenanceTrial(saved.state,shiftMs).records,[],'same clock state cannot mint another record');
  // A private employer in the very same clock state cannot obtain this provenance.
  assert.throws(()=>withMarketFoundationTrial(saved.state,()=>
   act(saved.state,'existing-isolated-person',{type:'found',city:0,sector:6,name:'私有测试工坊'})),/unexpected roster growth/);
  assert.equal(saved.state.firms.at(-1).marketNpcCreation,undefined);
  assert.ok(saved.state.npcs.slice(-5).every(x=>!x.id&&!x.marketNpcOrigin));
  const unfunded=await readState(env.XILE_DB);
  assert.equal(unfunded.version,2);assert.equal(unfunded.state.npcs.length,before.length+315);
 }finally{env.db.close()}
});

test('the isolated market recorder never accepts original role replacement or deletion',()=>{
 for(const mutate of [
  s=>{s.npcs[0]={...s.npcs[0]}},
  s=>{s.npcs.splice(0,1)},
  s=>{s.npcs[4].generation=2},
  s=>{s.npcs[5].deceased=true}
 ]){
  const fresh=create(0);
  assert.throws(()=>withMarketFoundationTrial(fresh,()=>mutate(fresh)),/identity changed/);
  assert.ok(fresh.npcs.every(row=>!row?.marketNpcOrigin));
 }
});
