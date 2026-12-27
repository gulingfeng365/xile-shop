import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {realm,adminCounter,adminSchema} from '../development/society/world63-pop-admin-counter.mjs';
function fixture(){
 const s=new DatabaseSync(':memory:');s.exec(adminSchema);s.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').run(realm,'isolated-nonplayer');
 const db={prepare:q=>({bind:(...v)=>({first:async()=>s.prepare(q).get(...v)??null,run:async()=>({meta:s.prepare(q).run(...v)})})})};return {s,db,p:adminCounter(db)};
}
test('actual packaged hall, two independent commutes, check-in, FIFO, receipts, supplies, restart',async t=>{
 const {s,db,p}=fixture();t.after(()=>s.close());let v=await p.initialize();assert.equal(v.site,'云埠市市政厅');assert.equal(v.receipts.length,0);
 const act=async(op,kind)=>{const r=await p.action({op,kind,expectedRevision:v.seq});if(r.ok)v=r;return r};
 assert.equal((await act('check-in')).reason,'no-new-attendance');assert.equal((await act('submit','register')).reason,'resident-or-form-missing');
 for(const k of ['clerk','resident']){for(let i=0;i<90&&v.people[k].phase!=='arrived';i++)assert.equal((await act('walk-'+k)).ok,true);assert.equal(v.people[k].doors,2);assert.ok(v.people[k].walkedMetres>10)}
 assert.equal((await act('submit','register')).reason,'no-on-duty-clerk');assert.ok((await act('check-in')).ok);
 for(const k of ['register','amend','copy'])assert.ok((await act('submit',k)).ok);
 assert.equal((await act('review','amend')).reason,'case-not-first-in-queue');
 const q={op:'review',kind:'register',expectedRevision:v.seq},parallel=await Promise.all([p.action(q),p.action(q)]);assert.equal(parallel.filter(x=>x.ok&&!x.replayed).length,1);
 v=await adminCounter(db).get();assert.equal(v.receipts.length,1);assert.equal(v.receipts[0].decision,'accepted-for-review');assert.equal(v.supplies,1);
 assert.ok((await p.action(q)).replayed);assert.equal((await act('review','register')).reason,'case-already-decided');
 assert.ok((await act('review','amend')).ok);assert.deepEqual(v.receipts[1].missing,['历史回执']);assert.equal(v.receipts[1].decision,'returned-incomplete');assert.equal(v.minutesUsed,6);assert.equal(v.supplies,0);assert.equal(v.receipts.filter(x=>x.grantsPermit||x.payable).length,0);
 assert.equal((await act('review','copy')).reason,'office-supplies-exhausted');assert.equal(v.queue.length,1);
 t.diagnostic(JSON.stringify({site:v.site,people:v.people,minutes:v.minutesUsed,receipts:v.receipts.map(r=>r.decision)}));
});
test('wrong realm / foreign schema / caller-supplied position cannot grant service',async t=>{
 const {s,p}=fixture();t.after(()=>s.close());s.exec('CREATE VIEW _cf_KV AS SELECT 1 AS key');assert.equal((await p.initialize()).reason,'wrong-isolated-store');s.exec('DROP VIEW _cf_KV; CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value TEXT); INSERT INTO _cf_KV VALUES(\'canary\',\'intact\')');assert.ok((await p.initialize()).ok);assert.equal(s.prepare('SELECT value FROM _cf_KV').get().value,'intact');s.exec('DELETE FROM admin_pilot_session');assert.equal((await p.action({op:'check-in',expectedRevision:0,position:[420,250]})).reason,'invalid-action');
 s.exec('CREATE TABLE another_pilot(x)');assert.equal((await p.initialize()).reason,'wrong-isolated-store');s.exec('DROP TABLE another_pilot');s.prepare('UPDATE admin_pilot_marker SET mode=?').run('formal');assert.equal((await p.initialize()).reason,'wrong-isolated-store');
 assert.equal(s.prepare('SELECT count(*) n FROM admin_pilot_session').get().n,0);
});
