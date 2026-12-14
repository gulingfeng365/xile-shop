import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createFutureNationalPartitionSigner,createFutureNationalStationProjection} from './future-national-station-projection.mjs';
import {createPrivateFutureStationStore} from './future-national-station-store.mjs';
import {approvedSubdivisionDirectory,projectFrozenNationalSubdivision,MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
import {createOfficialNationalCrosswalkV2,nationalCrosswalkRootsV2,nationalCrosswalkMessageV2} from './official-national-crosswalk-v2.mjs';
import {encodeStationRows} from './official-station-compact-rows.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
const scope='nationwide-referendum-only',id='c38-ref-00000000-1111-2222-3333-444444444444';
const h=x=>x.repeat(64), hex=a=>Buffer.from(a).toString('hex'),now=Date.UTC(2050,0,1);
const slots=approvedSubdivisionDirectory(scope,MAP_VERSION);
const projectionPart=499;
const popup=['PN024950001','PN024950002'];
const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:now,clockRevision:1,eventHighWater:0,birthHighWater:0,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 population:25000000,districts:[0,1,2,3,4,5,6,7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
const registry=h('1'),commitment=h('2'),snapshotRoot=h('3'),authorityPin=h('4'),identityRoot=h('5'),playerRollRoot=h('6');
const parts=Array.from({length:500},(_,part)=>({part,first:50000*part+1,count:50000,registered:part===projectionPart?2:0,rollRoot:(part+1).toString(16).padStart(64,'0')}));
parts[projectionPart].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part:projectionPart},popup);
const pkg=await encodeC38RollPackage({id,registry,commitment,snapshotRoot,identityRoot,authorityPin,fence,parts});
const context={id,registry,commitment,npcManifest:pkg.manifest,frozenWorldMs:now,snapshotRoot,authorityPin};
const baseApproval={...context,...await nationalCrosswalkRootsV2(context),scope,mappingVersion:MAP_VERSION,kind:'referendum',environment:'production',
 preview:false,onlineStationId:ONLINE,directoryRevision:MAP_VERSION,playerRollRoot,planDigest:h('7'),clockRevision:1,verified:true,revoked:false,
 activeKeyIds:['directory','roll-witness']};
const policy={...baseApproval,confirmed:true,phase:'prepared-unopened',published:false,serverNowUtcMs:now,
 opensAtUtcMs:now+60000,partCount:500,npcRegistered:2,playerRegistered:1};

const key=k=>[k.id,k.planDigest,k.crosswalkRoot,k.part].join(':');
function store(){
 const rows=new Map(),objects=new Map();
 return {rows,objects,getCheckpoint:async k=>rows.get(key(k))??null,
  listCheckpoints:async(k,length)=>Array.from({length},(_,i)=>rows.get(key({...k,part:k.part+i}))).filter(Boolean),
  putCheckpoint:async(k,c)=>{rows.set(key(k),c);},getArtifact:async root=>objects.get(root)??null,
  putArtifact:async(root,body)=>{objects.set(root,body);}};
}
async function runFixture({queue=true}={}){
 const a={...policy},data=store(),received=new Map(),keys=[],proofs=new Map(),recorded=[];
 let projected=0,partAccess=[];
 const cp=part=>({id,planDigest:a.planDigest,crosswalkRoot:a.crosswalkRoot,part});
 // 499 fixture rows stand in for signed empty partitions. Only the final
 // partition is truly projected, and these are synthetic NPCs, not production.
 for(let part=0;part<499;part++)await data.putCheckpoint(cp(part),{part,npcManifest:pkg.manifest,
    crosswalkRoot:a.crosswalkRoot,mappingVersion:MAP_VERSION,memberRoot:(5000+part).toString(16).padStart(64,'0'),
    packed:encodeStationRows([],{mode:'registered',max:0})});
 for(const role of a.activeKeyIds){
  const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
  keys.push({role,keyId:role,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),priv:pair.privateKey});
 }
 const sign=async(kind,approval,k)=>({keyId:k.keyId,role:k.role,signature:hex(await crypto.subtle.sign(
   'Ed25519',k.priv,await nationalCrosswalkMessageV2({kind,approval,role:k.role,keyId:k.keyId})))});
 proofs.set('crosswalk',await Promise.all(keys.map(k=>sign('crosswalk',a,k))));
 let partitionApproval=null;
 const verify=createOfficialNationalCrosswalkV2({pins:keys,readCurrentApproval:async q=>q.kind==='crosswalk'?a:partitionApproval,
  readDetachedProofs:async q=>proofs.get(q.kind)});
 const assigned=await Promise.all(popup.map((cid,i)=>projectFrozenNationalSubdivision({cid,parentIndex:i?127:0,scope,version:MAP_VERSION})));
 const stations=slots.map((s,i)=>({id:s.id,rollRoot:(3000+i).toString(16).padStart(64,'0'),
 registered:{player:Number(s.id===ONLINE),politicalNpc:assigned.filter(x=>x===s.id).length}}));
 let run;
 const signer=i=>createFutureNationalPartitionSigner({...keys[i],preparePartitionApproval:contest=>run.preparePartitionApproval(contest),
  signBytes:wire=>crypto.subtle.sign('Ed25519',keys[i].priv,wire)});
 run=createFutureNationalStationProjection({readPreparedRelease:async()=>a,readApprovedCrosswalk:verify.readApprovedCrosswalk,
  readPrivatePackage:async()=>pkg.text, privateStore:data,
  eligibility:{async readPart({part,visit}){
   projected++;partAccess.push(part);assert.equal(part,projectionPart);
   for(let j=0;j<parts[part].count;j++){
    const station=j?127:0;
    visit(j<2?{cid:popup[j],ordinal:parts[part].first+j,eligible:true,station,district:station>>4,stationOrigin:'census',
      stationSourceRoot:fence.censusManifest}:{ordinal:parts[part].first+j,eligible:false});
   }
   return {...parts[part],basisDigest:fence.basisDigest};
  }},
  readVerifiedPreOpenPlan:async()=>({verified:true,scope:'official-frozen-stations',electionId:id,registry,commitment,
   mappingVersion:MAP_VERSION,planRoot:h('8'),stations}),
  queueInput:queue?{createAccumulator(){const buckets=[];
   return {accept(row,station){assert.equal(row.eligible,true);const index=slots.findIndex(x=>x.id===station);buckets.push([index,123+jitter(row.ordinal),1]);},
    finish(){return buckets.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);}};
  },hasPart:async k=>received.has(key(k)),commitPart:async(k,b)=>{received.set(key(k),b);}}:undefined,
  directorySigner:signer(0),rollWitness:signer(1),
  stationJournal:{async stage({kind,approval,proofs:p}){
    recorded.push(kind);partitionApproval={...approval,verified:true,revoked:false,activeKeyIds:a.activeKeyIds};proofs.set(kind,p);
    return verify.readApprovedPartitionPin(approval);
  }}});
 return {run,a,cp,data,recorded,received,stations,calls:()=>[projected,partAccess]};
}
const jitter=n=>n%2;
test('existing split function keeps 128 parents and reaches every one of their 8 real IDs',async()=>{
 assert.equal(slots.length,1025);assert.equal(slots.at(-1).id,ONLINE);
 assert.equal(new Set(slots.map(s=>s.id)).size,1025);
 const seen=new Set();
 for(let parent=0;parent<128;parent++){
  const children=slots.slice(parent*8,parent*8+8);
  assert.deepEqual(children.map(s=>s.childIndex),[0,1,2,3,4,5,6,7]);
  assert.ok(children.every(s=>s.parentIndex===parent));
  for(let c=1;c<=192;c++){
   const cid='PN'+String(c).padStart(9,'0'),q={cid,parentIndex:parent,scope,version:MAP_VERSION};
   const chosen=await projectFrozenNationalSubdivision(q);
   assert.ok(children.some(s=>s.id===chosen));seen.add(chosen);
   if(c===1)assert.equal(chosen,await projectFrozenNationalSubdivision(q));
  }
 }
 assert.equal(seen.size,1024);
});
test('500-part synthetic fixture: resumable actual v2 projector, anonymous queue, matching two role signatures',async()=>{
 const x=await runFixture();
 await assert.rejects(x.run.assemble(id),/incomplete-private-checkpoints/);
 await x.run.projectPart(id,499);await x.run.projectPart(id,499);assert.deepEqual(x.calls(),[1,[499]]);
 const b=x.received.get(key(x.cp(499)));assert.equal(b.length,2);
 assert.ok(b.every(row=>row.length===3));assert.doesNotMatch(JSON.stringify(b),/PN\d/);
 await assert.rejects(x.run.preparePartitionApproval(id),/private-artifact-not-sealed/);
 const m=await x.run.assemble(id);assert.equal(m.parts,500);assert.equal(m.physicalStations,1024);
 assert.equal(m.status,'candidate-only');assert.doesNotMatch(JSON.stringify(m),/PN\d|stationIds/);
 assert.ok([...x.data.objects.values()].every(s=>!popup.some(cid=>s.includes(cid))));
 const proof=await x.run.registerPartition(id);assert.equal(proof.status,'partition-attested');
 assert.equal(proof.partitionRoot,m.partitionRoot);assert.deepEqual(x.recorded,['partitions']);
});
test('no post-open, wrong contest or unmatching station plan may attain attestation',async()=>{
 const x=await runFixture({queue:false});
 await assert.rejects(x.run.projectPart('ref-0fdd478a-4707-403d-9799-46f222f51564',0),/invalid-contest-id/);
 x.a.published=true;await assert.rejects(x.run.projectPart(id,499),/not-a-new-authorized-contest/);
 x.a.published=false;x.a.serverNowUtcMs=x.a.opensAtUtcMs;await assert.rejects(x.run.projectPart(id,499),/not-a-new-authorized-contest/);
 x.a.serverNowUtcMs=now;await x.run.projectPart(id,499);await x.run.assemble(id);
 x.stations.at(-1).registered.player=2;
 await assert.rejects(x.run.registerPartition(id),/mismatched-station-plan/);assert.equal(x.recorded.length,0);
});
test('D1 candidate migration rejects unapproved/closed/revoked scope; stores only immutable compact rows',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 try{
  sqlite.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE civic_elections(id TEXT PRIMARY KEY,kind TEXT,opens_at TEXT);
  CREATE TABLE xile_ref_national_packages(election_id TEXT PRIMARY KEY);
  CREATE TABLE xile_ref_crosswalk_v2_journal(election_id TEXT,kind TEXT,plan_digest TEXT,approval_json TEXT);
  CREATE TABLE xile_ref_publication_revoked(election_id TEXT);
  CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);`);
  sqlite.exec(readFileSync(new URL('./future-national-station-store.sql',import.meta.url),'utf8'));
  const D={prepare:q=>({bind:(...v)=>({first:()=>sqlite.prepare(q).get(...v),all:()=>({success:true,results:sqlite.prepare(q).all(...v)}),
   run:()=>({success:true,meta:{changes:sqlite.prepare(q).run(...v).changes}})})})};
  const p=createPrivateFutureStationStore(D),k={id,planDigest:policy.planDigest,crosswalkRoot:policy.crosswalkRoot,part:0};
  const ck={part:0,npcManifest:pkg.manifest,crosswalkRoot:k.crosswalkRoot,mappingVersion:MAP_VERSION,memberRoot:h('d'),
   packed:encodeStationRows([],{mode:'registered'})};
  sqlite.prepare('INSERT INTO civic_elections VALUES(?,?,?)').run(id,'referendum','2999-01-01');
  sqlite.prepare('INSERT INTO xile_ref_national_packages VALUES(?)').run(id);
  await assert.rejects(p.putCheckpoint(k,ck),/new signed crosswalk/);
  sqlite.prepare('INSERT INTO xile_ref_crosswalk_v2_journal VALUES(?,?,?,?)').run(id,'crosswalk',k.planDigest,JSON.stringify(baseApproval));
  await p.putCheckpoint(k,ck);await p.putCheckpoint(k,ck);assert.deepEqual(await p.getCheckpoint(k),ck);
  assert.deepEqual(await p.listCheckpoints(k,16),[ck]);
  await assert.rejects(p.putCheckpoint(k,{...ck,memberRoot:h('e')}),/collision/);
  assert.throws(()=>sqlite.prepare('UPDATE xile_ref_station_v2_projection SET body=body').run(),/immutable/);
  sqlite.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?)').run(id);
  await assert.rejects(p.putCheckpoint({...k,part:1},{...ck,part:1}),/new signed crosswalk/);
 }finally{sqlite.close();}
});
