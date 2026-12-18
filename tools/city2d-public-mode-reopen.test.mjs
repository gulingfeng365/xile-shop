import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bulkTransitModes} from '../site/city2d-destination-search.js';
import {publicTripModes} from '../site/city2d-traffic-clock.js';

const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=code.indexOf("  const filters=document.createElement('fieldset');filters.id='publicModeFilters';");
const end=code.indexOf('  const stationsOnly=',start);
const choice=code.split('\n').find(line=>line.includes("const chosen=allowedModes??new Set("));
const close=code.split('\n').find(line=>line.includes("tripApproval.addEventListener('close'"));
assert.ok(start>=0&&end>start&&choice&&close);

class TinyElement{
 constructor(tag){this.tag=tag;this.children=[];}
 append(...items){for(const n of items)if(n instanceof TinyElement){n.remove();n.parent=this;this.children.push(n)}}
 remove(){if(this.parent){const p=this.parent;p.children=p.children.filter(x=>x!==this);this.parent=null}}
 contains(node){return this===node||this.children.some(x=>x.contains(node))}
 setAttribute(key,value){this[key]=value}
 querySelectorAll(s){
  if(!['input[value]:enabled','#publicModeFilters input[value]:checked:enabled'].includes(s))throw Error(s);
  return this.children.flatMap(n=>[...(n.tag==='input'&&n.value&&!n.disabled&&(!s.includes(':checked')||n.checked)?[n]:[]),...n.querySelectorAll(s)]);
 }
}
const boot=new Function('TinyElement','bulkTransitModes','publicTripModes','initiallyReady',`
 let ready=initiallyReady,refreshPublicCoastMode=null,refreshTripPlanning=()=>{},onClose;
 const coastScope=()=>ready?'live role':null,coastService={at:()=>({id:'registered ferry'})};
 const society={live:()=>true,trafficTime:()=>1},world={};
 const regionalBus={},campusFederalValidation={planningServices(){}};
 const tripApproval={addEventListener:(name,fn)=>{onClose=fn}};
 const document={createElement:tag=>new TinyElement(tag),querySelectorAll:q=>filters.querySelectorAll(q)};
 const button=()=>new TinyElement('button');
 ${code.slice(start,end)}
 ${close}
 refreshPublicCoastMode();
 return {
  toggle(name){const node=enabledModes().find(x=>x.value===name);if(!node)throw Error(name);
   node.checked=!node.checked;node.onchange()},
  toggleAll:()=>all.onclick(),
  cancel:()=>onClose(),
  reopen(value){ready=value;refreshPublicCoastMode()},
  snapshot(allowedModes){${choice};return [...chosen]},
 };
`);
const fixture=ready=>boot(TinyElement,bulkTransitModes,publicTripModes,ready);

test('cancel and reopen do not reselect other still-present modes',()=>{
 const f=fixture(true);f.toggle('公交');f.toggle('地铁');
 assert.deepEqual(f.snapshot(),['渡轮']);
 f.cancel();f.reopen(true);
 assert.deepEqual(f.snapshot(),['渡轮']);
});
test('a ferry appearing while the approval was cancelled cannot add itself to a single-mode choice',()=>{
 const f=fixture(false);f.toggle('地铁');
 assert.deepEqual(f.snapshot(),['公交']);
 f.cancel();f.reopen(true);
 assert.deepEqual(f.snapshot(),['公交']);
});
test('unavailable ferry remains deselected after explicit bulk or single-mode edits',()=>{
 for(const edit of [f=>f.toggleAll(),f=>f.toggle('公交')]){
  const f=fixture(true);f.reopen(false);
  edit(f);const intended=f.snapshot();
  f.cancel();f.reopen(true);
  assert.deepEqual(f.snapshot(),intended);
 }
});
test('no edit keeps the original default and preserves selected ferry across transient unavailability',()=>{
 const f=fixture(false);f.reopen(true);
 assert.deepEqual(f.snapshot(),['公交','地铁','渡轮']);
 f.toggle('公交');f.toggle('地铁');f.reopen(false);
 assert.deepEqual(f.snapshot(),[]);
 f.cancel();f.reopen(true);
 assert.deepEqual(f.snapshot(),['渡轮']);
 f.toggle('渡轮');f.reopen(false);f.reopen(true);
 assert.deepEqual(f.snapshot(),[]);
});
