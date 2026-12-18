import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readOfficialPayEvidence} from './world63-official-pay-evidence.mjs';
import {createJournalReader} from '../../site/city2d-personal-journal.js';

test('original bank receipts mark verified private journal wages, not escrow or historic entries',async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec('CREATE TABLE society_receipts(actor TEXT, request_id TEXT, world_ms INTEGER, delta INTEGER, version INTEGER, command TEXT)');
 // Preexisting record only. No payment handler, balance table, wallet/bank
 // write or world-time action is invoked by this read-path test.
 sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('existing-role','approved-pay-123',100,12,3,'{"type":"pay"}');
 const db={prepare(query){
  const q=sql.prepare(query);
  return {bind:(...params)=>({all:()=>({results:q.all(...params)})})}
 }};
 const person={privatePaidShifts:[{request:'approved-pay-123',worldMs:100,firm:6,role:0,amount:12}]};
 const before=sql.prepare('SELECT total_changes() n').get().n;
 const confirmed=await readOfficialPayEvidence(db,'existing-role',person,3);
 assert.deepEqual(confirmed,[{kind:'work.paid',firm:6,role:0,worldMs:100,amountMinor:12,settlement:'full',bankConfirmed:true}]);
 assert.deepEqual(await readOfficialPayEvidence(db,'other-role',person,3),[]);
 assert.deepEqual(await readOfficialPayEvidence(db,'existing-role',person,2),[]);
 assert.deepEqual(await readOfficialPayEvidence(db,'existing-role',{work:{escrow:12}},3),[]);
 assert.equal(sql.prepare('SELECT total_changes() n').get().n,before);
 const legacy={kind:'work.paid',firm:6,role:0,worldMs:50,amountMinor:8,settlement:'early'};
 const reader=createJournalReader(async()=>Response.json({coverage:'recorded-only',appointmentHistory:[],
  employmentHistory:[...confirmed,legacy,{...legacy,bankConfirmed:true}],lineageHistory:[]}));
 await reader.load();const jobs=reader.state().data.jobs;
 assert.equal(jobs[0].bankConfirmed,true);assert.equal(jobs[1].bankConfirmed,undefined);assert.equal(jobs[2].bankConfirmed,undefined);
 const source=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 const amount=source.match(/\(row\.amountMinor===undefined\?'':row\.bankConfirmed[\s\S]*? 元'\)/)?.[0];
 assert.ok(amount,'actual personal journal label source');
 const show=new Function('row','return '+amount);
 assert.equal(show(jobs[0]),' · 银行实收 12 联邦币');
 assert.equal(show(jobs[1]),' · 提前结算记录 8 元');
 assert.equal(show({kind:'job.started'}),'');
});
