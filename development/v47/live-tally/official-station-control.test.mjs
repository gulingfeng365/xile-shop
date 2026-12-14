import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createOfficialStationControl} from './official-station-control.mjs';
import {createOfficialStationStore} from './official-station-read-store.mjs';
const h=c=>c.repeat(64),id='c38-ref-control',rev='1',now=Date.now(),world=1798200000000,open=world+60000,end=open+1000;
const hex=x=>Buffer.from(x).toString('hex');
const bytes=x=>new Uint8Array(x);
async function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON');
 for(const file of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority','referendum-revocation-barrier','official-station-read-store'])
  sql.exec(readFileSync(new URL('./'+file+'.sql',import.meta.url),'utf8'));
 const stmt=(q,...v)=>sql.prepare(q).run(...v);
 stmt('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,h('a'),rev,world,now,
  open,end,h('b'),h('c'),h('d'),h('e'),1,20,25000000,JSON.stringify(Array.from({length:500},(_,i)=>({first:i*50000+1,count:50000,registered:i===0?20:0}))),'private-test');
 stmt('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,h('a'),rev,world+1);
 const manifest=JSON.stringify({worldMs:world,text:'合成测试场次'});
 stmt('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)',id,manifest,h('f'),'ca','1'.repeat(128),'au','2'.repeat(128));
 const db={prepare:q=>({bind:(...v)=>({first:async()=>sql.prepare(q).get(...v)??null,
  run:async()=>({meta:{changes:Number(stmt(q,...v).changes)}})})}),withSession(){return this;}};
 const signers=await Promise.all(['directory','roll-witness','tally-auditor'].map(async role=>{
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  return {role,keyId:role,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),
   sign:async b=>hex(bytes(await crypto.subtle.sign('Ed25519',pair.privateKey,b)))};
 }));
 let clock=world+5;let report;
 const station={id:'qa-north',rollRoot:h('7'),registered:{player:1,politicalNpc:20}};
 const control=createOfficialStationControl({db,signers,readWorldClock:()=>({rate:50,worldMs:clock}),
  readApprovedPreset:()=>({verified:true,authorityPin:h('f'),snapshotRoot:h('8')}),
  readFrozenStations:x=>({scope:'official-frozen-stations',electionId:x.id,...x,stations:[station]}),
  readAuditedTally:x=>({scope:'official-station-reconciliation',...x,reports:report?[report]:[]})});
 const read=createOfficialStationStore({db,pins:signers});
 return {sql,stmt,control,read,station,close(){stmt('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?',end,id);clock=end+10;},
  setClock(v){clock=v;},setReport(yes=12){report={stationId:station.id,rollRoot:station.rollRoot,evidenceRoot:h('9'),verifiedAt:end+1,
  reconciledRegistered:station.registered,counts:{player:{yes:1,no:0,blank:0,invalid:0},politicalNpc:{yes,no:3,blank:0,invalid:0}}};}};
}
test('freeze before opening, publish after closing, preserve completed stations and mask revocation',async()=>{
 const f=await fixture();
 await assert.rejects(f.control.publishCount(id),/voting-not-closed/);
 const frozen=await f.control.freeze(id);assert.equal(frozen.replayed,false);
 assert.equal((await f.control.freeze(id)).replayed,true);
 f.close();f.setReport();
 assert.deepEqual(await f.control.publishCount(id),{completed:1,replayed:false});
 assert.deepEqual(await f.control.publishCount(id),{completed:1,replayed:true});
 const context={id,phase:'counting',closedAt:end,asOfGameMs:end+10,playerRegistered:1,politicalNpcRegistered:20};
 const view=await f.read(context);assert.equal(view.completed,1);assert.equal(view.results[0].yes,13);
 f.setReport(10);await assert.rejects(f.control.publishCount(id),/completed-station-changed/);
 f.stmt('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES (?,?)',id,now);
 assert.equal(await f.read(context),null);await assert.rejects(f.control.publishCount(id),/unsealed-or-revoked/);
});
test('no station map may first be inserted after the polls opened',async()=>{
 const f=await fixture();f.setClock(open);
 await assert.rejects(f.control.freeze(id),/freeze-window/);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM xile_ref_station_plan').get().n,0);
});
