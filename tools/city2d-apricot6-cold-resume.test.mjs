import test from 'node:test';
import assert from 'node:assert/strict';
import {apricot6ActiveSeatPath,apricot6ColdResume} from '../site/city2d-apricot6-cold-resume.js';

const route='apricot-north-bus:06';
const ephemeral='1'.repeat(64);
const rider={ok:true,seatSessionBinding:ephemeral,state:'riding',paused:false,route,vehicleId:route,cycle:23,from:'杏花北苑',to:'杏花北苑西南站',
 vehicle:{x:100,y:125,angle:1,stopped:false}};
const positive={status:'verified',identity:{scope:'a'.repeat(64),cid:'synthetic-cid1',generation:1},
 seatSessionBinding:ephemeral,canApply:true};
const response=(data,status=200)=>({status,redirected:false,json:async()=>data});
function fixture({returns=async()=>response(rider),refresh,shared,initial=positive}={}){
 const rows=shared??new Map();
 let current=initial,calls=0,refreshes=0;
 const adapter=apricot6ColdResume({
  storage:()=>({getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}),
  readContext:()=>current,
  refreshContext:async()=>{refreshes++;return refresh?refresh(()=>current):current},
  fetchImpl:async(path,options)=>{calls++;assert.equal(path,apricot6ActiveSeatPath);assert.deepEqual(options,{
   method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Xile-Map-Mode':'national-63'}});return returns()}
 });
 return {adapter,rows,change:c=>{current=c},calls:()=>calls,refreshes:()=>refreshes};
}
test('exact read-only fleet GET plus a second identity read; external follow attaches once',async()=>{
 const t=fixture();const r=await t.adapter.check();
 assert.equal(r.status,'confirmed');assert.deepEqual(r.attachment,{
  route,vehicleId:route,cycle:23,from:rider.from,to:rider.to,state:'riding',paused:false,
  view:'exterior-vehicle-follow',vehicle:rider.vehicle
 });
 assert.equal(t.calls(),1);assert.equal(t.refreshes(),1);
 assert.deepEqual(await t.adapter.check(),{status:'none',attachment:null});
 assert.equal(t.calls(),1);
});
test('current paused seated pose is read-only, never clock-advanced or converted to boarding',async()=>{
 const t=fixture({returns:async()=>response({...rider,state:'seated',paused:true,vehicle:{...rider.vehicle,stopped:true}})});
 const r=await t.adapter.check();assert.equal(r.status,'confirmed');assert.equal(r.attachment.paused,true);
 assert.equal(r.attachment.vehicle.stopped,true);assert.equal(r.attachment.view,'exterior-vehicle-follow');
});
async function previous(){
 const t=fixture();const r=await t.adapter.check();
 assert.equal(t.adapter.rememberConfirmedSeat(r.attachment),true);assert.equal(t.rows.size,1);return t.rows;
}
test('network/no route errors preserve a legal same-tab hint; exact live answer consumes it',async()=>{
 let n=0;const shared=await previous();
 const t=fixture({shared,returns:async()=>{
  n++;if(n===1)throw Error('offline');return n===2?response({ok:false,code:'seat-unavailable'},503):response(rider)
 }});
 for(let i=0;i<2;i++){assert.deepEqual(await t.adapter.check(),{status:'pending',attachment:null});assert.equal(shared.size,1)}
 assert.equal((await t.adapter.check()).status,'confirmed');assert.equal(shared.size,0);assert.equal(t.refreshes(),1);
});
test('trusted none or lost authentication closes recovery, no old stop walk/fare/seat',async()=>{
 for(const reply of [response({ok:true,state:'none',seatSessionBinding:ephemeral}),response({ok:false,code:'identity-required'},401)]){
  const shared=await previous();const t=fixture({shared,returns:async()=>reply});
  assert.deepEqual(await t.adapter.check(),{status:reply.status===401?'rejected':'none',attachment:null});
  assert.equal(shared.size,0);
 }
});
test('old cycle, reversed direction, bogus vehicle or malformed pose do not attach',async()=>{
 for(const v of [{cycle:24},{from:rider.to,to:rider.from},{vehicleId:'other'},{
  vehicle:{...rider.vehicle,x:Infinity}},{state:'seated'}]){
  const t=fixture({shared:await previous(),returns:async()=>response({...rider,...v})});
  assert.equal((await t.adapter.check()).attachment,null);
 }
});
test('identity verification delay and stale session or character do not attach',async()=>{
 for(const mutate of [{status:'pending'},{seatSessionBinding:'2'.repeat(64)},{identity:{...positive.identity,cid:'synthetic-cid2'}},
   {identity:{...positive.identity,generation:2}},{identity:{...positive.identity,scope:'b'.repeat(64)}}]){
  let t;
  t=fixture({refresh:async get=>{t.change({...positive,...mutate});return get()}});
  assert.equal((await t.adapter.check()).attachment,null);
 }
 const pending=fixture({initial:{status:'pending'}});
 assert.equal((await pending.adapter.check()).status,'pending');assert.equal(pending.calls(),0);
});
test('manual cancel during GET or refresh is authoritative for this page and parallel check is inert',async()=>{
 for(const phase of ['seat','identity']){
  let signal,resolve;const started=new Promise(r=>signal=r);let t;
  const hang=()=>new Promise(r=>{resolve=r;signal()});
  t=fixture({returns:phase==='seat'?hang:undefined,refresh:phase==='identity'?hang:undefined});
  const first=t.adapter.check();await started;
  assert.equal((await t.adapter.check()).status,'pending');
  t.adapter.cancel();resolve(phase==='seat'?response(rider):positive);
  assert.deepEqual(await first,{status:'superseded',attachment:null});assert.equal(t.calls(),1);
 }
});
