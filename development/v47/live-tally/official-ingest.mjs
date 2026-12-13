// Server-side batch adapter only. No network routes, poll creation or charger.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const check=(ok,message)=>{if(!ok)throw new Error(message);};
export function newOfficialReceiptIngest({db,verifier,gameNow,utcNow}={}){
 check(db&&typeof db.prepare==='function'&&typeof db.batch==='function'
   &&typeof verifier?.verifiedReceipt==='function'&&typeof gameNow==='function'&&typeof utcNow==='function','trusted services required');
 return async function ingest(envelope){
  const accepted=await verifier.verifiedReceipt(envelope);
  check(accepted,'unverified receipt');
  const {body:b,evidence:z}=accepted, c=b.counts;
  const [gameMs,utcMs]=await Promise.all([gameNow(),utcNow()]);
  check(integer(gameMs)&&integer(utcMs),'invalid authoritative clock');
  // Key rows are immutable in D1, and the proof trigger checks expiry/revocation at the write.
  const key=await db.prepare('SELECT signer_scope,algorithm,public_key FROM xile_ref_signer WHERE key_id=?').bind(z.keyId).first();
  check(key?.signer_scope===b.source&&key.algorithm===z.algorithm&&key.public_key===z.publicKey,'receipt key does not match registered authority');
  // D1 batch is a single transaction. If proof insertion fails, counting cannot persist.
  const result=await db.batch([
   db.prepare('INSERT INTO xile_new_referendum_progress(election_id,source,part,digest,counted_ms,registered,yes,no,invalid,blank) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(election_id,source,part) DO NOTHING')
   .bind(b.electionId,b.source,b.part,z.progressDigest,gameMs,c.registered,c.yes,c.no,c.invalid,c.blank),
   db.prepare('INSERT INTO xile_ref_receipt_proof(election_id,source,part,progress_digest,payload_digest,ballot_root,signed_payload_json,signer_key_id,signature,verified_at_utc_ms) VALUES (?,?,?,?,?,?,?,?,?,?)')
   .bind(b.electionId,b.source,b.part,z.progressDigest,z.payloadDigest,z.ballotRoot,JSON.stringify(b),z.keyId,z.signature,utcMs)
  ]);
  check(Array.isArray(result)&&result.length===2&&result.every(r=>r.success===true),'receipt persistence not confirmed');
  return {accepted:result[1].meta.changes===1,digest:z.progressDigest};
 };
}
