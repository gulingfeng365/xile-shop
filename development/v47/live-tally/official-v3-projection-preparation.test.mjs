import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createApprovedV3ProjectionPreparation} from './official-v3-projection-preparation.mjs';
import {createPrivateV3ProjectionStore} from './official-v3-projection-checkpoint-store.mjs';
import {createV3StationEvidenceStore} from './official-station-evidence-store-v3.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,PHYSICAL_V3,stationIdsV3,directoryRootV3} from './official-national-station-v3.mjs';
import {crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {encodeStationRowsV3} from './official-station-compact-rows-v3.mjs';
import {LIVE_ROLL_V3,STATION_INDEX_V3} from './official-national-station-authority-v3.mjs';

const id='c38-ref-bbbbbbbb-1111-2222-3333-444444444444',h=x=>x.repeat(64),
 nowStart=Date.UTC(2070,0,1),opens=nowStart+60000,closes=opens+120000,base=Date.UTC(2080,0,1),
 registry=h('1'),commitment=h('2'),snapshotRoot=h('3'),authorityPin=h('4'),planDigest=h('5'),playerRollRoot=h('6'),
 cwd=['PN040000001','PN040000002'];
const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:base,clockRevision:1,eventHighWater:0,birthHighWater:2,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 population:25000002,districts:[0,1,2,3,4,5,6,7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
const parts=Array.from({length:501},(_,part)=>({part,first:part*50000+1,count:part===500?2:50000,registered:part===500?2:0,
 rollRoot:(part+1).toString(16).padStart(64,'0')}));
parts[500].rollRoot=await npcV2FrozenRollRoot({contestId:id,commitment,part:500},cwd);
const pkg=await encodeC38RollPackage({id,registry,commitment,identityRoot:h('7'),snapshotRoot,authorityPin,fence,parts});
const bind={id,npcManifest:pkg.manifest,registry,commitment,snapshotRoot,authorityPin,frozenWorldMs:base,playerRollRoot,planDigest,
 clockRevision:1,opensAtUtcMs:opens,closesAtUtcMs:closes,npcRegistered:2,playerRegistered:1,partCount:501,directoryRoot:await directoryRootV3()};
bind.crosswalkRoot=await crosswalkRootV3(bind);
const fakePlanRoot=h('9');
const k0={id,planDigest,npcManifest:pkg.manifest,crosswalkRoot:bind.crosswalkRoot,directoryRoot:bind.directoryRoot};
const required={...k0,planRoot:fakePlanRoot};

function database(t){
 const q=new DatabaseSync(':memory:');t.after(()=>q.close());const time={now:nowStart};
 q.function('unixepoch',x=>{assert.equal(x,'subsec');return time.now/1000;});
 q.function('strftime',{varargs:true},(fmt,x,mod)=>{
  assert.equal(fmt,'%Y-%m-%dT%H:%M:%fZ');
  if(x==='now')return new Date(time.now).toISOString();
  assert.equal(mod,'unixepoch');return new Date(Math.round(x*1000)).toISOString();
 });
 q.exec(`CREATE TABLE civic_elections(id TEXT PRIMARY KEY,kind TEXT,opens_at TEXT,closes_at TEXT);
 CREATE TABLE civic_publications(election_id TEXT); CREATE TABLE xile_ref_national_drafts(election_id TEXT);
 CREATE TABLE xile_ref_publication_approval(election_id TEXT,plan_digest TEXT,npc_manifest TEXT,npc_plan_json TEXT,npc_registered INTEGER);
 CREATE TABLE xile_ref_owner_plan(election_id TEXT,plan_digest TEXT); CREATE TABLE xile_ref_national_packages(election_id TEXT,manifest TEXT);
 CREATE TABLE xile_ref_station_v3_owner_extension(election_id TEXT,plan_digest TEXT,expires_at_utc_ms INTEGER);
 CREATE TABLE xile_ref_station_v3_evidence(election_id TEXT,kind TEXT,plan_digest TEXT,body TEXT);
 CREATE TABLE xile_ref_station_v3_artifact(digest TEXT PRIMARY KEY,election_id TEXT,body TEXT);
 CREATE TABLE xile_ref_publication_seal(election_id TEXT);
 CREATE TABLE xile_ref_publication_revoked(election_id TEXT, reason TEXT);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);`);
 q.exec(readFileSync(new URL('./official-v3-projection-checkpoint-store.sql',import.meta.url),'utf8'));
 const run=(s,...a)=>q.prepare(s).run(...a);
 run('INSERT INTO civic_elections VALUES(?,?,?,?)',id,'referendum',new Date(opens).toISOString(),new Date(closes).toISOString());
 run('INSERT INTO civic_publications VALUES(?)',id); // Draft quarantine registration, not a seal.
 run('INSERT INTO xile_ref_national_drafts VALUES(?)',id);
 run('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?)',id,planDigest,pkg.manifest,JSON.stringify(pkg.plan),2);
 run('INSERT INTO xile_ref_owner_plan VALUES(?,?)',id,planDigest);
 run('INSERT INTO xile_ref_national_packages VALUES(?,?)',id,pkg.manifest);
 run('INSERT INTO xile_ref_station_v3_owner_extension VALUES(?,?,?)',id,planDigest,closes+100000);
 const crosswalk={binding:{...bind,mappingVersion:MAP_VERSION_V3,rollKind:LIVE_ROLL_V3},
   data:{approval:{format:'xile-official-national-station-attestation/3'}}};
 run('INSERT INTO xile_ref_station_v3_evidence VALUES(?,?,?,?)',id,'crosswalk',planDigest,JSON.stringify(crosswalk));
 const D={prepare:s=>({bind:(...v)=>({first:()=>q.prepare(s).get(...v),all:()=>({success:true,results:q.prepare(s).all(...v)}),
 run:()=>({success:true,meta:{changes:run(s,...v).changes}})})})};
 return {time,q,run,D};
}
function mockedSignedSources(x){
 // Tiny isolated test of V3 orchestration, not an official signing request.
 const p={...bind,mappingVersion:MAP_VERSION_V3,rollKind:LIVE_ROLL_V3,sourceContestId:id,kind:'referendum',scope:SCOPE_V3,
  verified:true,confirmed:true,ownerGrantVerified:true,packageVerified:true,environment:'production',preview:false,revoked:false,
  phase:'prepared-unopened',published:false,publicationSealVerified:false,closureSealVerified:false,closedAtUtcMs:null,
  activeKeyIds:['fixture-directory','fixture-witness']},scans=[];
 const reader=async()=>({...p,nowUtcMs:x.time.now});
 const crosswalk=async()=>({...p,onlineStationId:ONLINE_V3,stationIds:stationIdsV3()});
 const eligibility={async readPart({part,visit}){
  scans.push(part);assert.equal(part,500);
  for(let i=0;i<2;i++)visit({eligible:true,cid:cwd[i],ordinal:25000001+i,station:i?127:16,district:i?7:1,stationOrigin:'birth',stationSourceRoot:h('a')});
  return {...parts[500],basisDigest:fence.basisDigest};
 }};
 let indexReady=false;
 const signed=async(_,o)=>indexReady&&o.planRoot===fakePlanRoot?{...p,verified:true,format:STATION_INDEX_V3,planRoot:fakePlanRoot}:null;
 const store=createPrivateV3ProjectionStore({db:x.D,artifactStore:createV3StationEvidenceStore(x.D)});
 const run=createApprovedV3ProjectionPreparation({readBoundRelease:reader,authority:{readApprovedFutureCrosswalk:crosswalk},
  readPrivatePackage:async()=>pkg.text,eligibility,store,readVerifiedV3StationPlan:signed});
 return {run,scans,store,p,confirmIndex:()=>{indexReady=true;}};
}
const blank=part=>({part,npcManifest:pkg.manifest,crosswalkRoot:bind.crosswalkRoot,mappingVersion:MAP_VERSION_V3,
 memberRoot:(part+5000).toString(16).padStart(64,'0'),packed:encodeStationRowsV3([],{mode:'registered',source:'political-npc'})});

test('501 signed-shape candidate parts: resume, complete only from the real compiled fixture tail, expose exact plan-bound root',async t=>{
 const x=database(t),f=mockedSignedSources(x);
 await assert.rejects(f.run.assemble(id),/incomplete-frozen-projection/);
 assert.deepEqual((await f.run.missingParts(id,{first:496,limit:16})).missing,[496,497,498,499,500]);
 for(let part=0;part<500;part++)await f.store.putCheckpoint({...k0,part},blank(part));
 await assert.rejects(f.run.assemble(id),/incomplete-frozen-projection/);
 assert.deepEqual((await f.run.missingParts(id,{first:496,limit:16})).missing,[500]);
 assert.equal((await f.run.projectPart(id,500)).replayed,false);
 assert.equal((await f.run.projectPart(id,500)).replayed,true);
 assert.deepEqual(f.scans,[500]);
 assert.deepEqual((await f.run.missingParts(id,{first:496,limit:16})).missing,[]);
 const a=await f.run.assemble(id);assert.equal(a.status,'candidate-only');assert.equal(a.parts,501);assert.equal(a.physicalStations,PHYSICAL_V3);
 assert.equal((await f.run.assemble(id)).replayed,true);assert.ok(await f.store.readArtifact(id,a.partitionRoot));
 await assert.rejects(f.run.readCandidateRoot(required),/independently-signed-preview-index-required/);
 f.confirmIndex();
 const v=await f.run.readCandidateRoot(required);assert.equal(v.partitionRoot,a.partitionRoot);assert.equal(v.rollKind,LIVE_ROLL_V3);
 assert.equal(v.npcManifest,pkg.manifest);assert.equal(v.planRoot,fakePlanRoot);
 assert.ok(!JSON.stringify(v).includes('counts'));assert.ok(!JSON.stringify(v).includes('PN'));
 await assert.rejects(f.run.readCandidateRoot({...required,crosswalkRoot:h('c')}),/wrong-role-candidate-binding/);
 await assert.rejects(f.run.readCandidateRoot({...required,planRoot:h('e')}),/independently-signed-preview-index-required/);
 x.run('INSERT INTO xile_ref_publication_seal VALUES(?)',id);
 f.p.published=true;await assert.rejects(f.run.readCandidateRoot(required),/preopening-phase-only/);
 assert.throws(()=>x.run("UPDATE xile_ref_station_v3_projection_candidate SET body=body"),/immutable/);
});
test('rejects historical/reference context, early or forged D1 checkpoint, revocation and rollback',async t=>{
 const x=database(t),f=mockedSignedSources(x);
 await assert.rejects(f.run.projectPart('2080-reference-dec14',0),/exact-new-c38-contest/);
 f.p.rollKind='historical-reference-audit';await assert.rejects(f.run.projectPart(id,500),/not-a-verified-new-v3-release/);
 f.p.rollKind=LIVE_ROLL_V3;f.p.sourceContestId='c38-ref-aaaaaaaa-1111-2222-3333-444444444444';
 await assert.rejects(f.run.projectPart(id,500),/not-a-verified-new-v3-release/);
 f.p.sourceContestId=id;
 await assert.rejects(f.store.putCheckpoint({...k0,part:501},blank(501)),/new independently signed unopened projection required/);
 await f.store.putCheckpoint({...k0,part:0},blank(0));
 await assert.rejects(f.store.putCheckpoint({...k0,part:0},{...blank(0),memberRoot:h('e')}),/immutable/);
 assert.throws(()=>x.run("DELETE FROM xile_ref_station_v3_projection_checkpoint"),/immutable/);
 x.run('INSERT INTO xile_ref_publication_revoked VALUES(?,?)',id,'unit-test quarantine');
 await assert.rejects(f.store.putCheckpoint({...k0,part:1},blank(1)),/new independently signed unopened projection required/);
 f.p.revoked=true;await assert.rejects(f.run.assemble(id),/not-a-verified-new-v3-release/);
});
