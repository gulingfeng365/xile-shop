import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {regionalPanelJS,regionalPath} from './world63-household-demand-regional-gateway.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
const packet=(year=0)=>({ok:true,projection:{
 synthetic:true,formal:false,projectionOnly:true,populationWrites:0,orders:0,charges:0,expectedWagesIncluded:0,
 modelYear:year,cities:63,districtCount:296,totals:{residents:25000000},districts:[{districtId:'regional-fixture'}]
}});

function mount(hidden=false){
 class Node{
  constructor(){this.children=[]}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  setAttribute(){}
 }
 const window=new EventTarget(),document=new EventTarget(),root=new Node(),calls=[];
 document.querySelector=()=>root;document.createElement=()=>new Node();
 document.defaultView=window;document.hidden=hidden;root.ownerDocument=document;
 const fetch=(path,init)=>new Promise(resolve=>calls.push({path,init,
  reply:(data,status=200)=>resolve(Response.json(data,{status}))}));
 runInNewContext(regionalPanelJS,{window,document,fetch,AbortController});
 const [,,read,status,view]=root.children;
 const hide=flag=>{document.hidden=flag;document.dispatchEvent(new Event('visibilitychange'))};
 const answer=async(i,data,status)=>{calls[i].reply(data,status);await flush()};
 return {window,calls,read,status,view,hide,answer};
}
test('the regional pilot waits for an explicit read and clears the previous projection on page suspension',async()=>{
 const p=mount();assert.equal(p.calls.length,0);p.read.onclick();p.read.onclick();
 assert.equal(p.calls.length,1);assert.equal(p.calls[0].path,regionalPath);
 const {init}=p.calls[0];assert.equal(init.method??'GET','GET');assert.equal(init.body,undefined);
 assert.equal(init.headers['X-Xile-Map-Mode'],'national-63');
 await p.answer(0,packet());assert.equal(p.view.children.length,2);
 p.hide(true);assert.equal(p.view.children.length,0);assert.equal(p.read.disabled,true);
 p.read.onclick();p.hide(false);assert.equal(p.read.disabled,false);assert.equal(p.calls.length,1);
 p.read.onclick();await p.answer(1,{},401);assert.equal(p.view.children.length,0);
});
test('returning from page cache cannot display an older account or let a late denial replace a new result',async()=>{
 for(const status of [200,404]){
  const p=mount();p.read.onclick();p.window.dispatchEvent(new Event('pagehide'));
  assert.equal(p.calls[0].init.signal?.aborted,true);
  const e=new Event('pageshow');e.persisted=true;p.window.dispatchEvent(e);
  p.read.onclick();await p.answer(1,packet(2));await p.answer(0,packet(1),status);
  assert.equal(p.calls.length,2);assert.equal(p.view.children.length,2);
  assert.match(p.view.children[0].children[0].textContent,/第 2 年/);
 }
});
test('hidden startup, mismatched model totals and a packet reporting charges never expose regional information',async()=>{
 const p=mount(true);p.read.onclick();assert.equal(p.calls.length,0);p.hide(false);
 for(const change of [{cities:62},{districtCount:295},{totals:{residents:24999999}},{charges:1},{formal:true}]){
  const body=packet();Object.assign(body.projection,change);
  p.read.onclick();await p.answer(p.calls.length-1,body);assert.equal(p.view.children.length,0);
  assert.match(p.status.textContent,/不可核实/);
 }
});
