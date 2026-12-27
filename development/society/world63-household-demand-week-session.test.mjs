import test from 'node:test';
import assert from 'node:assert/strict';
import {mountHouseholdWeek} from './world63-household-demand-week-panel.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
const frame=(version=7,price=24)=>({
 ok:true,formal:false,localOnly:true,who:'holder',phase:'at-counter',actions:['checkout'],
 version,worldMs:version*60000,householdRevision:3,lifecycleRevision:2,day:5,
 housing:{people:4,capacity:4},days:[{day:5,paid:{food:0,housing:0},paidTotal:0,paidWages:0,sharedActivities:0}],
 needs:Object.fromEntries(['food','housing','transport','medical','education','leisure'].map(key=>[key,{needed:0}])),
 meals:0,energy:75,foodNeeded:4,stock:2,price,paidForFoodToday:0
});
function fixture(hidden=false){
 const doc=new EventTarget(),calls=[];doc.hidden=hidden;doc.defaultView=new EventTarget();
 class Node{
  constructor(tag){this.tag=tag;this.ownerDocument=doc;this.isConnected=true;this.children=[];this.dataset={}}
  setAttribute(){}
  removeAttribute(){}
  attachShadow(){return this.shadowRoot=new Node('shadow')}
  append(...xs){this.children.push(...xs)}
  replaceChildren(){this.children=[]}
  remove(){this.isConnected=false}
  nodes(){return [this,...this.children.flatMap(x=>x instanceof Node?x.nodes():[])]}
  querySelectorAll(tag){return this.nodes().filter(x=>x.tag===tag)}
 }
 doc.createElement=tag=>new Node(tag);
 const host=new Node('host');
 const call=(operation,request)=>new Promise(resolve=>calls.push({operation,request,resolve}));
 const mount=()=>mountHouseholdWeek(host,{admitted:true,read:()=>call('read'),act:r=>call(r.operation,r),draw(){}});
 const panel=mount(),root=host.children[0],shadow=root.shadowRoot;
 const button=op=>shadow.querySelectorAll('button').find(b=>op?b.dataset.action===op:b.textContent==='刷新');
 const hide=value=>{doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'))};
 const answer=async(i,q)=>{calls[i].resolve(q);await flush()};
 return {doc,root,panel,mount,button,hide,answer,calls,ops:()=>calls.map(c=>c.operation)};
}
test('an old purchase button cannot buy at a newly displayed price or version',async()=>{
 const f=fixture();await f.answer(0,frame());
 const old=f.button('checkout');f.button().onclick();await f.answer(1,frame(8,40));
 old.onclick();assert.deepEqual(f.ops(),['read','read']);
 f.button('checkout').onclick();f.button('checkout').onclick();
 assert.deepEqual(f.ops(),['read','read','checkout']);assert.equal(f.calls[2].request.expectedVersion,8);
 f.panel.remove();
});
test('hidden weekly panels clear records and never start a new operation; one fresh read on resume',async()=>{
 const f=fixture(true);assert.deepEqual(f.ops(),[]);
 f.hide(false);await f.answer(0,frame());const old=f.button('checkout');
 f.hide(true);old.onclick();f.button().onclick();
 assert.equal(f.button('checkout'),undefined);assert.equal(f.root.dataset.version,undefined);
 assert.equal(f.root.shadowRoot.querySelectorAll('details').length,0);
 f.hide(false);f.hide(false);assert.deepEqual(f.ops(),['read','read']);
 await f.answer(1,frame(10));assert.equal(f.root.dataset.version,'10');f.panel.remove();
});
test('late receipts cannot read, overwrite or unlock the next session',async()=>{
 for(const late of [frame(8),{ok:false,code:'stale-world'},{ok:false,code:'presence-required'}]){
  const f=fixture();await f.answer(0,frame());f.button('checkout').onclick();
  f.hide(true);f.hide(false);await f.answer(1,late);
  assert.equal(f.root.dataset.state,'loading');assert.equal(f.button().disabled,true);
  assert.deepEqual(f.ops(),['read','checkout','read']);await f.answer(2,frame(11));
  assert.equal(f.root.dataset.version,'11');f.panel.remove();
 }
});
test('cache suspension retires even a pending reconciliation read; removal detaches listeners',async()=>{
 const f=fixture();await f.answer(0,frame());f.button('checkout').onclick();
 await f.answer(1,{ok:false,code:'action-unavailable'});
 f.doc.defaultView.dispatchEvent(new Event('pagehide'));
 const e=new Event('pageshow');e.persisted=true;f.doc.defaultView.dispatchEvent(e);f.hide(false);
 assert.deepEqual(f.ops(),['read','checkout','read','read']);await f.answer(3,frame(11));await f.answer(2,frame(8));
 assert.equal(f.root.dataset.version,'11');f.panel.remove();f.hide(true);f.hide(false);
 assert.equal(f.calls.length,4);
});
test('remount retires old controls and outstanding operations on the same host',async()=>{
 const f=fixture();await f.answer(0,frame());const old=f.button('checkout');old.onclick();
 const next=f.mount();assert.equal(f.root.isConnected,false);await f.answer(1,{ok:false,code:'stale-world'});old.onclick();
 assert.deepEqual(f.ops(),['read','checkout','read']);next.remove();
});
