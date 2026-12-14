// Internal service only. Use an authenticated site UID from the existing
// same-origin owner route; never accept identity from the request body.
const kinds=new Set(['parliamentary','presidential']);
const id=x=>typeof x==='string'&&/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u.test(x)&&x.normalize('NFC')===x;
const requestId=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const error=(status,code)=>({ok:false,status,code});
export function formalOwnerControls({db,ownerUid,readPlayerSession}){
 if(typeof db?.prepare!=='function'||typeof ownerUid!=='string'||!ownerUid||typeof readPlayerSession!=='function')throw Error('formal-owner-controls-unbound');
 const dbp=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const get=(sql,...args)=>dbp().prepare(sql).bind(...args).first();
 const heads="SELECT revision,action FROM xile_formal_contest_owner_action WHERE kind=? AND contest_id=? ORDER BY revision DESC LIMIT 1";
 const retry="SELECT kind,contest_id contestId,revision,action FROM xile_formal_contest_owner_action WHERE owner_uid=? AND request_id=?";
 const insert="INSERT INTO xile_formal_contest_owner_action(kind,contest_id,revision,action,owner_uid,request_id,decided_utc_ms) SELECT ?1,?2,?3,?4,?5,?6,server_ms FROM xile_world_now RETURNING revision,action";
 const authorize=async uid=>uid===ownerUid&&Boolean(await readPlayerSession(uid));
 async function change(input,uid){
  if(!await authorize(uid))return error(404,'NOT_FOUND');
  const {kind,contestId,expectedRevision,action,nonce}=input??{};
  if(!kinds.has(kind)||!id(contestId)||![0,1].includes(expectedRevision)||!['cancel','delete'].includes(action)||!requestId(nonce))
   return error(400,'INVALID_FORMAL_OWNER_ACTION');
  const replay=old=>old.kind===kind&&old.contestId===contestId&&old.action===action&&old.revision===expectedRevision+1
   ?{ok:true,action,revision:old.revision,replayed:true}:error(409,'REQUEST_ID_MISMATCH');
  const r=await get(retry,uid,nonce);if(r)return replay(r);
  const head=await get(heads,kind,contestId);
  if((head?.revision??0)!==expectedRevision||head?.action==='delete'||(head&&action==='cancel'))return error(409,'FORMAL_OWNER_ACTION_STALE');
  if(!await authorize(uid))return error(404,'NOT_FOUND');
  try{
   const row=await get(insert,kind,contestId,expectedRevision+1,action,uid,nonce);
   if(!row)return error(503,'FORMAL_OWNER_ACTION_UNAVAILABLE');
   return {ok:true,revision:row.revision,action:row.action,replayed:false};
  }catch(e){
   const prior=await get(retry,uid,nonce);if(prior)return replay(prior);
   if(String(e).includes('formal_owner_missing_contest'))return error(404,'CONTEST_NOT_FOUND');
   if(String(e).includes('formal_owner_action_stale'))return error(409,'FORMAL_OWNER_ACTION_STALE');
   throw e;
  }
 }
 async function list(kind,uid){
  if(!await authorize(uid))return error(404,'NOT_FOUND');
  if(!kinds.has(kind))return error(400,'INVALID_CONTEST');
  const candidates=kind==='parliamentary'
   ?"SELECT c.contest_id,c.tier FROM xile_chamber_contest c JOIN xile_chamber_ballot_seal s USING(contest_id) ORDER BY c.polls_open_ms DESC LIMIT 48"
   :"SELECT p.contest_id,'federal' AS tier FROM xile_presidential_ballot_pin p WHERE p.owner_uid=?2 ORDER BY p.opens_utc_ms DESC LIMIT 48";
  const sql="WITH candidates AS ("+candidates+") SELECT c.contest_id id,c.tier,COALESCE(a.revision,0) revision,a.action status FROM candidates c LEFT JOIN xile_formal_contest_owner_action a ON a.kind=?1 AND a.contest_id=c.contest_id AND a.revision=(SELECT MAX(h.revision) FROM xile_formal_contest_owner_action h WHERE h.kind=?1 AND h.contest_id=c.contest_id) ORDER BY COALESCE(a.revision,0),c.contest_id";
  const bind=kind==='presidential'?[kind,uid]:[kind];
  const r=await dbp().prepare(sql).bind(...bind).all();
  if(r?.success!==true||!Array.isArray(r.results))return error(503,'FORMAL_OWNER_LIST_UNAVAILABLE');
  if(!await authorize(uid))return error(404,'NOT_FOUND');
  return {ok:true,kind,contests:r.results};
 }
 return Object.freeze({change,list,status:(kind,contestId)=>get(heads,kind,contestId)});
}
