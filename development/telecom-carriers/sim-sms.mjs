export function createSimSmsHandler({actor,json,origin}){
 return async function simSms(request,{ACCOUNTS:db}){
  if(!['GET','POST'].includes(request.method))return json({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, POST'});
  if(request.method==='POST'&&request.headers.get('origin')!==origin)return json({error:'ORIGIN_DENIED'},403);
  try{
   const now=new Date().toISOString(), user=await actor(request,db,now);
   if(!user)return json({error:'AUTH_REQUIRED'},401);
   const policy=await db.prepare('SELECT enabled,sms_centi FROM xile_telecom_sim_sms_policy WHERE singleton=1').first();
   if(!policy)throw Error('sim SMS policy missing');
   if(request.method==='GET'){
    const rows=await db.prepare(`SELECT m.id,m.body,m.created_at,m.agreed_centi,m.sender_sim_id,m.recipient_sim_id,
        src.phone_number AS sender_number,dst.phone_number AS recipient_number,m.sender_user_id=?
        AS outbound FROM xile_telecom_sim_sms m
        JOIN xile_telecom_sim_registry src ON src.sim_id=m.sender_sim_id
        JOIN xile_telecom_sim_registry dst ON dst.sim_id=m.recipient_sim_id
        WHERE m.sender_user_id=? OR m.recipient_user_id=? ORDER BY m.created_at DESC,m.id DESC LIMIT 40`)
        .bind(user.user_id,user.user_id,user.user_id).all();
    return json({enabled:policy.enabled===1,smsCenti:policy.sms_centi,messages:rows.results.map(x=>({
      id:x.id,at:x.created_at,text:x.body,direction:x.outbound===1?'sent':'received',
      mySimId:x.outbound===1?x.sender_sim_id:x.recipient_sim_id,peerNumber:x.outbound===1?x.recipient_number:x.sender_number,
      chargeCenti:x.outbound===1?x.agreed_centi:0
    }))});
   }
   if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'INVALID_REQUEST'},400);
   const raw=await request.text();
   if(raw.length>5000)return json({error:'INVALID_REQUEST'},400);
   let v;try{v=JSON.parse(raw);}catch{return json({error:'INVALID_REQUEST'},400);}
   if(!v||Object.keys(v).length!==5||typeof v.simId!=='string'||!/^SIM-[0-9a-f]{32}$/.test(v.simId)||
     typeof v.to!=='string'||!/^G-(?:[FHX]-)?[0-9]{6,16}$/.test(v.to)||
     typeof v.requestId!=='string'||!/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/.test(v.requestId)||
     typeof v.text!=='string'||![...v.text.trim()].length||[...v.text.trim()].length>600||
     !Number.isSafeInteger(v.expectedSmsCenti))return json({error:'INVALID_REQUEST'},400);
   const text=v.text.trim();
   const readReceipt=()=>db.prepare(`SELECT m.id,m.sender_sim_id,m.body,t.phone_number AS to_number
    FROM xile_telecom_sim_sms m JOIN xile_telecom_sim_registry t ON t.sim_id=m.recipient_sim_id
    WHERE m.sender_user_id=? AND m.request_id=?`).bind(user.user_id,v.requestId).first();
   const respond=receipt=>receipt.sender_sim_id===v.simId&&receipt.to_number===v.to&&receipt.body===text?
    json({ok:true,receiptId:receipt.id}):json({error:'REQUEST_CONFLICT'},409);
   const prior=await readReceipt();if(prior)return respond(prior);
   if(!policy.enabled)return json({error:'SIM_SMS_UNAVAILABLE'},409);
   if(v.expectedSmsCenti!==policy.sms_centi)return json({error:'SMS_RATE_CONFIRMATION_REQUIRED',smsCenti:policy.sms_centi},409);
   const since=new Date(Date.parse(now)-60000).toISOString();
   try{
    await db.prepare(`INSERT INTO xile_telecom_sim_sms(id,request_id,sender_user_id,sender_sim_id,recipient_user_id,recipient_sim_id,body,agreed_centi,created_at)
       SELECT ?1,?2,src.user_id,src.sim_id,dst.user_id,dst.sim_id,?3,?4,?5
       FROM xile_telecom_sim_status src JOIN xile_telecom_sim_status dst ON dst.phone_number=?6
       JOIN sessions ses ON ses.user_id=src.user_id AND ses.token_hash=?7 AND ses.expires_at>?5
       WHERE src.sim_id=?8 AND src.user_id=?9 AND src.active=1 AND dst.active=1 AND src.user_id<>dst.user_id
       AND (SELECT COUNT(*) FROM xile_telecom_sim_sms m WHERE m.sender_user_id=src.user_id AND m.created_at>=?10)<10
       ON CONFLICT(sender_user_id,request_id) DO NOTHING`).bind(crypto.randomUUID(),v.requestId,text,v.expectedSmsCenti,now,v.to,
            user.tokenHash,v.simId,user.user_id,since).run();
   }catch(e){
    if(String(e).includes('telecom_prepaid_insufficient'))return json({error:'PREPAID_INSUFFICIENT'},409);
    if(String(e).includes('telecom_sim_sms_unavailable'))return json({error:'SIM_SMS_UNAVAILABLE'},409);
    if(String(e).includes('telecom_sim_sms_consent')){
      const latest=await db.prepare('SELECT sms_centi FROM xile_telecom_sim_sms_policy WHERE singleton=1').first();
      return json({error:'SMS_RATE_CONFIRMATION_REQUIRED',smsCenti:latest?.sms_centi},409);
    }
    throw e;
   }
   const receipt=await readReceipt();
   return receipt?respond(receipt):json({error:'SIM_DELIVERY_UNAVAILABLE'},409);
  }catch{return json({error:'SIM_SMS_UNAVAILABLE'},503);}
 };
}
