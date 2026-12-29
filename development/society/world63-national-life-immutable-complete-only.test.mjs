import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {completeOnlyArchive,stepWithImmutableNationalLifeReads} from './world63-national-life-immutable-complete-only.mjs';
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',epoch='national-initial-world.formal.v2',at=1802479753842,prefix='national-life-v1/'+epoch+'/'+at+'/'+root+'/national-life/'+root+'/',key=prefix+'1/complete',other=prefix+'1/group-0',progress='national-life-v1/'+epoch+'/'+at+'/'+root+'/progress',bytes=new TextEncoder().encode('immutable sealed model fixture only'),hash=b=>createHash('sha256').update(b).digest('hex');
const obj=(value,expected=hash(value))=>({size:value.length,etag:expected,customMetadata:{digest:expected},arrayBuffer:async()=>value.slice().buffer});
test('only original scoped complete read cached; independent clones, other GETs and all PUTs unchanged',async()=>{
 let requests=[],puts=[],current=bytes;
 const raw={get:async k=>{requests.push(k);return obj(current)},put:async(k,v,o)=>{puts.push({k,o});current=v;return {etag:hash(v)}}};
 const cache=completeOnlyArchive(raw,root,epoch,at),first=await cache.get(key),a=new Uint8Array(await first.arrayBuffer());a[0]^=1;
 for(let i=0;i<13;i++){const f=await cache.get(key);assert.deepEqual(new Uint8Array(await f.arrayBuffer()),bytes)}
 assert.equal(requests.filter(k=>k===key).length,1);
 for(let i=0;i<2;i++){await cache.get(other);await cache.get(progress)}
 assert.equal(requests.filter(k=>k===other).length,2);assert.equal(requests.filter(k=>k===progress).length,2);
 const next=new TextEncoder().encode('new same-key object fixture');const options={onlyIf:{etagMatches:'old'}};await cache.put(key,next,options);
 assert.deepEqual(puts,[{k:key,o:options}]);assert.deepEqual(new Uint8Array(await(await cache.get(key)).arrayBuffer()),next);assert.equal(requests.filter(k=>k===key).length,2);
 const cache2=completeOnlyArchive(raw,root,epoch,at);await cache2.get(key);assert.equal(requests.filter(k=>k===key).length,3);
});
test('malformed or tampered immutable source fails closed; missing is not cached',async()=>{
 let state='tamper',calls=0,oversizeBodyReads=0;const raw={get:async()=>{calls++;return state==='missing'?null:state==='tamper'?obj(bytes,'a'.repeat(64)):state==='oversize'?{size:4*1024*1024+1,etag:'a'.repeat(64),customMetadata:{digest:'a'.repeat(64)},arrayBuffer:async()=>{oversizeBodyReads++;throw Error('must not read oversized')}}:state==='invalidMeta'?{size:bytes.length,etag:'bad',customMetadata:{},arrayBuffer:async()=>{oversizeBodyReads++;return bytes.buffer}}:obj(bytes)},put:async()=>null};
 const cache=completeOnlyArchive(raw,root,epoch,at);
 await assert.rejects(()=>cache.get(key),/unverified-complete-digest/);state='missing';assert.equal(await cache.get(key),null);assert.equal(await cache.get(key),null);state='oversize';await assert.rejects(()=>cache.get(key),/unverified-complete-object/);state='invalidMeta';await assert.rejects(()=>cache.get(key),/unverified-complete-object/);assert.equal(oversizeBodyReads,0);state='good';assert(await cache.get(key));assert.equal(calls,6);
});
test('only enabled serial queue-disabled invocation wraps archive and does not change original input binding',async()=>{
 let calls=0,raw={get:async()=>obj(bytes),put:async()=>null},inputs={get:async()=>null};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epoch,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(at),WORLD63_NATIONAL_LIFE_QUEUE:'disabled',WORLD63_NATIONAL_LIFE_ARCHIVE:raw,WORLD63_NATIONAL_LIFE_INPUTS:inputs};
 const step=async e=>{calls++;assert.equal(e.WORLD63_NATIONAL_LIFE_INPUTS,inputs);assert.notEqual(e.WORLD63_NATIONAL_LIFE_ARCHIVE,raw);return {ok:true}};
 assert.deepEqual(await stepWithImmutableNationalLifeReads(env,step),{ok:true});
 const queue={...env,WORLD63_NATIONAL_LIFE_QUEUE:'enabled'};
 assert.equal(await stepWithImmutableNationalLifeReads(queue,async e=>e===queue),true);
 assert.equal(calls,1)
});
