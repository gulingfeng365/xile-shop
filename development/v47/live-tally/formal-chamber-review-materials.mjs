// Server-only bridge for an existing independently verified game election
// evidence provider. Never reads draft-only identities, referendum station
// packages, credentials, raw ballots or unsigned candidate lists.
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
const H=/^[0-9a-f]{64}$/;
const T=['candidate-slate','voter-eligibility'];
const KIND=Object.freeze({'candidate-slate':'slate','voter-eligibility':'eligibility'});
const SCOPE='game-parliamentary';
const FORMAT='xile-formal-election-review-materials/1';
const ok=(v,re)=>typeof v==='string'&&re.test(v);
const limited=(s,max)=>typeof s==='string'&&s.length>=1&&s.length<=max&&s===s.normalize('NFC')&&!/[\u0000-\u001f\u007f]/u.test(s);
const own=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const count=n=>Number.isSafeInteger(n)&&n>=0;
const error=(status,code)=>({ok:false,status,code});
const dbp=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
function need(b,code){if(!b)throw Error('formal-material:'+code);}
function parseMaterial({value,contestId,subject,expectedTerritoryRoot}){
 const {digest,machineEvidenceDigest,summary,releaseKind}=value??{};
 need(value?.verified===true&&value.scope===SCOPE&&value.format===FORMAT&&value.contestId===contestId&&value.subject===subject&&
  releaseKind===KIND[subject]&&ok(digest,H)&&ok(machineEvidenceDigest,H)&&machineEvidenceDigest!==digest&&value.territoryRoot===expectedTerritoryRoot,
  'exact-verified-scope-required');
 if(subject==='candidate-slate'){
  need(own(summary,['candidates'])&&Array.isArray(summary.candidates)&&summary.candidates.length>0&&summary.candidates.length<=2048,'invalid-slate-summary');
  const keys=new Set();
  const candidates=summary.candidates.map(r=>{
   need(own(r,['nominationId','displayName','partyId','partyName'])&&ok(r.nominationId,ID)&&!keys.has(r.nominationId)&&limited(r.displayName,100)&&
    ((r.partyId===null&&r.partyName===null)||(ok(r.partyId,ID)&&limited(r.partyName,100))),'invalid-verified-nomination');
   keys.add(r.nominationId);
   return Object.freeze({nominationId:r.nominationId,displayName:r.displayName,partyId:r.partyId,partyName:r.partyName});
  });
  return {digest,machineEvidenceDigest,summary:{candidates}};
 }
 need(own(summary,['rosterVersion','registered','players','npcs','frozenAtUtcMs','stationCoverage'])&&limited(summary.rosterVersion,96)&&
  [summary.registered,summary.players,summary.npcs,summary.frozenAtUtcMs,summary.stationCoverage].every(count)&&summary.npcs>0&&
  summary.players+summary.npcs===summary.registered&&summary.stationCoverage===2080,'invalid-voter-summary');
 return {digest,machineEvidenceDigest,summary:{rosterVersion:summary.rosterVersion,registered:summary.registered,players:summary.players,npcs:summary.npcs,
  frozenAtUtcMs:summary.frozenAtUtcMs,stationCoverage:summary.stationCoverage}};
}
export function createFormalChamberOwnerMaterialBridge({db,ownerUid,readPlayerSession,readFrozenProposedElection,readVerifiedReviewMaterial,readUtcMs}={}){
 need(typeof db?.prepare==='function'&&typeof ownerUid==='string'&&ownerUid&&
  [readPlayerSession,readFrozenProposedElection,readVerifiedReviewMaterial,readUtcMs].every(f=>typeof f==='function'),'unbound');
 const call=(sql,...args)=>dbp(db).prepare(sql).bind(...args).first();
 const getReview=(subject,digest)=>call(`SELECT revision,decision,decided_utc_ms approvedAtUtcMs FROM xile_federal_owner_review_v1
  WHERE owner_uid=? AND subject=? AND subject_digest=? ORDER BY revision DESC LIMIT 1`,ownerUid,subject,digest);
 const getReplay=(nonce)=>call(`SELECT subject,subject_digest digest,revision,decision FROM xile_federal_owner_review_v1
  WHERE owner_uid=? AND request_id=?`,ownerUid,nonce);
 const authorized=async uid=>{if(uid!==ownerUid)return false;const session=await readPlayerSession(uid);return Boolean(session)&&session.active!==false;};
 async function read(contestId,subject){
  need(ok(contestId,ID)&&T.includes(subject),'bad-material-subject');
  const [contest,now]=await Promise.all([readFrozenProposedElection(contestId),readUtcMs()]);
  need(contest?.environment==='production'&&contest.scope===SCOPE&&contest.contestId===contestId&&
    ok(contest.territoryRoot,H)&&ok(contest.rosterRevision,ID)&&count(now)&&count(contest.closesAtUtcMs)&&now<contest.closesAtUtcMs,
    'no-official-contest-basis');
  const value=await readVerifiedReviewMaterial({contestId,subject,scope:SCOPE,territoryRoot:contest.territoryRoot,rosterRevision:contest.rosterRevision});
  if(!value)return null;
  const p=parseMaterial({value,contestId,subject,expectedTerritoryRoot:contest.territoryRoot});
  need(value.rosterRevision===contest.rosterRevision,'wrong-roster-freeze');
  return {contest,now,...p};
 }
 async function list(contestId,uid){
  if(!await authorized(uid))return error(404,'NOT_FOUND');
  if(!ok(contestId,ID))return error(400,'INVALID_CONTEST');
  const data=await Promise.all(T.map(async subject=>{
   const one=await read(contestId,subject);
   if(!one)return {subject,state:'awaiting-material'};
   const latest=await getReview(subject,one.digest);
   return {subject,digest:one.digest,revision:latest?.revision??0,state:latest?.decision??'pending',summary:one.summary};
  }));
  if(!await authorized(uid))return error(404,'NOT_FOUND');
  return {ok:true,contestId,materials:data};
 }
 async function review(input,uid){
  if(!await authorized(uid))return error(404,'NOT_FOUND');
  if(!own(input,['contestId','subject','digest','expectedRevision','decision','requestId'])||!ok(input.contestId,ID)||
   !T.includes(input.subject)||!ok(input.digest,H)||!count(input.expectedRevision)||input.expectedRevision>=1000000||
   !['approve','return'].includes(input.decision)||!ok(input.requestId,/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i))return error(400,'INVALID_OWNER_REVIEW');
  const a=await read(input.contestId,input.subject);
  if(!a||a.digest!==input.digest)return error(409,'MATERIAL_CHANGED');
  const {subject,digest,decision,expectedRevision,requestId}=input;
  const replay=r=>r.subject===subject&&r.digest===digest&&r.decision===decision&&r.revision===expectedRevision+1
   ?{ok:true,decision,revision:r.revision,replayed:true}:error(409,'REQUEST_ID_MISMATCH');
  const old=await getReplay(requestId);if(old)return replay(old);
  const head=await getReview(subject,digest);
  if((head?.revision??0)!==expectedRevision||head?.decision===decision)return error(409,'OWNER_REVIEW_STALE');
  if(!await authorized(uid))return error(404,'NOT_FOUND');
  try{
   const row=await call(`INSERT INTO xile_federal_owner_review_v1(owner_uid,subject,subject_digest,revision,decision,request_id,decided_utc_ms)
    SELECT ?1,?2,?3,?4,?5,?6,server_ms FROM xile_world_now WHERE server_ms<?7 RETURNING decision,revision`,
    ownerUid,subject,digest,expectedRevision+1,decision,requestId,a.contest.closesAtUtcMs);
   return row?{ok:true,decision:row.decision,revision:row.revision,replayed:false}:error(409,'REVIEW_WINDOW_CLOSED');
  }catch(e){
   const r=await getReplay(requestId);if(r)return replay(r);
   if(/election_owner_review_stale/.test(String(e)))return error(409,'OWNER_REVIEW_STALE');
   throw e;
  }
 }
 async function assertApprovedRelease(contestId,releaseKind,digest){
  const subject=T.find(x=>KIND[x]===releaseKind);
  const a=await read(contestId,subject),owner=a&&await getReview(subject,a.digest);
  need(a?.digest===digest&&owner?.decision==='approve'&&count(owner.approvedAtUtcMs)&&owner.approvedAtUtcMs<=a.now,
   'exact-package-owner-approval-missing');
  return {revision:owner.revision,digest,subject,machineEvidenceDigest:a.machineEvidenceDigest};
 }
 return Object.freeze({list,review,assertApprovedRelease});
}
