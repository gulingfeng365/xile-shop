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
import {createC38StationPartitionCompilerV2,createVerifiedPartitionPlanReaderV2,createVersionedStationPartitionCompiler,
 createVersionedPartitionPlanReader,nationalPartitionDirectoryRootV2,nationalPartitionCrosswalkRootV2} from './official-r-launch-partitions-v2.mjs';
import {nationalCrosswalkMessageV2,createOfficialNationalCrosswalkV2} from './official-national-crosswalk-v2.mjs';
import {approvedSubdivisionDirectory,projectFrozenNationalSubdivision,MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
import {encodeStationRows} from './official-station-compact-rows.mjs';
import {createAuditedStationTally} from './official-station-tally-reconciler.mjs';
const scope='nationwide-referendum-only';
const h=x=>x.repeat(64),hex=x=>Buffer.from(x).toString('hex');
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))));
const id='c38-ref-isolated',registry=h('1'),snapshotRoot=h('2'),authorityPin=h('3'),identityRoot=h('4'),seed=h('5');
const playerRollRoot=h('6'),planRoot=h('7'),directoryRoot=await nationalPartitionDirectoryRootV2(),directoryRevision=MAP_VERSION;
const frozenWorldMs=Date.UTC(2050,1,1),closedAt=frozenWorldMs+3000000,part=500;
const frozen={contestId:id,registry,snapshotRoot,authorityPin,identityRoot,seed,population:25000002,frozenWorldMs,
 effects:[{axis:'education',verified:true,change:1}],version:'xile-fictional-political-profile-v2',memoryRoot:h('9'),proposalText:'虚拟课程'};
const {commitment}=await canonicalNpcV2Preset(frozen);frozen.commitment=commitment;
const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:frozenWorldMs,clockRevision:1,eventHighWater:0,birthHighWater:2,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 population:25000002,districts:[0,1,2,3,4,5,6,7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
const cids=['PN040000001','PN040000002'];
const parts=Array.from({length:501},(_,part)=>({part,first:50000*part+1,count:part===500?2:50000,registered:part===500?2:0,rollRoot:(part+1).toString(16).padStart(64,'0')}));
parts[part].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part},cids);
const pkg=await encodeC38RollPackage({id,registry,commitment,snapshotRoot,identityRoot,authorityPin,fence,parts});
const npcManifest=pkg.manifest,readPrivatePackage=async()=>pkg.text;
const ctx={id,registry,commitment,npcManifest,frozenWorldMs,snapshotRoot,authorityPin};
const crosswalkRoot=await nationalPartitionCrosswalkRootV2(ctx);
const approval={...ctx,verified:true,revoked:false,kind:'referendum',scope,environment:'production',preview:false,onlineStationId:ONLINE,
 mappingVersion:MAP_VERSION,directoryRevision,directoryRoot,crosswalkRoot,playerRollRoot,planDigest:h('c'),clockRevision:1,planRoot,activeKeyIds:['directory','roll-witness']};
const pins=[],proofs={};
for(const role of approval.activeKeyIds){
 const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 pins.push({role,keyId:role,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),privateKey:pair.privateKey});
}
async function sign(kind){
 proofs[kind]=await Promise.all(pins.map(async ({role,keyId,privateKey})=>({role,keyId,
  signature:hex(await crypto.subtle.sign('Ed25519',privateKey,await nationalCrosswalkMessageV2({role,keyId,kind,approval})))})));
}
await sign('crosswalk');
const {readApprovedCrosswalk,readApprovedPartitionPin}=createOfficialNationalCrosswalkV2({pins,readCurrentApproval:async()=>approval,
 readDetachedProofs:async({kind})=>proofs[kind]});
let projections=0;
const eligibility={readPart:async({part,visit})=>{
 projections++;assert.equal(part,500);
 for(const [i,cid] of cids.entries())visit({cid,ordinal:25000001+i,eligible:true,district:7,station:i?112:127,stationOrigin:'birth',stationSourceRoot:h('e')});
 return {...parts[500],basisDigest:fence.basisDigest};
}};
const [aStation,bStation]=await Promise.all(cids.map((cid,i)=>projectFrozenNationalSubdivision({cid,parentIndex:i?112:127,scope,version:MAP_VERSION})));
const stations=approvedSubdivisionDirectory(scope,MAP_VERSION).map((s,i)=>({id:s.id,rollRoot:(3000+i).toString(16).padStart(64,'0'),
 registered:{player:Number(s.id===ONLINE),politicalNpc:Number([aStation,bStation].includes(s.id))}}));
const req={id,registry,commitment,planRoot,closedAt};
const opts={...ctx,readPrivatePackage,readApprovedCrosswalk,eligibility};
const compiler=await createC38StationPartitionCompilerV2(opts);
// Only two synthetic identities are projected. Other rows model empty checksums,
// not a full population benchmark or an authentic national election.
const ckpts=parts.map(({part})=>({part,mappingVersion:MAP_VERSION,packed:encodeStationRows([],{mode:'registered'}),npcManifest,crosswalkRoot,
 memberRoot:(5000+part).toString(16).padStart(64,'0')}));
ckpts[500]=await compiler.projectPart(500);
const {text,partitionRoot}=await compiler.assemble(ckpts);
approval.partitionRoot=partitionRoot;await sign('partitions');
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
 const readerOpts={db,readPrivatePackage,readPrivatePartitions:async()=>text,readApprovedPartitionPin,
   readVerifiedPlan:async()=>({verified:true,scope:'official-frozen-stations',electionId:id,planRoot,registry,commitment,closesAt:closedAt,stations})};
 const readVerifiedPartitionPlan=createVersionedPartitionPlanReader(readerOpts);
 const opts={db,readVerifiedPartitionPlan,readPrivatePackage,readApprovedCrosswalk,eligibility,verifier,privateBallotVault,
  entropy:{loadForCount:async()=>null},model:{prepare:async()=>frozen},readWorldClock:async()=>({worldMs:closedAt+100,rate:50}),checkpointKey};
 return {readerOpts,opts,adapter:createNpcStationContributions(opts),stmt,sql};
}

test('signed 1024+1 directory to partition reader: no NPC replay on reads and no player mixing',async t=>{
 const {opts,readerOpts}=await fixture(t);
 const before=projections;
 const plan=await opts.readVerifiedPartitionPlan(req),strict=await createVerifiedPartitionPlanReaderV2(readerOpts)(req);
 assert.equal(projections,before);
 assert.equal(plan.mappingVersion,MAP_VERSION);assert.deepEqual(plan.stationIds,strict.stationIds);
 assert.equal(plan.stationIds.length,1024);assert.equal(plan.stationIds[0],'c38-station-001-1');
 assert.equal(plan.stationIds.at(-1),'c38-station-128-8');assert(!plan.stationIds.includes(ONLINE));
 assert.deepEqual(plan.parts[0].stations,[{id:ONLINE,registered:1}]);
 assert.deepEqual(plan.parts.at(-1).stations.map(x=>x.id),[bStation,aStation]);
 assert.equal(plan.parts.at(-1).memberRoot,ckpts[500].memberRoot);assert(!text.includes('PN040'));
});
test('v2 checkpoint is compact, replay-safe and aggregate-only; independent reconciliation succeeds',async t=>{
 const {opts,adapter,sql}=await fixture(t);
 const read=createAuditedStationTally({readVerifiedPartitionPlan:opts.readVerifiedPartitionPlan,readVerifiedContributions:adapter.readVerifiedContributions});
 assert.deepEqual((await read(req)).reports,[]);
 assert.deepEqual(await adapter.checkpointPart(req,part),{part,replayed:false});
 assert.deepEqual(await adapter.checkpointPart(req,part),{part,replayed:true});
 const raw=sql.prepare('SELECT payload FROM xile_ref_npc_station_proof').get().payload,p=JSON.parse(raw);
 assert.equal(p.encoding,'xile-npc-c38-compact-proof/2');assert(!Object.hasOwn(p,'stations'));assert(!raw.includes('PN040'));
 const before=projections;
 const reports=(await read(req)).reports;
 assert.equal(projections,before);
 assert.deepEqual(reports.map(s=>[s.stationId,s.counts.politicalNpc.yes,s.counts.politicalNpc.no]),[[bStation,0,1],[aStation,1,0]]);
});
test('v2 rejects mutated station identities, forged membership, unsigned crosswalk and downgraded version',async()=>{
 const x=await readApprovedCrosswalk(ctx);
 for(const diff of [{verified:false},{stationIds:[...x.stationIds].reverse()},{mappingVersion:'old'},{scope:'district'},{directoryRoot:h('a')}]){
  await assert.rejects(createC38StationPartitionCompilerV2({...opts,readApprovedCrosswalk:async()=>({...x,...diff})}));
 }
 await assert.rejects(createVersionedStationPartitionCompiler({...opts,mappingVersion:'xile-national-station-policy-v1'}),/mismatch/);
 const fake=await createVersionedStationPartitionCompiler({...opts,eligibility:{readPart:r=>eligibility.readPart({...r,visit:v=>r.visit({...v,cid:'PN040000010'})})}});
 await assert.rejects(fake.projectPart(500));
 await assert.rejects(compiler.assemble(ckpts.slice(1)));
 const shifted=ckpts.slice();shifted[500]={...shifted[500],packed:encodeStationRows([{ordinal:1024,registered:2}],{mode:'registered'})};
 await assert.rejects(compiler.assemble(shifted),/online-in-npc/);
});
test('approved exact station counts and partition proof must agree before verification',async t=>{
 const {readerOpts}=await fixture(t);
 const plan=await readerOpts.readVerifiedPlan();
 const shifted=stations.map(s=>s.id===aStation?{...s,registered:{player:0,politicalNpc:0}}:s.id===bStation?{...s,registered:{player:0,politicalNpc:2}}:s);
 await assert.rejects(createVersionedPartitionPlanReader({...readerOpts,readVerifiedPlan:async()=>({...plan,stations:shifted})})(req),/station-mismatch/);
 await assert.rejects(createVerifiedPartitionPlanReaderV2({...readerOpts,readPrivatePartitions:async()=>text+' '})(req),/document-drift/);
});
test('post-close re-projection rejects swapped cryptographically valid bitmap preserving national totals',async t=>{
 const {adapter}=await fixture(t,{swap:true});await assert.rejects(adapter.checkpointPart(req,part),/ballot-root/);
});
test('paged manifest reader checks each referenced digest and bounded page origin before returning a plan',async t=>{
 const {readerOpts}=await fixture(t);
 const {rows,...header}=JSON.parse(text),files=new Map(),pages=[];
 for(let first=0;first<rows.length;first+=128){
  const doc=[header.format,'page',crosswalkRoot,first,rows.slice(first,first+128)];
  const root=await sha(doc);files.set(root,JSON.stringify(doc));pages.push(root);
 }
 const doc={...header,pages},root=await sha(doc);files.set(root,JSON.stringify(doc));
 const read=createVerifiedPartitionPlanReaderV2({...readerOpts,readPrivatePartitions:async k=>files.get(k),
  readApprovedPartitionPin:async k=>({...await readApprovedPartitionPin(k),partitionRoot:root})});
 assert.deepEqual((await read(req)).parts.at(-1).stations.map(s=>s.id),[bStation,aStation]);
 files.set(pages[0],files.get(pages[1]));
 await assert.rejects(read(req),/document-drift/);
});

