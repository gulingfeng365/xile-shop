import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareHomeCidBridge} from './home-cid-bridge-prototype.mjs';

const prod=readFileSync(new URL('../development/society/world63-home-build.mjs',import.meta.url),'utf8');
const keyRule=prod.match(/const leaseKey=await hash\(JSON\.stringify\(home\.native\?[\s\S]*?home\.lease\.until\]\)\);/)?.[0];
const viewRule=prod.match(/function leaseView\(home,leaseKey\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(keyRule&&viewRule,'review against current official source');
const actualKey=(uid,epoch,home)=>vm.runInNewContext(keyRule.replace('await hash','hash')+'\nleaseKey',{
 uid,epoch,home,hash:value=>createHash('sha256').update(value,'utf8').digest('hex')
});
const actualView=(home,key)=>vm.runInNewContext(viewRule+'\nleaseView(home,key)',{
 home,key,count:Number.isSafeInteger,generate:()=>({floor:'default'}),restore:(_unit,diff)=>diff
});
const fixture=()=>{
 const uid='offline-actor',world='offline-world',epoch={request_id:'world-seed',world_ms:23};
 const lease={city:0,unit:7,until:100};
 const before={generation:1,lease,health:100,leasedHomeBuild:{revision:3,diff:{floor:1,items:[['sofa',420,300,1]]}}};
 before.leasedHomeBuild.leaseKey=actualKey(uid,epoch,{native:false,person:before,lease});
 const after={...structuredClone(before),cid:'offline-server-issued-cid'};
 return {prior:{uid,world,epoch,person:before},next:{uid,world,epoch,person:after},
  ctx:{nowTick:99,occupants:[{uid,unit:7,until:100}]}};
};
test('same lease bridge preserves the authoritative diff, revision and expiry without mutating inputs',()=>{
 const {prior,next,ctx}=fixture(), unchanged=structuredClone({prior,next,ctx});
 const result=prepareHomeCidBridge(prior,next,ctx);
 assert.ok(result);
 const legacy=actualView({person:prior.person,unit:'road-fixture:1',city:0},result.oldKey);
 const native=actualView({person:result.person,unit:'road-fixture:1',city:0},result.newKey);
 assert.deepEqual(JSON.parse(JSON.stringify(native)),JSON.parse(JSON.stringify(legacy)));
 assert.equal(native.revision,3);
 assert.equal(result.newKey,actualKey(next.uid,next.epoch,{native:true,person:next.person,lease:next.person.lease}));
 assert.equal(actualView({person:next.person,unit:'road-fixture:1',city:0},result.newKey).revision,0);
 assert.equal(result.person.lease.until,100);
 const untouched=structuredClone(result.person);
 untouched.leasedHomeBuild.leaseKey=result.oldKey;
 assert.deepEqual(untouched,next.person);
 assert.deepEqual({prior,next,ctx},unchanged);
});
test('changed room, expiry, account, epoch, world, or another tenant cannot inherit old layout',()=>{
 const {prior,next,ctx}=fixture();
 for(const candidate of [
  {...next,uid:'other-account'},{...next,world:'other-world'},
  {...next,epoch:{...next.epoch,world_ms:24}},
  {...next,person:{...next.person,lease:{...next.person.lease,unit:8}}},
  {...next,person:{...next.person,lease:{...next.person.lease,until:101}}}
 ])assert.equal(prepareHomeCidBridge(prior,candidate,ctx),null);
 assert.equal(prepareHomeCidBridge(prior,next,{...ctx,nowTick:100}),null);
 assert.equal(prepareHomeCidBridge(prior,next,{...ctx,occupants:[...ctx.occupants,{uid:'other-account',unit:7,until:101}]}),null);
 assert.equal(prepareHomeCidBridge(prior,next,{...ctx,occupants:[]}),null);
});
test('old key must match actual same-lease source, and a native or abnormal old role is rejected',()=>{
 for(const bad of ['forged-key','existing-cid','null-cid','terminal','missing-generation','dirty-body']){
  const {prior,next,ctx}=fixture();
  if(bad==='forged-key')for(const row of [prior.person,next.person])row.leasedHomeBuild.leaseKey='f'.repeat(64);
  if(bad==='existing-cid')prior.person.cid='old-cid';
  if(bad==='null-cid')prior.person.cid=null;
  if(bad==='terminal')for(const row of [prior.person,next.person])row.deceased=true;
  if(bad==='missing-generation')delete prior.person.generation;
  if(bad==='dirty-body')next.person.health=99;
  assert.equal(prepareHomeCidBridge(prior,next,ctx),null,bad);
 }
});
