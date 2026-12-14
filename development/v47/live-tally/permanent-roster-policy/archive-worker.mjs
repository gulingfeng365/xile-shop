import {WorkerEntrypoint,WorkflowEntrypoint} from 'cloudflare:workers';
import {createCurrentV3SourceStationReader} from './c38-v3-source-station-active-signer.mjs';
import {sourceStationSealBytes} from './c38-v3-source-station-seal.mjs';
import {signableRosterArchiveClaim,verifyRosterArchiveRecord} from './archive.mjs';
const fixed='3b82451f01288fd0d7e67bf9520a6af791d42a212283e892fba91f6930adaf10',hx=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join('');
const raw=x=>Uint8Array.from(x.match(/../g),x=>parseInt(x,16));
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const chk=(v,m)=>{if(!v)throw Error('permanent-source-maintenance:'+m);};
const E=s=>new TextEncoder().encode(JSON.stringify(s));
const ddl=["CREATE TABLE xile_ref_v3_permanent_roster_archive(\n source_manifest TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_packages(manifest),\n source_id TEXT NOT NULL, authority_pin TEXT NOT NULL, station_seal_root TEXT NOT NULL,\n source_signer_key_id TEXT NOT NULL,source_evidence_version INTEGER NOT NULL,\n original_valid_until_utc_ms INTEGER NOT NULL,issued_at_utc_ms INTEGER NOT NULL,\n archive_key_id TEXT NOT NULL,claim_json TEXT NOT NULL CHECK(json_valid(claim_json) AND json_type(claim_json)='object' AND length(CAST(claim_json AS BLOB))<4096),\n signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*')\n) STRICT, WITHOUT ROWID;","CREATE TABLE xile_ref_v3_permanent_roster_revocation(\n source_manifest TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_v3_permanent_roster_archive(source_manifest),\n revoked_at_utc_ms INTEGER NOT NULL CHECK(revoked_at_utc_ms>0)\n) STRICT, WITHOUT ROWID;","CREATE TRIGGER xile_ref_v3_permanent_roster_archive_insert BEFORE INSERT ON xile_ref_v3_permanent_roster_archive\nBEGIN\n SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_v3_permanent_roster_archive WHERE source_manifest=NEW.source_manifest)\n THEN RAISE(ABORT,'permanent source proof is immutable') END;\n SELECT CASE WHEN NOT EXISTS(\n SELECT 1 FROM xile_ref_national_packages p\n JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id AND a.manifest_digest=NEW.authority_pin\n JOIN xile_ref_v3_source_station_epoch_seals s ON s.source_manifest=p.manifest AND s.source_id=p.election_id\n  AND s.signer_key_id=NEW.source_signer_key_id AND s.evidence_version=NEW.source_evidence_version\n WHERE p.manifest=NEW.source_manifest AND p.election_id=NEW.source_id\n   AND s.part_count=json_array_length(p.package_json,'$.parts')\n   AND json_extract(p.package_json,'$.authorityPin')=NEW.authority_pin\n   AND NEW.original_valid_until_utc_ms=min(p.expires_utc_ms,json_extract(a.manifest_json,'$.expiresAtUtcMs'),json_extract(s.header_json,'$.expiresAtUtcMs'))\n   AND NEW.issued_at_utc_ms>=json_extract(s.header_json,'$.issuedAtUtcMs')\n   AND NEW.issued_at_utc_ms<=CAST(unixepoch('subsec')*1000 AS INTEGER)\n   AND CAST(unixepoch('subsec')*1000 AS INTEGER)<NEW.original_valid_until_utc_ms\n   AND json_extract(NEW.claim_json,'$.format')='xile-npc-source-archive-noexpiry/1'\n   AND json_type(NEW.claim_json,'$.validUntilUtcMs')='null'\n   AND json_extract(NEW.claim_json,'$.sourceId')=NEW.source_id\n   AND json_extract(NEW.claim_json,'$.manifest')=NEW.source_manifest\n   AND json_extract(NEW.claim_json,'$.authorityPin')=NEW.authority_pin\n   AND json_extract(NEW.claim_json,'$.stationSealRoot')=NEW.station_seal_root\n   AND json_extract(NEW.claim_json,'$.sourceSignerKeyId')=NEW.source_signer_key_id\n   AND length(json_extract(NEW.claim_json,'$.stationPublicKey'))=64\n   AND json_extract(NEW.claim_json,'$.stationPublicKey') NOT GLOB '*[^a-f0-9]*'\n   AND json_extract(NEW.claim_json,'$.sourceEvidenceVersion')=NEW.source_evidence_version\n   AND json_extract(NEW.claim_json,'$.sourceValidUntilUtcMs')=NEW.original_valid_until_utc_ms\n   AND json_extract(NEW.claim_json,'$.issuedAtUtcMs')=NEW.issued_at_utc_ms\n   AND json_extract(NEW.claim_json,'$.archiveKeyId')=NEW.archive_key_id\n   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id)\n   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id)\n ) THEN RAISE(ABORT,'no current verified source archive to endorse') END;\nEND;","CREATE TRIGGER xile_ref_v3_permanent_roster_archive_no_update BEFORE UPDATE ON xile_ref_v3_permanent_roster_archive\nBEGIN SELECT RAISE(ABORT,'permanent source proof is immutable'); END;","CREATE TRIGGER xile_ref_v3_permanent_roster_archive_no_delete BEFORE DELETE ON xile_ref_v3_permanent_roster_archive\nBEGIN SELECT RAISE(ABORT,'permanent source proof is immutable'); END;","CREATE TRIGGER xile_ref_v3_permanent_roster_revocation_no_update BEFORE UPDATE ON xile_ref_v3_permanent_roster_revocation\nBEGIN SELECT RAISE(ABORT,'archive revocation is immutable'); END;","CREATE TRIGGER xile_ref_v3_permanent_roster_revocation_no_delete BEFORE DELETE ON xile_ref_v3_permanent_roster_revocation\nBEGIN SELECT RAISE(ABORT,'archive revocation is immutable'); END;"];
const dbFor=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const readExpected=async (db,manifest)=>{const q=await db.prepare(`SELECT p.election_id,p.manifest,p.expires_utc_ms,a.manifest_digest,
 json_extract(a.manifest_json,'$.expiresAtUtcMs') snapshot_expiry,s.header_json,s.signature,s.signer_key_id,s.evidence_version,
 CAST(unixepoch('subsec')*1000 AS INTEGER) db_now
 FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id AND a.manifest_digest=json_extract(p.package_json,'$.authorityPin')
 JOIN xile_ref_v3_source_station_epoch_seals s ON s.source_manifest=p.manifest AND s.source_id=p.election_id
 WHERE p.manifest=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked x WHERE x.election_id=p.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked x WHERE x.contest_id=p.election_id)
 ORDER BY s.evidence_version DESC,s.signer_key_id LIMIT 1`).bind(manifest).first();
 if(!q)return null;const header=JSON.parse(q.header_json),wire=sourceStationSealBytes(header);
 const stationSealRoot=hx(await crypto.subtle.digest('SHA-256',E([header.format,hx(wire),q.signature])));
 return {dbNow:q.db_now,expected:{sourceId:q.election_id,manifest,authorityPin:q.manifest_digest,stationSealRoot,sourceSignerKeyId:q.signer_key_id,
  sourceEvidenceVersion:q.evidence_version,sourceValidUntilUtcMs:Math.min(q.expires_utc_ms,q.snapshot_expiry,header.expiresAtUtcMs)}};
};
async function acceptExisting(env,sourceId,manifest){
 if(manifest!==fixed)return null;const db=dbFor(env.DATABASE),key=JSON.parse(env.ARCHIVE_TRUSTED_PUBLIC_SCOPE);
 const row=await db.prepare(`SELECT a.claim_json,a.signature FROM xile_ref_v3_permanent_roster_archive a
 WHERE source_id=? AND source_manifest=? AND NOT EXISTS(SELECT 1 FROM xile_ref_v3_permanent_roster_revocation r WHERE r.source_manifest=a.source_manifest)`).bind(sourceId,manifest).first();
 if(!row)return null;const x=await readExpected(db,manifest);
 if(!x||x.expected.sourceId!==sourceId)return null;
 const claim=JSON.parse(row.claim_json);
 return verifyRosterArchiveRecord({record:{claim,signature:row.signature},expected:{...x.expected,stationPublicKey:claim.stationPublicKey},key,sourceActive:true,now:x.dbNow});
}
export class C38PermanentRosterArchiveRead extends WorkerEntrypoint{
 async fetch(){return deny();}
 async readVerified(sourceId,manifest){chk(arguments.length===2&&typeof sourceId==='string','exact-private-source');return acceptExisting(this.env,sourceId,manifest);}
}
export class C38PermanentRosterArchiveInstall extends WorkflowEntrypoint{
 async run(e,step){
  chk(e.instanceId==='seal-exact-active-source-without-expiry-0033','one-fixed-policy-job');
  const env=this.env,db=dbFor(env.DATABASE);
  return step.do('Preserve the verified already-sealed roster with a genuine new indefinite proof',async()=>{
   const out=await env.DATABASE.batch(ddl.map(sql=>env.DATABASE.prepare(sql.replace(/^(CREATE (?:TABLE|TRIGGER)) /,'$1 IF NOT EXISTS '))));
   chk(out.every(r=>r.success),'additive-schema');
   const first=await readExpected(db,fixed);chk(first&&first.dbNow<first.expected.sourceValidUntilUtcMs,'source-is-no-longer-current');
   const already=await acceptExisting(env,first.expected.sourceId,fixed);if(already)return {verified:true,sourceId:already.sourceId,validUntilUtcMs:null,replayed:true};
   const reader=createCurrentV3SourceStationReader({db:env.DATABASE,
    readCurrentStationSigner:()=>env.SOURCE_ROLE.readCurrentStationSigner(),
    readPrivatePackage:m=>env.ROLL.readPrivatePackage(m),readUniquenessCertificate:(id,m)=>env.ROLL.readUniquenessCertificate(id,m),sourceAuditPublicKey:env.AUDIT_PUBLIC});
   const seal=await reader.readSeal(fixed);
   chk(seal?.sealRoot===first.expected.stationSealRoot&&seal.leaves?.length===500,'original-500-part-seal-not-verified');
   const current=await readExpected(db,fixed);
   const key=JSON.parse(env.ARCHIVE_TRUSTED_PUBLIC_SCOPE);
   chk(JSON.stringify(current?.expected)===JSON.stringify(first.expected)&&current.dbNow<first.expected.sourceValidUntilUtcMs,'source-changed');
   const previousRole=await env.SOURCE_ROLE.readCurrentStationSigner();
   chk(previousRole?.keyId===current.expected.sourceSignerKeyId&&previousRole.evidenceVersion===current.expected.sourceEvidenceVersion,'previous role changed');
   const expected={...current.expected,stationPublicKey:previousRole.publicKey};
   const claim={format:'xile-npc-source-archive-noexpiry/1',...expected,issuedAtUtcMs:current.dbNow,archiveKeyId:key.id,validUntilUtcMs:null};
   const bytes=raw(env.ARCHIVE_MAINTENANCE_PKCS8);let verifier;
   try{verifier=await crypto.subtle.importKey('pkcs8',bytes,'Ed25519',false,['sign']);}finally{bytes.fill(0);}
   const signature=hx(await crypto.subtle.sign('Ed25519',verifier,signableRosterArchiveClaim(claim)));
   await verifyRosterArchiveRecord({record:{claim,signature},expected,key,sourceActive:true,now:current.dbNow});
   await db.prepare('INSERT INTO xile_ref_v3_permanent_roster_archive VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(
    fixed,claim.sourceId,claim.authorityPin,claim.stationSealRoot,claim.sourceSignerKeyId,claim.sourceEvidenceVersion,claim.sourceValidUntilUtcMs,claim.issuedAtUtcMs,claim.archiveKeyId,JSON.stringify(claim),signature).run();
   const result=await acceptExisting(env,claim.sourceId,fixed);
   chk(result?.verified===true&&result.validUntilUtcMs===null,'proof-readback-failed');
   return {verified:true,sourceId:result.sourceId,validUntilUtcMs:null,originalRetained:true};
  });
 }
}
export default {fetch:deny};