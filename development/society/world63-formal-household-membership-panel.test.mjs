import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {membershipPanelJS} from './world63-formal-household-membership-panel.mjs';

const api='/api/world/world63/household-membership';
const flush=()=>new Promise(r=>setImmediate(r));
const role=(scope='a',uid='100100')=>({
 ok:true,formal:true,scope:scope.repeat(64),group:null,outgoing:[],
 incoming:[{id:'invite-'+scope,revision:2,ownerActive:true,inviterPublicUid:uid}],
 permissions:{sharedWallet:false,sharedTitle:false,sharedOccupancy:false,automaticTransactions:false}
});
function fixture(hidden=false){
 const doc=new EventTarget(),calls=[];doc.defaultView=new EventTarget();doc.hidden=hidden;
 class Element extends EventTarget{
  constructor(tag){super();this.tag=tag;this.children=[];this.ownerDocument=doc;this.isConnected=true}
  setAttribute(){}
  append(el){this.children.push(el)}
  replaceChildren(){this.children=[]}
  all(){return [this,...this.children.flatMap(x=>x.all())]}
 }
 const root=new Element('main');doc.createElement=t=>new Element(t);doc.querySelector=()=>root;
 const fetch=(url,init)=>new Promise((resolve,reject)=>calls.push({url,init,method:init.method??'GET',resolve,reject}));
 const mount=()=>runInNewContext(membershipPanelJS,{document:doc,window:doc.defaultView,fetch,crypto,AbortController,Event});
 mount();
 const button=label=>root.all().find(x=>x.tag==='button'&&x.textContent===label);
 const text=()=>root.all().map(x=>x.textContent).join(' ');
 const answer=async(i,v,status=200)=>{
  calls[i].resolve(v===null?new Response('denied',{status}):Response.json(v,{status}));await flush();
 };
 const hide=flag=>{doc.hidden=flag;doc.dispatchEvent(new Event('visibilitychange'))};
 return {calls,doc,root,answer,hide,button,mount,text,methods:()=>calls.map(x=>x.method)};
}
test('a detached create or invitation control cannot act with the next role scope',async()=>{
 for(const label of ['建立本人的家庭登记','同意本人加入']){
  const p=fixture();await p.answer(0,role());
  const old=p.button(label);p.button('刷新').onclick();await p.answer(1,role('b','100101'));
  old.onclick();assert.deepEqual(p.methods(),['GET','GET']);
  assert.doesNotMatch(p.text(),/100100/);assert.match(p.text(),/100101/);
 }
});
test('a hidden read cannot leave an invitation visible or replace the next role on return',async()=>{
 const p=fixture(true);assert.equal(p.calls.length,0);p.hide(false);await p.answer(0,role());
 const old=p.button('同意本人加入');p.button('刷新').onclick();p.hide(true);
 assert.doesNotMatch(p.text(),/100100|同意本人加入/);old.onclick();p.hide(false);p.hide(false);
 assert.deepEqual(p.methods(),['GET','GET','GET']);assert.equal(p.calls[1].init.signal.aborted,true);
 await p.answer(2,role('b','100101'));await p.answer(1,role());old.onclick();
 assert.doesNotMatch(p.text(),/100100/);assert.match(p.text(),/100101/);assert.equal(p.calls.length,3);
});
test('a late consent reply cannot revive a suspended or remounted registry',async()=>{
 for(const remount of [false,true]){
  const p=fixture();await p.answer(0,role());p.button('同意本人加入').onclick();
  if(remount)p.mount();
  else{
   p.doc.defaultView.dispatchEvent(new Event('pagehide'));
   const e=new Event('pageshow');e.persisted=true;p.doc.defaultView.dispatchEvent(e);p.hide(false);
  }
  assert.deepEqual(p.methods(),['GET','POST','GET']);assert.equal(p.calls[1].init.signal.aborted,true);
  await p.answer(2,role('b','100101'));await p.answer(1,role());
  assert.doesNotMatch(p.text(),/100100|已确认/);assert.match(p.text(),/100101/);
  assert.equal(p.root.all().filter(x=>x.textContent==='刷新').length,1);
 }
});
test('denied, wrong-scope or non-consent responses erase prior controls and retry keys',async()=>{
 for(const [status,v] of [[401,null],[403,null],[404,null],[409,null],[200,role('b','100101')],
  [200,{...role(),permissions:{...role().permissions,automaticTransactions:true}}]]){
  const p=fixture();await p.answer(0,role());p.button('同意本人加入').onclick();await p.answer(1,v,status);
  assert.doesNotMatch(p.text(),/100100|100101|已确认|重试同一请求/);
  p.button('刷新').onclick();await p.answer(2,role());assert.equal(p.button('核对并重试同一请求'),undefined);
  assert.deepEqual(p.methods(),['GET','POST','GET']);
 }
});
test('only an indeterminate action offers explicit same-key replay; a later denial retires it',async()=>{
 const p=fixture();await p.answer(0,role());p.button('拒绝邀请').onclick();p.calls[1].reject(Error('lost'));await flush();
 const retry=p.button('核对并重试同一请求');assert.ok(retry);assert.deepEqual(p.methods(),['GET','POST']);
 retry.onclick();retry.onclick();assert.deepEqual(p.methods(),['GET','POST','POST']);
 assert.equal(p.calls[1].init.body,p.calls[2].init.body);assert.equal(p.calls[2].url,api);
 await p.answer(2,null,503);p.button('刷新').onclick();await p.answer(3,null,401);
 p.button('刷新').onclick();await p.answer(4,role());retry.onclick();
 assert.deepEqual(p.methods(),['GET','POST','POST','GET','GET']);assert.equal(p.button('核对并重试同一请求'),undefined);
});
