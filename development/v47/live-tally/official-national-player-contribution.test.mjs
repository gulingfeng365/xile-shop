import test from 'node:test';
import assert from 'node:assert/strict';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {createNationalOnlinePlayerContribution} from './official-national-player-contribution.mjs';
const h=c=>c.repeat(64),id='c38-ref-national-a';
const ctx={id,registry:h('a'),commitment:h('b'),closedAt:500,planRoot:h('c'),partitionRoot:h('d')};
async function run(){
 const hex=x=>Buffer.from(x).toString('hex'),pins=[];
 for(const [keyId,source] of [['player-pin','player'],['npc-pin','political-npc']]){
  const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  pins.push({keyId,source,publicKey:hex(await crypto.subtle.exportKey('raw',key.publicKey)),priv:key.privateKey});
 }
 const [playerPin,npcPin]=pins,source='player',part=0, option={registered:5,yes:2,no:1,blank:0,invalid:0};
 const body={electionId:id,source,part,registry:ctx.registry,commitment:ctx.commitment,ballotRoot:h('e'),counts:option};
 const signature=hex(await crypto.subtle.sign('Ed25519',playerPin.priv,referendumReceiptBytes(body,playerPin.keyId)));
 const z=await newReceiptVerifier(pins).verifiedReceipt({format:'xile-referendum-receipt/1',keyId:playerPin.keyId,signature,body});
 const e=z.evidence;
 const row={...option,counted_ms:501,digest:e.progressDigest,payload_digest:e.payloadDigest,progress_digest:e.progressDigest,
  ballot_root:e.ballotRoot,signer_key_id:playerPin.keyId,signature,public_key:playerPin.publicKey,signed_payload_json:JSON.stringify(body)};
 const stations=[{id:'national-online',registered:5}];
 const plan={...ctx,scope:'official-station-partitions',verified:true,parts:[{source,part,registered:5,rollRoot:h('f'),stations}]};
 const db={prepare:s=>{assert.match(s,/p.source='player' AND p.part=0/);return {bind:(...a)=>{assert.deepEqual(a,[id,ctx.registry,ctx.commitment,500]);return {first:async()=>row};}};}};
 const read=createNationalOnlinePlayerContribution({db,readVerifiedPartitionPlan:async()=>plan,
  playerPin,npcPin,onlineStationId:'national-online'});
 return {read,row,stations};
}
test('a signed anonymous ballot box is counted only in its explicitly approved online station',async()=>{
 const {read,row,stations}=await run();
 const r=await read(ctx);assert.equal(r.counts.yes,2);assert.deepEqual(r.stations,[{id:'national-online',counts:r.counts}]);
 assert.doesNotMatch(JSON.stringify(r),/nonce|user_id|fingerprint/);
 row.yes=3;await assert.rejects(read(ctx),/proof-disagrees/);
 stations.push({id:'unassigned-other-station',registered:1});await assert.rejects(read(ctx),/geographic-assignment-required/);
});
