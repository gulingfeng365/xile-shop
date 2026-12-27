import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {realm,financePilot,financeSchema} from '../development/society/world63-pop-finance-reconcile.mjs';
const owner=s=>financePilot({prepare:q=>({bind:(...v)=>({first:async()=>s.prepare(q).get(...v)??null,run:async()=>({meta:s.prepare(q).run(...v)})})})});
function seed(s){s.exec(financeSchema);s.prepare('INSERT INTO finance_pilot_marker VALUES(?,?)').run(realm,'isolated-nonplayer-v1');return owner(s);}
test('bank walks and actual duty, deterministic reconciliation, fee transfers, concurrent retry and restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'finance-')),file=join(dir,'pilot.sqlite');let s=new DatabaseSync(file),p=seed(s);t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true})});
 let v=await p.initialize();assert.equal(v.site,'云埠市商业银行');assert.equal(v.balance,95);assert.equal(v.officeFees,0);
 const act=async(op,actor,statement)=>{const r=await p.action({op,actor,statement,rev:v.seq});if(r.ok)v=r;return r};
 assert.equal((await act('sign-in','teller')).reason,'cannot-check-in');assert.equal((await act('submit-statement','applicant','match')).reason,'both-parties-and-duty-required');
 for(const k of ['teller','applicant']){for(let i=0;i<150&&v.people[k].phase!=='arrived';i++)assert.ok((await act('walk',k)).ok);assert.equal(v.people[k].doors,2);assert.ok(v.people[k].walkedMetres>15)}
 assert.equal((await act('submit-statement','applicant','match')).reason,'both-parties-and-duty-required');assert.equal((await act('sign-in','applicant')).reason,'cannot-check-in');assert.ok((await act('sign-in','teller')).ok);
 for(const k of ['match','mismatch','wrongOwner','duplicateLine'])assert.ok((await act('submit-statement','applicant',k)).ok);
 assert.equal((await act('reconcile','applicant','match')).reason,'not-pending-or-wrong-worker');
 const q={op:'reconcile',actor:'teller',statement:'match',rev:v.seq},z=await Promise.all([p.action(q),p.action(q)]);assert.equal(z.filter(x=>x.ok&&!x.replayed).length,1);
 s.close();s=new DatabaseSync(file);p=owner(s);v=await p.get();assert.ok((await p.action(q)).replayed);assert.equal(v.balance,92);assert.equal(v.officeFees,3);assert.equal(v.cases.match.state,'verified-training-statement');
 for(const k of ['mismatch','wrongOwner','duplicateLine'])assert.ok((await act('reconcile','teller',k)).ok);
 assert.deepEqual([v.cases.mismatch.reason,v.cases.wrongOwner.reason,v.cases.duplicateLine.reason],['closing-balance-mismatch','wrong-account-holder','duplicate-voucher-line']);
 assert.equal(v.cases.match.fee,3);for(const k of ['mismatch','wrongOwner','duplicateLine'])assert.equal(v.cases[k].fee,0);
 assert.equal(v.balance+v.officeFees,95);assert.equal(v.staffMinutes,8);assert.equal(v.accountEntries.length,4);assert.equal(Object.values(v.cases).every(x=>x.grantsAnyFinancialRights===false),true);
 assert.equal((await act('reconcile','teller','match')).reason,'not-pending-or-wrong-worker');
 t.diagnostic(JSON.stringify({site:v.site,people:v.people,balances:[v.balance,v.officeFees],minutes:v.staffMinutes,results:Object.values(v.cases).map(x=>x.state)}));
});
test('foreign realm, table and external data fail',async t=>{
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());const p=seed(s);s.exec('CREATE TABLE bank_accounts(amount)');assert.equal((await p.initialize()).reason,'wrong-realm');
 assert.equal((await p.action({op:'reconcile',actor:'teller',statement:'match',rev:0,balance:100})).reason,'invalid-request');
 s.exec('DROP TABLE bank_accounts');s.prepare('UPDATE finance_pilot_marker SET mode=?').run('formal');assert.equal((await p.initialize()).reason,'wrong-realm');
});
