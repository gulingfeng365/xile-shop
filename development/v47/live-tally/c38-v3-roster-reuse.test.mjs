import {test} from 'node:test';import assert from 'node:assert/strict';import {createV3RosterReuseVerifier,rosterReuseBytes} from './c38-v3-roster-reuse.mjs';
const power=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']); const hex=b=>Buffer.from(b).toString('hex');
const p=hex(await crypto.subtle.exportKey('raw',power.publicKey));
const binding={targetId:'c38-ref-10000000-0000-4000-8000-000000000001',targetPlanDigest:'a'.repeat(64),sourceId:'c38-ref-20000000-0000-4000-8000-000000000002',manifest:'b'.repeat(64),identityRoot:'c'.repeat(64),membershipRoot:'d'.repeat(64),registered:19176433,parts:500,issued:100,expires:900,keyId:'test-owner'};
const signature=hex(await crypto.subtle.sign('Ed25519',power.privateKey,rosterReuseBytes(binding)));
const official={verified:true,official:true,revoked:false,id:binding.sourceId,...Object.fromEntries(['manifest','identityRoot','membershipRoot','registered','parts'].map(k=>[k,binding[k]]))};
const target={verified:true,official:true,id:binding.targetId,kind:'referendum',planDigest:binding.targetPlanDigest,opensAt:400,closesAt:800,ownerId:7};
const grant={keyId:binding.keyId,role:'owner-roster-reuse',verified:true,ownerId:7,publicKey:p,startsAt:0,expiresAt:1500,revokedAt:null};
const verifier=(o=official,t=target,g=grant)=>createV3RosterReuseVerifier({readOriginalRoster:async()=>o,readTarget:async()=>t,readGrant:async()=>g,now:()=>300});
test('one exact release reuses source manifest without any source ballot',async()=>{const a=await verifier()({binding,signature},binding.targetId);assert.equal(a.registered,19176433);assert.equal(a.manifest,official.manifest);assert.deepEqual(Object.keys(a),['verified','sourceId','targetId','manifest','identityRoot','membershipRoot','registered','parts']);});
test('cohort mismatch, test release, wrong owner and signature tampering fail',async()=>{
 for (const f of [verifier({...official,manifest:'f'.repeat(64)}),verifier(official,{...target,official:false}),verifier(official,target,{...grant,ownerId:8})]) await assert.rejects(f({binding,signature},binding.targetId));
 await assert.rejects(verifier()({binding,signature:(signature[0]==='0'?'1':'0')+signature.slice(1)},binding.targetId),/invalid reuse signature/);
});
