import test from 'node:test';
import assert from 'node:assert/strict';
import {formalRoleReadPath,wireApricot6ColdResume} from '../site/city2d-apricot6-seat-identity.js';
import {apricot6ActiveSeatPath} from '../site/city2d-apricot6-cold-resume.js';

const A={readOnly:true,preview:false,visualReturnScope:'a'.repeat(64),me:{cid:'role-a',generation:1}};
const B={readOnly:true,preview:false,visualReturnScope:'b'.repeat(64),me:{cid:'role-b',generation:1}};
const r='apricot-north-bus:06';
const seat={ok:true,state:'riding',paused:false,route:r,vehicleId:r,cycle:7,from:'杏花北苑',to:'杏花北苑西南站',
 vehicle:{x:100,y:200,angle:1,stopped:false}};
const reply=(data,status=200)=>({status,redirected:false,json:async()=>data});
function testHost({role=A,rev=1,canApply=true,suspend=false}={}){
 let current=role,currentRev=rev,inSeat,released;
 const reached=new Promise(resolve=>{inSeat=resolve});
 const output=new Map(), calls=[];
 const wire=wireApricot6ColdResume({
  storage:()=>({getItem:k=>output.get(k)??null,setItem:(k,v)=>output.set(k,v),removeItem:k=>output.delete(k)}),
  readSessionRevision:()=>currentRev,canApply:()=>canApply,
  fetchImpl:async(path,opt)=>{
   calls.push(path);
   assert.deepEqual(opt,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'X-Xile-Map-Mode':'national-63'}});
   if(path===formalRoleReadPath)return reply(current);
   assert.equal(path,apricot6ActiveSeatPath);
   if(suspend){return new Promise(resolve=>{released=resolve;inSeat()})}
   return reply(seat)
  }
 });
 return {wire,reached,calls,change:(next,n)=>{current=next;currentRev=n},release:()=>released(reply(seat))};
}
test('official read -> active seat GET -> independent official read, identical binding only',async()=>{
 const t=testHost();
 assert.equal((await t.wire.check()).attachment.view,'exterior-vehicle-follow');
 assert.deepEqual(t.calls,[formalRoleReadPath,apricot6ActiveSeatPath,formalRoleReadPath]);
 assert.equal((await t.wire.check()).attachment,null);
});
test('old seat reply after a session switch, including A-B-A, cannot attach',async()=>{
 for(const aba of [false,true]){
  const t=testHost({suspend:true});const check=t.wire.check();
  await t.reached;t.change(B,2);if(aba)t.change(A,3);
  t.release();
  assert.deepEqual(await check,{status:'rejected',attachment:null});
  assert.deepEqual(t.calls,[formalRoleReadPath,apricot6ActiveSeatPath,formalRoleReadPath]);
 }
});
test('same epoch but officially changed life identity cannot attach',async()=>{
 for(const me of [{cid:'role-b',generation:1},{cid:'role-a',generation:2}]){
  const t=testHost({suspend:true});const check=t.wire.check();
  await t.reached;t.change({...A,me},1);t.release();
  assert.deepEqual(await check,{status:'rejected',attachment:null});
 }
});
test('missing monotonic epoch or missing raw role generation fails closed without seat lookup',async()=>{
 const missing=testHost({rev:null});assert.equal((await missing.wire.check()).attachment,null);
 assert.deepEqual(missing.calls,[]);
 for(const role of [
  {...A,me:{cid:'role-a'},life:{generation:1}},
  {...A,me:{cid:'role-a',generation:'1'}},
  {...A,admission:'new-player'},
  {...A,readOnly:false},
  {...A,preview:true},
  {...A,visualReturnScope:null}
 ]){
  const t=testHost({role});assert.equal((await t.wire.check()).attachment,null);
  assert.deepEqual(t.calls,[formalRoleReadPath]);
 }
});
test('observably lost or rolled-back session revision never applies or retries an old result',async()=>{
 for(const rev of [0,null]){
  const t=testHost({suspend:true});const check=t.wire.check();
  await t.reached;t.change(A,rev);t.release();
  assert.equal((await check).attachment,null);
  t.change(A,2);assert.equal((await t.wire.check()).attachment,null);
  assert.deepEqual(t.calls,[formalRoleReadPath,apricot6ActiveSeatPath]);
 }
});
test('wrong physical context and explicit cancel cannot apply',async()=>{
 const t=testHost({canApply:false});assert.equal((await t.wire.check()).attachment,null);
 assert.deepEqual(t.calls,[formalRoleReadPath]);
 const u=testHost({suspend:true}),p=u.wire.check();
 await u.reached;u.wire.cancel();u.release();
 assert.deepEqual(await p,{status:'superseded',attachment:null});
 assert.deepEqual(u.calls,[formalRoleReadPath,apricot6ActiveSeatPath]);
});
