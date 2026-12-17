import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {recoverOwnedHomeItem} from '../development/society/world63-owned-home-recovery.mjs';

const owner='fixture-prior-tenant',tenant='fixture-new-tenant',epoch='fixture-world-epoch';
const item='e371645b-7fb6-4a43-95bf-58bdc989ae2b',other='e371645b-7fb6-4a43-95bf-58bdc989ae2a';
const eventId='b371645b-7fb6-4a43-95bf-58bdc989ae2b',anotherEvent='c371645b-7fb6-4a43-95bf-58bdc989ae2b';
const unit='road-964293701:1',scope='b'.repeat(64),receiptId='previous-rent';
const old={id:receiptId,confirmed:true,owner,epoch,unit,scope,character:'former-life',generation:2,until:300};
const base={id:item,status:'owned',owner,version:2,sku:'fixture-chair-stock',acquisition:'purchase-1',storage:null,
 placement:{epoch,unit,leaseScope:scope,leaseReceiptId:receiptId,character:old.character,generation:old.generation}};
const proof={id:base.acquisition,kind:'formal-owned-furniture',committed:true,epoch,owner,assetId:item,sku:base.sku};
const args={actor:owner,world:{epoch,tick:300},request:{assetId:item,eventId}};
function store(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE assets(id TEXT PRIMARY KEY,owner TEXT,body TEXT);
 CREATE TABLE claims(owner TEXT,eventId TEXT,body TEXT,PRIMARY KEY(owner,eventId));
 CREATE TABLE leases(owner TEXT,id TEXT,body TEXT,PRIMARY KEY(owner,id));
 CREATE TABLE purchases(owner TEXT,id TEXT,body TEXT,PRIMARY KEY(owner,id));
 CREATE TABLE housing(tenant TEXT PRIMARY KEY,room TEXT,body TEXT);`);
 const get=(sql,...args)=>{const row=db.prepare(sql).get(...args);return row?JSON.parse(row.body):null};
 const put=(table,row)=>db.prepare(`INSERT OR REPLACE INTO ${table} VALUES(?,?,?)`).run(row.owner,row.id,JSON.stringify(row));
 const putAsset=row=>db.prepare('INSERT OR REPLACE INTO assets VALUES(?,?,?)').run(row.id,row.owner,JSON.stringify(row));
 const newTenant={tenant,room:unit,leaseScope:'c'.repeat(64),revision:2,privateLayout:['replacement tenant personal layout']};
 const newAsset={...base,id:other,owner:tenant,placement:{unit,leaseScope:'c'.repeat(64)}};
 putAsset(base);putAsset(newAsset);put('leases',old);put('purchases',proof);
 db.prepare('INSERT INTO housing VALUES(?,?,?)').run(tenant,unit,JSON.stringify(newTenant));
 const getAsset=(actor,id)=>get('SELECT body FROM assets WHERE owner=? AND id=?',actor,id);
 const tx={
  receipt:(actor,event)=>get('SELECT body FROM claims WHERE owner=? AND eventId=?',actor,event),
  ownedAsset:getAsset,
  formerLease:(actor,id)=>get('SELECT body FROM leases WHERE owner=? AND id=?',actor,id),
  purchase:(actor,id)=>get('SELECT body FROM purchases WHERE owner=? AND id=?',actor,id),
  compareAndStore(expected,next){
   return !!db.prepare('UPDATE assets SET body=? WHERE owner=? AND id=? AND body=?')
    .run(JSON.stringify(next),expected.owner,expected.id,JSON.stringify(expected)).changes
  },
  record(r){db.prepare('INSERT INTO claims VALUES(?,?,?)').run(r.owner,r.eventId,JSON.stringify(r))}
 };
 const registry={transaction(fn){
  db.exec('BEGIN IMMEDIATE');
  try{const result=fn(tx);db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }};
 const newTenantState=()=>get('SELECT body FROM housing WHERE tenant=?',tenant);
 return {db,put,putAsset,registry,tx,getAsset,newTenantState,newTenant,newAsset,close:()=>db.close()}
}
test('exact lease expiry returns the same purchased UUID to owner storage and leaves new tenant and same-room property intact',()=>{
 const f=store();
 try{
  assert.equal(recoverOwnedHomeItem({...args,registry:f.registry,world:{epoch,tick:299}}).reason,'former-rental-still-active');
  const expected={ok:true,receipt:{eventId,assetId:item,version:3,storage:'owner-storage',delta:0},replay:false};
  assert.deepEqual(recoverOwnedHomeItem({...args,registry:f.registry}),expected);
  assert.deepEqual(f.getAsset(owner,item),{...base,version:3,placement:null,storage:'owner-storage'});
  assert.deepEqual(recoverOwnedHomeItem({...args,registry:f.registry}),{...expected,replay:true});
  assert.equal(recoverOwnedHomeItem({...args,registry:f.registry,request:{eventId,assetId:other}}).reason,'event-conflict');
  assert.equal(recoverOwnedHomeItem({...args,registry:f.registry,request:{eventId:anotherEvent,assetId:item}}).reason,'no-owned-placed-item');
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM claims').get().n,1);
  assert.deepEqual(f.newTenantState(),f.newTenant);assert.deepEqual(f.getAsset(tenant,other),f.newAsset);
 }finally{f.close()}
});
test('no asset registry, old preview provenance, wrong tenant or missing former-lease receipt yields no write',()=>{
 assert.equal(recoverOwnedHomeItem(args).reason,'asset-register-unavailable');
 for(const [mutate,expected] of [
  [f=>f.db.exec('DELETE FROM purchases'),'purchase-not-verifiable'],
  [f=>f.put('purchases',{...proof,kind:'trial-asset'}),'purchase-not-verifiable'],
  [f=>f.db.exec('DELETE FROM leases'),'former-rental-not-verifiable'],
  [f=>f.put('leases',{...old,scope:'c'.repeat(64)}),'former-rental-not-verifiable'],
  [f=>f.putAsset({...base,owner:tenant}),'no-owned-placed-item'],
  [f=>f.putAsset({...base,placement:{...base.placement,epoch:'forgotten-world'}}),'no-owned-placed-item']
 ]){
  const f=store();
  try{
   mutate(f);
   assert.equal(recoverOwnedHomeItem({...args,registry:f.registry}).reason,expected);
   assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM claims').get().n,0);
   assert.deepEqual(f.newTenantState(),f.newTenant);
  }finally{f.close()}
 }
 assert.equal(recoverOwnedHomeItem({...args,request:{eventId,assetId:'chair'}}).reason,'invalid-request');
});
test('registry CAS or receipt failure never changes asset custody or creates a payment',()=>{
 const f=store();
 try{
  const restore=f.tx.compareAndStore;
  f.tx.compareAndStore=()=>false;
  assert.equal(recoverOwnedHomeItem({...args,registry:f.registry}).reason,'placement-changed');
  f.tx.compareAndStore=restore;
  f.tx.record=()=>{throw Error('forced test receipt rollback')};
  assert.equal(recoverOwnedHomeItem({...args,registry:f.registry}).reason,'asset-register-unavailable');
  assert.deepEqual(f.getAsset(owner,item),base);assert.deepEqual(f.newTenantState(),f.newTenant);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM claims').get().n,0);
 }finally{f.close()}
});
