// Server-side batch adapter only. No network routes, poll creation or charger.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const check=(ok,message)=>{if(!ok)throw new Error(message);};
export function newOfficialReceiptIngest({db,verifier,gameNow,utcNow,privateBallotVault,requireNpcArchive=false}={}){
 check(db&&typeof db.prepare==='function'&&typeof db.batch==='function'
   &&typeof verifier?.verifiedReceipt==='function'&&typeof gameNow==='function'&&typeof utcNow==='function'&&(!requireNpcArchive||typeof privateBallotVault?.open==='function'),'trusted services required');
 return async function ingest(envelope,archive){
  const accepted=await verifier.verifiedReceipt(envelope);
  check(accepted,'unverified receipt');
  const {body:b,evidence:z}=accepted, c=b.counts;
  const [gameMs,utcMs]=await Promise.all([gameNow(),utcNow()]);
  check(integer(gameMs)&&integer(utcMs),'invalid authoritative clock');
  // Key rows are immutable in D1, and the proof trigger checks expiry/revocation at the write.
  const key=await db.prepare('SELECT signer_scope,algorithm,public_key FROM xile_ref_signer WHERE key_id=?').bind(z.keyId).first();
  check(key?.signer_scope===b.source&&key.algorithm===z.algorithm&&key.public_key===z.publicKey,'receipt key does not match registered authority');
  const npc=b.source==='political-npc';
  check(npc ? (!requireNpcArchive||!!archive) : !archive,'private ballot archive required for NPC only');
  if(archive){
   check(typeof privateBallotVault?.open==='function','private ballot vault unavailable');
   const ordinal=await db.prepare(`SELECT json_extract(npc_plan_json,'$['||CAST(? AS INTEGER)||'].count') AS count FROM xile_ref_basis WHERE election_id=?`).bind(b.part,b.electionId).first();
   const privateBits=await privateBallotVault.open({receipt:b,count:ordinal?.count,archive});
   privateBits.fill(0);
  }
  // D1 batch is a single transaction. If proof insertion fails, counting cannot persist.
  const statements=[
   db.prepare('INSERT INTO xile_new_referendum_progress(election_id,source,part,digest,counted_ms,registered,yes,no,invalid,blank) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(election_id,source,part) DO NOTHING')
   .bind(b.electionId,b.source,b.part,z.progressDigest,gameMs,c.registered,c.yes,c.no,c.invalid,c.blank),
   db.prepare('INSERT INTO xile_ref_receipt_proof(election_id,source,part,progress_digest,payload_digest,ballot_root,signed_payload_json,signer_key_id,signature,verified_at_utc_ms) VALUES (?,?,?,?,?,?,?,?,?,?)')
   .bind(b.electionId,b.source,b.part,z.progressDigest,z.payloadDigest,z.ballotRoot,JSON.stringify(b),z.keyId,z.signature,utcMs)
  ];
  if(archive)statements.push(db.prepare(`INSERT INTO xile_ref_npc_private_ballots(election_id,source,part,progress_digest,key_id,first_ordinal,ordinal_count,context_digest,nonce,ciphertext)
    VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(b.electionId,b.source,b.part,z.progressDigest,archive.keyId,archive.first,archive.count,archive.contextDigest,archive.nonce,archive.cipher));
  const result=await db.batch(statements);
  check(Array.isArray(result)&&result.length===statements.length&&result.every(r=>r.success===true),'receipt persistence not confirmed');
  return {accepted:result[1].meta.changes===1,digest:z.progressDigest};
 };
}
