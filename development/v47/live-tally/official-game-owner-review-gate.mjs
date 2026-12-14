// Human owner-review gate for a single fictional contest. This is not a
// signing oracle: the injected verifier must independently verify all
// machine attestations using trusted server keys, not request-supplied keys.
const EXPECTED=['territory','candidate-slate','voter-eligibility'];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
export function createFormalOwnerHumanApprovalGate({db,ownerUid,verifyAttestations,readUtcMs}={}){
 if(typeof db?.prepare!=='function'||typeof ownerUid!=='string'||!ownerUid||
  typeof verifyAttestations!=='function'||typeof readUtcMs!=='function')throw Error('game-owner-review-unbound');
 return async function requireOwnerReview({contestId,kind,packageDigest}={}){
  if(typeof contestId!=='string'||!ID.test(contestId)||!['parliamentary','presidential'].includes(kind)||!H(packageDigest??''))throw Error('invalid-game-release');
  const a=await verifyAttestations({contestId,kind,packageDigest});
  if(a?.verified!==true||a.contestId!==contestId||a.kind!==kind||a.packageDigest!==packageDigest||a.ownerUid!==ownerUid||
   !Number.isSafeInteger(a.opensAtUtcMs)||!Number.isSafeInteger(a.closesAtUtcMs)||a.opensAtUtcMs>=a.closesAtUtcMs||
   !Array.isArray(a.materials)||a.materials.length!==3)throw Error('game-attestations-unverified');
  const m=new Map(a.materials.map(x=>[x?.subject,x]));
  if(m.size!==3||EXPECTED.some(s=>!H(m.get(s)?.digest??'')||
   (s!=='territory'&&m.get(s).contestId!==contestId)))throw Error('game-attestation-scope-mismatch');
  const now=await readUtcMs();
  if(!Number.isSafeInteger(now)||now>=a.closesAtUtcMs)throw Error('game-release-window-closed');
  // Single statement checks the current heads against the exact three
  // material fingerprints in one consistent snapshot. Publishing code must
  // compare these heads again inside its atomic publication write to reject a
  // withdrawal after this read.
  const q=`WITH required(subject,digest) AS (VALUES ('territory',?2),('candidate-slate',?3),('voter-eligibility',?4))
 SELECT r.subject,r.digest,d.decision,d.revision,d.decided_utc_ms reviewedAtUtcMs
 FROM required r LEFT JOIN xile_federal_owner_review_v1 d ON d.owner_uid=?1 AND d.subject=r.subject
 AND d.subject_digest=r.digest AND d.revision=(SELECT max(v.revision) FROM xile_federal_owner_review_v1 v
  WHERE v.owner_uid=?1 AND v.subject=r.subject AND v.subject_digest=r.digest)`;
  const data=await primary(db).prepare(q).bind(ownerUid,...EXPECTED.map(s=>m.get(s).digest)).all();
  if(data?.success!==true||data.results?.length!==3)throw Error('game-owner-review-unavailable');
  const rows=new Map(data.results.map(x=>[x.subject,x]));
  if(EXPECTED.some(s=>{const r=rows.get(s);return r?.digest!==m.get(s).digest||r.decision!=='approve'||
   !Number.isSafeInteger(r.revision)||r.revision<1||!Number.isSafeInteger(r.reviewedAtUtcMs)||r.reviewedAtUtcMs>now;}))throw Error('game-owner-approval-incomplete');
  return {contestId,kind,packageDigest,reviewMode:'authenticated-site-owner/v1',
   reviewed:EXPECTED.map(subject=>({subject,digest:rows.get(subject).digest,revision:rows.get(subject).revision}))};
 };
}
