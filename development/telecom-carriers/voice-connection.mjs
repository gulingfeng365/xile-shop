export function createVoiceConnectionHandler({actor,json,origin}){
 return async function voiceConnection(request,{ACCOUNTS:db}){
  if(request.method!=='POST')return json({error:'METHOD_NOT_ALLOWED'},405,{allow:'POST'});
  if(request.headers.get('origin')!==origin)return json({error:'ORIGIN_DENIED'},403);
  try{
   if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'INVALID_REQUEST'},400);
   const at=Date.now(), now=new Date(at).toISOString(), user=await actor(request,db,now);
   if(!user)return json({error:'AUTH_REQUIRED'},401);
   const raw=await request.text();
   if(raw.length>150)return json({error:'INVALID_REQUEST'},400);
   let v;try{v=JSON.parse(raw);}catch{return json({error:'INVALID_REQUEST'},400);}
   if(!v||Object.keys(v).length!==2||!Number.isSafeInteger(v.expectedVoiceCenti)||v.expectedVoiceCenti<1||v.expectedVoiceCenti>10000||typeof v.callId!=='string'||!/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/.test(v.callId))return json({error:'INVALID_REQUEST'},400);
   const policy=await db.prepare('SELECT enabled,centi_per_minute FROM xile_telecom_voice_policy WHERE singleton=1').first();
   if(!policy)throw Error('voice policy missing');
   if(!policy.enabled)return json({ok:true,billingActive:false});
   if(policy.centi_per_minute!==v.expectedVoiceCenti)return json({error:'VOICE_RATE_CONFIRMATION_REQUIRED',callsCentiPerStartedMinute:policy.centi_per_minute},409);
   try{
    await db.prepare(`INSERT INTO xile_telecom_voice_pulse(call_id,user_id,observed_ms,observed_utc)
       SELECT ?1,user_id,?4,?3 FROM sessions WHERE user_id=?2 AND expires_at>?3 AND token_hash=?5
       AND EXISTS(SELECT 1 FROM xile_telecom_voice_policy WHERE singleton=1 AND enabled=1 AND centi_per_minute=?6)`).bind(v.callId,user.user_id,now,at,user.tokenHash,v.expectedVoiceCenti).run();
   }catch(e){
    if(String(e).includes('telecom_voice_not_connected'))return json({error:'CALL_NOT_CONNECTED'},409);
    if(String(e).includes('telecom_prepaid_insufficient'))return json({error:'PREPAID_INSUFFICIENT'},409);
    if(String(e).includes('telecom_voice_billing_inactive'))return json({ok:true,billingActive:false});
    throw e;
   }
   return json({ok:true,billingActive:true});
  }catch{return json({error:'VOICE_BILLING_UNAVAILABLE'},503);}
 };
}
