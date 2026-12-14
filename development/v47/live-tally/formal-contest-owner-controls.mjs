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
 return Object.freeze({change,status:(kind,contestId)=>get(heads,kind,contestId)});
}
