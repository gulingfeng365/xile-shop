import test from 'node:test';import assert from 'node:assert/strict';
import {fingerprint,textBytes} from './world63-national-life-checkpoint.mjs';
import {withNationalLifeLease} from './world63-national-life-official-lease.mjs';
const scope={root:'a'.repeat(64),epochId:'national-initial-world.formal.v2',epochAt:1};
function memory(){
 const map=new Map();
 const store={async get(k){return map.get(k)??null},async put(k,v,opts){
  const old=map.get(k);if(opts.onlyIf?.etagDoesNotMatch==='*'?!!old:old?.etag!==opts.onlyIf?.etagMatches)return null;
  const raw=Uint8Array.from(v),etag=crypto.randomUUID();map.set(k,{etag,size:raw.length,customMetadata:opts.customMetadata,arrayBuffer:async()=>raw.slice().buffer});return {etag}
 }};
 return{map,store}
}
test('cross-instance owner lease strictly excludes competing runs, resumes after release and protects lease key',async()=>{
 const {store}=memory();let finish,started;const ready=new Promise(r=>started=r),release=new Promise(r=>finish=r);let runs=0;
 const opt={archive:store,scope,active:()=>true,run:async a=>{runs++;started();await release;const x=textBytes({done:true});await a.put('checkpoint',x,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest:await fingerprint(x)}});return {ok:true,formal:false,code:'settled'}}};
 const a=withNationalLifeLease(opt);await ready;
 const b=await withNationalLifeLease({...opt,run:async()=>{throw Error('competing run')}});
 assert.equal(b.code,'busy');assert.equal(runs,1);finish();assert.equal((await a).code,'settled');
 const c=await withNationalLifeLease({...opt,run:async()=>({ok:true,formal:false,code:'resumed'})});assert.equal(c.code,'resumed');
});
test('lease revocation/expiry prevents write and new owner can resume; no simulation time from wall clock',async()=>{
 const{store}=memory();let now=1000,active=true;
 const result=await withNationalLifeLease({archive:store,scope,active:()=>active,now:()=>now,run:async a=>{
  active=false;const v=textBytes({n:1});await assert.rejects(a.put('checkpoint',v,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest:await fingerprint(v)}}),/lease-lost/);
  return {ok:true};
 }});
 assert.equal(result.code,'lease-lost');assert.equal(await store.get('checkpoint'),null);active=true;
 const resumed=await withNationalLifeLease({archive:store,scope,active:()=>active,now:()=>now,run:async a=>{
  now+=16*60*1000+1;await assert.rejects(a.get('checkpoint'),/lease-lost/);return {ok:true}
 }});
 assert.equal(resumed.code,'lease-lost');assert.equal(await store.get('checkpoint'),null);
 const next=await withNationalLifeLease({archive:store,scope,active:()=>true,now:()=>now,run:async()=>({ok:true,code:'new-owner'})});assert.equal(next.code,'new-owner');
});

