export function createBillingHandler({actor,json,origin}){
 return async function billing(request,{ACCOUNTS:db}){
  if(!['GET','POST'].includes(request.method))return json({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, POST'});
  if(request.method==='POST'&&request.headers.get('origin')!==origin)return json({error:'ORIGIN_DENIED'},403);
  try{
   const now=new Date().toISOString(), user=await actor(request,db,now);
   if(!user)return json({error:'AUTH_REQUIRED'},401);
   if(request.method==='POST'){
    if(!user.sim_at)return json({error:'SIM_REQUIRED'},409);
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'INVALID_REQUEST'},400);
    const raw=await request.text();
    if(raw.length>250)return json({error:'INVALID_REQUEST'},400);
    let v;try{v=JSON.parse(raw);}catch{return json({error:'INVALID_REQUEST'},400);}
    if(!v||Object.keys(v).length!==2||!Number.isInteger(v.coins)||v.coins<1||v.coins>10000||
      typeof v.requestId!=='string'||!/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/.test(v.requestId))
      return json({error:'INVALID_REQUEST'},400);
    try{
     await db.prepare(`INSERT INTO xile_telecom_topup(id,user_id,request_id,coins,created_at)
       SELECT ?1,user_id,?3,?4,?5 FROM sessions WHERE user_id=?2 AND expires_at>?5 AND token_hash=?6
       ON CONFLICT(user_id,request_id) DO NOTHING`)
       .bind(crypto.randomUUID(),user.user_id,v.requestId,v.coins,now,user.tokenHash).run();
    }catch(e){
     if(String(e).includes('telecom_wallet_insufficient'))return json({error:'WALLET_INSUFFICIENT'},409);
     if(String(e).includes('telecom_sim_required'))return json({error:'SIM_REQUIRED'},409);
     throw e;
    }
    const receipt=await db.prepare('SELECT coins FROM xile_telecom_topup WHERE user_id=? AND request_id=?').bind(user.user_id,v.requestId).first();
    if(!receipt)return json({error:'AUTH_REQUIRED'},401);
    if(receipt.coins!==v.coins)return json({error:'REQUEST_CONFLICT'},409);
   }
   const data=await db.prepare(`SELECT p.sms_enabled,p.sms_centi,COALESCE(b.balance_centi,0) AS balance
     FROM xile_telecom_billing_policy p LEFT JOIN xile_telecom_prepaid b ON b.user_id=? WHERE p.singleton=1`).bind(user.user_id).first();
   if(!data)throw Error('billing policy missing');
   const usage=await db.prepare('SELECT kind,charge_centi,created_at FROM xile_telecom_usage WHERE user_id=? ORDER BY created_at DESC, source_id DESC LIMIT 20').bind(user.user_id).all();
   return json({balanceCenti:data.balance,hasSim:!!user.sim_at,policy:{smsActive:data.sms_enabled===1,smsCenti:data.sms_centi,callsActive:false,callsCentiPerStartedMinute:null,npcActive:false},usage:usage.results});
  }catch{return json({error:'BILLING_UNAVAILABLE'},503);}
 };
}
