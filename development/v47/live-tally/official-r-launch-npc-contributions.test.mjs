import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createNpcStationContributions} from './official-r-launch-npc-contributions.mjs';
import {newReceiptVerifier,referendumReceiptBytes} from './receipt-auth.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
import {canonicalNpcV2Preset,npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {createC38StationPartitionCompiler,createVerifiedPartitionPlanReader} from './official-r-launch-partitions.mjs';
const h=x=>x.repeat(64),hex=x=>Buffer.from(x).toString('hex');
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))));
const id='c38-ref-isolated',registry=h('1'),snapshotRoot=h('2'),authorityPin=h('3'),identityRoot=h('4'),seed=h('5');
const playerRollRoot=h('6'),planRoot=h('7'),directoryRoot=h('8'),directoryRevision='geo1';
const frozenWorldMs=Date.UTC(2050,1,1),closedAt=frozenWorldMs+3000000,part=500;
const frozen={contestId:id,registry,snapshotRoot,authorityPin,identityRoot,seed,population:25000002,frozenWorldMs,
 effects:[{axis:'education',verified:true,change:1}],version:'xile-fictional-political-profile-v2',memoryRoot:h('9'),proposalText:'虚拟课程'};
const {commitment}=await canonicalNpcV2Preset(frozen);frozen.commitment=commitment;
const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:frozenWorldMs,clockRevision:1,eventHighWater:0,birthHighWater:2,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 population:25000002,districts:[7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
const cids=['PN040000001','PN040000002'];
const parts=Array.from({length:501},(_,part)=>({part,first:50000*part+1,count:part===500?2:50000,registered:part===500?2:0,rollRoot:(part+1).toString(16).padStart(64,'0')}));
parts[part].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part},cids);
const pkg=await encodeC38RollPackage({id,registry,commitment,snapshotRoot,identityRoot,authorityPin,fence,parts});
const npcManifest=pkg.manifest,readPrivatePackage=async()=>pkg.text;
const ctx={id,registry,commitment,npcManifest,frozenWorldMs,snapshotRoot,authorityPin};
const assignments=Array.from({length:16},(_,i)=>({station:112+i,districtId:'D',stationId:i?'E':'W'}));
const crosswalkRoot=await sha(['xile-frozen-c38-station-partitions/1','crosswalk',ctx,directoryRevision,directoryRoot,
 assignments.map(({station,districtId,stationId})=>[station,districtId,stationId])]);
const readApprovedCrosswalk=async()=>({verified:true,...ctx,directoryRoot,directoryRevision,assignments,crosswalkRoot});
const directory={read:async()=>({verifierDirectory:{approved:true,revision:directoryRevision,frozenWorldMs},
 readTerritory:()=>({official:true,root:directoryRoot,lineage:[{id:'D'}]})})};
const eligibility={readPart:async({part,visit})=>{
 assert.equal(part,500);
 for(const [i,cid] of cids.entries())visit({cid,ordinal:25000001+i,eligible:true,district:7,station:i?112:127,stationOrigin:'birth',stationSourceRoot:h('e')});
 return {...parts[500],basisDigest:fence.basisDigest};
}};
const stations=[{id:'E',rollRoot:h('e'),registered:{player:0,politicalNpc:1}},{id:'W',rollRoot:h('d'),registered:{player:1,politicalNpc:1}}];
const req={id,registry,commitment,planRoot,closedAt};
const compiler=await createC38StationPartitionCompiler({...ctx,readPrivatePackage,readApprovedCrosswalk,directory,eligibility});
const ckpts=parts.map(({part})=>({part,counts:[0,0],npcManifest,crosswalkRoot,memberRoot:h('d')}));
ckpts[500]=await compiler.projectPart(500);
const {text,partitionRoot}=await compiler.assemble(ckpts);
const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const pub=hex(await crypto.subtle.exportKey('raw',key.publicKey));
const alt=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const keyId='fixture',source='political-npc';
const verifier=newReceiptVerifier([{keyId,source,publicKey:pub},{keyId:'player',source:'player',publicKey:hex(await crypto.subtle.exportKey('raw',alt.publicKey))}]);
const privateBallotVault=newNpcV2PrivateBallotVault({keyId:'vault',key:await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])});
const checkpointKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign','verify']);
const ballotRoot=await sha(['xile-fictional-npc-v2-receipt','ballot',seed,commitment,part,[[cids[0],'yes'],[cids[1],'no']]]);
const body={electionId:id,source,part,registry,commitment,ballotRoot,counts:{registered:2,yes:1,no:1,blank:0,invalid:0}};
const signature=hex(await crypto.subtle.sign('Ed25519',key.privateKey,referendumReceiptBytes(body,keyId)));
const {evidence:z}=await verifier.verifiedReceipt({format:'xile-referendum-receipt/1',keyId,signature,body});
async function fixture(t,{swap=false,badSig=false}={}){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec('PRAGMA foreign_keys=ON');
 for(const file of ['schema','certification-persistence','referendum-publication-persistence','npc-v2-snapshot-authority','referendum-revocation-barrier','official-station-read-store','npc-v2-private-ballots','official-r-launch-npc-contributions'])
  sql.exec(readFileSync(new URL('./'+file+'.sql',import.meta.url),'utf8'));
 const stmt=(q,...v)=>sql.prepare(q).run(...v),now=Date.now();
 stmt('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,h('a'),'1',frozenWorldMs,now,frozenWorldMs+2000000,
   closedAt,registry,commitment,playerRollRoot,npcManifest,1,2,fence.population,JSON.stringify(pkg.plan),'private-fixture');
 stmt('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)',id,h('a'),'1',frozenWorldMs+1);
 stmt('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)',id,JSON.stringify({worldMs:frozenWorldMs,text:'synthetic',snapshotRoot}),authorityPin,'ca','1'.repeat(128),'au','2'.repeat(128));
 stmt('INSERT INTO xile_ref_station_plan VALUES(?,?,?,?,?,?,?)',id,planRoot,'{}','d','1'.repeat(128),'w','2'.repeat(128));
 stmt('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?',closedAt,id);
 stmt("INSERT INTO xile_ref_signer VALUES(?,?,'Ed25519',?,?,?)",keyId,source,pub,now-1000,now+10000);
 stmt('INSERT INTO xile_new_referendum_progress VALUES(?,?,?,?,?,?,?,?,?,?)',id,source,part,z.progressDigest,closedAt,2,1,1,0,0);
 stmt('INSERT INTO xile_ref_receipt_proof VALUES(?,?,?,?,?,?,?,?,?,?)',id,source,part,z.progressDigest,z.payloadDigest,ballotRoot,
   JSON.stringify(body),keyId,badSig?'1'.repeat(128):signature,now);
 const a=await privateBallotVault.seal({receipt:body,count:2,packed:Uint8Array.of(swap?11:14)});
 stmt('INSERT INTO xile_ref_npc_private_ballots VALUES(?,?,?,?,?,?,?,?,?,?)',id,source,part,z.progressDigest,a.keyId,a.first,a.count,a.contextDigest,a.nonce,a.cipher);
 const db={prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args),all:()=>({success:true,results:sql.prepare(q).all(...args)}),
  run:()=>({success:true,meta:{changes:stmt(q,...args).changes}})})})};
 const readVerifiedPartitionPlan=createVerifiedPartitionPlanReader({db,readPrivatePackage,readPrivatePartitions:async()=>text,
   readApprovedPartitionPin:async scope=>({...scope,verified:true,partitionRoot,crosswalkRoot,directoryRoot}),
   readVerifiedPlan:async()=>({verified:true,scope:'official-frozen-stations',electionId:id,planRoot,registry,commitment,closesAt:closedAt,stations})});
 const opts={db,readVerifiedPartitionPlan,readPrivatePackage,readApprovedCrosswalk,directory,eligibility,verifier,privateBallotVault,
  entropy:{loadForCount:async()=>null},model:{prepare:async()=>frozen},readWorldClock:async()=>({worldMs:closedAt+100,rate:50}),checkpointKey};
 return {opts,adapter:createNpcStationContributions(opts),stmt};
}
test('post-close receipt + encrypted archive + frozen assignments yield immutable, resumable station proof',async t=>{
 const {adapter,opts,stmt}=await fixture(t);
 assert.deepEqual(await Array.fromAsync(adapter.readVerifiedContributions(req)),[]);
 assert.deepEqual(await adapter.checkpointPart(req,part),{part,replayed:false});
 assert.deepEqual(await adapter.checkpointPart(req,part),{part,replayed:true});
 const restarted=createNpcStationContributions(opts);
 const rows=await Array.fromAsync(restarted.readVerifiedContributions(req));assert.equal(rows.length,1);
 assert.deepEqual(rows[0].stations.map(x=>[x.id,x.counts.yes,x.counts.no]),[['E',1,0],['W',0,1]]);
 assert(!JSON.stringify(rows).includes('PN04000000'));
 assert.throws(()=>stmt('DELETE FROM xile_ref_npc_station_proof'),/retained/);
 stmt('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)',id,Date.now());
 await assert.rejects(Array.fromAsync(restarted.readVerifiedContributions(req)),/revoked/);
});
test('signed national totals cannot hide swapped NPC vote choices',async t=>{
 const {adapter}=await fixture(t,{swap:true});
 await assert.rejects(adapter.checkpointPart(req,part),/ballot-root/);
});
test('wrong receipt signature is never accepted, even with matching D1 counts',async t=>{
 const {adapter}=await fixture(t,{badSig:true});
 await assert.rejects(adapter.checkpointPart(req,part),/bad-signed-receipt/);
});
test('private checkpoint cannot be replayed under an unrelated authentication key',async t=>{
 const {adapter,opts}=await fixture(t);await adapter.checkpointPart(req,part);
 const checkpointKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign','verify']);
 const other=createNpcStationContributions({...opts,checkpointKey});
 await assert.rejects(Array.fromAsync(other.readVerifiedContributions(req)),/invalid-checkpoint/);
});

