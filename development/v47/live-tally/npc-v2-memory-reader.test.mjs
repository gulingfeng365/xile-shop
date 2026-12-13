import test from 'node:test';
import assert from 'node:assert/strict';
import {NPC_MEMORY_VERSION,npcMemorySnapshotPin,npcMemoryApprovalBytes,prepareNpcPoliticalMemory} from '../voting-model/npc-political-memory.mjs';
import {newPinnedNpcMemoryReader} from './npc-v2-memory-reader.mjs';
const t=1798103607942, D=86400000,H=x=>x.repeat(64);
const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const publicKey=Buffer.from(await crypto.subtle.exportKey('raw',key.publicKey)).toString('hex');
const manifest={format:NPC_MEMORY_VERSION,world:'xile-fictional',ledgerId:'xile-fictional-history-ledger',
 generation:1,previousRoot:null,cutoffWorldMs:t,clockRevision:5,events:[{seq:1,id:'qa-local-school',causeId:'qa-school-event',kind:'school-access',
 scope:'public',target:null,occurredWorldMs:t-2*D,observedWorldMs:t-D,recordedWorldMs:t-D,clockRevision:5,
 changePermille:1000,evidenceDigest:H('a'),source:'synthetic-game-ledger',status:'verified'}]};
const proof=await npcMemorySnapshotPin(manifest,'qa-world-key');
const bundle={manifest,pin:proof,publicKey,signature:Buffer.from(await crypto.subtle.sign('Ed25519',key.privateKey,npcMemoryApprovalBytes(proof))).toString('hex')};
const base={scope:'fictional-npc-only',frozenWorldMs:t,clockRevision:5,snapshotRoot:H('b'),identityRoot:H('c'),privateTraitsRoot:H('d'),profileLogicDigest:H('e')};
test('an authorized memory tape cannot be borrowed across fictional clock revisions or source pins',async()=>{
 const root=(await prepareNpcPoliticalMemory(bundle)).fence.root;
 let calls=0;
 const read=newPinnedNpcMemoryReader({readAuthorityBundle:async()=>{calls++;return bundle;},requireWorldClockRevision:true});
 assert((await read({pin:base,root})).lookup('PN000000003',1).education>0);assert.equal(calls,1);
 await read({pin:{...base},root});assert.equal(calls,1);
 await read({pin:{...base,identityRoot:H('0')},root});assert.equal(calls,2);
 await assert.rejects(read({pin:{...base,clockRevision:6},root}),/wrong-frozen-memory-clock-revision/);
 assert.equal(calls,3);
 await assert.rejects(read({pin:{...base,clockRevision:undefined},root}),/missing-approved-memory-clock-revision/);
});
