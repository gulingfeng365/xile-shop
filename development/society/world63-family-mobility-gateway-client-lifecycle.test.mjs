// Actual candidate UI module, controlled DOM and synthetic deferred fetch.
// No live site, no browser rendering claim, no production operations.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as family from './world63-family-mobility-gateway-client.mjs';

const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const quoteRef='a'.repeat(64);
const snapshot=(n,quote=false)=>({summary:{registered:n,rentals:0,parked:n,mapVehicles:null,modes:['bus']},
 decision:quote?{type:'purchase-candidate',quote:{ref:quoteRef,name:'隔离测试车辆',total:100,monthlyCost:10}}:{type:'no-purchase'}});
function makeDOM(){
 const doc={createElement(tag){return new Element(tag)}};
 class Element{
  constructor(tag){this.tagName=tag;this.ownerDocument=doc;this.parentNode=null;this.children=[];this.style={};this.own='';this.events={}}
  get textContent(){return this.own+this.children.map(n=>n.textContent).join(' ')}
  set textContent(value){this.replaceChildren();this.own=String(value)}
  get firstElementChild(){return this.children[0]??null}
  append(node){node.parentNode=this;this.children.push(node)}
  insertBefore(node,before){node.parentNode=this;this.children.splice(this.children.indexOf(before),0,node)}
  replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this.own='';for(const n of nodes)this.append(n)}
  querySelector(tag){for(const child of this.children){if(child.tagName===tag)return child;const found=child.querySelector(tag);if(found)return found}return null}
  setAttribute(){}
  addEventListener(name,fn){this.events[name]=fn}
  async click(){return this.events.click?.()}
 }
 return new Element('main');
}
const response=data=>({ok:true,json:async()=>data});

test('candidate UI rejects obsolete requests after role remount or disposal; current request keeps original reference',async t=>{
 const oldFetch=globalThis.fetch;
 t.after(()=>{globalThis.fetch=oldFetch});
 const root=makeDOM();
 const calls=[];
 let phase='initial',oldPost=deferred(),oldGet=deferred(),oldJson=deferred();
 globalThis.fetch=async (url,init)=>{
  assert.equal(url,'/api/world/world63/society/family-vehicles');
  assert.equal(init.credentials,'same-origin');
  assert.equal(init.cache,'no-store');
  const method=init.method,at=phase;
  calls.push({method,at,signal:init.signal});
  if(method==='POST'){
   assert.deepEqual(JSON.parse(init.body),{quoteRef});
   if(at==='old-post')return oldPost.promise; // transport ignores cancellation
   return response({ok:true});
  }
  if(at==='old-get')return oldGet.promise;
  if(at==='old-json')return {ok:true,json:()=>oldJson.promise};
  return response(at==='initial'||at==='normal-quote'?snapshot(0,true):at==='normal-post'?snapshot(1):snapshot(3));
 };
 await family.mountFamilyVehicles(root);
 assert.match(root.textContent,/预计每月用车/);
 const oldBuy=root.querySelector('button');
 phase='old-post';
 const inFlight=oldBuy.click();
 assert.equal(calls.filter(c=>c.at==='old-post'&&c.method==='POST').length,1);
 phase='new';await family.mountFamilyVehicles(root);
 assert.match(root.textContent,/自有 3 辆/);
 oldPost.resolve(response({ok:true}));
 await inFlight;
 assert.equal(calls.filter(c=>c.at==='new'&&c.method==='GET').length,1,'obsolete POST must not fetch the new character');
 assert.equal(calls[0].signal.aborted,true);
 assert.equal(root.querySelector('button'),null);
 // A captured obsolete click must never send a second transaction.
 await oldBuy.click();
 assert.equal(calls.filter(c=>c.method==='POST').length,1);
 // Slow GET, explicit unmount.
 phase='old-get';const slow=family.mountFamilyVehicles(root);
 family.unmountFamilyVehicles(root);
 oldGet.resolve(response(snapshot(77)));
 assert.equal(await slow,false);
 assert.equal(root.textContent,'');
 assert.equal(calls.at(-1).signal.aborted,true);
 // Slow body parsing, then new character. Old data must never replace it.
 phase='old-json';const slowJSON=family.mountFamilyVehicles(root);
 await Promise.resolve();
 phase='new';await family.mountFamilyVehicles(root);
 oldJson.resolve(snapshot(77));
 assert.equal(await slowJSON,false);
 assert.match(root.textContent,/自有 3 辆/);
 assert.doesNotMatch(root.textContent,/77/);
 // Current quote still uses exactly one original POST + one authoritative read.
 phase='normal-quote';await family.mountFamilyVehicles(root);
 const buy=root.querySelector('button');
 phase='normal-post';await buy.click();
 assert.match(root.textContent,/自有 1 辆/);
 assert.equal(root.querySelector('button'),null);
 assert.equal(calls.filter(c=>c.at==='normal-post'&&c.method==='POST').length,1);
 assert.equal(calls.filter(c=>c.at==='normal-post'&&c.method==='GET').length,1);
});
