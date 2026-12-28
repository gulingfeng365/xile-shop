import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {summary,unpack,rows} from '../fixtures/load/summary.mjs';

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
