// A private release-pin writer, not a signer. Use only after a contestant
// exists in owner governance mode. Authorization and both trusted callbacks
// are required; no request accepts a digest or trust key from the browser.
const valid=(s,re)=>typeof s==='string'&&re.test(s);
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
const H=/^[0-9a-f]{64}$/;
const deny=(status,code)=>({ok:false,status,code});
const stages={eligibility:'voter-eligibility',slate:'candidate-slate'};
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
export function createFormalChamberOwnerPinWriter({db,ownerUid,readPlayerSession,readVerifiedPendingRelease,assertApprovedRelease}={}){
 if(typeof db?.prepare!=='function'||typeof db?.batch!=='function'||typeof ownerUid!=='string'||!ownerUid||
  [readPlayerSession,readVerifiedPendingRelease,assertApprovedRelease].some(x=>typeof x!=='function'))throw Error('chamber-owner-pin-unbound');
 const authorize=async uid=>{if(uid!==ownerUid)return false;const session=await readPlayerSession(uid);return Boolean(session)&&session.active!==false;};
 const first=(sql,...args)=>primary(db).prepare(sql).bind(...args).first();
 async function pin({contestId,kind}={},uid){
  if(!await authorize(uid))return deny(404,'NOT_FOUND');
  if(!valid(contestId,ID)||!['eligibility','slate'].includes(kind))return deny(400,'INVALID_RELEASE_KIND');
  const p=await readVerifiedPendingRelease({contestId,kind,scope:'game-parliamentary'});
  if(p?.verified!==true||p.contestId!==contestId||p.kind!==kind||p.scope!=='game-parliamentary'||p.environment!=='production'||
    !valid(p.digest,H)||!valid(p.machineEvidenceDigest,H)||p.machineEvidenceDigest===p.digest)return deny(409,'SIGNED_RELEASE_MATERIAL_UNAVAILABLE');
  const old=()=>first('SELECT digest FROM xile_chamber_release_pin WHERE contest_id=? AND kind=?',contestId,kind);
  const previous=await old();
  if(previous)return previous.digest===p.digest?{ok:true,kind,contestId,replayed:true}:deny(409,'RELEASE_KIND_ALREADY_PINNED');
  const governance=await first('SELECT owner_uid ownerUid,mode FROM xile_chamber_owner_release_mode WHERE contest_id=?',contestId);
  if(governance?.mode!=='authenticated-site-owner/v1'||governance.ownerUid!==ownerUid)return deny(409,'OWNER_RELEASE_MODE_REQUIRED');
  const proof=await assertApprovedRelease(contestId,kind,p.digest);
  if(proof?.digest!==p.digest||proof.subject!==stages[kind]||!Number.isSafeInteger(proof.revision)||proof.revision<1||
    proof.machineEvidenceDigest!==p.machineEvidenceDigest)
   return deny(409,'OWNER_APPROVAL_REQUIRED');
  if(!await authorize(uid))return deny(404,'NOT_FOUND');
  try{
   const written=await db.batch([
    db.prepare('INSERT INTO xile_chamber_owner_release_evidence(contest_id,kind,digest,technical_evidence_digest,review_revision) VALUES(?,?,?,?,?)')
     .bind(contestId,kind,p.digest,p.machineEvidenceDigest,proof.revision),
    db.prepare('INSERT INTO xile_chamber_release_pin(contest_id,kind,digest) VALUES(?,?,?)').bind(contestId,kind,p.digest)
   ]);
   if(written?.length!==2||written.some(r=>r.success!==true))return deny(503,'RELEASE_PIN_NOT_COMMITTED');
   return {ok:true,kind,contestId,replayed:false};
  }catch(e){
   const recent=await old();
   if(recent)return recent.digest===p.digest?{ok:true,kind,contestId,replayed:true}:deny(409,'RELEASE_KIND_ALREADY_PINNED');
   if(String(e).includes('chamber_owner_release_approval_withdrawn'))return deny(409,'OWNER_APPROVAL_REQUIRED');
   if(String(e).includes('chamber_pin_conflict'))return deny(409,'RELEASE_PHASE_MISMATCH');
   throw e;
  }
 }
 return Object.freeze({pin});
}
