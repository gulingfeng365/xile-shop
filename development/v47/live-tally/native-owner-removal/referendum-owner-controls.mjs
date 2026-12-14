export const OWNER_REF_CONTROL_MODE='append-only-native-v1';
const PATH='/api/elections/referendum', UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[0-9a-f]{12}$/, CID=/^c38-ref-[0-9a-f-]{36}$/;
const ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const te=new TextEncoder(), now="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
const goodText=(s,max)=>typeof s==='string'&&s.trim().length>=1&&s.trim().length<=max&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(s);
const goodDate=s=>typeof s==='string'&&ISO.test(s)&&Number.isFinite(Date.parse(s))&&Date.parse(s)>0&&new Date(s).toISOString()===s;
const cid=s=>typeof s==='string'&&CID.test(s)&&UUID.test(s.slice(8));
const uuid=s=>typeof s==='string'&&UUID.test(s);
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(error,status)=>reply({ok:false,error},status);
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const formCols='owner_uid,draft_id,revision,request_id,content_digest,title,options_json,opens_at,closes_at,roster_id';
export function parseUnsignedDraft(x,defaultRoster){
 if(!exact(x,['action','draftId','expectedRevision','requestId','title','options','opensAt','closesAt','rosterId'])||x.action!=='save-draft'||
  !uuid(x.draftId)||!uuid(x.requestId)||!Number.isInteger(x.expectedRevision)||x.expectedRevision<0||x.expectedRevision>=1000000||
  !goodText(x.title,150)||!Array.isArray(x.options)||x.options.length<2||x.options.length>20||!x.options.every(s=>goodText(s,100))||
  !goodDate(x.opensAt)||!goodDate(x.closesAt)||x.opensAt>=x.closesAt||typeof x.rosterId!=='string')return null;
 const title=x.title.trim().normalize('NFC'), options=x.options.map(s=>s.trim().normalize('NFC')), rosterId=x.rosterId||defaultRoster;
 if(new Set(options).size!==options.length||!cid(rosterId))return null;
 return {draftId:x.draftId,requestId:x.requestId,revision:x.expectedRevision+1,title,options,opensAt:x.opensAt,closesAt:x.closesAt,rosterId};
}
const draftData=x=>({id:x.draft_id,revision:x.revision,title:x.title,options:JSON.parse(x.options_json),opensAt:x.opens_at,closesAt:x.closes_at,rosterId:x.roster_id});
const signedFrom=`FROM civic_elections e JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_station_v3_online_release m ON m.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=m.plan_digest
 JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id AND x.plan_digest=s.plan_digest AND x.issue_policy_digest=m.issue_digest
 JOIN xile_new_referendum v ON v.id=e.id`;
async function authenticateOwner(req,env){
 const cookie=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cookie.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cookie[0])||!env.OWNER_UID)return false;
 const token=await hash(cookie[0].slice('__Host-xile_session='.length));
 const confirmed=await primary(env.ACCOUNTS).prepare("SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.id=?").bind(token,env.OWNER_UID).first();
 return confirmed?.id===env.OWNER_UID&&equal(req.headers.get('X-Xile-Civic-Session'),await hash(JSON.stringify(['civic-session-v1',env.OWNER_UID,token])));
}
async function readBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return null;
 const stream=req.body?.getReader();
 if(!stream)return null;
 let len=0, data='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){const x=await stream.read();if(x.done)break;len+=x.value.length;if(len>8192){await stream.cancel();return null;}data+=dec.decode(x.value,{stream:true});}
  return JSON.parse(data+dec.decode());
 }catch{return null;}
}
export async function referendumOwnerControlRequest(req,env,{origin,defaultRoster}={}){
 const u=new URL(req.url);
 if(env.REFERENDUM_OWNER_CONTROLS!==OWNER_REF_CONTROL_MODE||u.origin!==origin||u.pathname!==PATH||u.search||
   req.headers.get('X-Xile-Owner-Controls')!=='v1')return fail('操作入口未启用。',404);
 if(!['GET','POST'].includes(req.method))return fail('不支持该操作。',405);
 if(['same-site','cross-site'].includes(req.headers.get('Sec-Fetch-Site'))||req.method==='POST'&&req.headers.get('Origin')!==origin)return fail('请求来源无效。',403);
 try{
  if(!await authenticateOwner(req,env))return fail('只有站长能进行该操作，请登录后刷新。',403);
  const owner=env.OWNER_UID,db=primary(env.ELECTIONS),q=(sql,...v)=>db.prepare(sql).bind(...v);
  if(req.method==='GET'){
   const [drafts,rows,legacy]=await Promise.all([
    q(`SELECT ${formCols} FROM xile_c38_v3_owner_unsigned_draft d WHERE d.owner_uid=?
     AND NOT EXISTS(SELECT 1 FROM xile_owner_referendum_draft_deletion_v1 z WHERE z.owner_uid=d.owner_uid AND z.draft_id=d.draft_id)
     AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_unsigned_draft n WHERE n.owner_uid=d.owner_uid AND n.draft_id=d.draft_id AND n.revision>d.revision)
     ORDER BY edited_utc_ms DESC LIMIT 30`,owner).all(),
    q(`SELECT e.id,e.title,e.opens_at opensAt,e.closes_at closesAt,
      EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle a WHERE a.election_id=e.id AND a.action='cancel') cancelled,
      EXISTS(SELECT 1 FROM xile_c38_v3_owner_lifecycle a WHERE a.election_id=e.id AND a.action='archive') archived,
      EXISTS(SELECT 1 FROM xile_c38_v3_owner_deletion a WHERE a.election_id=e.id) deleted,
      e.closes_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') ended,
      v.closed_by_ms IS NULL AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
     AND NOT EXISTS(SELECT 1 FROM xile_ref_certificate c WHERE c.election_id=e.id) notStopped
    ${signedFrom} WHERE e.kind='referendum' ORDER BY e.opens_at DESC LIMIT 40`).all(),
    q(`SELECT e.id,e.title,e.opens_at opensAt,e.closes_at closesAt,
     EXISTS(SELECT 1 FROM xile_legacy_ref_owner_deletion_v1 z WHERE z.election_id=e.id) deleted
     FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id WHERE e.kind='referendum'
     AND NOT EXISTS(SELECT 1 FROM xile_ref_station_v3_online_release m WHERE m.election_id=e.id)
     ORDER BY e.opens_at DESC LIMIT 48`).all()
   ]);
   if(!drafts?.success||!rows?.success||!legacy?.success)return fail('暂时无法核实管理员记录。',503);
   return reply({ok:true,drafts:drafts.results.map(draftData),contests:[...rows.results.map(x=>({
    id:x.id,title:x.title,opensAt:x.opensAt,closesAt:x.closesAt,cancelled:x.cancelled===1,archived:x.archived===1,deleted:x.deleted===1,canDelete:x.deleted===0,
    canCancel:x.deleted===0&&x.ended===0&&x.notStopped===1&&x.cancelled===0,
    canArchive:x.deleted===0&&x.archived===0&&(x.ended===1||x.cancelled===1)})),...legacy.results.map(x=>({id:x.id,title:x.title,opensAt:x.opensAt,closesAt:x.closesAt,legacy:true,deleted:x.deleted===1,canDelete:x.deleted===0}))]});
  }
  const input=await readBody(req);
  if(input?.action==='delete-draft'){
   if(!exact(input,['action','draftId','expectedRevision','requestId'])||!uuid(input.draftId)||!uuid(input.requestId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<1)return fail('草案删除请求无效。',400);
   const get=()=>q('SELECT draft_id,revision FROM xile_owner_referendum_draft_deletion_v1 WHERE owner_uid=? AND request_id=?',owner,input.requestId).first();
   const exists=await get();
   const replySaved=(x,replayed)=>x.draft_id===input.draftId&&x.revision===input.expectedRevision?reply({ok:true,action:'delete-draft',replayed},replayed?200:201):fail('请求编号已被其他草案使用。',409);
   if(exists)return replySaved(exists,true);
   try{
    const row=await q(`INSERT INTO xile_owner_referendum_draft_deletion_v1(owner_uid,draft_id,revision,request_id,acted_utc_ms)
     VALUES(?,?,?,?,${now}) RETURNING draft_id,revision`,owner,input.draftId,input.expectedRevision,input.requestId).first();
    if(row)return replySaved(row,false);
   }catch(e){const row=await get();if(row)return replySaved(row,true);if(/referendum_draft_deletion_not_applicable|UNIQUE constraint/i.test(String(e)))return fail('草案已经删除或版本已更新，请刷新。',409);throw e;}
   return fail('没有确认删除草案。',503);
  }
  if(input?.action==='delete-submission'){
   if(!exact(input,['action','electionId','requestId'])||!cid(input.electionId)||!uuid(input.requestId))return fail('草案删除请求无效。',400);
   const read=()=>q('SELECT election_id FROM xile_ref_unpublished_submission_deletion_v1 WHERE owner_uid=? AND request_id=?',owner,input.requestId).first();
   const report=(x,replayed)=>x.election_id===input.electionId?reply({ok:true,action:'delete-submission',replayed},replayed?200:201):fail('请求编号已用于其他场次。',409);
   const exist=await read();if(exist)return report(exist,true);
   try{
    const saved=await q(`INSERT INTO xile_ref_unpublished_submission_deletion_v1(election_id,owner_uid,request_id,acted_utc_ms)
     SELECT e.id,?,?,${now} FROM civic_elections e JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id WHERE e.id=? RETURNING election_id`,owner,input.requestId,input.electionId).first();
    if(saved)return report(saved,false);
   }catch(e){const saved=await read();if(saved)return report(saved,true);if(/unpublished_submission_deletion_not_applicable|UNIQUE constraint/i.test(String(e)))return fail('本场已发布或已删除，请刷新。',409);throw e;}
   return fail('找不到未发布的草案。',404);
  }
  if(input?.action==='delete-legacy'){
   if(!exact(input,['action','electionId','requestId'])||typeof input.electionId!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(input.electionId)||!uuid(input.requestId))return fail('旧版公投删除请求无效。',400);
   const get=()=>q('SELECT election_id FROM xile_legacy_ref_owner_deletion_v1 WHERE owner_uid=? AND request_id=?',owner,input.requestId).first();
   const replySaved=(x,replayed)=>x.election_id===input.electionId?reply({ok:true,action:'delete-legacy',replayed},replayed?200:201):fail('请求编号已被其他场次使用。',409);
   const exists=await get();if(exists)return replySaved(exists,true);
   try{
    const row=await q(`INSERT INTO xile_legacy_ref_owner_deletion_v1(election_id,owner_uid,request_id,acted_utc_ms)
     SELECT e.id,?,?,${now} FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id WHERE e.kind='referendum' AND e.id=? RETURNING election_id`,owner,input.requestId,input.electionId).first();
    if(row)return replySaved(row,false);
   }catch(e){const row=await get();if(row)return replySaved(row,true);if(/legacy_referendum_deletion_not_applicable|UNIQUE constraint/i.test(String(e)))return fail('公投已删除，或不属于旧版公投。',409);throw e;}
   return fail('找不到已公告的旧版公投。',404);
  }
  if(input?.action==='save-draft'){
   const draft=parseUnsignedDraft(input,defaultRoster);if(!draft)return fail('请核对议题、选项、名册与起止时间。',400);
   const content=await hash(JSON.stringify([draft.draftId,draft.revision,draft.title,draft.options,draft.opensAt,draft.closesAt,draft.rosterId]));
   const replay=()=>q('SELECT * FROM xile_c38_v3_owner_unsigned_draft WHERE owner_uid=? AND request_id=?',owner,draft.requestId).first();
   const answer=x=>x.content_digest===content?reply({ok:true,draft:draftData(x),replayed:true}):fail('提交编号已用于不同草案。',409);
   const prior=await replay();if(prior)return answer(prior);
   try{
    const saved=await q(`INSERT INTO xile_c38_v3_owner_unsigned_draft(${formCols},edited_utc_ms)
     VALUES(?,?,?,?,?,?,?,?,?,?,${now}) RETURNING *`,owner,draft.draftId,draft.revision,draft.requestId,content,draft.title,
      JSON.stringify(draft.options),draft.opensAt,draft.closesAt,draft.rosterId).first();
    if(saved)return reply({ok:true,draft:draftData(saved),replayed:false},201);
   }catch(e){const saved=await replay();if(saved)return answer(saved);
    if(/unsigned_draft_revision_conflict/i.test(String(e)))return fail('草案已被另一处修改，请重新载入。',409);
    if(/unsigned_draft_roster_unavailable/i.test(String(e)))return fail('所选名册已失效或不可重用。',409);
    throw e;
   }
   return fail('尚未确认草案保存。',503);
  }
  if(!exact(input,['action','electionId','requestId'])||!['cancel','archive','delete'].includes(input.action)||!cid(input.electionId)||!uuid(input.requestId))
   return fail('不支持该操作。',400);
  if(input.action==='delete'){
   const request=()=>q('SELECT election_id FROM xile_c38_v3_owner_deletion WHERE owner_uid=? AND request_id=?',owner,input.requestId).first();
   const answer=x=>x.election_id===input.electionId?reply({ok:true,action:'delete',electionId:x.election_id,replayed:true}):fail('提交编号已用于其他操作。',409);
   const prior=await request();if(prior)return answer(prior);
   try{
    const saved=await q(`INSERT INTO xile_c38_v3_owner_deletion(election_id,owner_uid,request_id,signed_plan_digest,acted_utc_ms)
     SELECT e.id,?,?,s.plan_digest,${now} ${signedFrom} WHERE e.id=? AND e.kind='referendum' RETURNING election_id`,owner,input.requestId,input.electionId).first();
    if(saved)return reply({ok:true,action:'delete',electionId:saved.election_id,replayed:false},201);
   }catch(e){const a=await request();if(a)return answer(a);
     if(/UNIQUE constraint|referendum_deletion_not_applicable/i.test(String(e)))return fail('该公投已删除或不符合操作条件。',409);throw e;}
   return fail('找不到符合条件的新版场次。',404);
  }
  const request=()=>q('SELECT election_id,action FROM xile_c38_v3_owner_lifecycle WHERE owner_uid=? AND request_id=?',owner,input.requestId).first();
  const answer=x=>x.election_id===input.electionId&&x.action===input.action?reply({ok:true,action:x.action,electionId:x.election_id,replayed:true}):fail('提交编号已用于其他操作。',409);
  const prior=await request();if(prior)return answer(prior);
  try{
   const saved=await q(`INSERT INTO xile_c38_v3_owner_lifecycle(election_id,action,owner_uid,request_id,signed_plan_digest,acted_utc_ms)
    SELECT e.id,?,?,?,s.plan_digest,${now} ${signedFrom} WHERE e.id=?
    RETURNING election_id,action`,input.action,owner,input.requestId,input.electionId).first();
   if(saved)return reply({ok:true,action:saved.action,electionId:saved.election_id,replayed:false},201);
  }catch(e){const saved=await request();if(saved)return answer(saved);
   if(/referendum_owner_action_not_applicable|referendum_lifecycle_immutable|certified referendum cannot be revoked/i.test(String(e)))
    return fail('该场次不再满足此操作的条件。任何已登记选票未被修改。',409);
   throw e;
  }
  return fail('找不到符合条件的新版场次。',404);
 }catch{return fail('操作未能确认，请先核对最新记录。',503);}
}


