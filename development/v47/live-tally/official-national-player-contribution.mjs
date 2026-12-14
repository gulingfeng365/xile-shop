import {newReceiptVerifier} from './receipt-auth.mjs';
const H=/^[a-f0-9]{64}$/,ID=/^[A-Za-z0-9_-]{1,64}$/;
const valid=(s,r)=>typeof s==='string'&&r.test(s);
const shape=['registered','yes','no','blank','invalid'];
const sql=`SELECT p.registered,p.yes,p.no,p.blank,p.invalid,p.counted_ms,p.digest,
 r.signed_payload_json,r.payload_digest,r.progress_digest,r.ballot_root,r.signer_key_id,r.signature,
 r.verified_at_utc_ms,k.public_key
 FROM xile_new_referendum_progress p JOIN xile_ref_receipt_proof r
 ON p.election_id=r.election_id AND p.source=r.source AND p.part=r.part AND p.digest=r.progress_digest
 JOIN xile_new_referendum e ON e.id=p.election_id
 JOIN xile_ref_signer k ON k.key_id=r.signer_key_id AND k.signer_scope='player'
 LEFT JOIN xile_ref_signer_revocation sk ON sk.key_id=k.key_id
 LEFT JOIN xile_ref_publication_revoked er ON er.election_id=e.id
 LEFT JOIN xile_ref_npc_v2_authority_revoked rr ON rr.contest_id=e.id
 WHERE p.election_id=? AND e.registry=? AND e.commitment=? AND e.closed_by_ms=? AND p.counted_ms>=e.closed_by_ms
 AND p.source='player' AND p.part=0 AND er.election_id IS NULL AND rr.contest_id IS NULL
 AND k.not_before_utc_ms<=r.verified_at_utc_ms AND r.verified_at_utc_ms<k.not_after_utc_ms
 AND (sk.key_id IS NULL OR r.verified_at_utc_ms<sk.revoked_at_utc_ms)`;
export function createNationalOnlinePlayerContribution({db,readVerifiedPartitionPlan,playerPin,npcPin,onlineStationId}={}){
 if(typeof db?.prepare!=='function'||typeof readVerifiedPartitionPlan!=='function'||!valid(onlineStationId,ID)
  ||npcPin?.source!=='political-npc'||playerPin?.source!=='player'||!valid(playerPin.keyId,ID)||!valid(playerPin.publicKey,H))
  throw Error('online-player-station:unconfigured');
 const receiptVerifier=newReceiptVerifier([playerPin,npcPin]);
 return async function read(context){
  const plan=await readVerifiedPartitionPlan(context);
  const match=plan?.parts?.filter(p=>p.source==='player');
  if(plan?.scope!=='official-station-partitions'||plan.verified!==true||plan.id!==context.id
   ||plan.planRoot!==context.planRoot||plan.partitionRoot!==context.partitionRoot
   ||plan.registry!==context.registry||plan.commitment!==context.commitment
   ||!Array.isArray(match)||match.length!==1){
    throw Error('online-player-station:partition-unproven');
  }
  const p=match[0],bin=p.stations?.[0];
  // This operation requires an explicitly frozen at-large online station.
  // It does not downgrade a geographic partition to a nationwide estimate.
  if(p.part!==0||p.stations?.length!==1||bin.id!==onlineStationId||bin.registered!==p.registered)
   throw Error('online-player-station:geographic-assignment-required');
  const dp=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const data=await dp.prepare(sql).bind(context.id,context.registry,context.commitment,context.closedAt).first();
  if(!data)return null;
  if(data.signer_key_id!==playerPin.keyId||data.public_key!==playerPin.publicKey
    ||typeof data.signed_payload_json!=='string'||data.signed_payload_json.length>8192)
   throw Error('online-player-station:bad-key');
  const body=JSON.parse(data.signed_payload_json),verified=await receiptVerifier.verifiedReceipt({
   format:'xile-referendum-receipt/1',keyId:data.signer_key_id,signature:data.signature,body
  });
  if(!verified||body.electionId!==context.id||body.registry!==context.registry||body.commitment!==context.commitment
   ||body.part!==0||body.source!=='player'||body.counts?.registered!==p.registered
   ||verified.evidence.payloadDigest!==data.payload_digest||verified.evidence.progressDigest!==data.digest
   ||verified.evidence.progressDigest!==data.progress_digest||verified.evidence.ballotRoot!==data.ballot_root
   ||!shape.every(k=>body.counts[k]===data[k]))throw Error('online-player-station:proof-disagrees');
  const counts=Object.fromEntries(shape.map(k=>[k,data[k]]));
  return {verified:true,id:context.id,registry:context.registry,commitment:context.commitment,closedAt:context.closedAt,
   planRoot:context.planRoot,partitionRoot:context.partitionRoot,source:'player',part:0,rollRoot:p.rollRoot,
   evidenceRoot:data.progress_digest,verifiedAt:data.counted_ms,counts,stations:[{id:onlineStationId,counts}]};
 };
}
