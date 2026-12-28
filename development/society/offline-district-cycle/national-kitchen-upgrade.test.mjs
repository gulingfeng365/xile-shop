import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {censusStore} from './national-store.mjs';
import {currentEdition,editionOf,policy} from './national-editions.mjs';

// Independent tiny historical frames, including a district already settled
// on an interrupted day. Do not regenerate the old bytes with today's codec.
const layout=['settled','pending'].map(district=>({district,population:2}));
const book={capacity:1,units:1,flags:new Uint8Array(2),families:Uint32Array.of(0,2)};
const digest=(...parts)=>parts.reduce((h,x)=>h.update(x),createHash('sha256')).digest('hex');
const marker=(v,legacyRoles)=>digest('c38-local-day-v'+v,...(legacyRoles&&v>=7?['keep-pre-v7-roles']:[]),
 JSON.stringify(layout),'[]','[]');
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);

function install(path,v,legacyRoles){
 const db=new DatabaseSync(path);
 try{
  db.exec(`CREATE TABLE local_census_version(id INTEGER PRIMARY KEY,version TEXT);
   CREATE TABLE local_census_day(district TEXT PRIMARY KEY,day INTEGER,body TEXT,flags BLOB,pressure BLOB,cash BLOB,digest TEXT)`);
  const version=marker(v,legacyRoles);
  db.prepare('INSERT INTO local_census_version VALUES(1,?)').run(version);
  const report={...layout[0],day:1,households:1,jobs:1,units:1};
  const flags=Buffer.from([44,17]),pressure=Buffer.from([0,0]),cash=bytes(Float64Array.of(41));
  const extra=[];
  if(v>=4){
   db.exec(`CREATE TABLE local_census_careers(district TEXT PRIMARY KEY,extra BLOB);
    CREATE TABLE local_census_supply(id INTEGER PRIMARY KEY,day INTEGER,body TEXT,digest TEXT)`);
   const body=JSON.stringify({source:{},transfers:[]});
   report.policy='c38-local-day-v'+v;
   report.supplyDigest=digest(version,'1',body);
   db.prepare('INSERT INTO local_census_supply VALUES(1,1,?,?)').run(body,report.supplyDigest);
   extra.push(Float64Array.of(820),Uint32Array.of(1,36,14));
   if(v>=8)extra.push(Int32Array.of(0));
   if(v>=6)extra.push(Uint32Array.of(0));
   if(v>=5)extra.push(Uint32Array.of(2));
   if(v>=13)extra.push(Uint16Array.of(34));
   if(v>=15)extra.push(Uint16Array.of(3),Uint16Array.of(89));
   if(v>=5)extra.push(Uint16Array.of(2),Uint8Array.of(36,2,0));
   if(v>=13)extra.push(Uint8Array.of(1,2,3));
   extra.push(Uint8Array.of(0,8,0,1,8,0));
   db.prepare('INSERT INTO local_census_careers VALUES(?,?)').run('settled',Buffer.concat(extra.map(bytes)));
  }
  const body=JSON.stringify(report),checksum=digest('1',body,flags,pressure,cash,...extra.map(bytes));
  db.prepare('INSERT INTO local_census_day VALUES(?,1,?,?,?,?,?)').run('settled',body,flags,pressure,cash,checksum);
  return {checksum,report};
 }finally{db.close()}
}

test('upgrading every prior v3+ edition never replays a settled district or changes its wallet, rank, receipt or shipment',t=>{
 const dir=mkdtempSync(join(tmpdir(),'national-kitchen-history-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 assert.ok(currentEdition>=16);
 assert.equal(policy,'c38-local-day-v'+currentEdition);
 for(let v=3;v<currentEdition;v++)for(const legacyRoles of v<7?[true]:[false,true]){
  const path=join(dir,v+'-'+legacyRoles+'.db'),old=install(path,v,legacyRoles);
  const open=readOnly=>censusStore(path,layout,[],[],{readOnly});
  const read=store=>{
   assert.equal(store.legacyRoles,legacyRoles);
   const saved=store.read(layout[0],book);
   assert.equal(saved.digest,old.checksum);
   assert.deepEqual(saved.report,old.report);
   assert.equal(saved.cash[0],41);assert.equal(saved.pressure[1],0);
   if(v>=4){
    assert.equal(editionOf(saved.report.policy),v);
    assert.equal(saved.careers.holders[0],1);assert.equal(saved.careers.funds[0],820);
    assert.equal(saved.careers.experience[0],8);assert.equal(saved.pantry[0],1);
   }
   if(v>=5)assert.deepEqual([saved.receipts.spent[0],saved.receipts.benefits[0]],[36,2]);
   assert.equal(!!saved.careers?.relief,v>=6);assert.equal(!!saved.receipts?.joint,v>=8);
   if(v>=13)assert.deepEqual([saved.receipts.orders[0],...saved.receipts.plates,saved.receipts.aid[0]],[34,1,2,3]);
   else for(const field of ['orders','plates','aid'])assert.equal(saved.receipts?.[field],undefined);
   if(v>=15)assert.deepEqual([saved.receipts.insurance[0],saved.receipts.periodIncome[0]],[3,89]);
   else assert.equal(saved.receipts?.periodIncome,undefined);
   return saved;
  };
  let store=open(true),before;
  try{before=read(store);assert.throws(()=>store.prepare(1),/read-only/)}finally{store.close()}
  store=open(false);
  let plan;
  try{
   plan=store.prepare(1);
   assert.equal(plan.ids.size,1);assert.equal(plan.ids.get('settled').digest,old.checksum);
   if(v>=4)assert.equal(plan.digest,old.report.supplyDigest);
   assert.deepEqual(read(store),before);
   assert.deepEqual(store.reports(1).reports,[old.report]);
  }finally{store.close()}
  const check=new DatabaseSync(path,{readOnly:true});
  try{assert.equal(check.prepare('SELECT version FROM local_census_version').get().version,marker(currentEdition,legacyRoles))}
  finally{check.close()}
  store=open(false);
  try{
   assert.equal(store.prepare(1).digest,plan.digest);
   assert.deepEqual(read(store),before);
   assert.equal(store.read(layout[1],book),null);
   if(v>=10){
    // New receipts have their own columns. Verify that nonzero values
    // round-trip without shifting the other district's older byte layout.
    const pending=structuredClone(before);
    pending.report={...pending.report,...layout[1],policy,supplyDigest:plan.digest};
    Object.assign(pending.receipts,{openPockets:Uint32Array.of(10),pockets:Uint32Array.of(15),insurance:Uint16Array.of(1),periodIncome:Uint16Array.of(15),orders:Uint16Array.of(34),plates:Uint8Array.of(1,2),aid:Uint8Array.of(3)});
    store.commit(layout[1],null,pending,plan);
    assert.equal(store.prepare(1).complete,true);
    assert.deepEqual(store.reports(1).reports.map(r=>r.policy),[old.report.policy,policy]);
    const upgraded=store.read(layout[1],book);
    assert.equal(upgraded.report.policy,policy);
    assert.deepEqual(upgraded.receipts,pending.receipts);
    assert.deepEqual(upgraded.careers,pending.careers);
    assert.deepEqual(read(store),before);
   }
  }finally{store.close()}
 }
});
