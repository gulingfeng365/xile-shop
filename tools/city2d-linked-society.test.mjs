import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual map connector with an isolated owner page and an
// explicit, entirely in-memory transport. No browser or live session.
class Element extends EventTarget {
 children=[];dataset={};nodes=new Map();open=false;hidden=false;
 querySelector(s){
  if(s.includes('['))return null;
  if(!this.nodes.has(s))this.nodes.set(s,new Element());
  return this.nodes.get(s)
 }
 hasAttribute(name){return name==='data-world63-owner-play'}
 getContext(){return {}}
 append(...children){this.children.push(...children)}
}

test('area budget may read after a settled POST but never replays, queues, or races a pending command',async t=>{
 const doc=new Element(),win=new EventTarget();
 doc.documentElement=new Element();doc.documentElement.dataset.nation='63';
 doc.body=new Element();doc.createElement=()=>new Element();doc.getElementById=id=>doc.querySelector('#'+id);
 const saved=new Map(['document','window','location','localStorage'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
 t.after(()=>{for(const [key,d] of saved)if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key]});
 Object.assign(globalThis,{document:doc,window:win,location:new URL('https://map.invalid/open-world')});
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null},configurable:true});
 t.mock.method(globalThis,'setInterval',()=>0);
 const methods=[],queue=[];
 t.mock.method(globalThis,'fetch',(_url,options)=>{
  methods.push(options?.method??'GET');
  return new Promise(resolve=>queue.push(resolve))
 });
 const {connect}=await import('../site/city2d-society.js?linked-budget');
 const noop=()=>{},society=connect(noop,noop,noop,noop,noop,{active:()=>false,observe:noop,error:noop},noop,()=>0);
 const scope='a'.repeat(64);
 const post={me:{cid:'test',generation:1,history:[]},cases:[],now:1000,firms:[],projects:[],districts:[],
  paused:false,preview:false,linked:{scope,cities:[0]},trafficClock:{paused:false,worldMs:1000,rate:50}};
 const read={...post,visualReturnScope:scope,ownerEquipment:[],readOnly:true};
 async function deliver(packet,status=200){
  const resolve=queue.shift();assert.ok(resolve,'expected a single request');
  resolve(Response.json(packet,{status}));await new Promise(r=>setImmediate(r))
 }
 const visibility=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))};
 const ready=()=>society.budgetReadReady();
 assert.equal(ready(),false);
 await deliver(read);
 assert.equal(society.visualReturnScope(),scope);
 const write=society.compete({type:'finance',op:'save',scope});
 assert.equal(ready(),false);
 await deliver(post);await write;
 assert.equal(ready(),true);
 assert.equal(society.tradeSnapshot().readOnly,undefined);
 const refresh=society.refreshResidents();
 assert.equal(ready(),false);
 await deliver(read);await refresh;
 assert.equal(society.tradeSnapshot().readOnly,true);
 visibility(true);assert.equal(ready(),false);
 visibility(false);assert.equal(ready(),false);
 await deliver(read);
 assert.equal(ready(),true);
 const uncertain=society.compete({type:'finance',op:'withdraw',scope});
 await deliver({error:'未确认'},503);await uncertain;
 assert.equal(ready(),false);
 const normal=society.refreshResidents();
 await deliver(read);await normal;
 assert.equal(ready(),false,'ordinary reads cannot clear an unsettled write');
 const expired=society.refreshResidents();
 await deliver({error:'登录失效'},401);await expired;
 assert.equal(society.sessionRejected(),true);assert.equal(ready(),false);
 assert.deepEqual(methods,['GET','POST','GET','GET','POST','GET','GET']);
 assert.equal(queue.length,0)
});
