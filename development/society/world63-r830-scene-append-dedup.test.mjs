import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {R830_SCENE_PATCH,R830_SCENE_PINS} from '../../tools/world63-r830-scene-point-reuse.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const moduleFrom=async s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
test('exact packed final append check only coalesces identical active scopes; revoked or divergent still fails',async t=>{
 const after=readFileSync(new URL('./pop-formal-append-scene-runtime.mjs',import.meta.url),'utf8');
 assert.equal(sha(after),R830_SCENE_PINS.after.append);
 let before=after;
 for(const [kind,a,b]of [...R830_SCENE_PATCH.ops].reverse())if(kind==='append'){
  assert.equal(before.split(b).length,2);before=before.replace(b,a);
 }
 assert.equal(sha(before),R830_SCENE_PINS.parent.append);
 const old=(await moduleFrom(before)).createAppendSceneReadRuntime(async()=>{}),next=(await moduleFrom(after)).createAppendSceneReadRuntime(async()=>{});
 const n=new DatabaseSync(':memory:');t.after(()=>n.close());
 n.exec("CREATE TABLE society_pop_append_tranche_activations(epoch_id TEXT,epoch_at INTEGER,tranche_id TEXT,activation_id TEXT,approval_id TEXT);CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT,c38_manifest_id TEXT);CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT);CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);INSERT INTO society_pop_append_tranche_activations VALUES('fixture',2,'t','a','p');INSERT INTO society_pop_append_tranche_scope VALUES('t','m');");
 let reads=0;const db={prepare(s){const st=n.prepare(s);return {bind(...a){return {first:async()=>{reads++;return st.get(...a)}}}}}};
 const scope={epochId:'fixture',epochAt:2},a={append:true,planHash:'t',activationId:'a',approvalId:'p',total:10},b={...a,total:20},shards=new Map([['district1',a],['district2',b]]);
 const slot=R830_SCENE_PATCH.ops.find(x=>x[1].startsWith('for(const shard of appendShards.values())'));assert.ok(slot);
 // Exact packed loop, with real original and candidate append runtime and
 // real SQLite read statements. No mock result for an authority check.
 const make=s=>new AsyncFunction('appendShards','appendScene','t','r','publicVisual','batchVisual','J4',s+';return true'),oldLoop=make(slot[1]),newLoop=make(slot[2]);
 assert.equal(await oldLoop(shards,old,db,scope,true,true,()=>false),true);const oldReads=reads;reads=0;
 assert.equal(await newLoop(shards,next,db,scope,true,true,()=>false),true);assert.equal(reads,1);assert.equal(oldReads,2);
 assert.notEqual(next.activeScopeKey(scope,a),next.activeScopeKey(scope,{...a,approvalId:'other'}));
 reads=0;assert.equal(await newLoop(new Map([['1',a],['2',{...b,approvalId:'other'}]]),next,db,scope,true,true,()=>false),false);assert.equal(reads,2);
 n.exec("INSERT INTO society_pop_append_tranche_revocations VALUES('p')");reads=0;
 assert.equal(await newLoop(shards,next,db,scope,true,true,()=>false),false);assert.equal(reads,1);
});
