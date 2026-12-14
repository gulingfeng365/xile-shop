import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createCurrentV3SourceStationReader,createActiveSourceStationSignerPolicy,SOURCE_STATION_SIGNER_ROLE} from './c38-v3-source-station-active-signer.mjs';
import {createSourceStationWarmupRuntime} from './c38-v3-source-station-warmup-runtime.mjs';
import {startSourceStationWarmup,WARMUP_SCOPE} from './c38-v3-source-station-workflow.mjs';
import {createV3SourceStationWarmup} from './c38-v3-source-station-warmup.mjs';
import {SOURCE_STATION_SEAL,sourceStationPartWitnessBytes,sourceStationSealBytes,createReusableV3SourceStationReader,makeSourceStationPart} from './c38-v3-source-station-seal.mjs';
import {createC38StationProjectionV3,crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {createSourceStationSealStore} from './c38-v3-source-station-seal-store.mjs';
import {MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,stationIdsV3,directoryRootV3,stationByIdV3,projectFrozenNationalSubdivisionV3} from './official-national-station-v3.mjs';
import {encodeStationRowsV3} from './official-station-compact-rows-v3.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';

const H=c=>c.repeat(64), S=c=>c.repeat(128);
const sid='c38-ref-aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',t1='c38-ref-bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',t2='c38-ref-cccccccc-cccc-4ccc-cccc-cccccccccccc';
const frozen=1800200000000,now0=1800200001000,expiry=1800201001000,cid='PN000000007', opts={mode:'registered',source:'political-npc'};
const hex=x=>Buffer.from(x).toString('hex');
const asD1=raw=>({
 prepare(sql){const s=raw.prepare(sql);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>s.run(...a),all:async()=>({success:true,results:s.all(...a)})}}}},
 async batch(stmts){raw.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());raw.exec('COMMIT');return results;}
 catch(e){raw.exec('ROLLBACK');throw e;}}
});
const sql=readFileSync(new URL('./c38-v3-source-station-seal.sql',import.meta.url),'utf8');
const epochSql=readFileSync(new URL('./c38-v3-source-station-epoch.sql',import.meta.url),'utf8');
const schema=`CREATE TABLE xile_ref_national_packages(election_id TEXT,manifest TEXT,audit_signature TEXT,package_json TEXT,expires_utc_ms INT);
 CREATE TABLE xile_ref_npc_v2_authority(contest_id TEXT,manifest_digest TEXT,manifest_json TEXT);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);
 CREATE TABLE xile_ref_publication_revoked(election_id TEXT);`;
async function fixture(){
 const [audit,signer]=await Promise.all([crypto.subtle.generateKey('Ed25519',true,['sign','verify']),crypto.subtle.generateKey('Ed25519',false,['sign','verify'])]);
 const directoryRoot=await directoryRootV3();
 const fence={rule:'c38-adult-resident/2',contestId:sid,cutoffWorldMs:frozen,clockRevision:1,eventHighWater:0,birthHighWater:0,
  censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
  population:25000000,districts:[0,1,2,3,4,5,6,7]};
 fence.basisDigest=await c38EligibilityBasisDigest(fence);
 const commit=H('b'),sourceRegistry=H('a'),sourceRoot=H('c'),auth=H('d'),identity=H('e');
 const parts=await Promise.all(Array.from({length:500},async(_,part)=>({part,first:part*50000+1,count:50000,registered:part===0?1:0,
  rollRoot:await npcV2FrozenRollRoot({contestId:sid,commitment:commit,part},part===0?[cid]:[])})));
 const p=await encodeC38RollPackage({id:sid,registry:sourceRegistry,commitment:commit,snapshotRoot:sourceRoot,identityRoot:identity,authorityPin:auth,fence,parts});
 const proof={id:sid,registry:sourceRegistry,identityRoot:identity,manifest:p.manifest,commitment:commit,basisDigest:fence.basisDigest,parts:500,scanned:fence.population,distinctRegistered:1};
 proof.signature=hex(await crypto.subtle.sign('Ed25519',audit.privateKey,nationalUniquenessBytes(proof)));
 const station=await projectFrozenNationalSubdivisionV3({cid,parentIndex:0,scope:SCOPE_V3,version:MAP_VERSION_V3});
 const ordinal=stationByIdV3(station,SCOPE_V3,MAP_VERSION_V3).ordinal;
 const witnesses=await Promise.all(parts.map(async q=>makeSourceStationPart({sourceManifest:p.manifest,directoryRoot,sourcePart:q,
  members:q.part===0?[[cid,ordinal]]:[],packed:encodeStationRowsV3(q.part===0?[{ordinal,registered:1}]:[],opts)})));
 const header={format:SOURCE_STATION_SEAL,sourceId:sid,sourceManifest:p.manifest,sourceRegistry,sourceCommitment:commit,basisDigest:fence.basisDigest,
  sourceAuditSignature:proof.signature,mappingVersion:MAP_VERSION_V3,scope:SCOPE_V3,directoryRoot,leaves:witnesses.map(x=>x.leaf),issuedAtUtcMs:frozen,expiresAtUtcMs:expiry};
 const signature=hex(await crypto.subtle.sign('Ed25519',signer.privateKey,sourceStationSealBytes(header)));
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(schema+sql+epochSql);
 sqlite.prepare('INSERT INTO xile_ref_national_packages VALUES(?,?,?,?,?)').run(sid,p.manifest,proof.signature,p.text,expiry);
 sqlite.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?)').run(sid,auth,JSON.stringify({expiresAtUtcMs:expiry}));
 const store=createSourceStationSealStore({db:asD1(sqlite)});
 const key=[p.manifest,MAP_VERSION_V3,directoryRoot];
 const active={t:now0,validKey:true},calls={read:0,verify:0,part:0,visit:0},damage={part:false,signature:false,original:false,visitor:false};
 const goodPackage=async manifest=>{calls.read++;return manifest===p.manifest?p.text:null};
 const reader=createReusableV3SourceStationReader({readPrivatePackage:goodPackage,readUniquenessCertificate:async()=>{calls.verify++;return damage.original?{...proof,distinctRegistered:0}:proof},
  readSourceStatus:store.readSourceStatus,readSealRecord:async(...x)=>{const r=await store.readSealRecord(...x);return damage.signature&&r?{...r,signature:S('0')}:r;},
  readPartRecord:async(...x)=>{calls.part++;return damage.part?witnesses[1].packed:store.readPartRecord(...x);},
  sourceAuditPublicKey:hex(await crypto.subtle.exportKey('raw',audit.publicKey)),stationSealPublicKey:hex(await crypto.subtle.exportKey('raw',signer.publicKey)),
  isStationSealKeyActive:async()=>active.validKey,now:()=>active.t});
 async function seal(){
  for(const w of witnesses)await store.persistPart(...key,w.leaf.part,w.packed);
  await store.persistSeal(header,signature);
 }
 async function compiler(id,withReuse=true){
  const commitment=H(id===t1?'9':'8'),planDigest=H(id===t1?'7':'6'),ctx={id,registry:sourceRegistry,commitment,npcManifest:p.manifest,frozenWorldMs:frozen,snapshotRoot:sourceRoot,authorityPin:auth};
  const rosterBinding={format:'xile-c38-v3-roster-binding/1',targetId:id,targetPlanDigest:planDigest,manifest:p.manifest,sourceId:sid,
   sourceRegistry,sourceCommitment:commit,bindingRoot:H(id===t1?'5':'4')};
  const crosswalkRoot=await crosswalkRootV3(ctx);
  const cfg={...ctx,planDigest,rosterBinding,readPrivatePackage:goodPackage,
   readApprovedFutureCrosswalk:async()=>({...ctx,rosterBinding,directoryRoot,crosswalkRoot,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,onlineStationId:ONLINE_V3,
     phase:'prepared-unopened',verified:true,published:false,revoked:false,stationIds:stationIdsV3()}),
   eligibility:{readPart:async({part,visit,commitment,fence:f})=>{calls.visit++;assert.equal(f.contestId,sid);assert.equal(commitment,commit);
    const q=parts[part];
    for(let k=0;k<q.count;k++)visit(k===0&&part===0?{ordinal:1,eligible:true,cid,
      station:damage.visitor?1:0,district:0,stationOrigin:'census',stationSourceRoot:fence.censusManifest}:{ordinal:q.first+k,eligible:false});
    return {...q,basisDigest:fence.basisDigest};}}};
  return createC38StationProjectionV3({...cfg,...(withReuse?{reusableSource:reader}:{})});
 }
 const warmCalls={parts:0}, warmCfg={readPrivatePackage:goodPackage,readUniquenessCertificate:async()=>proof,
  store,stationSealSigningKey:signer.privateKey,sourceAuditPublicKey:hex(await crypto.subtle.exportKey('raw',audit.publicKey)),
  stationSealPublicKey:hex(await crypto.subtle.exportKey('raw',signer.publicKey)),isStationSealKeyActive:async()=>active.validKey,now:()=>active.t,
  eligibility:{async readPart({fence:f,part,expectedBasis,commitment,visit}){
   warmCalls.parts++;assert.equal(f.contestId,sid);assert.equal(expectedBasis,fence.basisDigest);assert.equal(commitment,commit);
   const q=parts[part];
   for(let k=0;k<q.count;k++)visit(k===0&&part===0?{ordinal:1,eligible:true,cid,station:0,district:0,stationOrigin:'census',stationSourceRoot:fence.censusManifest}:{ordinal:q.first+k,eligible:false});
   return {...q,basisDigest:fence.basisDigest,...(damage.warmOriginal?{rollRoot:H('0')}:{})};
  }}};
 const warm=createV3SourceStationWarmup(warmCfg);
 const seedSignedFixturePart=async (i)=>{const w=witnesses[i];
  const signature=hex(await crypto.subtle.sign('Ed25519',signer.privateKey,sourceStationPartWitnessBytes({
   sourceManifest:p.manifest,directoryRoot,sourceAuditSignature:proof.signature,leaf:w.leaf})));
  return store.persistPartWitness(...key,i,{...w,signature});
 };
 return {store,reader,compiler,seal,sqlite,p,key,header,signature,station,active,damage,calls,witnesses,warm,warmCfg,warmCalls,seedSignedFixturePart};
}
test('500-part original seal reused by two polls: no world reads; actual read checks original source and assignment',async()=>{
 const f=await fixture();
 assert.equal(await f.reader.readSeal(f.p.manifest),null);
 await assert.rejects(f.store.persistSeal(f.header,f.signature),/incomplete or revoked/);
 await f.seal();
 const a=await f.compiler(t1),b=await f.compiler(t2);
 const rows=await Promise.all(Array.from({length:500},(_,i)=>a.projectPart(i)));
 assert.equal(f.calls.visit,0);assert.equal(f.calls.part,500);
 const first=await b.projectPart(0);
 assert.deepEqual(rows[0].packed,first.packed);assert.equal(rows[0].sourceSealRoot,first.sourceSealRoot);assert.notEqual(rows[0].memberRoot,first.memberRoot);
 const prepared=await a.assemble(rows);assert.equal(prepared.counts.reduce((x,y)=>x+y,0),1);
 await assert.rejects(a.assemble([first,...rows.slice(1)]),/checkpoint-context/);
 await assert.rejects(a.assemble([{...first,crosswalkRoot:rows[0].crosswalkRoot},...rows.slice(1)]),/source-checkpoint-binding/);
 let visited=0;
 const actual=await a.projectPart(0,(r,s)=>{visited++;assert.equal(r.cid,cid);assert.equal(s,f.station);});
 assert.equal(actual.memberRoot,rows[0].memberRoot);assert.equal(visited,1);assert.equal(f.calls.visit,1);
 f.damage.visitor=true;
 await assert.rejects(a.projectPart(0,()=>assert.fail('divergent assignments were exposed')),/sealed-source-assignment-drift/);
});
test('signatures, per-shard tamper, expiry, revoked key, immutable storage, no source revocation bypass',async()=>{
 const f=await fixture();await f.seal();
 assert.throws(()=>f.sqlite.exec('UPDATE xile_ref_v3_source_station_parts SET packed=packed'),/immutable source station part/);
 assert.throws(()=>f.sqlite.exec('DELETE FROM xile_ref_v3_source_station_seals'),/immutable source station seal/);
 assert.throws(()=>f.sqlite.exec("INSERT OR REPLACE INTO xile_ref_v3_source_station_parts SELECT source_manifest,mapping_version,directory_root,part,'altered' FROM xile_ref_v3_source_station_parts WHERE part=0"),/immutable source station part/);
 assert.throws(()=>f.sqlite.prepare('INSERT OR REPLACE INTO xile_ref_v3_source_station_seals SELECT source_manifest,mapping_version,directory_root,source_id,part_count,header_json,? FROM xile_ref_v3_source_station_seals').run(S('0')),/immutable source station seal/);
 await f.seal();
 f.damage.signature=true;await assert.rejects(f.reader.readSeal(f.p.manifest),/station-seal-signature/);f.damage.signature=false;
 f.damage.original=true;await assert.rejects(f.reader.readSeal(f.p.manifest),/original-roster-proof/);f.damage.original=false;
 const seal=await f.reader.readSeal(f.p.manifest),a=await f.compiler(t1);
 f.damage.part=true;await assert.rejects(a.projectPart(0),/sealed-part-tampered/);f.damage.part=false;
 f.active.validKey=false;await assert.rejects(f.reader.readPart(seal,0),/revoked-expired/);
 await assert.rejects(a.assemble([]),/revoked-expired/);f.active.validKey=true;
 f.active.t=expiry;await assert.rejects(f.reader.readPart(seal,0),/revoked-expired/);f.active.t=now0;
 f.sqlite.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?)').run(sid);
 await assert.rejects(a.projectPart(0),/revoked-expired/);
});
test('no prior assignment seal or explicit activation preserves old V3 checkpoint bytes',async()=>{
 const f=await fixture();
 const before=await (await f.compiler(t1)).projectPart(0);
 assert.equal(before.sourceSealRoot,undefined);
 await f.seal();const after=await (await f.compiler(t1,false)).projectPart(0);
 assert.deepEqual(after,before);assert.equal(f.calls.visit,2);
});

test('one private shard warmup uses source commitment, validates actual shard, persists and retries at zero re-reads',async()=>{
 const f=await fixture(),manifest=f.p.manifest;
 assert.deepEqual(await f.warm.missingParts(manifest,{limit:2}),{sourceManifest:manifest,totalParts:500,next:2,missing:[0,1]});
 await assert.rejects(f.warm.finalize(manifest),/incomplete-source-witnesses/);
 f.damage.warmOriginal=true;await assert.rejects(f.warm.advancePart(manifest,0),/original-shard-root/);
 assert.equal(await f.store.getPartWitness(...f.key,0),null);
 f.damage.warmOriginal=false;
 assert.equal((await f.warm.advancePart(manifest,0)).replayed,false);
 const resumed=createV3SourceStationWarmup(f.warmCfg);
 assert.equal((await resumed.advancePart(manifest,0)).replayed,true);
 const broken=createV3SourceStationWarmup({...f.warmCfg,store:{...f.store,async getPartWitness(...keys){
  return {...await f.store.getPartWitness(...keys),signature:S('0')};
 }}});
 await assert.rejects(broken.advancePart(manifest,0),/wrong-shard-witness-signature/);
 assert.equal(f.warmCalls.parts,2); // one rejected + one valid, zero on replay
 assert.deepEqual((await f.store.getPartWitness(...f.key,0)).leaf,f.witnesses[0].leaf);
 assert.deepEqual((await f.warm.missingParts(manifest,{limit:2})).missing,[1]);
 for(let i=1;i<500;i++)await f.seedSignedFixturePart(i);
 const result=await f.warm.finalize(manifest);
 assert.equal(result.parts,500);assert.equal(result.replayed,false);
 assert.equal((await f.reader.readSeal(manifest)).sealRoot,result.sealRoot);
 assert.equal((await f.warm.finalize(manifest)).replayed,true);
 assert.equal(f.warmCalls.parts,2); // finalization and replay examine only signed compact metadata
 f.sqlite.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?)').run(sid);
 await assert.rejects(f.warm.advancePart(manifest,0),/no-active-source/);
});

test('current independent key and epoch isolate warmup and seal; the old immutable evidence survives but cannot be used',async()=>{
 const f=await fixture(),manifest=f.p.manifest;
 await f.seal(); // Pre-epoch evidence exists, but is not a permitted fallback.
 const current={record:null};
 const cfg={db:asD1(f.sqlite),readCurrentStationSigner:async()=>current.record,readPrivatePackage:f.warmCfg.readPrivatePackage,
  readUniquenessCertificate:f.warmCfg.readUniquenessCertificate,sourceAuditPublicKey:f.warmCfg.sourceAuditPublicKey,now:f.warmCfg.now};
 const policy=createActiveSourceStationSignerPolicy(cfg),routing=createCurrentV3SourceStationReader(cfg);
 async function setup(keyId,evidenceVersion,notAfterUtcMs){
  const signer=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
  const pub=hex(await crypto.subtle.exportKey('raw',signer.publicKey)),signerScope={keyId,evidenceVersion};
  current.record={...signerScope,publicKey:pub,role:SOURCE_STATION_SIGNER_ROLE,verified:true,notBeforeUtcMs:frozen,notAfterUtcMs,revokedAtUtcMs:null};
  const store=createSourceStationSealStore({db:cfg.db,signerScope});
  const warm=createV3SourceStationWarmup({...f.warmCfg,store,signerScope,stationSealPublicKey:pub,stationSealSigningKey:signer.privateKey,
   signerNotAfterUtcMs:notAfterUtcMs,isStationSealKeyActive:policy.isStationSealKeyActive});
  async function populateFixtureLeaves(first){
   for(let i=first;i<500;i++){
    const w=f.witnesses[i];
    const signature=hex(await crypto.subtle.sign('Ed25519',signer.privateKey,sourceStationPartWitnessBytes({
      sourceManifest:manifest,directoryRoot:f.header.directoryRoot,sourceAuditSignature:f.header.sourceAuditSignature,signerScope,leaf:w.leaf})));
    await store.persistPartWitness(...f.key,i,{...w,signature});
   }
  }
  return {store,warm,populateFixtureLeaves,signerScope};
 }
 const one=await setup('night-shift-a',1,expiry-500);
 assert.equal(await routing.readSeal(manifest),null);
 assert.equal((await one.warm.advancePart(manifest,0)).replayed,false);
 await one.populateFixtureLeaves(1);
 const first=await one.warm.finalize(manifest),old=await routing.readSeal(manifest);
 assert.deepEqual(old.signerScope,one.signerScope);assert.equal(old.expiresAtUtcMs,expiry-500);
 assert.equal((await routing.readPart(old,0)).leaf.registered,1);
 current.record={...current.record,revokedAtUtcMs:now0};
 assert.equal(await routing.readSeal(manifest),null);
 await assert.rejects(routing.readPart(old,0),/revoked-expired/);
 const two=await setup('night-shift-b',2,expiry-1000);
 assert.equal(await routing.readSeal(manifest),null);
 assert.equal(await two.store.getPartWitness(...f.key,0),null);
 const oldPart=await one.store.getPartWitness(...f.key,0);
 // Copying only the old signature to the new epoch cannot authenticate the leaf.
 const copied=createV3SourceStationWarmup({...f.warmCfg,store:{...two.store,async getPartWitness(){return oldPart;}},
  signerScope:two.signerScope,stationSealPublicKey:current.record.publicKey,stationSealSigningKey:f.warmCfg.stationSealSigningKey,
  signerNotAfterUtcMs:expiry-1000,isStationSealKeyActive:policy.isStationSealKeyActive});
 await assert.rejects(copied.advancePart(manifest,0),/wrong-shard-witness-signature/);
 assert.equal((await two.warm.advancePart(manifest,0)).replayed,false);
 await two.populateFixtureLeaves(1);
 const second=await two.warm.finalize(manifest),fresh=await routing.readSeal(manifest);
 assert.notEqual(first.sealRoot,second.sealRoot);assert.deepEqual(fresh.signerScope,two.signerScope);
 assert.deepEqual((await routing.readPart(fresh,0)).leaf,(await one.store.getPartWitness(...f.key,0)).leaf);
 await assert.rejects(routing.readPart(old,0),/revoked-expired/);
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM xile_ref_v3_source_station_epoch_seals').get().n,2);
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM xile_ref_v3_source_station_seals').get().n,1);
 assert.deepEqual((await one.store.readSealRecord(...f.key)).header.signerScope,one.signerScope);
 assert.throws(()=>f.sqlite.prepare(`INSERT OR REPLACE INTO xile_ref_v3_source_station_epoch_seals
   SELECT source_manifest,mapping_version,directory_root,signer_key_id,evidence_version,source_id,part_count,header_json,?
   FROM xile_ref_v3_source_station_epoch_seals WHERE signer_key_id=?`).run(S('0'),one.signerScope.keyId),/immutable source station seal/);
 assert.throws(()=>f.sqlite.prepare(`INSERT OR REPLACE INTO xile_ref_v3_source_station_epoch_warmup
   SELECT source_manifest,mapping_version,directory_root,signer_key_id,evidence_version,part,leaf,?
   FROM xile_ref_v3_source_station_epoch_warmup WHERE signer_key_id=? AND part=0`).run(S('0'),one.signerScope.keyId),/immutable source station witness/);
 // An evidence-format change is independent of key ID and key bytes.
 current.record={...current.record,evidenceVersion:3};
 assert.equal(await routing.readSeal(manifest),null);
 await assert.rejects(routing.readPart(fresh,0),/revoked-expired/);
});

test('deployed runtime contract admits only an allowlisted signed source and a current isolated signer without reading any NPC',async()=>{
 const f=await fixture(),m=f.p.manifest,signer=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const keyId='origin-sealer',evidenceVersion=3,pub=hex(await crypto.subtle.exportKey('raw',signer.publicKey));
 let revoked=false,scans=0;
 const role=()=>({role:SOURCE_STATION_SIGNER_ROLE,verified:true,keyId,evidenceVersion,publicKey:pub,notBeforeUtcMs:frozen,notAfterUtcMs:expiry-1000,
  revokedAtUtcMs:revoked?now0:null});
 const db=asD1(f.sqlite);
 const env={ENVIRONMENT:'production',XILE_C38_V3_SOURCE_WARMUP:'isolated-source-station-warmup/2',XILE_ELECTION_DB:db,
  XILE_WORLD_DB:{prepare(){throw Error('warmup admission cannot scan NPCs');}},
  XILE_C38_ROLL_EVIDENCE:{readPrivatePackage:f.warmCfg.readPrivatePackage,readUniquenessCertificate:f.warmCfg.readUniquenessCertificate},
  XILE_C38_V3_SOURCE_ROLE_READ:{readCurrentStationSigner:async()=>role()},
  XILE_C38_UNIQUENESS_PUB:f.warmCfg.sourceAuditPublicKey,XILE_C38_V3_SOURCE_STATION_ED25519_PKCS8:hex(await crypto.subtle.exportKey('pkcs8',signer.privateKey)),
  XILE_C38_V3_SOURCE_WARMUP_PINS:JSON.stringify({format:WARMUP_SCOPE,keyId,evidenceVersion,sourceManifests:[m]})};
 const source={pins:{manifestDigest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',total:25000000,purpose:'signed-fictional-census-baseline-only',
  liveState:false,officialVoting:false},async *range(){scans++;throw Error('admission did not request any NPC');}};
 const opts={source,now:()=>now0};
 const rt=createSourceStationWarmupRuntime(env,opts);
 assert.throws(()=>createSourceStationWarmupRuntime({...env,XILE_WORLD_DB:db},opts),/isolated-production-bindings/);
 assert.throws(()=>createSourceStationWarmupRuntime({...env,C38_CROSSWALK_PRIVATE_KEY:'unsafe-role-collision'},opts),/isolated-production-bindings/);
 await assert.rejects(rt(null,H('0')),/source-not-deployment-approved/);
 let jobs=0;
 const result=await startSourceStationWarmup({sourceManifest:m,readRuntime:rt,workflows:{async create({id,params}){
  jobs++;assert.deepEqual(Object.keys(params).sort(),['evidenceVersion','keyFingerprint','keyId','sourceManifest'].sort());
  return {id};},async get(){throw Error('no prior instance');}}});
 assert.equal(result.replayed,false);assert.equal(jobs,1);assert.equal(scans,0);
 revoked=true;await assert.rejects(rt(null,m),/role-inactive-or-rotated/);
});
