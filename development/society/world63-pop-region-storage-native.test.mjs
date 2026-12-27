import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
const signingKeyPair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),publicKey=Array.from(new Uint8Array(await crypto.subtle.exportKey('raw',signingKeyPair.publicKey)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
import {regionalPrototypeAuthority as A,syntheticCid,syntheticReceiptId,syntheticSourceDigest,syntheticAdultHex,syntheticScopeDigest,createSyntheticCanonicalAuthority,createRegionalStorageShard,aggregateRegionalStorage} from './world63-pop-region-storage-prototype.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const split=name=>{const s=readFileSync(new URL(name,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};
const run=(db,s,...a)=>db.prepare(s).bind(...a).run(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const scopeId='fixture-one-canonical-readonly-authority',now=()=>1000000;
const nativeOptions={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('synthetic test only')}}",d1Databases:{CANON:'fixture-canonical-only',A:'fixture-physical-a',B:'fixture-physical-b'}};
async function fixture(t,{people=6144,latency=false,omitOrdinal=null}={}){
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const dir=mkdtempSync(join(tmpdir(),'pop-region-native-')),mf=new Miniflare({...nativeOptions,d1Persist:dir});let disposed=false;
 const dispose=async()=>{if(!disposed){disposed=true;await mf.dispose().catch(()=>{});rmSync(dir,{recursive:true,force:true})}};t.after(dispose);
 const canonicalDb=await mf.getD1Database('CANON'),dbA=await mf.getD1Database('A'),dbB=await mf.getD1Database('B');
 assert.notEqual(canonicalDb,dbA);assert.notEqual(dbA,dbB);
 await canonicalDb.batch(split('./world63-pop-region-storage-authority-draft.sql').map(s=>canonicalDb.prepare(s)));
 const rs=[{scope_id:scopeId,region_id:'region-a',first_ordinal:1,last_ordinal:people/2},{scope_id:scopeId,region_id:'region-b',first_ordinal:people/2+1,last_ordinal:people}];
 const scope={scope_id:scopeId,scope_digest:null,approved_count:people,authority_public_key_hex:publicKey,issued_ms:now()-100,expires_ms:now()+3600000},receipts=[],actorLists=[];
 for(const r of rs)for(let first=r.first_ordinal;first<=r.last_ordinal;first+=512){
  const q={scope_id:scopeId,region_id:r.region_id,first_ordinal:first,n:Math.min(512,r.last_ordinal-first+1)};
  q.receipt_id=await syntheticReceiptId(scopeId,q);
  const actors=await Promise.all(Array.from({length:q.n},async(_,i)=>({ordinal:first+i,cid:await syntheticCid(scopeId,first+i),adult:(first+i)%4!==0?1:0,region_id:q.region_id,receipt_id:q.receipt_id})));
  q.source_digest=await syntheticSourceDigest(scopeId,q,actors);q.adult_hex=syntheticAdultHex(actors);receipts.push(q);actorLists.push(actors)
 }
 scope.scope_digest=await syntheticScopeDigest(scope,rs,receipts);const pin=Object.freeze(scope);
 await run(canonicalDb,'INSERT INTO prototype_scope VALUES(?,?,?,?,?,?)',scopeId,pin.scope_digest,people,publicKey,pin.issued_ms,pin.expires_ms);
 for(const r of rs)await run(canonicalDb,'INSERT INTO prototype_region VALUES(?,?,?,?)',r.region_id,scopeId,r.first_ordinal,r.last_ordinal);
 for(const [i,q] of receipts.entries()){
  await run(canonicalDb,'INSERT INTO prototype_source_receipt VALUES(?,?,?,?,?,?,?)',q.receipt_id,scopeId,q.region_id,q.first_ordinal,q.n,q.source_digest,q.adult_hex);
  await run(canonicalDb,`INSERT INTO prototype_qualified_actor SELECT json_extract(value,'$.ordinal'),json_extract(value,'$.cid'),json_extract(value,'$.receipt_id'),json_extract(value,'$.region_id'),json_extract(value,'$.adult') FROM json_each(?)`,JSON.stringify(actorLists[i].filter(a=>a.ordinal!==omitOrdinal)));
 }
 const ds=[['region-a','physical-fixture-a',dbA],['region-b','physical-fixture-b',dbB]];
 await Promise.all(ds.map(async ([region,id,db])=>{await db.batch(split('./world63-pop-region-storage-region-draft.sql').map(s=>db.prepare(s)));await run(db,'INSERT INTO prototype_region_binding VALUES(1,?,?)',region,id)}));
 // These databases cannot merely be aliases: their binding singleton rows
 // differ, and neither physical table contains the other's binding or lease.
 assert.deepEqual(await all(dbA,'SELECT * FROM prototype_region_binding'),[{singleton:1,region_id:'region-a',physical_db_id:'physical-fixture-a'}]);
 assert.deepEqual(await all(dbB,'SELECT * FROM prototype_region_binding'),[{singleton:1,region_id:'region-b',physical_db_id:'physical-fixture-b'}]);
 await assert.rejects(all(canonicalDb,'SELECT * FROM prototype_region_stage'));
 await assert.rejects(all(dbA,'SELECT * FROM prototype_qualified_actor'));
 const canonTables=['scope','region','source_receipt','qualified_actor','revocation'];
 const canonicalBytes=async()=>Promise.all(canonTables.map(t=>all(canonicalDb,'SELECT * FROM prototype_'+t+' ORDER BY rowid')));
 const before=await canonicalBytes();let sourceReads=0,writeCount=0,maxNativeOverlap=0;const activeWrites=new Set(),hook={beforeSource:null,afterStage:null,write:null};
 const canonical=createSyntheticCanonicalAuthority({db:canonicalDb,pin,privateSigningKey:signingKeyPair.privateKey,now:()=>now(),beforeSourceRead:async q=>{sourceReads++;if(latency)await delay(250);if(hook.beforeSource)await hook.beforeSource(q)}});
 function mk([regionId,physicalDbId,db]){
  return createRegionalStorageShard({db,regionId,physicalDbId,canonical,now,afterStage:q=>hook.afterStage?.(q),writeNative:async(table,fn)=>{
   if(latency)await delay(120);
   assert.ok(!activeWrites.has(regionId));activeWrites.add(regionId);maxNativeOverlap=Math.max(maxNativeOverlap,activeWrites.size);writeCount++;
   try{const result=await fn();if(hook.write)await hook.write(regionId,table,result);return result}finally{activeWrites.delete(regionId)}
  }})
 }
 const shards=ds.map(mk);
 const stat=async db=>Object.fromEntries(await Promise.all(['job','lease','stage','outcome'].map(async x=>[x,(await all(db,'SELECT count(*) n FROM prototype_region_'+x))[0].n])));
 return {canonicalDb,dbA,dbB,canonical,shards,mk,ds,rs,receipts,pin,hook,dispose,before,canonicalBytes,stat,metrics:()=>({sourceReads,writeCount,maxNativeOverlap})};
}
async function benchmark(t,{parallel,latency}){
 const f=await fixture(t,{latency});const start=performance.now();let out;
 if(parallel)out=await Promise.all(f.shards.map(s=>s.run(A)));else{out=[];for(const s of f.shards)out.push(await s.run(A))}
 const writeMs=performance.now()-start,proof=await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A),elapsed=performance.now()-start,metrics=f.metrics();
 assert.ok(out.every(x=>x.ok),JSON.stringify(out));assert.ok(proof.ok,JSON.stringify(proof));assert.equal(proof.covered,6144);assert.equal(proof.receiptCount,12);assert.equal(proof.regionCount,2);assert.equal(proof.rightsAuthority,false);assert.equal(proof.activeActorsAdded,0);assert.equal(metrics.sourceReads,12);assert.equal(metrics.writeCount,38);
 assert.deepEqual(await f.canonicalBytes(),f.before);
 assert.deepEqual(await f.stat(f.dbA),{job:1,lease:6,stage:6,outcome:6});assert.deepEqual(await f.stat(f.dbB),{job:1,lease:6,stage:6,outcome:6});
 assert.deepEqual(await all(f.dbA,'SELECT DISTINCT region_id FROM prototype_region_stage'),[{region_id:'region-a'}]);assert.deepEqual(await all(f.dbB,'SELECT DISTINCT region_id FROM prototype_region_stage'),[{region_id:'region-b'}]);
 assert.equal((await all(f.dbA,'SELECT count(*) n FROM prototype_region_stage WHERE region_id=?','region-b'))[0].n,0);
 const beforeReplay=f.metrics();assert.ok((await f.shards[0].run(A)).ok);assert.deepEqual(f.metrics(),beforeReplay);
 const second=await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A);assert.equal(second.aggregateDigest,proof.aggregateDigest);
 await f.dispose();return {elapsed,writeMs,metrics,proof,perHour:6144*3600000/elapsed}
}
for(const latency of [false,true])test('native physical D1 sharding serial versus parallel '+(latency?'synthetic latency sensitivity':'local no-delay'),{timeout:420000},async t=>{
 const serial=await benchmark(t,{parallel:false,latency}),parallel=await benchmark(t,{parallel:true,latency});
 assert.equal(serial.metrics.maxNativeOverlap,1);assert.ok(parallel.metrics.maxNativeOverlap>=1&&parallel.metrics.maxNativeOverlap<=2);
 assert.deepEqual(parallel.proof,serial.proof);
 t.diagnostic(JSON.stringify({people:6144,physicallyDistinctRegionalNativeD1Databases:2,oneReadOnlyCanonicalNativeD1:true,sourceFixtureOnly:true,latencyMs:latency?{beforeSourceRead:250,beforeEachRegionalWrite:120}:null,serial:{elapsedMs:serial.elapsed,writeMs:serial.writeMs,perHour:serial.perHour,...serial.metrics},parallel:{elapsedMs:parallel.elapsed,writeMs:parallel.writeMs,perHour:parallel.perHour,...parallel.metrics},wallSpeedup:serial.elapsed/parallel.elapsed,proofParity:true,productionWrites:0}));
});
test('native fail-closed regional attribution, overlap, revocation and uncertain outcomes',{timeout:420000},async t=>{
 {const f=await fixture(t,{people:1024});
  // Actual native scope/actor overlap guards reject contradictory authority rows.
  await assert.rejects(run(f.canonicalDb,'INSERT INTO prototype_region VALUES(?,?,?,?)','region-overlap',scopeId,512,513));
  const r=f.receipts[0];await assert.rejects(run(f.canonicalDb,'INSERT INTO prototype_source_receipt VALUES(?,?,?,?,?,?,?)','f'.repeat(64),scopeId,r.region_id,r.first_ordinal+1,1,'e'.repeat(64),'00'));
  // Duplicate CID within an already assigned physical ordinal also rejects.
  const a=(await all(f.canonicalDb,'SELECT * FROM prototype_qualified_actor WHERE ordinal=1'))[0];
  await assert.rejects(run(f.canonicalDb,'INSERT INTO prototype_qualified_actor VALUES(?,?,?,?,?)',513,a.cid,f.receipts[1].receipt_id,'region-b',1));
  const wrong=f.mk(['region-a','physical-fixture-a',f.dbB]);assert.equal((await wrong.run(A)).code,'wrong-physical-region');assert.equal(f.metrics().sourceReads,0);
  assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:[f.shards[0],f.shards[0]]},A)).ok,false);
  assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:[f.shards[0],wrong]},A)).ok,false);
  assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:[{...f.shards[0]},f.shards[1]]},A)).ok,false);
  await f.dispose();t.diagnostic('native overlap, wrong physical binding, duplicate region/forged shard rejected');
 }
 {const f=await fixture(t,{people:1024});let revoke;
  f.hook.afterStage=async q=>{if(q.region_id==='region-a'){revoke??=run(f.canonicalDb,'INSERT INTO prototype_revocation VALUES(?,?,?)','scope',scopeId,now());await revoke}};
  const out=await Promise.all(f.shards.map(s=>s.run(A)));assert.ok(out.some(x=>!x.ok));assert.equal((await f.stat(f.dbA)).outcome,0);assert.equal((await f.stat(f.dbA)).stage,1);
  assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A)).ok,false);const prior=f.metrics();assert.equal((await f.shards[0].run(A)).ok,false);assert.deepEqual(f.metrics(),prior);
  await f.dispose();t.diagnostic('revocation invalidates aggregate, in-flight staged evidence retained but never authoritative');
 }
 {const f=await fixture(t,{people:1024});let lost=0;f.hook.write=async(region,table)=>{if(region==='region-a'&&table==='prototype_region_lease'){lost++;throw Error('synthetic response lost after native reservation commit')}};
  const out=await f.shards[0].run(A);assert.equal(out.code,'reservation-response-unknown-no-source');assert.equal(lost,1);assert.equal(f.metrics().sourceReads,0);assert.deepEqual(await f.stat(f.dbA),{job:1,lease:1,stage:0,outcome:0});
  assert.ok((await f.shards[1].run(A)).ok);const prior=f.metrics();assert.equal((await f.shards[0].run(A)).code,'unresolved-receipt-no-resubmit');assert.deepEqual(f.metrics(),prior);assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A)).ok,false);
  await f.dispose();t.diagnostic('lost reservation response did not read source or retry; other physical region proceeded safely');
 }
 {const f=await fixture(t,{people:1024});let losses=0;f.hook.write=async(_region,table)=>{if(['prototype_region_stage','prototype_region_outcome'].includes(table)){losses++;throw Error('synthetic response lost after native commit')}};
  const out=await Promise.all(f.shards.map(s=>s.run(A)));assert.ok(out.every(x=>x.ok),JSON.stringify(out));assert.equal(losses,4);assert.equal(f.metrics().sourceReads,2);
  assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A)).covered,1024);assert.deepEqual(await f.stat(f.dbA),{job:1,lease:1,stage:1,outcome:1});assert.deepEqual(await f.stat(f.dbB),{job:1,lease:1,stage:1,outcome:1});
  await run(f.canonicalDb,'INSERT INTO prototype_revocation VALUES(?,?,?)','region','region-b',now());assert.equal((await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A)).ok,false);assert.equal((await f.stat(f.dbB)).outcome,1);
  await f.dispose();t.diagnostic('four committed stage/outcome response losses recovered from exact durable rows without replay; subsequent canonical revoke invalidates prior signed aggregate');
 }
 {const f=await fixture(t,{people:1024});let release,reached;const waiting=new Promise(r=>release=r),start=new Promise(r=>reached=r);f.hook.beforeSource=async()=>{reached();await waiting};
  const first=f.shards[0].run(A);await Promise.race([start,first.then(x=>{throw Error('source not reached '+JSON.stringify(x))})]);
  const other=await f.shards[0].run(A);assert.equal(other.code,'unresolved-receipt-no-resubmit');release();assert.ok((await first).ok);assert.equal(f.metrics().sourceReads,1);assert.deepEqual(await f.stat(f.dbA),{job:1,lease:1,stage:1,outcome:1});await f.dispose();t.diagnostic('same-region concurrent duplicate receipt denied before source');
 }
});

test('native canonical cross-region CID veto and durable signed source proof cannot be fabricated',{timeout:420000},async t=>{
 {const f=await fixture(t,{people:1024,omitOrdinal:513}),q=f.receipts[1],cid=(await all(f.canonicalDb,'SELECT cid FROM prototype_qualified_actor WHERE ordinal=1'))[0].cid;
  // Ordinal 513 is genuinely absent; CID duplication alone is rejected.
  assert.equal((await all(f.canonicalDb,'SELECT count(*) n FROM prototype_qualified_actor WHERE ordinal=513'))[0].n,0);
  await assert.rejects(run(f.canonicalDb,'INSERT INTO prototype_qualified_actor VALUES(?,?,?,?,?)',513,cid,q.receipt_id,'region-b',1),/UNIQUE constraint failed: prototype_qualified_actor.cid/);
  const z=await f.shards[1].run(A);assert.equal(z.code,'source-unavailable-no-resubmit');assert.equal((await f.stat(f.dbB)).stage,0);
  await f.dispose();t.diagnostic('actual free ordinal in second region cannot reuse first region CID; incomplete source cannot stage');
 }
 {const f=await fixture(t,{people:1024}),q=f.receipts[0],j=hash(['synthetic-regional-job-v1',f.pin.scope_digest,'region-a']),l=hash(['synthetic-region-lease-v1',j,q.receipt_id]),signature='0'.repeat(128),scope=f.pin.scope_digest,stamp=now(),sd=hash(['synthetic-regional-staged-state-v1',scope,'region-a',q.receipt_id,q.source_digest,q.adult_hex,q.n,signature]);
  // Synthetic adversarial direct local staging writes with otherwise exact
  // public receipt metadata cannot forge the canonical authority signature.
  await run(f.dbA,'INSERT INTO prototype_region_job VALUES(?,?,?,?,?,?)',j,scopeId,scope,'region-a',512,f.pin.expires_ms);
  await run(f.dbA,'INSERT INTO prototype_region_lease VALUES(?,?,?,?,?,?,?,?,?,?,?)',q.receipt_id,j,'region-a',scope,l,q.first_ordinal,q.n,q.source_digest,q.adult_hex,stamp,stamp+600000);
  await run(f.dbA,'INSERT INTO prototype_region_stage VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',q.receipt_id,j,'region-a',scope,l,q.source_digest,q.first_ordinal,q.n,q.adult_hex,signature,sd,stamp);
  await run(f.dbA,'INSERT INTO prototype_region_outcome VALUES(?,?,?,?,?,?,?)',q.receipt_id,j,'region-a',scope,sd,q.n,stamp);
  assert.ok((await f.shards[1].run(A)).ok);assert.equal(f.metrics().sourceReads,1);
  const result=await aggregateRegionalStorage({canonical:f.canonical,shards:f.shards},A);assert.equal(result.ok,false);assert.equal(result.code,'regional-proof-incomplete');
  const prior=f.metrics();assert.equal((await f.shards[0].run(A)).code,'unresolved-receipt-no-resubmit');assert.deepEqual(f.metrics(),prior);
  await f.dispose();t.diagnostic('fully fabricated local stage/outcome rejected without durable canonical Ed25519 signature');
 }
});
