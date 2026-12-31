import test from 'node:test';
import assert from 'node:assert/strict';
// Real map reader + DOM/event and HTTP fixtures; no timers, network or writes.
class Element extends EventTarget {
 children=[];dataset={};nodes=new Map();open=false;hidden=false;
 querySelector(s){if(s.includes('['))return null; if(!this.nodes.has(s))this.nodes.set(s,new Element());return this.nodes.get(s)}
 hasAttribute(s){return s==='data-world63-owner-play'}
 getContext(){return {}}
 append(...items){this.children.push(...items)}
}
test('a foreground plain-character read is immediate, coalesced and not satisfied by an outstanding pre-hide GET',async t=>{
 const doc=new Element();doc.body=new Element();doc.documentElement=new Element();doc.createElement=()=>new Element();doc.getElementById=k=>doc.querySelector('#'+k);
 const win=new EventTarget();
 const old=Object.fromEntries(['document','window','location','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.assign(globalThis,{document:doc,window:win,location:new URL('https://map.invalid/open-world')});Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null},configurable:true});
 t.after(()=>{for(const [k,d] of Object.entries(old))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]});
 t.mock.method(globalThis,'setInterval',()=>0);
 const inbox=[],methods=[];
 t.mock.method(globalThis,'fetch',(_url,opts)=>{methods.push(opts?.method??'GET');return new Promise(resolve=>inbox.push(resolve))});
 const {connect}=await import('../site/city2d-society.js');
 const noop=()=>{},s=connect(noop,noop,noop,noop,noop,{active:()=>false,observe:noop,error:noop},noop,()=>0);
 const deliver=async hour=>{
  const finish=inbox.shift();assert.ok(finish,'expected fresh snapshot GET, got '+JSON.stringify(methods));
  const w=86400000+((hour+16)%24)*3600000;
  finish(Response.json({me:{generation:1},cases:[],now:w,firms:[],projects:[],districts:[],paused:true,visualReturnScope:'a'.repeat(64),ownerEquipment:[],trafficClock:{worldMs:w,paused:true,rate:0,protocol:'world63-dual-phase-v1',revision:hour,motionMs:hour}}));
  await new Promise(resolve=>setImmediate(resolve));
 };
 const visible=v=>{doc.hidden=!v;doc.dispatchEvent(new Event('visibilitychange'))};
 const cached=(kind)=>win.dispatchEvent(Object.assign(new Event(kind),{persisted:true}));
 await deliver(10);assert.equal(s.sceneHour(),10);
 visible(false);visible(true);cached('pageshow');
 await deliver(11);assert.equal(s.sceneHour(),11);assert.equal(inbox.length,0);
 void s.refreshResidents();visible(false);visible(true);cached('pageshow');
 await deliver(12);assert.equal(s.sceneHour(),11,'reply sent before hide must not set resumed daylight');
 await deliver(13);assert.equal(s.sceneHour(),13);
 cached('pagehide');cached('pageshow');cached('pageshow');await deliver(14);
 assert.equal(s.sceneHour(),14);
 // A request initiated while hidden may also arrive after a return.
 visible(false);void s.refreshResidents();visible(true);
 await deliver(15);assert.equal(s.sceneHour(),14);
 await deliver(16);assert.equal(s.sceneHour(),16);
 assert.deepEqual(methods,Array(7).fill('GET'));
});
