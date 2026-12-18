// No real account or requests: run the official visibility handlers with a fake read.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const s=globalThis.__xileLoanFgSource??read('city2d-society.js');
const reader=globalThis.__xileLoanFgReader??read('city2d-owner-equipment-refresh.js');
const createOwnerEquipmentRead=new Function(reader.slice(0,reader.indexOf('// Store only')).replace('export function','function')+'\nreturn createOwnerEquipmentRead')();
const i=s.indexOf(' if(world63OwnerPlay){',s.indexOf(' const ownerForeground=createOwnerEquipmentForeground('));
const j=s.indexOf(' function flushPending(){',i);
assert.ok(i>=0&&j>i);
const make=new Function('createOwnerEquipmentRead',`
 const handlers={},document={hidden:false, addEventListener:(event,fn)=>handlers[event]=fn},
  window={addEventListener:(event,fn)=>handlers[event]=fn};
 let ownerEquipmentLastRead=0,ownerEquipSeen=false,suspends=0,reads=0,resolve,data=null,ownerEquipmentReadEpoch=null;
 const waitingTransitNeedsRead=()=>false,timers=[],setTimeout=cb=>timers.push(cb);
 const ownerLease={suspend(){suspends++},epoch:()=>suspends,intended:()=>false,valid:()=>false};
 const ownerForeground={wake:()=>{throw Error('not an administrator')}};const world63OwnerPlay=true;
 const refresh=createOwnerEquipmentRead({ready:()=>true,read:()=>{ownerEquipmentReadEpoch=suspends;reads++;return new Promise(r=>{resolve=r})}});
 function refreshOwnerEquipment(force){if(force!==true)throw Error('expected coalesced foreground read');return refresh.request()}
 ${s.slice(i,j)}
 return {set me(me){data={me}},set hidden(on){document.hidden=on},set formerOwner(on){ownerEquipSeen=on},
  round:()=>handlers.visibilitychange(),cached:()=>handlers.pageshow({persisted:true}),
  page:()=>handlers.pageshow({persisted:false}),gone:()=>handlers.pagehide(),task:()=>{for(const cb of timers.splice(0))cb()},
  current:()=>data?.me,reads:()=>reads,suspends:()=>suspends,complete:()=>resolve?.()}
`);
test('a normal borrower without a rental or privilege refreshes the real held item on return, coalescing paired wake events',()=>{
 const f=make(createOwnerEquipmentRead);const held={firm:17,ticket:7,tool:'camera'};
 const exact={carried:held};f.me=exact;
 f.hidden=true;f.round();assert.equal(f.reads(),0);
 f.hidden=false;f.round();f.cached();assert.equal(f.reads(),1);
 assert.equal(f.current(),exact);assert.equal(held.ticket,7);f.complete();
});
test('a packed ordinary loan also refreshes from a cached restored page, but not a normal, initial pageshow',async()=>{
 const f=make(createOwnerEquipmentRead);f.me={carried:{firm:2,ticket:8,packed:true}};
 f.page();assert.equal(f.reads(),0);f.cached();f.task();assert.equal(f.reads(),1);
 assert.equal(f.current().carried.packed,true);f.complete();
});
test('no ordinary item needs no extra wake; existing rented home and owner checks still schedule once',()=>{
 const f=make(createOwnerEquipmentRead);f.me={};
 f.round();f.cached();assert.equal(f.reads(),0);
 f.me={lease:{active:true}};f.round();f.cached();assert.equal(f.reads(),1);f.complete();
 const g=make(createOwnerEquipmentRead);g.me={};g.formerOwner=true;
 g.round();assert.equal(g.reads(),1);g.complete();
});
