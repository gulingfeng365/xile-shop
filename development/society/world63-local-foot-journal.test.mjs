import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLocalFootJournal,localFootScopeKey} from './world63-local-foot-journal.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const scope={domain:'isolated-fixture',owner:'apricot-local-v1',uid:'only-user',cid:'only-role',
 generation:1,worldEpoch:'formal-v1:100',topologyVersion:'local-actual-map',fence:'exclusive-cutover-v1'};
const actor={uid:scope.uid,cid:scope.cid,generation:scope.generation,worldEpoch:scope.worldEpoch};
const foot={...actor,topologyVersion:scope.topologyVersion,source:'initial-street-placement',room:'street',
 sequence:0,receipt:'initial-fixture-receipt',worldMs:100_000,motionMs:0,clockRevision:7,
 x:7948180,y:8328836,worldVersion:2};
const world=expand(region(simulate(0)),0,()=>{});
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'world63-local-journal-')),localPath=join(dir,'do.sqlite');
 let local=new DatabaseSync(localPath),replica=new DatabaseSync(join(dir,'checkpoint.sqlite'));
 t.after(()=>{local.close();replica.close();rmSync(dir,{force:true,recursive:true})});
 replica.exec(readFileSync(new URL('./world63-local-foot-checkpoint.sql',import.meta.url),'utf8'));
 replica.prepare('INSERT INTO local_motion_checkpoint_scope VALUES(1,?)').run(localFootScopeKey(scope));
 // Real SQLite executes the same SQL/transactions as storage.sql.
 const storage={sql:{exec(q,...args){const st=local.prepare(q);return st.columns().length?st.all(...args):(st.run(...args),[])}},
  transactionSync(fn){local.exec('BEGIN IMMEDIATE');try{const result=fn();local.exec('COMMIT');return result}
   catch(e){local.exec('ROLLBACK');throw e}}};
 let wall=100,clockMs=0,offset=0,coverage=true,fence=scope.fence,bodies=[],cutover=true;
 const observe=({scope:s,foot:p})=>({source:'local-owner-scene-v1',scope:localFootScopeKey(s),actor,actorActive:true,
  fence,sequence:p.sequence,receipt:p.receipt,worldVersion:2,groundRevision:world.busGroundRevision(),
  sampledWallMs:wall-offset,clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,
   revision:7,worldMs:100_000+Math.floor(clockMs*1.5),motionMs:clockMs},
  coverage:{vehicles:coverage,parked:true,pedestrians:true,closures:true,seats:true},bodies});
 const create=(s=scope)=>createLocalFootJournal({scope:s,world,storage,observe,now:()=>wall,
  initialProof:()=>({source:'exclusive-verified-first-placement-cutover-v1',scope:localFootScopeKey(scope),
   legacyWriterClosed:cutover,foot})});
 let journal=create(),calls=0,offline=false,loseAck=false;
 const remote={prepare(q){calls++;if(offline)throw Error('remote offline');const st=replica.prepare(q);return {bind(...args){
  return {async run(){st.run(...args);if(loseAck){loseAck=false;throw Error('simulated lost remote acknowledgement')}},
   async first(){return st.get(...args)}};
 }}}};
 return {get journal(){return journal},storage,remote,replica,actor,create,
  reopen(){local.close();local=new DatabaseSync(localPath);journal=create()},
  time(ms){clockMs=ms;wall+=400},offset(v){offset=v},fence(v){fence=v},coverage(v){coverage=v},
  cutover(v){cutover=v},bodies(v){bodies=v},offline(v){offline=v},loseAck(){loseAck=true},calls:()=>calls};
}
const step=(j,sequence,direction='east',requestId='request-'+sequence)=>j.step(actor,{sequence,direction,requestId});

test('actual mapped birth sidewalk: local atomic steps remain authoritative after SQLite close/reopen, D1 deliberately offline',async t=>{
 const f=setup(t);f.offline(true);
 assert.equal(f.journal.initialize().ok,true);f.time(400);
 const one=step(f.journal,1);assert.ok(one.ok,JSON.stringify(one));
 assert.equal(one.foot.x,foot.x+12);assert.equal(f.calls(),0);
 f.reopen();assert.deepEqual(f.journal.snapshot(),one.foot);
 const repeated=step(f.journal,1);assert.equal(repeated.replayed,true);assert.equal(repeated.receipt,one.receipt);
 assert.equal(step(f.journal,1,'north').code,'request-conflict');
 assert.equal(step(f.journal,2).code,'step-blocked'); // actual 340ms minimum
 f.time(800);const two=step(f.journal,2);assert.ok(two.ok,JSON.stringify(two));
 assert.equal(two.foot.x,foot.x+24);assert.equal(f.calls(),0);
 assert.equal((await f.journal.flush(f.remote)).code,'checkpoint-unavailable');
 f.reopen();assert.deepEqual(f.journal.snapshot(),two.foot);
 assert.equal(f.replica.prepare('SELECT count(*) n FROM local_motion_checkpoint').get().n,0);
});
test('local clock freshness remains 100ms, scene completeness, obstacles, epoch fence and persisted stop fail closed',t=>{
 const f=setup(t);f.cutover(false);assert.equal(f.journal.initialize().code,'cutover-unproven');
 f.cutover(true);assert.ok(f.journal.initialize().ok);f.time(400);
 f.offset(101);assert.equal(step(f.journal,1).code,'scene-unavailable');
 f.offset(0);f.coverage(false);assert.equal(step(f.journal,1).code,'scene-unavailable');
 f.coverage(true);f.bodies([{x:foot.x+12,y:foot.y,level:'surface',c:1,s:0,halfLength:8,halfWidth:8}]);
 assert.equal(step(f.journal,1).code,'step-blocked');
 f.bodies([]);f.fence('new-fence');assert.equal(step(f.journal,1).code,'scene-unavailable');
 f.fence(scope.fence);assert.equal(f.journal.step({...actor,generation:2},{requestId:'other',sequence:1,direction:'east'}).code,'invalid-intent');
 assert.equal(f.journal.snapshot().sequence,0);
 const wrong=f.create({...scope,fence:'another-owner'});assert.equal(wrong.initialize().code,'wrong-owner-or-stopped');assert.equal(wrong.snapshot(),null);
 assert.equal(f.journal.stop(),true);f.reopen();assert.equal(f.journal.snapshot(),null);
 assert.equal(f.journal.initialize().code,'wrong-owner-or-stopped');assert.equal(step(f.journal,1).code,'owner-unavailable');
});
test('checkpoint chain is delayed, retry-safe after lost remote acknowledgement, read-only replica never regresses owner',async t=>{
 const f=setup(t);assert.ok(f.journal.initialize().ok);f.time(400);assert.ok(step(f.journal,1).ok);
 const before=f.journal.snapshot();f.loseAck();
 assert.equal((await f.journal.flush(f.remote)).code,'checkpoint-unavailable');
 assert.equal(f.replica.prepare('SELECT count(*) n FROM local_motion_checkpoint').get().n,1);
 f.reopen();assert.deepEqual(f.journal.snapshot(),before);
 assert.deepEqual(await f.journal.flush(f.remote),{ok:true,sent:2,pending:false});
 assert.deepEqual(await f.journal.flush(f.remote),{ok:true,sent:0,pending:false});
 const rows=f.replica.prepare('SELECT * FROM local_motion_checkpoint ORDER BY sequence').all();
 assert.equal(rows.length,2);assert.equal(rows[1].previous,rows[0].receipt);assert.equal(rows[1].receipt,before.receipt);
 assert.throws(()=>f.replica.prepare('UPDATE local_motion_checkpoint SET body=? WHERE sequence=1').run('{}'),/immutable-checkpoint/);
 f.time(800);assert.ok(step(f.journal,2).ok);assert.equal(JSON.parse(rows[1].body).sequence,1);
 assert.equal(f.journal.snapshot().sequence,2);f.reopen();assert.equal(f.journal.snapshot().sequence,2);
});

test('head update failure rolls back the physical event, successful retry writes exactly one event',t=>{
 const f=setup(t);assert.ok(f.journal.initialize().ok);f.time(400);
 f.storage.sql.exec("CREATE TRIGGER inject_head_fault BEFORE UPDATE ON local_foot_head BEGIN SELECT RAISE(ABORT,'injected-head-failure'); END");
 assert.throws(()=>step(f.journal,1),/injected-head-failure/);
 assert.equal(f.journal.snapshot().sequence,0);
 assert.equal(f.storage.sql.exec('SELECT count(*) n FROM local_foot_event')[0].n,1);
 f.storage.sql.exec('DROP TRIGGER inject_head_fault');f.reopen();
 assert.ok(step(f.journal,1).ok);assert.equal(f.journal.snapshot().sequence,1);
 assert.equal(f.storage.sql.exec('SELECT count(*) n FROM local_foot_event')[0].n,2);
});
