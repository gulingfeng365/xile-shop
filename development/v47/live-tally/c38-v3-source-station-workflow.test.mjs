import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {runSourceStationWarmupWorkflow,startSourceStationWarmup,stationWarmupJobFor,sourceStationWarmupInstanceId,validateSourceStationWarmupScope,WARMUP_SCOPE} from './c38-v3-source-station-workflow.mjs';
import {createPinnedV3SourceProjectionPolicy,createV3ProjectionSourceChoiceStore} from './c38-v3-source-station-projection-choice.mjs';
const H=x=>x.repeat(64),sourceManifest=H('a'),stationPublicKey=H('e'),signerScope={keyId:'station-backoffice',evidenceVersion:7};
const sql=readFileSync(new URL('./c38-v3-source-station-projection-choice.sql',import.meta.url),'utf8');
async function task(){
 const job=await stationWarmupJobFor({sourceManifest,signerScope,stationPublicKey}),id=await sourceStationWarmupInstanceId(job);
 const done=new Set([0,131]),seen=new Map(),callbacks=new Map(),calls={fail:0,finalized:0};
 let permit=true;
 const warm={
  async missingParts(m,{first,limit}){assert.equal(m,sourceManifest);assert.equal(limit,16);
   const next=Math.min(500,first+limit);return {sourceManifest,totalParts:500,next,missing:Array.from({length:next-first},(_,i)=>first+i).filter(p=>!done.has(p))};},
  async advancePart(m,part){assert.equal(m,sourceManifest);assert.equal(done.has(part),false);if(part===17&&calls.fail++===0)throw Error('simulated retryable shard response');
   done.add(part);seen.set(part,(seen.get(part)??0)+1);return {sourceManifest,part,ready:true};},
  async finalize(m){assert.equal(m,sourceManifest);assert.equal(done.size,500);calls.finalized++;return {sourceManifest,parts:500,sealRoot:H('b'),ready:true};}
 };
 const readRuntime=async(expected,manifest)=>{
  if(!permit)throw Error('role revoked');
  assert.equal(manifest??expected.sourceManifest,sourceManifest);
  return {job,warm};
 };
 const step={async do(name,policy,fn){
  assert.equal(policy.retries.limit,4);
  if(callbacks.has(name))return callbacks.get(name);
  let result;try{result=await fn();}catch(e){if(name!=='verify checkpoint 17')throw e;result=await fn();}
  const wire=JSON.stringify(result);
  assert.ok(wire.length<1024);
  assert.doesNotMatch(wire,/PN[0-9]{9}|packed|signingKey|privateSeed/);
  callbacks.set(name,JSON.parse(wire));return callbacks.get(name);
 }};
 return {job,id,done,seen,callbacks,calls,readRuntime,step,revoke:()=>{permit=false;}};
}
test('workflow uses only durable compact pages, checkpoints 498 remaining shards, retries and finalizes once',async()=>{
 const f=await task(),opts={runId:f.id,event:{instanceId:f.id,payload:f.job},step:f.step,readRuntime:f.readRuntime};
 const r=await runSourceStationWarmupWorkflow(opts);
 assert.equal(r.ready,true);assert.equal(r.totalParts,500);assert.equal(f.seen.size,498);
 assert.equal(Math.max(...f.seen.values()),1);assert.equal(f.calls.fail,2);
 assert.equal(f.calls.finalized,1);assert.equal(f.callbacks.size,498+32+1);
 assert.deepEqual(await runSourceStationWarmupWorkflow(opts),r);
 assert.equal(f.calls.finalized,1);
 await assert.rejects(runSourceStationWarmupWorkflow({...opts,event:{instanceId:f.id,payload:{...f.job,evidenceVersion:8}}}),/bound-instance/);
 await assert.rejects(runSourceStationWarmupWorkflow({...opts,event:{instanceId:f.id,payload:{...f.job,privateSeed:'bad'}}}),/exact-job/);
});
test('private admission revalidates source; duplicate returns only an observed exact workflow',async()=>{
 const f=await task(),pending=new Map();
 const workflows={async create({id,params}){assert.deepEqual(params,f.job);if(pending.has(id))throw Error('instance already exists');pending.set(id,params);return {id};},
  async get(id){return {id,status:async()=>({status:pending.has(id)?'queued':'unknown'})};}};
 const opts={sourceManifest,readRuntime:f.readRuntime,workflows};
 assert.deepEqual(await startSourceStationWarmup(opts),{id:f.id,replayed:false});
 assert.deepEqual(await startSourceStationWarmup(opts),{id:f.id,replayed:true});
 f.revoke();await assert.rejects(startSourceStationWarmup(opts),/role revoked/);
 await assert.rejects(runSourceStationWarmupWorkflow({runId:f.id,event:{instanceId:f.id,payload:f.job},step:f.step,readRuntime:f.readRuntime}),/role revoked/);
 assert.throws(()=>validateSourceStationWarmupScope({format:WARMUP_SCOPE,...signerScope,sourceManifests:[sourceManifest,sourceManifest]}),/allowlist/);
 assert.deepEqual(validateSourceStationWarmupScope({format:WARMUP_SCOPE,...signerScope,sourceManifests:[sourceManifest]}).sourceManifests,[sourceManifest]);
});
const asD1=raw=>({prepare(sql){const s=raw.prepare(sql);return {bind(...a){
 return {first:async()=>s.get(...a)??null,run:async()=>s.run(...a)};
}}}});
const schemas=`CREATE TABLE civic_elections(id TEXT PRIMARY KEY);
 CREATE TABLE xile_c38_v3_owner_form_intent(election_id TEXT,npc_manifest TEXT);
 CREATE TABLE xile_ref_publication_seal(election_id TEXT);
 CREATE TABLE xile_ref_publication_revoked(election_id TEXT);
 CREATE TABLE xile_ref_station_v3_projection_checkpoint(election_id TEXT,plan_digest TEXT,npc_manifest TEXT,crosswalk_root TEXT,directory_root TEXT,part INTEGER,body TEXT);`;
test('projection mode is immutable across prewarming/role changes, old in-flight runs do not switch, and sealed runs cannot downgrade',async()=>{
 const raw=new DatabaseSync(':memory:');raw.exec(schemas+sql);
 const choices=createV3ProjectionSourceChoiceStore(asD1(raw));
 const make=x=>{
  const id='c38-ref-'+x.repeat(8)+'-'+x.repeat(4)+'-4aaa-8aaa-'+x.repeat(12);
  raw.prepare('INSERT INTO civic_elections VALUES(?)').run(id);raw.prepare('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?,?)').run(id,sourceManifest);
  return {id,planDigest:H('b'),npcManifest:sourceManifest,crosswalkRoot:H('c'),directoryRoot:H('d'),rosterBinding:{verified:true}};
 };
 const a=make('1'),b=make('2'),c=make('3'),d=make('4');
 let current=null,reads=0;
 const sel=createPinnedV3SourceProjectionPolicy({choices,reader:{async readSeal(m){assert.equal(m,sourceManifest);reads++;return current;},
  async verifySeal(s){assert.equal(s,current);},async readPart(){},async verifyPacked(){}}});
 assert.equal(await sel(a,{select:true}),undefined);assert.equal((await choices.read(a)).mode,'legacy');
 current={sealRoot:H('e')};
 assert.equal(await sel(a,{select:true}),undefined);assert.equal(reads,1);
 raw.prepare('INSERT INTO xile_ref_station_v3_projection_checkpoint VALUES(?,?,?,?,?,?,?)').run(b.id,b.planDigest,b.npcManifest,b.crosswalkRoot,b.directoryRoot,0,'{}');
 assert.equal(await sel(b,{select:true}),undefined);assert.equal((await choices.read(b)).mode,'legacy');assert.equal(reads,1);
 const currentReader=await sel(c,{select:true});assert.equal(await currentReader.readSeal(sourceManifest),current);
 assert.equal((await choices.read(c)).sealRoot,H('e'));
 current={sealRoot:H('f')};
 await assert.rejects(sel(c,{select:true}),/no-longer-current/);
 assert.equal((await choices.read(c)).sealRoot,H('e'));
 raw.prepare('INSERT INTO xile_ref_publication_seal VALUES(?)').run(d.id);
 await assert.rejects(sel(d,{select:true}),/only an unrevoked unpublished target/);
 assert.throws(()=>raw.exec("UPDATE xile_ref_v3_source_station_projection_choice SET mode=mode"),/immutable source projection/);
 raw.prepare("INSERT OR REPLACE INTO xile_ref_v3_source_station_projection_choice SELECT election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,'legacy',NULL FROM xile_ref_v3_source_station_projection_choice WHERE election_id=?").run(c.id);
 assert.equal((await choices.read(c)).sealRoot,H('e'));
});
