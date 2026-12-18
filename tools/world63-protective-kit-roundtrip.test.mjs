import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readState,writeState} from '../development/society/storage.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {readWorld63EquipmentScope,readWorld63OwnerDisplayScope} from '../development/society/world63-visual-return.mjs';
import {bindWornProtection} from '../site/city2d-scene-condition.js';

const first='role-fiction-fixture-a',second='role-fiction-fixture-b',now=1_825_000_000_000;
const uid1='fixture-account-a',uid2='fixture-account-b',actorRow=Object.freeze({
 cid:first,generation:3,fitness:75,health:90,
 vitals:{natural:28,protectionSlots:{cid:first,generation:3,slots:{
  helmet:{id:'helmet-grade-5',instanceId:'fixture-helm-private',durability:11},
  vest:{id:'vest-grade-5',instanceId:'fixture-vest-private',durability:0}
 }}}
});
function dbFixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`
  CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
  CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
  CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 `);
 sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').
  run('','national-initial-world.formal.v1','initial-national-world',0,1,now);
 const db={prepare(query){
  const statement=sql.prepare(query);
  return {all:()=>({results:statement.all()}),first:()=>statement.get(),bind(...args){
   return {first:()=>statement.get(...args),run:()=>statement.run(...args)}
  }};
 }};
 return {db,sql};
}
function save(db,sql,state,version,previous){
 sql.exec('BEGIN');
 try{for(const statement of writeState(db,state,version,previous))statement.run();sql.exec('COMMIT')}
 catch(e){sql.exec('ROLLBACK');throw e}
}
async function privatePanel(db,verifiedUid){
 const {state}=await readState(db),actor=state.people[verifiedUid];
 const visualReturnScope=await readWorld63EquipmentScope(db,verifiedUid);
 return actor&&visualReturnScope?{visualReturnScope,me:{sceneCondition:sceneCondition(actor,state.now)}}:null;
}

test('dual apparel uses the persisted player entity, keeps worn and exhausted after a refreshed panel, and returns no instance IDs',async()=>{
 const {db,sql}=dbFixture();
 try{
  // These invented items exist solely inside this isolated SQLite fixture;
  // this test performs no player grant and does not stand in for production.
  save(db,sql,{now,people:{[uid1]:structuredClone(actorRow),[uid2]:{cid:second,generation:2}}},1);
  const initial=await privatePanel(db,uid1),initialRow={hidden:true,textContent:''};
  const panel=bindWornProtection(initialRow);
  panel.update(initial,initial.visualReturnScope);
  assert.equal(initial.me.sceneCondition.shield.value,39);
  assert.equal(initial.me.sceneCondition.shield.max,123);
  assert.deepEqual(initial.me.sceneCondition.protectionSlots,[
   {slot:'helmet',grade:5,value:11,max:26},{slot:'vest',grade:5,value:0,max:62}]);
  assert.doesNotMatch(JSON.stringify(initial.me),/fixture-(helm|vest)-private|instanceId/);
  assert.match(initialRow.textContent,/头盔 · 游戏等级 5 · 耐久 11\/26；防弹衣 · 游戏等级 5 · 耐久 0\/62（已耗尽）/);
  panel.suspend(initial);panel.update(initial,initial.visualReturnScope);assert.equal(initialRow.hidden,true);
  const stored=await readState(db);
  const restored=await privatePanel(db,uid1),afterReload={hidden:true,textContent:''};
  bindWornProtection(afterReload).update(restored,restored.visualReturnScope);
  assert.notEqual(initial,restored);
  assert.deepEqual(restored,initial);
  assert.match(afterReload.textContent,/0\/62（已耗尽）/);
  assert.deepEqual(stored.state.people[uid1].vitals,actorRow.vitals);
  assert.equal(stored.version,1);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM society_receipts').get().n,1);
 }finally{sql.close()}
});

test('new life cannot inherit prior worn slots and a different persisted actor cannot read or adopt the first identity',async()=>{
 const {db,sql}=dbFixture();
 try{
  const stale=structuredClone(actorRow.vitals);
  save(db,sql,{now,people:{[uid1]:structuredClone(actorRow),[uid2]:{cid:second,generation:3,vitals:stale}}},1);
  const live=await privatePanel(db,uid1),other=await privatePanel(db,uid2);
  assert.notEqual(live.visualReturnScope,other.visualReturnScope);
  assert.equal(await readWorld63OwnerDisplayScope(db,uid1,first),live.visualReturnScope);
  assert.equal(await readWorld63OwnerDisplayScope(db,uid2,first),null);
  assert.equal(other.me.sceneCondition.protectionSlots,undefined);
  assert.equal(other.me.sceneCondition.protection,undefined);
  assert.equal(await privatePanel(db,'fixture-unregistered'),null);
  const prior=await readState(db);
  const nextActor={...prior.state.people[uid1],generation:4};
  save(db,sql,{...prior.state,people:{...prior.state.people,[uid1]:nextActor}},2,prior.previous);
  const next=await privatePanel(db,uid1);
  assert.notEqual(next.visualReturnScope,live.visualReturnScope);
  assert.equal(next.me.sceneCondition.protectionSlots,undefined);
  assert.equal(next.me.sceneCondition.protection,undefined);
  const row={hidden:true,textContent:''},bind=bindWornProtection(row);
  bind.update(live,live.visualReturnScope);
  assert.equal(row.hidden,false);
  bind.update(next,next.visualReturnScope);
  assert.deepEqual(row,{hidden:true,textContent:''});
  assert.equal(sql.prepare('SELECT count(*) AS n FROM society_receipts').get().n,1);
 }finally{sql.close()}
});
