import {createBillingHandler} from './billing.mjs';
const ORIGIN='https://xn--fjqs1p.shop';
const OPTIONS=Object.freeze([{id:'federal',name:'联邦通信'},{id:'huacheng',name:'花城电信'},{id:'xielian',name:'谢怜电信'}]);
const ids=new Set(OPTIONS.map(x=>x.id));
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin'};
const json=(v,status=200,extra={})=>new Response(JSON.stringify(v),{status,headers:{...headers,...extra}});
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const marker='__Host-xile_session=';
export async function actor(request, db, now){
 const values=(request.headers.get('cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(marker));
 if(values.length!==1)return null;
 const token=values[0].slice(marker.length);
 if(!/^[A-Za-z0-9_-]{24,256}$/.test(token))return null;
 const hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
 const row=await db.prepare('SELECT s.user_id, t.sim_at FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN telecom_profiles t ON t.user_id=s.user_id WHERE s.token_hash=?1 AND s.expires_at>?2').bind(hash,now).first();
 return row?{...row,tokenHash:hash}:null;
}
const upsert=`INSERT INTO xile_telecom_carrier_choice(user_id,carrier_id,selected_at)
 SELECT s.user_id,?1,?2 FROM sessions s
 WHERE s.user_id=?3 AND s.token_hash=?4 AND s.expires_at>?2
 ON CONFLICT(user_id) DO UPDATE SET carrier_id=excluded.carrier_id,selected_at=excluded.selected_at
 WHERE xile_telecom_carrier_choice.carrier_id<>excluded.carrier_id`;
const billing=createBillingHandler({actor,json,origin:ORIGIN});
export default { async fetch(request,env){
 const url=new URL(request.url);
 if(url.origin!==ORIGIN)return json({error:'NOT_FOUND'},404);
 if(url.pathname==='/api/telecom/billing')return billing(request,env);
 if(url.pathname!=='/api/telecom/carriers')return json({error:'NOT_FOUND'},404);
 if(!['GET','POST'].includes(request.method))return json({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, POST'});
 if(request.method==='POST'&&request.headers.get('origin')!==ORIGIN)return json({error:'ORIGIN_DENIED'},403);
 try{
  const now=new Date().toISOString(), db=env.ACCOUNTS, user=await actor(request,db,now);
  if(!user)return json({error:'AUTH_REQUIRED'},401);
  if(request.method==='POST'){
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return json({error:'INVALID_REQUEST'},400);
    const body=await request.text();
    if(body.length>200)return json({error:'INVALID_REQUEST'},400);
    let input; try { input=JSON.parse(body); } catch { return json({error:'INVALID_REQUEST'},400); }
    if(!input||Object.keys(input).length!==1||!ids.has(input.carrierId))return json({error:'INVALID_CARRIER'},400);
    await db.prepare(upsert).bind(input.carrierId,now,user.user_id,user.tokenHash).run();
  }
  const saved=await db.prepare('SELECT carrier_id FROM xile_telecom_carrier_choice WHERE user_id=?').bind(user.user_id).first();
  return json({carriers:OPTIONS,selection:saved?.carrier_id??null,hasSim:!!user.sim_at});
 }catch{return json({error:'CARRIER_UNAVAILABLE'},503);}
}};
