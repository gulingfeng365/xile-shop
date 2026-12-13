import test from 'node:test';
import assert from 'node:assert/strict';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
const hex=b=>Buffer.from(b).toString('hex');
const player=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const npc=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const raw=async k=>hex(await crypto.subtle.exportKey('raw',k.publicKey));
const keys=[{keyId:'players-1',source:'player',publicKey:await raw(player)},{keyId:'npc-1',source:'political-npc',publicKey:await raw(npc)}];
const verifier=newReceiptVerifier(keys);
const body={electionId:'local-test',source:'political-npc',part:0,registry:'1'.repeat(64),commitment:'2'.repeat(64),ballotRoot:'3'.repeat(64),counts:{registered:6,yes:3,no:2,invalid:0,blank:0}};
async function envelope(input=body,keyId='npc-1',key=npc){
 return {format:'xile-referendum-receipt/1',keyId,signature:hex(await crypto.subtle.sign('Ed25519',key.privateKey,referendumReceiptBytes(input,keyId))),body:input};
}
test('authenticates a real synthetic receipt and hashes the current progress format',async()=>{
 const signed=await envelope(), {evidence,body:verified}=await verifier.verifiedReceipt(signed);
 assert.deepEqual(verified,body);
 const oldLayout=[body.electionId,body.source,body.part,body.registry,body.commitment,body.ballotRoot,6,3,2,0,0];
 assert.equal(evidence.progressDigest,hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(oldLayout)))));
 assert.deepEqual(await verifier.authorizeReceipt(signed),body);
});
test('does not accept a valid signer for the other source',async()=>assert.equal(await verifier.authorizeReceipt(await envelope({...body,source:'player'})),null));
test('rejects changed totals, poll ID, root, and seal',async()=>{
 const signed=await envelope();
 for(const patch of [{counts:{...body.counts,yes:2}},{electionId:'another-test'},{ballotRoot:'a'.repeat(64)},{commitment:'a'.repeat(64)}])
  assert.equal(await verifier.authorizeReceipt({...signed,body:{...body,...patch}}),null);
});
test('rejects wrong key and formats without leaking detail',async()=>{
 const signed=await envelope();
 for(const patch of [{keyId:'not-configured'},{format:'legacy'},{signature:'0'.repeat(128)},{extra:true}])
  assert.equal(await verifier.authorizeReceipt({...signed,...patch}),null);
});
test('rejects overflow/invalid counts and shared or missing authority keys',()=>{
 assert.throws(()=>referendumReceiptBytes({...body,counts:{...body.counts,yes:10}},'npc-1'));
 assert.throws(()=>newReceiptVerifier([keys[0]]));
 assert.throws(()=>newReceiptVerifier([keys[0],{...keys[1],publicKey:keys[0].publicKey}]));
});
