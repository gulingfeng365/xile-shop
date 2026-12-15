import {evaluateNpcSms} from './npc-message-model.mjs';
export function createNpcSmsHandler({actor,json,origin}){
 return async function npcSms(request,{ACCOUNTS:db}){
  if(!['GET','POST'].includes(request.method))return json({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, POST'});
  if(request.method==='POST'&&request.headers.get('origin')!==origin)return json({error:'ORIGIN_DENIED'},403);
  try{
   const at=Date.now(),now=new Date(at).toISOString(),user=await actor(request,db,now);
   if(!user)return json({error:'AUTH_REQUIRED'},401);
   const policy=await db.prepare('SELECT enabled,sms_centi FROM xile_telecom_npc_billing_policy WHERE singleton=1').first();
   if(!policy)throw Error('NPC policy unavailable');
   if(request.method==='GET'){
    const rows=await db.prepare(`SELECT id,sim_id,npc_uid,body,reply,agreed_centi,created_at FROM xile_telecom_npc_sms
     WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 40`).bind(user.user_id).all();
    return json({enabled:policy.enabled===1,smsCenti:policy.sms_centi,npcCallsBillable:false,history:rows.results});
   }
   if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'INVALID_REQUEST'},400);
   const raw=await request.text();
   if(raw.length>5000)return json({error:'INVALID_REQUEST'},400);
   let v;try{v=JSON.parse(raw);}catch{return json({error:'INVALID_REQUEST'},400);}
   if(!v||Object.keys(v).length!==5||typeof v.simId!=='string'||!/^SIM-[0-9a-f]{32}$/.test(v.simId)||
     typeof v.npcUid!=='string'||!/^NPC-[0-9]{3,6}$/.test(v.npcUid)||typeof v.text!=='string'||!v.text.trim()||[...v.text.trim()].length>600||
     typeof v.requestId!=='string'||!/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/.test(v.requestId)||
     !Number.isSafeInteger(v.expectedSmsCenti))return json({error:'INVALID_REQUEST'},400);
   const text=v.text.trim(),identity=user.user_id;
   const receipt=()=>db.prepare('SELECT id,sim_id,npc_uid,body,reply,agreed_centi FROM xile_telecom_npc_sms WHERE user_id=? AND request_id=?').bind(identity,v.requestId).first();
   const reply=r=>r.sim_id===v.simId&&r.npc_uid===v.npcUid&&r.body===text?
    json({ok:true,id:r.id,reply:r.reply,chargeCenti:r.agreed_centi}):json({error:'REQUEST_CONFLICT'},409);
   const earlier=await receipt();if(earlier)return reply(earlier);
   if(!policy.enabled)return json({error:'NPC_SMS_DISABLED'},409);
   if(v.expectedSmsCenti!==policy.sms_centi)return json({error:'SMS_RATE_CONFIRMATION_REQUIRED',smsCenti:policy.sms_centi},409);
   const b=await db.prepare('SELECT revision,bond_json FROM xile_telecom_npc_bond WHERE user_id=? AND npc_uid=?').bind(identity,v.npcUid).first();
   const result=evaluateNpcSms(v.npcUid,b?JSON.parse(b.bond_json):null,text,at);
   if(!result)return json({error:'NPC_NOT_IN_DIRECTORY'},404);
   try{
    await db.prepare(`INSERT INTO xile_telecom_npc_sms(id,request_id,user_id,sim_id,npc_uid,body,reply,prior_revision,bond_json,agreed_centi,created_at)
     SELECT ?1,?2,user_id,?3,?4,?5,?6,?7,?8,?9,?10 FROM sessions
     WHERE user_id=?11 AND expires_at>?10 AND token_hash=?12
     AND (SELECT COUNT(*) FROM xile_telecom_npc_sms WHERE user_id=?11 AND created_at>=?13)<10
     ON CONFLICT(user_id,request_id) DO NOTHING`).bind(crypto.randomUUID(),v.requestId,v.simId,v.npcUid,text,result.reply,b?.revision??0,
     JSON.stringify(result.bond),v.expectedSmsCenti,now,identity,user.tokenHash,new Date(at-60000).toISOString()).run();
   }catch(e){
    const label=String(e);
    if(label.includes('telecom_prepaid_insufficient'))return json({error:'PREPAID_INSUFFICIENT'},409);
    if(label.includes('telecom_npc_sim_unavailable'))return json({error:'SIM_FUNDING_UNAVAILABLE'},409);
    if(label.includes('telecom_npc_bond_conflict'))return json({error:'NPC_STATE_CHANGED'},409);
    if(label.includes('telecom_npc_rate_stale'))return json({error:'SMS_RATE_CONFIRMATION_REQUIRED'},409);
    throw e;
   }
   const saved=await receipt();return saved?reply(saved):json({error:'NPC_SMS_DELIVERY_UNAVAILABLE'},409);
  }catch{return json({error:'NPC_SMS_UNAVAILABLE'},503);}
 };
}
