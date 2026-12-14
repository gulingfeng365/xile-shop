// Private D1 storage only. The authority must always cryptographically recheck
// stored artifacts with the fresh exact primary pin; this adapter is not authority.
const H=/^[a-f0-9]{64}$/;
const format='xile-c38-v3-online-derived-station-attestation/1';
const te=new TextEncoder();
const hex=x=>Array.from(new Uint8Array(x),y=>y.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',te.encode(s)));
const guard=(c,m)=>{if(!c)throw Error('c38-v3-online-evidence:'+m);};
export function createV3OnlineStationEvidenceWarehouse(db){
 guard(typeof db?.prepare==='function','private-primary-d1-required');
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 async function readRecord(id,kind){
  const row=await primary().prepare(`SELECT plan_digest,issue_digest,publication_seal_root,receipt,body_json
   FROM xile_ref_station_v3_online_evidence WHERE election_id=? AND kind=?`).bind(id,kind).first();
  if(!row)return null;
  guard(await sha(row.body_json)===row.receipt,'wire-receipt-changed');
  const r=JSON.parse(row.body_json),x=r.binding?.release;
  guard(r.binding?.format===format&&r.binding.kind===kind&&x?.id===id&&x.planDigest===row.plan_digest&&
   x.onlineReleaseIssueDigest===row.issue_digest&&x.publicationSealRoot===row.publication_seal_root,'record-binding-changed');
  return r;
 }
 return {readRecord,async writeRecord({id,kind},r){
  const x=r?.binding?.release;
  guard(r?.binding?.format===format&&r.binding.kind===kind&&x?.id===id&&
   [x.planDigest,x.onlineReleaseIssueDigest,x.publicationSealRoot].every(k=>H.test(k??'')),'exact-online-binding');
  const body=JSON.stringify(r),receipt=await sha(body);
  const z=await primary().prepare(`INSERT INTO xile_ref_station_v3_online_evidence
   (election_id,kind,plan_digest,issue_digest,publication_seal_root,receipt,body_json)
   VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`).bind(id,kind,x.planDigest,x.onlineReleaseIssueDigest,x.publicationSealRoot,receipt,body).run();
  guard(z.success,'immutable-insert');
  const saved=await readRecord(id,kind);
  guard(saved&&JSON.stringify(saved)===body,'conflicting-online-receipt');
 }};
}
