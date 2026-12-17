export function createSimBillingHandler({actor,json,origin}){
 return async function simBilling(request,{ACCOUNTS:db}){
   if(!['GET','POST'].includes(request.method))return json({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, POST'});
   if(request.method==='POST'&&request.headers.get('origin')!==origin)return json({error:'ORIGIN_DENIED'},403);
   try{
    const now=new Date().toISOString(), user=await actor(request,db,now);
    if(!user)return json({error:'AUTH_REQUIRED'},401);
    if(request.method==='POST'){
      if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'INVALID_REQUEST'},400);
      const raw=await request.text();
      if(raw.length>300)return json({error:'INVALID_REQUEST'},400);
      let v;try{v=JSON.parse(raw);}catch{return json({error:'INVALID_REQUEST'},400);}
      if(!v||Object.keys(v).length!==3||typeof v.simId!=='string'||!/^SIM-[0-9a-f]{32}$/.test(v.simId)||
         !Number.isInteger(v.coins)||v.coins<1||v.coins>10000||typeof v.requestId!=='string'||
         !/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/.test(v.requestId))return json({error:'INVALID_REQUEST'},400);
      try{
       await db.prepare(`INSERT INTO xile_telecom_sim_topup(id,sim_id,user_id,request_id,coins,created_at)
          SELECT ?1,?4,user_id,?5,?6,?3 FROM sessions WHERE user_id=?2 AND expires_at>?3 AND token_hash=?7
          ON CONFLICT(user_id,request_id) DO NOTHING`).bind(crypto.randomUUID(),user.user_id,now,v.simId,v.requestId,v.coins,user.tokenHash).run();
      }catch(e){
       if(String(e).includes('telecom_sim_funding_unavailable'))return json({error:'SIM_FUNDING_UNAVAILABLE'},409);
       if(String(e).includes('telecom_wallet_insufficient'))return json({error:'WALLET_INSUFFICIENT'},409);
       throw e;
      }
      const receipt=await db.prepare('SELECT coins,sim_id FROM xile_telecom_sim_topup WHERE user_id=? AND request_id=?').bind(user.user_id,v.requestId).first();
      if(!receipt)return json({error:'AUTH_REQUIRED'},401);
      if(receipt.coins!==v.coins||receipt.sim_id!==v.simId)return json({error:'REQUEST_CONFLICT'},409);
    }
    const rows=await db.prepare(`SELECT s.sim_id,s.carrier_id,s.phone_number,s.active,s.legacy_routing,
       CASE WHEN s.legacy_routing=1 THEN COALESCE(o.balance_centi,0) ELSE COALESCE(b.balance_centi,0) END AS balance,
       CASE WHEN s.active=1 AND s.legacy_routing=0 THEN COALESCE(f.enabled,0) ELSE 0 END AS secondary_funding
       FROM xile_telecom_sim_status s
       LEFT JOIN xile_telecom_prepaid o ON o.user_id=s.user_id AND s.legacy_routing=1
       LEFT JOIN xile_telecom_sim_prepaid b ON b.sim_id=s.sim_id AND s.legacy_routing=0
       LEFT JOIN xile_telecom_sim_funding_policy f ON f.carrier_id=s.carrier_id
       WHERE s.user_id=? ORDER BY s.legacy_routing DESC,s.carrier_id`).bind(user.user_id).all();
    return json({accounts:rows.results.map(r=>({simId:r.sim_id,carrierId:r.carrier_id,phoneNumber:r.phone_number,
      active:r.active===1,legacy:r.legacy_routing===1,balanceCenti:r.balance,
      funding:r.legacy_routing===1?(r.active===1?'legacy':'disabled'):(r.secondary_funding===1?'secondary':'disabled')}))});
   }catch{return json({error:'SIM_BILLING_UNAVAILABLE'},503);}
 };
}
