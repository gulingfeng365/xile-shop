import {createSimBillingHandler} from './sim-billing.mjs';
import {createSimSmsHandler} from './sim-sms.mjs';
import {createNpcSmsHandler} from './npc-sms.mjs';
const ORIGIN='https://xn--fjqs1p.shop';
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

const wiring={actor,json,origin:ORIGIN};
const routes=new Map([
 ['/api/telecom/sim-billing',createSimBillingHandler(wiring)],
 ['/api/telecom/sim-sms',createSimSmsHandler(wiring)],
 ['/api/telecom/npc-sms',createNpcSmsHandler(wiring)]
]);
export default {fetch(request,env){const url=new URL(request.url);
 const handler=url.origin===ORIGIN?routes.get(url.pathname):null;
 return handler?handler(request,env):json({error:'NOT_FOUND'},404);
}};
