import assert from 'node:assert/strict';
import test from 'node:test';
import {createMapReportRecovery,installWorld63Phone} from '../site/city2d-pocket.js';

const role='a'.repeat(64),nextLife='b'.repeat(64),otherWorld='c'.repeat(64),number=7;
const desk=near=>({atScene:near,revision:1,paused:false,statutes:[{id:'theft',enabled:true,revision:0}],
 reports:near?[{law:'theft',number,revision:1,enabled:true,reported:false,detail:'Game-only fixture note'}]:[]});
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {resolve,promise}};
const proof=(scope,request)=>({source:'world63-own-scene-report',access:'read-only',status:'recorded',actorScope:scope,request,number});

function tab(){
 let now=1000;
 const values=new Map(),counts={read:0,write:0,remove:0};
 const storage={getItem(key){counts.read++;return values.get(key)??null},
  setItem(key,value){counts.write++;values.set(key,value)},removeItem(key){counts.remove++;values.delete(key)}};
 return {values,counts,age(ms){now+=ms},context(nav='reload'){
  return createMapReportRecovery({storage:()=>storage,now:()=>now,navigation:()=>nav})
 }};
}

function mount({recovery,scope=()=>role,near=true,send=()=>assert.fail('an ordinary read may not submit'),
 receipt=()=>assert.fail('an ineligible owner may not probe')}){
 const ids=new Map();
 class Element{
  constructor(){this.children=[];this.listeners={};this.hidden=false;this.open=false;this.textContent=''}
  setAttribute(k,v){this[k]=v;if(k==='id')ids.set(v,this)}
  append(...values){this.children.push(...values)}
  replaceChildren(...values){this.children=values}
  addEventListener(k,value){this.listeners[k]=value}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
 }
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 const doc={createElement:()=>new Element()};
 Object.defineProperty(globalThis,'document',{configurable:true,writable:true,value:doc});
 const dialog=new Element(),link=new Element();
 const button=(label,onclick)=>Object.assign(new Element(),{textContent:label,onclick});
 const reconcile=installWorld63Phone({link,dialog,button,scope,reportRecovery:recovery,submit:send,fetchReportReceipt:receipt,
  refreshPosition:async()=>true,fetchDesk:async()=>desk(near)});
 const actions=node=>node.children.flatMap(child=>[...(child.onclick?[child]:[]),...actions(child)]);
 return {open(){link.listeners.click({preventDefault(){}})},close(){dialog.close()},reconcile,
  status:()=>ids.get('world63PoliceStatus').textContent,
  reports:()=>actions(ids.get('world63PoliceReports')),
  dispose(){
   if(globalThis.document===doc){if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document}
  }
 };
}
async function settle(){for(let i=0;i<24;i++)await Promise.resolve()}

test('hard reload restores a privately verified receipt, without another game report or extending TTL',async t=>{
 const b=tab(),writes=[],reads=[];
 const old=mount({recovery:b.context('navigate'),send:async command=>{writes.push(command);throw Error('receipt transport lost')},
  receipt:async key=>{reads.push(key);return null}});
 t.after(old.dispose);
 old.open();await settle();assert.equal(old.reports().length,1);await old.reports()[0].onclick();
 assert.equal(writes.length,1);assert.doesNotMatch(old.status(),/本人报案/);assert.equal(b.values.size,1);
 assert.deepEqual(Object.keys(JSON.parse([...b.values.values()][0])).sort(),['number','request','scope','started']);
 const remembered=[...b.values.values()][0],route=writes[0].request;
 assert.equal(JSON.parse(remembered).request,route);
 assert.equal(JSON.parse(remembered).started,1000);
 assert.equal(b.counts.write,1);
 old.close();old.dispose();b.age(2000);
 const reloaded=mount({recovery:b.context(),near:false,receipt:async key=>{reads.push(key);return proof(role,key)}});
 t.after(reloaded.dispose);
 reloaded.open();await settle();
 assert.match(reloaded.status(),/本人报案 #7 已受理/);
 assert.deepEqual(reads,[route,route]);
 assert.equal(writes.length,1);assert.equal(reloaded.reports().length,0);
 assert.equal(b.counts.write,1);assert.equal([...b.values.values()][0],remembered);
});

test('hard reload cannot query hints before sign-in, after expiry, across roles or through normal navigation',async()=>{
 for(const [why,scope,mode,age,mustRemove] of [
  ['unsigned',null,'reload',0,false],['normal navigation',role,'navigate',0,false],
  ['exact TTL',role,'reload',300000,true],['wall-clock rewind',role,'reload',-1,true],
  ['changed life',nextLife,'reload',1,true],['changed world',otherWorld,'reload',1,true]
 ]){
  const b=tab();b.context('navigate').begin(role,number);b.age(age);
  let probes=0;
  const page=mount({scope:()=>scope,recovery:b.context(mode),receipt:async()=>{probes++;return null}});
  try{
   page.open();await settle();
   assert.equal(probes,0,why);assert.doesNotMatch(page.status(),/本人报案/,why);
   if(mustRemove)assert.equal(b.values.size,0,why);
   else {assert.equal(b.counts.read,0,why);assert.equal(b.values.size,1,why)}
  }finally{page.close();page.dispose()}
 }
});

test('hard reload ignores an in-flight response after the game account scope changes',async t=>{
 const b=tab(),h=b.context('navigate').begin(role,number),response=deferred();
 let active=role,probes=0;
 const page=mount({scope:()=>active,recovery:b.context(),receipt:key=>{
  probes++;assert.equal(key,h.request);return response.promise
 }});
 t.after(page.dispose);
 page.open();await settle();
 assert.equal(probes,1);assert.doesNotMatch(page.status(),/本人报案/);
 active=nextLife;page.reconcile();response.resolve(proof(role,h.request));await settle();
 assert.equal(page.reports().length,0);assert.doesNotMatch(page.status(),/本人报案/);
});

test('hard reload leaves a missing receipt alone until a manual retry, using the original ID and deadline',async t=>{
 const b=tab(),h=b.context('navigate').begin(role,number),writes=[];
 b.age(1200);
 const page=mount({recovery:b.context(),receipt:async()=>null,
  send:async command=>{writes.push(command);return {error:'尚未受理'}}});
 t.after(page.dispose);
 page.open();await settle();
 assert.deepEqual(writes,[]);assert.equal(page.reports().length,1);
 await page.reports()[0].onclick();
 assert.deepEqual(writes,[{type:'legal',op:'report',number,request:h.request}]);
 assert.equal(b.counts.write,1);assert.equal(JSON.parse([...b.values.values()][0]).started,h.started);
});
