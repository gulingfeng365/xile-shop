// Private D1 receipt journal for two technical roles, not two human approvals.
// Verifier re-reads the exact current proof and revocation state before use.
import {createOfficialNationalCrosswalkV2} from './official-national-crosswalk-v2.mjs';
const F=Object.freeze,H=/^[a-f0-9]{64}$/,ok=id=>/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id??'');
const kinds=new Set(['crosswalk','partitions']);
const primary=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const req=(x,m)=>{if(!x)throw Error('c38-station-journal:'+m);};
const fields=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','scope','mappingVersion',
 'kind','environment','preview','onlineStationId','directoryRevision','playerRollRoot','planDigest','clockRevision',
 'directoryRoot','crosswalkRoot'];
const select=(a,keys)=>Object.fromEntries(keys.map(n=>[n,a[n]]));
const selectRow=`SELECT j.approval_json,j.proofs_json FROM xile_ref_crosswalk_v2_journal j
 JOIN xile_ref_publication_approval a ON a.election_id=j.election_id AND a.plan_digest=j.plan_digest
 JOIN xile_ref_owner_plan o ON o.election_id=a.election_id AND o.plan_digest=a.plan_digest
 WHERE j.election_id=? AND j.kind=?
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=j.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=j.election_id)`;
export function createOfficialCrosswalkJournal({db,pins}={}){
 req(typeof db?.prepare==='function'&&Array.isArray(pins)&&pins.length>=2&&pins.length<=30,'config');
 const keyIds=F(pins.map(x=>x.keyId));
 async function unrevoked(){
  const tags=keyIds.map(()=>'?').join(',');
  const r=await primary(db).prepare(`SELECT key_id FROM xile_ref_crosswalk_v2_revoked_keys WHERE key_id IN (${tags})`).bind(...keyIds).all();
  req(r?.success===true&&Array.isArray(r.results),'revocations');
  const no=new Set(r.results.map(x=>x.key_id));return keyIds.filter(x=>!no.has(x));
 }
 const evidence=async({id,kind}={})=>ok(id)&&kinds.has(kind)?await primary(db).prepare(selectRow).bind(id,kind).first():null;
 async function readCrosswalkApproval(q){
  const x=await evidence(q);if(!x)return null;
  return F({...JSON.parse(x.approval_json),activeKeyIds:await unrevoked(),verified:true,revoked:false});
 }
 async function readCrosswalkProofs(q){
  const x=await evidence(q);return x?JSON.parse(x.proofs_json):null;
 }
 const readers=createOfficialNationalCrosswalkV2({pins,readCurrentApproval:readCrosswalkApproval,readDetachedProofs:readCrosswalkProofs});
 async function stage({kind,approval,proofs}={}){
  req(kinds.has(kind)&&ok(approval?.id)&&H.test(approval?.planDigest??'')&&Array.isArray(proofs)&&proofs.length===2,'shape');
  const a=F(select(approval,kind==='partitions'?[...fields,'planRoot','partitionRoot']:fields));
  const proof=F(proofs.map(x=>F(select(x,['role','keyId','signature']))).sort((x,y)=>x.role.localeCompare(y.role,'en')));
  // Validate all signatures before taking an immutable write slot. Read-side
  // verification also checks key retirement, including a concurrent change.
  const validate=createOfficialNationalCrosswalkV2({pins,readCurrentApproval:async()=>F({...a,verified:true,revoked:false,activeKeyIds:await unrevoked()}),
   readDetachedProofs:async()=>proof});
  const method=kind==='crosswalk'?'readApprovedCrosswalk':'readApprovedPartitionPin';
  await validate[method](a);
  const args=[a.id,kind,a.planDigest,JSON.stringify(a),JSON.stringify(proof)];
  const old=await evidence({id:a.id,kind});
  if(old){req(old.approval_json===args[3]&&old.proofs_json===args[4],'conflicting-proof');return readers[method](a);}
  try{
    const r=await primary(db).prepare(`INSERT INTO xile_ref_crosswalk_v2_journal(election_id,kind,plan_digest,approval_json,proofs_json)
     VALUES(?,?,?,?,?)`).bind(...args).run();
    req(r?.success===true&&r.meta?.changes===1,'write');
  }catch(err){
    const now=await evidence({id:a.id,kind});
    if(now?.approval_json!==args[3]||now?.proofs_json!==args[4])throw err;
  }
  return readers[method](a);
 }
 return F({stage,readCrosswalkApproval,readCrosswalkProofs,...readers});
}
