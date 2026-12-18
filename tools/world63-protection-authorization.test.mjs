import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {buildWorld63ProtectionAuthorization} from '../development/society/world63-protection-authorization.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {readProtectiveKit,wearProtectiveKit} from '../development/society/protective-kit.mjs';

const uid='fixture-user-one',cid='fictional-head-vest-actor',worldScope='a'.repeat(64);
const helmet='fixture-helmet-1',vest='fixture-vest-001',extra='fixture-helmet-2';
const actor=()=>({cid,generation:2,fitness:60,health:100,deposit:410,vitals:{natural:20}});
const context=(version=9,who=actor())=>({verifiedUid:uid,actor:who,worldScope,version});
const command=(op,slot,instance,ifVersion=9,request='fixture-0001')=>({op,slot,instance,ifVersion,request});
const held=new Map([
 [helmet,{id:'helmet-grade-3',durability:14}],
 [vest,{id:'vest-grade-4',durability:46}],
 [extra,{id:'helmet-grade-3',durability:8}]
]);
const fromFixture=ctx=>held.has(ctx.instance)?{source:'world63-issued-protection-v1',status:'held',
 ...held.get(ctx.instance),uid:ctx.uid,cid:ctx.cid,generation:ctx.generation,worldScope:ctx.worldScope,
 worldVersion:ctx.version,instance:ctx.instance,issuerRevision:4}:null;
const authorization=()=>buildWorld63ProtectionAuthorization({readIssuedProtection:fromFixture});

test('unavailable source, absent instance, wrong owner/life/world/revision and proposed ownership all fail closed',async()=>{
 const current=context(),activate=command('equip','helmet',helmet),before=structuredClone(current.actor);
 assert.equal((await buildWorld63ProtectionAuthorization()(current,activate)).reason,'issuer-unavailable');
 assert.equal((await authorization()(current,command('equip','helmet','never-issued-01'))).reason,'unverified-owned-instance');
 assert.equal((await authorization()(current,{...activate,ownership:{valid:true}})).reason,'invalid-command');
 for(const mismatched of [{uid:'fictional-elsewhere'},{cid:'fixture-life-foreign'},{generation:1},
  {worldScope:'b'.repeat(64)},{worldVersion:8},{instance:extra},{status:'revoked'}, {durability:15}]){
  const plan=buildWorld63ProtectionAuthorization({readIssuedProtection:c=>({...fromFixture(c),...mismatched})});
  assert.equal((await plan(current,activate)).reason,'unverified-owned-instance');
 }
 const unavailable=buildWorld63ProtectionAuthorization({readIssuedProtection(){throw Error('no issuing store')}});
 assert.equal((await unavailable(current,activate)).reason,'issuer-unavailable');
 assert.equal((await authorization()(context(9,{...actor(),health:0}),activate)).reason,'unverified-current-role');
 assert.deepEqual(current.actor,before);
});

test('an isolated already-issued record equips once; repeated requests do not add protection or reuse a prior world version',async()=>{
 const plan=authorization(),activate=command('equip','helmet',helmet);
 const first=await plan(context(),activate);
 assert.equal(first.ok,true);
 assert.equal(first.changed,true);
 assert.equal(first.guard.expectedVersion,9);
 assert.equal(first.guard.issuer.revision,4);
 assert.deepEqual(sceneCondition(first.actor,1).protectionSlots,[{slot:'helmet',grade:3,value:14,max:14}]);
 assert.equal(first.actor.deposit,410);
 assert.equal((await plan(context(10,first.actor),activate)).reason,'stale-snapshot');
 const another=await plan(context(10,first.actor),command('equip','helmet',helmet,10,'fixture-0002'));
 assert.deepEqual(another,{ok:true,changed:false,reason:'already-worn'});
 assert.doesNotMatch(JSON.stringify(sceneCondition(first.actor,1)),/fixture-helmet|protectionWear|issuer/);
});

test('slots stay independent and stale detach cannot remove another instance',async()=>{
 const plan=authorization(),first=await plan(context(),command('equip','helmet',helmet));
 const noShift=await plan(context(10,first.actor),command('equip','vest',helmet,10));
 assert.equal(noShift.reason,'unverified-owned-instance');
 assert.equal((await plan(context(10,first.actor),command('equip','helmet',extra,10))).reason,'slot-occupied');
 const both=await plan(context(10,first.actor),command('equip','vest',vest,10));
 assert.equal(both.changed,true);
 assert.equal(sceneCondition(both.actor,1).protection.value,60);
 assert.equal((await plan(context(11,both.actor),command('unequip','helmet',extra,11))).reason,'worn-instance-changed');
 assert.equal((await plan({...context(11,both.actor),worldScope:'b'.repeat(64)},command('unequip','helmet',helmet,11))).reason,'unverified-worn-state');
 assert.equal((await plan(context(11,{...both.actor,generation:3}),command('equip','vest',vest,11))).reason,'unverified-worn-state');
 const legacy=actor();legacy.vitals.protection={key:'old-fixture',durability:6,max:10};
 assert.equal((await plan(context(11,legacy),command('equip','vest',vest,11))).reason,'unverified-worn-state');
});

test('taking off and wearing exhausted protection does not refill it even when the original issue proof shows full',async()=>{
 const plan=authorization(),first=await plan(context(),command('equip','helmet',helmet));
 const worn=wearProtectiveKit(first.actor.vitals.protectionSlots,readProtectiveKit(first.actor),14);
 const used={...first.actor,vitals:{...first.actor.vitals,protectionSlots:worn.record}};
 const storeIt=await buildWorld63ProtectionAuthorization()(context(10,used),command('unequip','helmet',helmet,10));
 assert.equal(storeIt.changed,true);
 assert.equal(storeIt.actor.vitals.protectionWear.items[helmet].remaining,0);
 assert.equal(sceneCondition(storeIt.actor,1).protection,undefined);
 const replay=await plan(context(11,storeIt.actor),command('unequip','helmet',helmet,11));
 assert.deepEqual(replay,{ok:true,changed:false,reason:'already-stored'});
 const back=await plan(context(11,storeIt.actor),command('equip','helmet',helmet,11,'fixture-0003'));
 assert.equal(back.changed,true);
 assert.deepEqual(sceneCondition(back.actor,1).protection,{value:0,max:14});
 assert.equal(back.actor.deposit,storeIt.actor.deposit);
 const staleIssuer=buildWorld63ProtectionAuthorization({
  readIssuedProtection:c=>({...fromFixture(c),issuerRevision:3})
 });
 assert.equal((await staleIssuer(context(12,back.actor),command('equip','helmet',helmet,12))).reason,'stale-or-changed-instance');
});

test('isolated compare-and-swap accepts one competing change and a stale request cannot re-equip',async()=>{
 const plan=authorization(),slot=command('equip','helmet',helmet,9,'fixture-cas-a');
 const rival=command('equip','helmet',extra,9,'fixture-cas-b'),sql=new DatabaseSync(':memory:');
 try{
  sql.exec('CREATE TABLE fixture (id INTEGER PRIMARY KEY, rev INTEGER, actor TEXT)');
  sql.prepare('INSERT INTO fixture VALUES(1,?,?)').run(9,JSON.stringify(actor()));
  const read=()=>{const row=sql.prepare('SELECT rev,actor FROM fixture').get();return context(row.rev,JSON.parse(row.actor))};
  const changes=await Promise.all([plan(read(),slot),plan(read(),rival)]);
  assert.ok(changes.every(c=>c.ok&&c.changed));
  // Isolated storage contract, not a production apply or a grant. The real
  // adapter must compare both player and issuing evidence, in the same write.
  const performed=changes.map(change=>sql.prepare('UPDATE fixture SET rev=rev+1, actor=? WHERE rev=?')
   .run(JSON.stringify(change.actor),change.guard.expectedVersion).changes);
  assert.deepEqual(performed,[1,0]);
  assert.equal(read().actor.vitals.protectionSlots.slots.helmet.instanceId,helmet);
  assert.equal((await plan(read(),slot)).reason,'stale-snapshot');
 }finally{sql.close()}
});
