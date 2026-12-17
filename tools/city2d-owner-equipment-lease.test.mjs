import assert from 'node:assert/strict';
import test from 'node:test';
import {createOwnerEquipmentLease} from '../site/city2d-owner-equipment-refresh.js';
import {superWalkPaces} from '../site/city2d-super-walk.js';
const active={me:{generation:1},paused:false,visualReturnScope:'a'.repeat(64),ownerEquipment:['super-walk']};
const harness=()=>{
 let time=1,hidden=false;
 const gear=createOwnerEquipmentLease({now:()=>time,hidden:()=>hidden});
 return {gear,hide(){hidden=true;gear.suspend()},show(){hidden=false;gear.suspend()},time(t){time=t},
  refresh(result=active){return gear.observe(result,gear.epoch())}}
};
test('same character recovers equipped intent only after fresh foreground authority, without hidden speed',()=>{
 const h=harness(),{gear}=h;assert.equal(h.refresh(),true);assert.equal(gear.set(true),true);
 const prior=gear.epoch();h.hide();h.time(95000);
 assert.equal(gear.intended(),true);assert.equal(gear.equipped(),false);
 h.show();assert.equal(gear.observe(active,prior),false);assert.equal(gear.equipped(),false);
 h.refresh();assert.equal(gear.equipped(),true);
 const pace=()=>superWalkPaces(36,36,{authorized:gear.valid(),equipped:gear.equipped(),focused:true,land:true,freeFoot:true,sprint:false});
 assert.equal(pace().manual,3636);gear.set(false);assert.equal(pace().manual,36);
 h.refresh();assert.equal(gear.equipped(),false);
});
test('identity, suspension, pause, and owner revocation cannot carry equipment intent to renewed lease',()=>{
 for(const denied of [{...active,visualReturnScope:'b'.repeat(64)},{...active,me:{generation:2}},{...active,me:{generation:1,suspended:true}},
  {...active,me:{generation:1,incident:{stage:'injured'}}},{...active,paused:true},{...active,ownerEquipment:[]}]) {
  const h=harness(),{gear}=h;h.refresh();gear.set(true);h.hide();h.show();h.refresh(denied);
  assert.equal(gear.equipped(),false);
  h.refresh();assert.equal(gear.intended(),false);assert.equal(gear.equipped(),false);
 }
 const h=harness();assert.equal(h.refresh({...active,ownerEquipment:undefined}),false);assert.equal(h.gear.set(true),false);
 h.refresh();const old=h.gear.scope();h.refresh({...active,visualReturnScope:'b'.repeat(64)});
 assert.equal(h.gear.set(true,old),false);
});
test('transient read errors/timeout are inert, and independent pages never inherit intent',()=>{
 const h=harness(),{gear}=h;h.refresh();gear.set(true);h.time(46001);
 assert.equal(gear.equipped(),false);assert.equal(gear.intended(),true);
 gear.suspend();h.refresh();assert.equal(gear.equipped(),true);
 gear.identity(active.me,true);h.refresh();assert.equal(gear.equipped(),false);
 assert.equal(harness().gear.intended(),false);
});
test('signed legacy character omits generation and matches canonical life 1 only',()=>{
 const h=harness(),{gear}=h;
 assert.equal(h.refresh({...active,me:{}}),true);
 assert.equal(gear.set(true),true);gear.identity({},false);
 assert.equal(gear.equipped(),true);
 assert.equal(h.refresh(active),true);assert.equal(gear.equipped(),true);
 gear.identity({generation:2},false);assert.equal(gear.equipped(),false);
 for(const generation of [0,-1,'1',1.1])assert.equal(h.refresh({...active,me:{generation}}),false);
});
test('same-tab refresh keeps only intent, never authorization; old responses and user changes cannot restore it',()=>{
 const m=new Map(),storage=()=>({getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 let hidden=false,now=1;
 const boot=()=>createOwnerEquipmentLease({now:()=>now,hidden:()=>hidden,storage});
 let gear=boot(),observe=(result=active)=>gear.observe(result,gear.epoch());
 observe();gear.set(true);assert.equal(m.size,1);
 assert.deepEqual([...m.values()],[active.visualReturnScope]);
 gear=boot();assert.equal(gear.valid(),false);assert.equal(gear.equipped(),false);
 hidden=true;assert.equal(observe(),false);
 assert.equal(m.size,1);hidden=false;
 const stale=gear.epoch();gear.suspend();assert.equal(gear.observe(active,stale),false);
 observe();assert.equal(gear.equipped(),true);
 now+=60000;gear.suspend();assert.equal(gear.equipped(),false);assert.equal(m.size,1);
 observe();assert.equal(gear.equipped(),true);
 gear=boot();observe({...active,visualReturnScope:'b'.repeat(64),me:{generation:2}});
 assert.equal(gear.equipped(),false);assert.equal(m.size,0);
 observe();gear.set(true);gear=boot();gear.revoke();assert.equal(m.size,0);
 observe();assert.equal(gear.equipped(),false);
 gear.set(true);observe({...active,paused:true,ownerEquipment:undefined});assert.equal(m.size,0);
 observe();assert.equal(gear.equipped(),false);
 gear.set(true);gear.set(false);gear=boot();observe();assert.equal(gear.equipped(),false);
});
