// Explicit one-use provisioning for a previously approved, existing isolated
// single-account identity. No public registration or password reuse.
import {withIsolatedMotionGateway} from './world63-isolated-motion-gateway.mjs';
const prefix='/api/world/world63/isolated-motion-v1/',sessionPath=prefix+'session';
const cookieName='__Host-xile_isolated_session',operatorOrigin='https://isolated-operator.internal';
const codeLifetime=120000,sessionLifetime=1800000;
const hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=128&&!/\s/.test(v);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(a,keys)=>a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k));
const same=(a,b)=>a?.domain===b?.domain&&a?.uid===b?.uid&&a?.cid===b?.cid&&a?.generation===b?.generation;
const credentials=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
async function hash(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('')}
const iso=n=>new Date(n).toISOString();
const reply=(b,status)=>Response.json(b,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const deny=(code,status=409)=>reply({ok:false,code},status);
function readCookie(req){
 const found=(req.headers.get('cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName+'='));
 const value=found.length===1?found[0].slice(cookieName.length+1):null;return hex(value)?value:null;
}
async function bounded(req){
 if(!req.body)return null;const r=req.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
 try{for(;;){const {done,value}=await r.read();if(done)break;n+=value.byteLength;
  if(n>1024){await r.cancel();return null}s+=dec.decode(value,{stream:true})}return JSON.parse(s+dec.decode())}catch{return null}
}
const enabled=env=>env?.WORLD63_ISOLATED_LOGIN_ROLLOUT==='operator-approved-v1';
function dbOf(env,operator=false){
 if(!enabled(env)||!validId(env.WORLD63_ISOLATED_SCENE_DOMAIN))return null;
 // Operator environment has no ordinary bind at all; same-origin gateway
 // may have one, but may never use it. The marker and grants schema must
 // exist in the separately authorized isolated simulation database.
 const db=operator?env.WORLD63_LOGIN_ISOLATED_DB:env.WORLD63_GATEWAY_ISOLATED_DB;
 if(!db?.prepare||!db?.batch||db===env.XILE_DB||operator&&env.XILE_DB)return null;
 return db
}
// Identical role predicate used inside every mutating SQL statement so a
// concurrent role change cannot issue/consume a grant for a former actor.
const roleSQL=`SELECT m.domain,m.uid,m.cid,m.generation
 FROM isolated_motion_identity m JOIN users u ON u.id=m.uid
 JOIN society_world w ON w.singleton=1
 JOIN society_entities p ON p.kind='people' AND p.entity_id=m.uid AND p.revision<=w.version
 WHERE m.singleton=1 AND m.domain=? AND m.uid=? AND m.cid=? AND m.generation=?
 AND json_extract(p.body,'$.cid')=m.cid
 AND COALESCE(json_extract(p.body,'$.generation'),1)=m.generation
 AND COALESCE(json_type(p.body,'$.deceased'),'null')<>'true'
 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(p.body,'$.incident.stage'),'')<>'dead'
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)`;
const roleArgs=a=>[a.domain,a.uid,a.cid,a.generation];
async function role(db,a){
 if(!validId(a?.domain)||!validId(a.uid)||!validId(a.cid)||!natural(a.generation)||!a.generation)return null;
 return db.prepare(roleSQL).bind(...roleArgs(a)).first()
}
async function marker(db,name){
 const a=await db.prepare('SELECT domain,uid,cid,generation FROM isolated_motion_identity WHERE singleton=1 AND domain=?').bind(name).first();
 return a&&await role(db,a)
}
// These privileged operations are reached only through the operator-service
// authentication below; no browser route supports issuing identities/codes.
async function issue(db,a){
 const code=credentials(),digest=await hash(code),now=Date.now(),expires=now+codeLifetime;
 await db.batch([
  db.prepare(`INSERT INTO isolated_login_grants(code_hash,domain,uid,cid,generation,issued_ms,expires_ms)
   SELECT ?,domain,uid,cid,generation,?,? FROM (${roleSQL})`).bind(digest,now,expires,...roleArgs(a)),
  db.prepare(`UPDATE isolated_login_grants SET revoked_ms=? WHERE domain=? AND uid=? AND code_hash<>?
   AND consumed_ms IS NULL AND revoked_ms IS NULL AND EXISTS(SELECT 1 FROM isolated_login_grants WHERE code_hash=?)`)
   .bind(now,a.domain,a.uid,digest,digest)
 ]);
 const row=await db.prepare('SELECT code_hash FROM isolated_login_grants WHERE code_hash=? AND revoked_ms IS NULL').bind(digest).first();
 return row?.code_hash===digest?{ok:true,code,expiresAt:iso(expires)}:null
}
async function revoke(db,a){
 const now=Date.now();
 await db.batch([
  db.prepare(`UPDATE isolated_login_grants SET revoked_ms=? WHERE domain=? AND uid=? AND cid=? AND generation=?
    AND revoked_ms IS NULL AND EXISTS(${roleSQL})`).bind(now,...roleArgs(a),...roleArgs(a)),
  // Database is already verified as a dedicated one-account isolated DB.
  // Revoke all of that test account's sessions, never a formal user's.
  db.prepare(`DELETE FROM sessions WHERE user_id=? AND EXISTS(${roleSQL})`).bind(a.uid,...roleArgs(a))
 ]);
 return !!await role(db,a)
}
async function exchange(db,a,code){
 const codeHash=await hash(code),token=credentials(),tokenHash=await hash(token),now=Date.now(),expires=now+sessionLifetime;
 const claimed=`EXISTS(SELECT 1 FROM isolated_login_grants WHERE code_hash=? AND session_hash=? AND revoked_ms IS NULL)`;
 // D1 batch is the transaction. A repeat/concurrent loser claims no row,
 // so none of its subsequent mutations execute. Token is never persisted raw.
 await db.batch([
  db.prepare(`UPDATE isolated_login_grants SET consumed_ms=?,session_hash=?,session_expires_ms=? WHERE code_hash=?
   AND domain=? AND uid=? AND cid=? AND generation=? AND consumed_ms IS NULL AND revoked_ms IS NULL
   AND issued_ms<=? AND expires_ms>? AND EXISTS(${roleSQL})`).bind(now,tokenHash,expires,codeHash,...roleArgs(a),now,now,...roleArgs(a)),
  db.prepare(`UPDATE isolated_login_grants SET revoked_ms=? WHERE domain=? AND uid=? AND code_hash<>? AND revoked_ms IS NULL
   AND ${claimed}`).bind(now,a.domain,a.uid,codeHash,codeHash,tokenHash),
  db.prepare(`DELETE FROM sessions WHERE user_id=? AND ${claimed}`).bind(a.uid,codeHash,tokenHash),
  db.prepare(`INSERT INTO sessions(token_hash,user_id,expires_at,created_at)
    SELECT session_hash,uid,?,? FROM isolated_login_grants WHERE code_hash=? AND session_hash=? AND revoked_ms IS NULL`)
    .bind(iso(expires),iso(now),codeHash,tokenHash)
 ]);
 const row=await db.prepare(`SELECT g.session_hash FROM isolated_login_grants g JOIN sessions s ON s.token_hash=g.session_hash
 WHERE g.code_hash=? AND g.session_hash=? AND g.revoked_ms IS NULL AND s.user_id=g.uid`).bind(codeHash,tokenHash).first();
 return row?.session_hash===tokenHash?{token,expires}:null
}
async function active(db,a,token){
 const n=Date.now(),h=await hash(token);
 const r=await db.prepare(`SELECT g.session_hash FROM isolated_login_grants g JOIN sessions s ON s.token_hash=g.session_hash
 WHERE g.domain=? AND g.uid=? AND g.cid=? AND g.generation=? AND g.session_hash=? AND g.revoked_ms IS NULL
 AND g.consumed_ms IS NOT NULL AND g.session_expires_ms>? AND s.expires_at>? AND s.user_id=g.uid AND EXISTS(${roleSQL})`)
 .bind(...roleArgs(a),h,n,iso(n),...roleArgs(a)).first();
 return r?.session_hash===h
}
async function leave(db,a,token){
 const h=await hash(token),now=Date.now();
 await db.batch([
  db.prepare(`UPDATE isolated_login_grants SET revoked_ms=? WHERE session_hash=? AND domain=? AND uid=? AND cid=? AND generation=?
  AND revoked_ms IS NULL AND EXISTS(${roleSQL})`).bind(now,h,...roleArgs(a),...roleArgs(a)),
  db.prepare(`DELETE FROM sessions WHERE token_hash=? AND user_id=? AND EXISTS(
    SELECT 1 FROM isolated_login_grants WHERE session_hash=? AND revoked_ms IS NOT NULL AND uid=?)`).bind(h,a.uid,h,a.uid)
 ])
}
function setCookie(response,token,maxAge){
 response.headers.set('Set-Cookie',cookieName+'='+token+'; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Strict; Path=/');
 return response
}
const postJSON=req=>req.method==='POST'&&req.headers.get('content-type')?.split(';')[0].trim()==='application/json';
const authorizedOperator=async(req,env)=>{
 const secret=env.WORLD63_ISOLATED_OPERATOR_KEY,auth=req.headers.get('authorization');
 if(typeof secret!=='string'||secret.length<32||typeof auth!=='string'||!auth.startsWith('Bearer ')||auth.length>1050)return false;
 return await hash(auth.slice(7))===await hash(secret)
};
// Binding-only operator service. Must never be exposed to a public route or
// workers.dev. It needs its own explicit secret and dedicated isolated DB.
export const isolatedLoginOperator={async fetch(req,env){
 try{
  const u=new URL(req.url),db=dbOf(env,true);
  if(!db||u.origin!==operatorOrigin||u.pathname!=='/v1/isolated-login'||u.search)return deny('not-open',404);
  if(!postJSON(req)||req.headers.has('cookie')||!await authorizedOperator(req,env))return deny('operator-required',403);
  const b=await bounded(req);
  if(!exact(b,['op','domain','uid','cid','generation'])||!['issue','revoke'].includes(b.op)||
   b.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!same(await role(db,b),b))return deny('identity-unconfirmed',403);
  if(b.op==='revoke')return await revoke(db,b)?reply({ok:true,revoked:true},200):deny('revoke-unconfirmed');
  const grant=await issue(db,b);
  return grant?reply(grant,201):deny('grant-unavailable')
 }catch{return deny('operator-unavailable',503)}
}};
// Optional outer wrapper. Never mount the bare #363 gateway for a live
// isolated test: this wrapper requires a current managed grant on each
// movement/lake request and owns exchange/logout. Ordinary routes unchanged.
export function withProvisionedIsolatedGateway(base){
 const motion=withIsolatedMotionGateway(base);
 return {async fetch(req,env,ctx){
  try{
   const u=new URL(req.url);
   if(!u.pathname.startsWith(prefix))return motion.fetch(req,env,ctx);
   const db=dbOf(env);
   if(!db||env.WORLD63_ISOLATED_GATEWAY_ROLLOUT!=='owner-approved-v1')return deny('not-open',404);
   const configured=env.WORLD63_ISOLATED_GATEWAY_ORIGIN;
   if(typeof configured!=='string'||u.origin!==configured||u.protocol!=='https:'||u.search||
    req.headers.has('authorization'))return deny('invalid-request',400);
   const a=await marker(db,env.WORLD63_ISOLATED_SCENE_DOMAIN);if(!a)return deny('isolated-identity-unconfirmed',403);
   if(u.pathname===sessionPath){
    if(!postJSON(req)||req.headers.get('origin')!==configured)return deny('invalid-origin',403);
    const b=await bounded(req);
    if(exact(b,['op','code'])&&b.op==='exchange'&&hex(b.code)){
     const login=await exchange(db,a,b.code);
     if(!login)return deny('invalid-or-used-grant',401);
     return setCookie(reply({ok:true,expiresAt:iso(login.expires)},200),login.token,sessionLifetime/1000)
    }
    if(exact(b,['op'])&&b.op==='logout'){
     const token=readCookie(req);if(!token||!await active(db,a,token))return deny('isolated-sign-in-required',401);
     await leave(db,a,token);return setCookie(reply({ok:true},200),'',0)
    }
    return deny('invalid-intent',400)
   }
   const token=readCookie(req);
   if(!token||!await active(db,a,token))return deny('isolated-sign-in-required',401);
   const result=await motion.fetch(req,env,ctx);
   if(!await active(db,a,token))return deny('isolated-sign-in-required',401);
   return result
  }catch{return deny('isolated-login-unavailable',503)}
 }}
}
