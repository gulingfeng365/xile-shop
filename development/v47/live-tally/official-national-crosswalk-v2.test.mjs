import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOfficialNationalCrosswalkV2,nationalCrosswalkMessageV2,nationalCrosswalkRootsV2} from './official-national-crosswalk-v2.mjs';
import {MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
// Ephemeral in-memory Ed25519 fixture. No runtime signer; never touches D1.
const h=n=>String(n).repeat(64),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const scope='nationwide-referendum-only';
const ctx={id:'c38-ref-unit',registry:h(1),commitment:h(2),npcManifest:h(3),frozenWorldMs:Date.UTC(2048,2,3),snapshotRoot:h(4),authorityPin:h(5)};
const q={id:ctx.id,registry:ctx.registry,commitment:ctx.commitment,planRoot:h(6),npcManifest:ctx.npcManifest,playerRollRoot:h(7),authorityPin:ctx.authorityPin};
const keys=await Promise.all(['directory','roll-witness'].map(async role=>{
 const {publicKey,privateKey}=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 return {keyId:role+'-test',role,publicKey:Buffer.from(await crypto.subtle.exportKey('raw',publicKey)).toString('hex'),privateKey};
}));
const pins=keys.map(({privateKey,...other})=>other);
const a={...ctx,...q,...await nationalCrosswalkRootsV2(ctx),kind:'referendum',scope,mappingVersion:MAP_VERSION,
 directoryRevision:MAP_VERSION,onlineStationId:ONLINE,planDigest:h(8),partitionRoot:h(9),clockRevision:1,environment:'production',
 preview:false,verified:true,revoked:false,activeKeyIds:pins.map(k=>k.keyId)};
const sign=kind=>Promise.all(keys.map(async ({keyId,role,privateKey})=>{
 const msg=await nationalCrosswalkMessageV2({kind,keyId,role,approval:a});
 return {role,keyId,signature:Buffer.from(await crypto.subtle.sign('Ed25519',privateKey,msg)).toString('hex')};
}));
const proofs={crosswalk:await sign('crosswalk'),partitions:await sign('partitions')};
const make=(over={})=>createOfficialNationalCrosswalkV2({pins,readCurrentApproval:async()=>a,readDetachedProofs:async({kind})=>proofs[kind],...over});
test('exact compiler wire order, 1024 stable slots, no player leakage; separately signed matrix',async()=>{
 const provider=make(),x=await provider.readApprovedCrosswalk(Object.fromEntries(Object.entries(ctx).reverse()));
 assert.deepEqual(Object.keys(x).slice(0,7),Object.keys(ctx));
 assert.equal(x.stationIds.length,1024);assert.equal(x.stationIds[0],'c38-station-001-1');
 assert.equal(x.stationIds.at(-1),'c38-station-128-8');assert.ok(!x.stationIds.includes(ONLINE));
 assert.equal(x.directoryRoot,digest([MAP_VERSION,scope,ONLINE,x.stationIds]));
 assert.equal(x.crosswalkRoot,digest(['xile-frozen-c38-station-partitions/2','crosswalk',ctx,MAP_VERSION,x.directoryRoot]));
 assert.ok(Object.isFrozen(x.stationIds));
 assert.deepEqual(await provider.readApprovedPartitionPin(q),{...q,verified:true,mappingVersion:MAP_VERSION,
  directoryRoot:x.directoryRoot,crosswalkRoot:x.crosswalkRoot,partitionRoot:a.partitionRoot});
});
test('no single-key substitutes, duplicate roles, crossed phases or independent unapproved mutation',async()=>{
 assert.throws(()=>make({pins:[pins[0],{...pins[1],publicKey:pins[0].publicKey}]}),/key-pin/);
 await assert.rejects(make({readDetachedProofs:async()=>[proofs.crosswalk[0],proofs.crosswalk[0]]}).readApprovedCrosswalk(ctx),/roles/);
 await assert.rejects(make({readDetachedProofs:async()=>proofs.crosswalk}).readApprovedPartitionPin(q),/signature/);
 for(const patch of [{partitionRoot:h(0)},{planDigest:h(0)},{clockRevision:3},{playerRollRoot:h(0)}])
  await assert.rejects(make({readCurrentApproval:async()=>({...a,...patch})}).readApprovedPartitionPin(q));
});
test('no fallback to old mapping, other contest, preview, assembly, missing custody or retracted approval',async()=>{
 for(const patch of [{kind:'assembly'},{scope:'federal'},{mappingVersion:'xile-national-station-policy-v1'},
  {environment:'preview'},{preview:true},{revoked:true},{verified:false},{activeKeyIds:[pins[0].keyId]},
  {snapshotRoot:h(9)},{directoryRoot:h(4)},{crosswalkRoot:h(4)},{id:'c38-ref-other'}]){
  await assert.rejects(make({readCurrentApproval:async()=>({...a,...patch})}).readApprovedCrosswalk(ctx));
 }
 let calls=0;
 await assert.rejects(make({readCurrentApproval:async()=>({...a,revoked:!!calls++})}).readApprovedCrosswalk(ctx),/approval-unavailable/);
 await assert.rejects(make().readApprovedPartitionPin({...q,planRoot:h(0)}));
});
