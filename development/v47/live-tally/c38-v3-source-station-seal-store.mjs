import {sourceStationSignerScope,sameSourceStationSignerScope} from './c38-v3-source-station-seal.mjs';
/** Private D1 boundary for versioned V3 assignment seals and compact parts.
 * The reader cryptographically authenticates these bytes again. The audit
 * job stages verified compact bytes and persists its complete signed seal.
 * No direct source leaves, signing input, or part rows should go to a client. */
const F=Object.freeze,H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,
 MAP='xile-national-station-policy-v3',ID=/^c38-ref-[a-z0-9-]{36}$/;
const str=(r,x)=>typeof x==='string'&&r.test(x);
const need=(x,s)=>{if(!x)throw Error('source-station-store:'+s);};
const source=`SELECT p.election_id,p.manifest,p.audit_signature,min(p.expires_utc_ms,json_extract(a.manifest_json,'$.expiresAtUtcMs')) valid_until
 FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id AND
   a.manifest_digest=json_extract(p.package_json,'$.authorityPin')
 WHERE p.election_id=? AND p.manifest=? AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id)`;
export function createSourceStationSealStore({db,signerScope}={}){
 const scope=signerScope===undefined?null:sourceStationSignerScope(signerScope);
 const columns=['source_manifest','mapping_version','directory_root',...(scope?['signer_key_id','evidence_version']:[])];
 const fields=columns.join(','),criteria=columns.map(k=>k+'=?').join(' AND '),vals=columns.map(()=>'?').join(',');
 const prefix=scope?'xile_ref_v3_source_station_epoch_':'xile_ref_v3_source_station_';
 const ps=prefix+'parts',ss=prefix+'seals',ws=prefix+'warmup';
 need(typeof db?.prepare==='function','isolated-private-d1');
 const main=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const q=(sql,...args)=>main().prepare(sql).bind(...args);
 const k=(manifest,version,directory)=>{
  need(str(H,manifest)&&version===MAP&&str(H,directory),'artifact-key');return [manifest,version,directory,...(scope?[scope.keyId,scope.evidenceVersion]:[])];
 };
 const shard=x=>{need(Number.isSafeInteger(x)&&x>=0&&x<2000,'part');return x;};
 async function readSourceStatus(id,manifest){
  need(str(ID,id)&&str(H,manifest),'source-key');
  const x=await q(source,id,manifest).first();
  return x&&F({active:true,sourceId:x.election_id,sourceManifest:x.manifest,sourceAuditSignature:x.audit_signature,expiresAtUtcMs:x.valid_until});
 }
 async function readSealRecord(manifest,version,directory){
  const x=await q(`SELECT header_json,signature FROM ${ss} WHERE ${criteria}`,...k(manifest,version,directory)).first();
  return x&&F({header:JSON.parse(x.header_json),signature:x.signature});
 }
 async function readPartRecord(manifest,version,directory,part){
  const x=await q(`SELECT packed FROM ${ps} WHERE ${criteria} AND part=?`,...k(manifest,version,directory),shard(part)).first();
  return x?JSON.parse(x.packed):null;
 }
 async function persistPart(manifest,version,directory,part,packed){
  const text=JSON.stringify(packed);
  need(typeof text==='string'&&text.length>0&&text.length<=32768,'compact-row');
  const key=[...k(manifest,version,directory),shard(part)];
  await q(`INSERT INTO ${ps}(${fields},part,packed) VALUES(${vals},?,?)
   ON CONFLICT(${fields},part) DO NOTHING`,...key,text).run();
  need(JSON.stringify(await readPartRecord(manifest,version,directory,part))===text,'part-drift');
 }
 async function persistSeal(header,signature){
  const key=k(header?.sourceManifest,header?.mappingVersion,header?.directoryRoot),txt=JSON.stringify(header);
  need((scope?sameSourceStationSignerScope(scope,header.signerScope):header.signerScope===undefined)&&
   str(ID,header.sourceId)&&str(SIG,signature)&&txt.length<=900000&&Array.isArray(header.leaves)&&
   header.leaves.length>0&&header.leaves.length<=2000,'seal-row');
  await q(`INSERT INTO ${ss}(${fields},source_id,part_count,header_json,signature)
   VALUES(${vals},?,?,?,?) ON CONFLICT(${fields}) DO NOTHING`,...key,
    header.sourceId,header.leaves.length,txt,signature).run();
  const x=await readSealRecord(header.sourceManifest,header.mappingVersion,header.directoryRoot);
  need(x?.signature===signature&&JSON.stringify(x.header)===txt,'seal-drift');
 }
 async function readSourceByManifest(manifest){
  need(str(H,manifest),'source-manifest');
  const x=await q('SELECT election_id FROM xile_ref_national_packages WHERE manifest=?',manifest).first();
  return x?readSourceStatus(x.election_id,manifest):null;
 }
 const witness=(x)=>x&&F({leaf:JSON.parse(x.leaf),packed:JSON.parse(x.packed),signature:x.signature});
 const joined=`SELECT w.part,w.leaf,w.signature,p.packed FROM ${ws} w JOIN ${ps} p USING(${fields},part)
  WHERE ${columns.map(k=>'w.'+k+'=?').join(' AND ')}`;
 async function getPartWitness(manifest,version,directory,part){
  return witness(await q(joined+' AND w.part=?',...k(manifest,version,directory),shard(part)).first());
 }
 async function listPartWitnesses(manifest,version,directory,first,end){
  need(Number.isSafeInteger(first)&&Number.isSafeInteger(end)&&0<=first&&first<=end&&end<=Math.min(2000,first+16),'witness-page');
  const result=await q(joined+' AND w.part>=? AND w.part<? ORDER BY w.part',...k(manifest,version,directory),first,end).all();
  need(result?.success===true&&Array.isArray(result.results)&&result.results.length<=end-first,'witness-page-read');
  return F(result.results.map(witness));
 }
 async function persistPartWitness(manifest,version,directory,part,record){
  const key=[...k(manifest,version,directory),shard(part)],packed=JSON.stringify(record?.packed),leaf=JSON.stringify(record?.leaf),signature=record?.signature;
  need(record?.leaf?.part===part&&typeof packed==='string'&&packed.length<=32768&&typeof leaf==='string'&&leaf.length<=1024&&str(SIG,signature),'signed-checkpoint');
  const db=main();need(typeof db.batch==='function','atomic-checkpoint-store');
  await db.batch([
   db.prepare(`INSERT INTO ${ps}(${fields},part,packed) VALUES(${vals},?,?)
     ON CONFLICT(${fields},part) DO NOTHING`).bind(...key,packed),
   db.prepare(`INSERT INTO ${ws}(${fields},part,leaf,signature) VALUES(${vals},?,?,?)
     ON CONFLICT(${fields},part) DO NOTHING`).bind(...key,leaf,signature)]);
  const saved=await getPartWitness(manifest,version,directory,part);
  need(saved?.signature===signature&&JSON.stringify(saved.leaf)===leaf&&JSON.stringify(saved.packed)===packed,'witness-drift');
 }
 return F({signerScope:scope,readSourceStatus,readSourceByManifest,readSealRecord,readPartRecord,persistPart,persistSeal,getPartWitness,listPartWitnesses,persistPartWitness});
}
