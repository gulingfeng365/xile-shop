import {test} from 'node:test';
import assert from 'node:assert/strict';
import {householdExperienceClient} from './world63-household-demand-client.mjs';
import {readFileSync} from 'node:fs';
import {integrateHouseholdHost} from '../../tools/xl32-g10-household-host.mjs';
import {mountHouseholdPilot} from './world63-household-demand-panel.mjs';

const packet=(version=37)=>({ok:true,formal:false,scope:'isolated-world63-household-demand-v1',
 version,householdRevision:4,lifecycleRevision:2,next:'checkout',paidIncomeToday:12,paidForFoodToday:0,
 offers:[{kind:'shop',price:18,stock:10}],meals:0,energy:78,needs:{food:{needed:1}},housing:{people:1,capacity:1},
 journey:{phase:'at-counter',walkedMetres:410,crossedDoors:2,price:18}});
const ack=()=>({...packet(38),operation:'checkout'});
const flush=()=>new Promise(r=>setImmediate(r));

test('expired reads or writes invalidate the old version, including non-JSON denials',async()=>{
 for(const method of ['GET','POST'])for(const status of [401,403,404]){
  const calls=[],client=householdExperienceClient({send:async(_,request)=>{
   calls.push(request.method);
   if(calls.length===1)return Response.json(packet());
   if(calls.length===2)return status===401?new Response('',{status}):Response.json({code:'unavailable'},{status});
   return Response.json(packet(38));
  }});
  await client.view();await assert.rejects(method==='GET'?client.view():client.act('checkout'));
  assert.equal(client.pendingOperation(),null);await assert.rejects(client.act('checkout'),/read-first/);
  assert.deepEqual(calls,['GET',method]);assert.equal((await client.view()).version,38);
 }
});

function fixture(native=false){
 const doc=new EventTarget(),calls=[];doc.defaultView=new EventTarget();doc.hidden=false;
 class Element{
  constructor(){this.children=[];this.textContent='';this.dataset={};this.ownerDocument=doc;this.isConnected=true}
  setAttribute(){}
  append(el){this.children.push(el)}
  replaceChildren(){this.children=[]}
  remove(){this.isConnected=false}
  all(){return [this,...this.children.flatMap(x=>x.all())]}
 }
 doc.createElement=()=>new Element();
 const send=(_,init)=>new Promise(resolve=>calls.push({init,method:init.method,
  reply:(data,status=200)=>resolve(Response.json(data,{status}))}));
 const host=new Element(),mount=()=>mountHouseholdPilot(host,{admitted:true,send:native?undefined:send});
 const panel=mount(),root=host.children[0];
 return {calls,root,panel,mount,host,doc,
  answer:async(i,body,status)=>{calls[i].reply(body,status);await flush()},
  button:label=>root.all().find(x=>x.textContent.startsWith(label)),
  hide:value=>{doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'))},
  text:()=>root.all().map(x=>x.textContent).join(' ')};
}
test('the panel never offers another purchase after a denied write or an acknowledged sale with a failed read',async()=>{
 for(const accepted of [true,false]){
  const p=fixture();await p.answer(0,packet());p.button('确认购买').onclick();
  if(accepted){await p.answer(1,ack());await p.answer(2,{},503)}
  else await p.answer(1,{},404);
  assert.doesNotMatch(p.text(),/重试原操作|确认购买|当日已领/);
  p.button('重新核对').onclick();assert.equal(p.calls.at(-1).method,'GET');
  assert.equal(p.calls.filter(c=>c.method==='POST').length,1);
 }
});
test('losing an unconfirmed receipt still allows a single intentional replay with the identical key',async()=>{
 const p=fixture();await p.answer(0,packet());p.button('确认购买').onclick();await p.answer(1,{},503);
 p.button('重试原操作').onclick();assert.equal(p.calls[1].init.body,p.calls[2].init.body);
 await p.answer(2,ack());await p.answer(3,{...packet(38),next:'return'});
 assert.deepEqual(p.calls.map(c=>c.method),['GET','POST','POST','GET']);assert.match(p.text(),/带餐回家/);
});
test('a late checkout after returning or remounting cannot read into a new household session',async()=>{
 for(const remount of [false,true]){
  const p=fixture();await p.answer(0,packet());const old=p.button('确认购买');old.onclick();
  if(remount){p.mount();assert.equal(p.root.isConnected,false)}
  else{p.hide(true);assert.doesNotMatch(p.text(),/当日已领|库存/);p.hide(false)}
  assert.deepEqual(p.calls.map(c=>c.method),['GET','POST','GET']);
  await p.answer(2,{...packet(41),next:'return'});await p.answer(1,ack());old.onclick();
  assert.equal(p.calls.length,3);
  if(!remount)assert.match(p.text(),/带餐回家/);
 }
});

test('the mounted native request keeps the browser receiver and cache returns require one fresh read',async()=>{
 const original=globalThis.fetch,calls=[];
 try{
  globalThis.fetch=function(path,init){
   assert.equal(this,globalThis);calls.push([path,init.method]);return Promise.resolve(Response.json(packet()));
  };
  const p=fixture(true);await flush();assert.match(p.text(),/确认购买/);
  p.doc.defaultView.dispatchEvent(new Event('pagehide'));assert.doesNotMatch(p.text(),/确认购买/);
  const e=new Event('pageshow');e.persisted=true;p.doc.defaultView.dispatchEvent(e);
  p.hide(false);await flush();assert.match(p.text(),/确认购买/);
  assert.deepEqual(calls.map(x=>x[1]),['GET','GET']);p.panel.remove();
 }finally{globalThis.fetch=original}
 const source=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 const built=integrateHouseholdHost(source);
 assert.equal(built.split('city2d-household-pilot.js?v=xl32-household-v2').length,2);
 assert.throws(()=>integrateHouseholdHost(built));
});
