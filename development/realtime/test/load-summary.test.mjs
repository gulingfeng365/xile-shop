import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {summary,unpack,rows,mixRows} from '../fixtures/load/summary.mjs';

const at=name=>new URL('../evidence/load/'+name+'.json.gz',import.meta.url);
test('all seven five-minute pre-fix processes are retained, failures and incomplete turn counters stay explicit',()=>{
 const first=unpack(at('initial'));
 assert.deepEqual(first.map(q=>q.n),[2,50,200,1000,50,200,1000]);
 assert.deepEqual(first.map(q=>q.online),[2,50,164,800,40,160,627]);
 assert.equal(first.at(-1).mismatches,644);
 assert.ok(first.at(-1).flags.includes('consistency'));
 for(const r of first){
  assert.equal(r.seconds,300);assert.equal(r.observations.length,6);
  assert.equal(r.observations[1].observed,null);
  assert.equal(r.protocolOnly,true);assert.equal(r.lateDrive,null);
 }
});
test('all four rerun populations restore but mixed driving walk gaps and handshake timeouts remain visible',()=>{
 const list=unpack(at('spread'));
 assert.deepEqual(list.map(x=>x.n),[2,50,200,1000]);
 for(const r of list){
  assert.equal(r.online,r.n);assert.equal(r.server,r.n);
  assert.equal(r.conflicts+r.mismatches+r.remaining+r.unresolved,0);
  assert.ok(r.observations[1].observed>0);
 }
 const n=list.at(-1);
 assert.equal(n.observations[1].nearWalk.p95,137);
 assert.equal(n.observations[2].nearWalk.p95,182);
 assert.ok(n.flags.includes('walking'));assert.equal(n.timeout,73);
 assert.equal(n.rowsPerS,26.453);assert.match(rows(list),/100\/137\/198/);
});
test('incomplete, private and irreconcilable fixture results cannot enter the archive',()=>{
 const [raw]=JSON.parse(gunzipSync(readFileSync(at('spread'))));
 for(const edit of [q=>q.token='bad',q=>q.local=false,q=>q.revision=null,
   q=>q.server.checkpointRows++,q=>q.client.byPhase.walking.turns++,q=>q.client.online=9999,
   q=>delete q.client.byPhase.npc,q=>q.client.byPhase.walking.walking.p95=1]){
  const next=structuredClone(raw);edit(next);
  assert.throws(()=>summary(next));
 }
});

test('hot reruns keep each session, count all reanchors and retain latency failures',()=>{
 const list=unpack(at('hot'));
 assert.deepEqual(list.map(r=>r.n),[50,200,1000]);
 for(const r of list){
  assert.equal(r.seconds,300);assert.equal(r.scenario,'hot');
  assert.equal(r.setups,r.n*2);assert.equal(r.offline,r.n);
  assert.equal(r.online,r.n);assert.equal(r.server,r.n);
  assert.equal(r.timeout+r.remaining+r.mismatches+r.conflicts+r.unresolved,0);
  assert.equal(r.reanchored,r.lateDrive);
 }
 const q=list.at(-1);
 assert.equal(q.reanchored,4746);
 assert.equal(q.observations[1].nearWalk.p95,217);
 assert.deepEqual(q.flags,['walking','driving','remote-data']);
 assert.ok(readFileSync(new URL('../evidence/load/REPORT.md',import.meta.url),'utf8').includes(rows(list)));
});

test('orders, original receipts and control-city failures stay separate from display and HTTP success',()=>{
 const list=unpack(at('mixed-initial'));
 const [daily,meeting]=list;
 assert.deepEqual(list.map(q=>q.commerce.sent),[92,100]);
 assert.deepEqual(list.map(q=>q.commerce.authority),[92,100]);
 assert.deepEqual(list.map(q=>q.commerce.settled),[92,100]);
 assert.deepEqual(list.map(q=>q.commerce.amount),[1380,1500]);
 assert.equal(meeting.commerce.httpErrors,22);
 assert.equal(meeting.commerce.misrouted,0);
 assert.equal(meeting.commerce.duplicates,3);
 assert.equal(meeting.commerce.orders.filter(r=>r.city==='crossCity').reduce((s,r)=>s+r.settled,0),68);
 assert.equal(daily.commerce.orders.filter(r=>r.city==='crossCity').some(r=>r.sent),false);
 assert.equal(meeting.observations[1].otherTurn.p95,663);
 for(const flag of ['coverage','disconnect','control-delay','crowd','transaction-error'])assert.ok(meeting.flags.includes(flag));
 const report=readFileSync(new URL('../evidence/load/MIXED.md',import.meta.url),'utf8');
 for(const view of [mixRows(list),rows(list)])assert.ok(report.includes(view));
 const trial=()=>JSON.parse(gunzipSync(readFileSync(at('mixed-initial'))))[1];
 const lost=trial();lost.client.commerce.stats.during.local.pending++;
 assert.throws(()=>summary(lost),/transaction coverage/);
 const copy=trial();copy.server.commerce.shops[0].receipts++;
 assert.throws(()=>summary(copy),/owner imbalance/);
 const wrong=trial();wrong.client.commerce.misrouted++;
 assert.ok(summary(wrong).flags.includes('business'));
 const active=trial();active.server.commerce.pending++;
 assert.ok(summary(active).flags.includes('unresolved'));
 const empty=trial();delete empty.server.commerce;
 assert.throws(()=>summary(empty),/missing business/);
});
test('steady records retain the original short hash and a verified source anchor',()=>{
 const list=unpack(at('steady-spread'));
 const first=JSON.parse(gunzipSync(readFileSync(at('steady-spread'))))[0];
 assert.equal(first.sourceVerification.recordedRevision,'9ee1511e');
 assert.equal(first.sourceVerification.files,462);
 assert.equal(list[0].seconds,1800);
 assert.equal(list[0].observations[1].nearWalk.p95,109);
 assert.equal(list[0].observations[1].turn.p95,162);
 assert.equal(list[0].online,2);
 assert.deepEqual(list.map(x=>x.n),[2,50]);
 for(const q of list){
  assert.equal(q.online,q.n);assert.equal(q.server,q.n);
  assert.equal(q.seconds,1800);assert.equal(q.observations.length,6);
  assert.equal(q.timeout+q.remaining+q.mismatches+q.conflicts+q.unresolved,0);
  assert.equal(q.reanchored,q.lateDrive);
 }
 assert.equal(list[1].lateDrive,10);
 assert.equal(list[1].observations[1].nearWalk.p95,111);
 assert.equal(list[1].observations[2].drive.p50,80);
 assert.ok(readFileSync(new URL('../evidence/load/REPORT.md',import.meta.url),'utf8').includes(rows(list)));
 first.revision='0'.repeat(40);
 assert.throws(()=>summary(first),/source verification/);
});

test('merged thousand-person street reports every outage, slow turn and the slower recovery',()=>{
 const trial=JSON.parse(gunzipSync(readFileSync(at('hot-merged'))))[0];
 const q=summary(trial);
 assert.deepEqual([q.scenario,q.n,q.server,q.online,q.seconds],['hot',1000,1000,1000,300]);
 assert.equal(q.timeout+q.conflicts+q.mismatches+q.remaining+q.unresolved,0);
 assert.deepEqual(q.observations.slice(1).map(r=>r.nearWalk.p95),[121,169,177,124,143]);
 assert.deepEqual(q.observations.slice(1).map(r=>r.turn.p95),[217,207,222,236,285]);
 assert.deepEqual(q.observations.slice(1).map(r=>r.broadcast.p95),[69,75,68,83,97]);
 assert.equal(q.observations.reduce((s,r)=>s+r.late,0),80);
 assert.equal(trial.client.handshakes.reconnect.ready.p95,902);
 assert.equal(trial.server.peakNPC,200);
 assert.equal(trial.client.min,1200);assert.equal(trial.client.max,1200);
 assert.ok(readFileSync(new URL('../evidence/load/REPORT.md',import.meta.url),'utf8').includes(rows([q])));
});

test('five-minute mixed sessions keep the traffic and dispersion misses even when all receipts reconcile',()=>{
 const list=unpack(at('mixed-five'));
 assert.deepEqual(list.map(q=>q.commerce.settled),[166,167]);
 assert.deepEqual(list.map(q=>q.commerce.amount),[2490,2505]);
 assert.deepEqual(list.map(q=>q.flags),[['walking','remote-data'],['driving']]);
 for(const q of list){
  assert.equal(q.online,1000);assert.equal(q.server,1000);
  assert.equal(q.seconds,300);assert.equal(q.audience,null);
  assert.equal(q.commerce.recovered,23);
  assert.equal(q.commerce.suppressedSuccess,23);
  assert.equal(q.commerce.pending+q.commerce.duplicates+q.commerce.misrouted,0);
 }
 assert.deepEqual(list[1].observations.map(x=>x.otherWalk.p95),[118,159,155,119]);
 assert.deepEqual(list[1].observations.map(x=>x.peak),[20,650,650,20]);
 const report=readFileSync(new URL('../evidence/load/MIXED.md',import.meta.url),'utf8');
 for(const view of [mixRows(list),rows(list)])assert.ok(report.includes(view));
});
