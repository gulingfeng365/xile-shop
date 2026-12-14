import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createOfficialStationStore,stationStoreMessage} from './official-station-read-store.mjs';
const H=x=>x.repeat(64), text=new TextEncoder(),id='c38-ref-test',close=125;
const hx=x=>Buffer.from(x).toString('hex');
async function setup(){
 const raw=new DatabaseSync(':memory:');
 raw.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE xile_new_referendum(id TEXT PRIMARY KEY,registry TEXT,commitment TEXT,end_ms INTEGER,closed_by_ms INTEGER);
  CREATE TABLE xile_ref_publication_seal(election_id TEXT PRIMARY KEY);
  CREATE TABLE xile_ref_publication_revoked(election_id TEXT PRIMARY KEY);
  CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT PRIMARY KEY);
  INSERT INTO xile_new_referendum VALUES('${id}','${H('a')}','${H('b')}',120,NULL);`);
 raw.exec(readFileSync(new URL('./official-station-read-store.sql',import.meta.url),'utf8'));
 const db={prepare:sql=>({bind:(...args)=>({first:async()=>raw.prepare(sql).get(...args)??null})}),withSession(){return this;}};
 const keys=await Promise.all(['directory','roll-witness','tally-auditor'].map(async role=>{
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  return {role,keyId:role,publicKey:hx(await crypto.subtle.exportKey('raw',pair.publicKey)),priv:pair.privateKey};
 }));
 const pins=keys.map(({priv,...x})=>x);
 const sign=async(kind,k,planRoot,serial,payloadRoot)=>hx(await crypto.subtle.sign('Ed25519',k.priv,
  stationStoreMessage({kind,role:k.role,keyId:k.keyId,electionId:id,planRoot,serial,payloadRoot})));
 const sha=async s=>hx(await crypto.subtle.digest('SHA-256',text.encode(s)));
 const stations=[{id:'north',rollRoot:H('1'),registered:{player:0,politicalNpc:20}},
  {id:'south',rollRoot:H('2'),registered:{player:2,politicalNpc:8}}];
 const plan=JSON.stringify({electionId:id,registry:H('a'),commitment:H('b'),closesAt:120,stations});
 const root=await sha(plan),dir=await sign('freeze',keys[0],root,0,root),witness=await sign('freeze',keys[1],root,0,root);
 const insert=(w=witness)=>raw.prepare('INSERT INTO xile_ref_station_plan VALUES(?,?,?,?,?,?,?)')
  .run(id,root,plan,keys[0].keyId,dir,keys[1].keyId,w);
 const args={id,phase:'counting',closedAt:close,asOfGameMs:close+5,playerRegistered:2,politicalNpcRegistered:28};
 const reports=[{stationId:'north',rollRoot:H('1'),evidenceRoot:H('d'),verifiedAt:close+1,reconciledRegistered:{player:0,politicalNpc:20},
  counts:{player:{yes:0,no:0,blank:0,invalid:0},politicalNpc:{yes:11,no:7,blank:0,invalid:0}}}];
 const payload=(serial,extra={})=>JSON.stringify({registry:H('a'),commitment:H('b'),closedAt:close,serial,reports,...extra});
 const seal=()=>raw.prepare('INSERT INTO xile_ref_publication_seal VALUES(?)').run(id);
 const closeNow=()=>raw.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?').run(close,id);
 const signature=async(n,p,k=keys[2])=>sign('counted',k,root,n,await sha(p));
 const publish=(p,x)=>raw.prepare('INSERT INTO xile_ref_station_publication VALUES(?,?,?,?,?,?)').run(id,root,1,p,keys[2].keyId,x);
 const advance=(n,p,x)=>raw.prepare('UPDATE xile_ref_station_publication SET serial=?,payload=?,signature=? WHERE election_id=?').run(n,p,x,id);
 return {db,raw,pins,read:createOfficialStationStore({db,pins}),insert,dir,args,seal,closeNow,payload,signature,publish,advance,keys};
}
test('real signatures and records: pre-close secrecy, one complete station, exact arithmetic, revocation',async()=>{
 const f=await setup();f.insert();
 assert.equal(await f.read(f.args),null);
 f.seal();
 assert.deepEqual(await f.read({...f.args,phase:'open'}),{total:2,completed:null,results:[]});
 const p=f.payload(1),sig=await f.signature(1,p);
 assert.throws(()=>f.publish(p,sig),/closed contest/);
 f.closeNow();f.publish(p,sig);
 const result=await f.read(f.args);
 assert.equal(result.completed,1);assert.equal(result.total,2);
 assert.equal(result.results[0].yes,11);assert.equal(result.results[0].turnoutBp,9000);
 assert.throws(()=>f.insert(),/frozen/);
 assert.throws(()=>f.advance(1,p,sig),/advance/);
 f.raw.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?)').run(id);
 assert.equal(await f.read(f.args),null);
});
test('reject forged historical approval, swapped signer role and stale report',async()=>{
 const a=await setup();a.insert(a.dir);a.seal();assert.equal(await a.read(a.args),null);
 assert.throws(()=>createOfficialStationStore({db:a.db,pins:a.pins.map((v,i)=>i===1?{...v,publicKey:a.pins[0].publicKey}:v)}),/invalid-pins/);
 const f=await setup();f.insert();f.seal();f.closeNow();
 const p=f.payload(1);f.publish(p,await f.signature(1,p,f.keys[0]));
 await assert.rejects(f.read(f.args),/invalid-witness/);
 const q=f.payload(2,{closedAt:close-1});f.advance(2,q,await f.signature(2,q));
 await assert.rejects(f.read(f.args),/stale-checkpoint/);
});
