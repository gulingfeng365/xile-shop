// Independent server-only formal idle catch-up. Uses existing chronological
// model, existing snapshots and existing zero-delta world receipt CAS.
// No command, actor, requested time, currency operation or clock mutation.
import {advance} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {beginWorld63LifeCommit,finishWorld63LifeCommit} from './world63-life-growth-admission.mjs';
import {shiftMs as period} from '../../site/city2d-jobs.js';
import {wantsFormalCatchupHtml,formalCatchupOwnerHtml} from './world63-formal-catchup-owner-html.mjs';
export const formalWorldCatchupAuthority=Symbol('approved existing formal world idle processing only');
export const formalWorldCatchupPath='/api/world/world63/society/formal-world-catchup/control';
export const formalWorldCatchupMode='owner-approved-formal-world-catchup-v1';
export const formalWorldScheduledCatchupMode='owner-approved-formal-world-catchup-scheduled-v1';
const ORIGIN='https://xn--fjqs1p.shop',EPOCH='national-initial-world.formal.v2',N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=160,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),hex=x=>Uint8Array.from(x.match(/../g),z=>parseInt(z,16));
const E=x=>new TextEncoder().encode(JSON.stringify(x)),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',E(x))),b=>b.toString(16).padStart(2,'0')).join(''),F=(db,s,...a)=>db.prepare(s).bind(...a).first(),P=(db,s,...a)=>db.prepare(s).bind(...a);
const fail=code=>({ok:false,code,writes:0,clockWrites:0,authorizesPay:false}),headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'},reply=(v,s=200)=>Response.json(v,{status:s,headers});
const epochSQL="SELECT request_id epochId,world_ms epochAt FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id='national-initial-world.formal.v2' AND version=2";
const headSQL=`SELECT w.version,json_extract(w.body,'$.now') processedWorldMs,json_extract(w.body,'$.tick') tick,e.epochId,e.epochAt FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const clockOkay=c=>c?.protocol==='world63-dual-phase-v1'&&N(c.worldMs)&&N(c.motionMs)&&N(c.revision)&&typeof c.paused==='boolean'&&(c.paused?c.rate===0:[1.5,50].includes(c.rate));
const headOkay=h=>N(h?.version)&&h.version>=2&&h.epochId===EPOCH&&N(h.epochAt)&&h.epochAt>0&&N(h.processedWorldMs)&&h.processedWorldMs>=h.epochAt&&N(h.tick)&&h.tick===Math.floor(h.processedWorldMs/period);
const contract=(h,c)=>({ok:true,source:'formal-committed-processed-clock-v1',epochId:h.epochId,epochAt:h.epochAt,worldVersion:h.version,processedWorldMs:h.processedWorldMs,tick:h.tick,authoritativeWorldMs:c.worldMs,clockRevision:c.revision,paused:c.paused,lagMs:c.worldMs-h.processedWorldMs,readyForActualActivities:!c.paused&&c.worldMs>=h.processedWorldMs&&c.worldMs-h.processedWorldMs<=300000,maxActualEventWorldMs:h.processedWorldMs,writes:0,clockWrites:0,authorizesPay:false});
export async function readFormalProcessedClockContract(env,{readClock}={}){
 try{if(env?.SOCIETY!=='enabled'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||typeof readClock!=='function')return fail('formal-clock-unavailable');const c=await readClock(env),h=await F(env.XILE_DB,headSQL);return clockOkay(c)&&headOkay(h)&&c.worldMs>=h.processedWorldMs?contract(h,c):fail('clock-head-unverified-or-behind')}catch{return fail('clock-head-unavailable')}
}
const scopeKeys=['domain','approvalId','epochId','epochAt','issuedRealMs','expiresRealMs','throughWorldMs','allowScheduled'];
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export const formalCatchupApprovalBytes=s=>E(scopeKeys.map(k=>s[k]));
function validScope(s,now){return exact(s,scopeKeys)&&s.domain==='formal-world-idle-catchup-v1'&&K(s.approvalId)&&s.epochId===EPOCH&&N(s.epochAt)&&s.epochAt>0&&N(s.issuedRealMs)&&N(s.expiresRealMs)&&s.issuedRealMs<=now&&now<s.expiresRealMs&&s.expiresRealMs-s.issuedRealMs<=86400000&&N(s.throughWorldMs)&&s.throughWorldMs>=s.epochAt&&typeof s.allowScheduled==='boolean'}
async function approvedConfig(env,now){
 const cfg=JSON.parse(env.WORLD63_FORMAL_CATCHUP_SCOPE??'null'),key=env.WORLD63_FORMAL_CATCHUP_OWNER_KEY;if(!H(key)||!exact(cfg,['scope','signature'])||!/^[0-9a-f]{128}$/.test(cfg.signature)||!validScope(cfg.scope,now))return null;
 const pub=await crypto.subtle.importKey('raw',hex(key),'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',pub,hex(cfg.signature),formalCatchupApprovalBytes(cfg.scope)))return null;return cfg.scope
}
// One invocation performs at most one existing period boundary; resume always
// from the durable committed cursor, never from a guessed or requested time.
// Previous stale observations are intentionally absent in historical catch-up;
// no live human presence is projected backward into legal/custody events.
export async function runFormalCatchupStep(env,{readClock,readApprovedScope,now=()=>Date.now()}={},authority){
 if(authority!==formalWorldCatchupAuthority||env?.SOCIETY!=='enabled'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||typeof readClock!=='function'||typeof readApprovedScope!=='function')return fail('owner-authority-required');
 const db=env.XILE_DB;
 try{
  const scope=await readApprovedScope(env,now());if(!validScope(scope,now()))return fail('signed-scope-required');
  const c=await readClock(env),h=await F(db,headSQL);if(!clockOkay(c)||!headOkay(h)||h.epochAt!==scope.epochAt||c.worldMs<h.processedWorldMs)return fail('clock-head-unverified-or-behind');
  const projection=contract(h,c),until=Math.min(c.worldMs,scope.throughWorldMs);
  if(c.paused)return {...projection,code:'paused',advanced:false};
  if(until<=h.processedWorldMs||until-h.processedWorldMs<60000)return {...projection,code:'within-idle-threshold-or-approved-limit',advanced:false};
  const to=Math.min(until,(h.tick+1)*period);if(!N(to)||to<=h.processedWorldMs||to-h.processedWorldMs>period)return fail('bounded-cursor-invalid');
  const row=await readState(db),s=row.state;if(row.version!==h.version||s?.now!==h.processedWorldMs||s.tick!==h.tick||s.format!==2||!validWorld63(s))return fail('world-snapshot-changed');
  const life=beginWorld63LifeCommit(s);if(!life)return fail('life-guard-unavailable');
  advance(s,to,new Map(),{formalWorld63:true});if(s.now!==to||s.tick!==Math.floor(to/period)||!finishWorld63LifeCommit(life,s))return fail('chronology-or-life-guard');
  const latest=await readClock(env),freshScope=await readApprovedScope(env,now());if(!validScope(freshScope,now())||JSON.stringify(freshScope)!==JSON.stringify(scope)||!clockOkay(latest)||latest.paused||latest.revision!==c.revision||latest.rate!==c.rate||latest.worldMs<c.worldMs||latest.worldMs<to)return fail('clock-or-scope-changed-before-commit');
  const version=h.version+1,request='formal-idle-catchup:'+await sha([h.epochId,h.epochAt,h.version,h.processedWorldMs,to]);
  // Exact from-version, epoch and processed cursor CAS using original guard.
  // Receipts are zero delta and have no typed NPC or player actor; old bank
  // and work/attendance/lease ledgers are not invoked by this adapter.
  const sql=`INSERT INTO society_receipts VALUES('',?,'tick',0,CASE WHEN EXISTS(SELECT 1 FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.tick')=? AND e.epochId=? AND e.epochAt=?) THEN ? ELSE -1 END,?)`;
  let committed=false;try{await db.batch([P(db,sql,request,h.version,h.processedWorldMs,h.tick,h.epochId,h.epochAt,version,to),...writeState(db,s,version,row.previous)]);committed=true}catch{}
  // A lost acknowledgement/racing invocation never causes an automatic second
  // slice: verify exact receipt and durable cursor first; next call reads anew.
  const receipt=await F(db,"SELECT version,world_ms,delta,command FROM society_receipts WHERE actor='' AND request_id=?",request),saved=await F(db,headSQL);
  if(receipt?.version!==version||receipt.world_ms!==to||receipt.delta!==0||receipt.command!=='tick'||!headOkay(saved)||saved.epochAt!==h.epochAt||saved.version<version||saved.processedWorldMs<to)return {...fail('catchup-cas-or-unconfirmed'),recoverable:true};
  return {...contract(saved,latest),advanced:true,replayed:!committed,fromWorldMs:h.processedWorldMs,stepWorldMs:to,stepVersion:version,periodBoundaries:Math.floor(to/period)-h.tick,writes:committed?1:null,receiptConfirmed:true,receipt:request};
 }catch{return {...fail('catchup-source-or-transaction-unavailable'),recoverable:true}}
}
export function createFormalWorldCatchupRuntime({authorize,readClock}={}){
 const step=(env,scopeReader=approvedConfig)=>runFormalCatchupStep(env,{readClock,readApprovedScope:scopeReader},formalWorldCatchupAuthority);
 return Object.freeze({
  async fetch(r,env){
   if(env.WORLD63_FORMAL_CATCHUP_MODE!==formalWorldCatchupMode)return reply({error:'not-open'},404);
   const u=new URL(r.url);if(u.origin!==ORIGIN||u.pathname!==formalWorldCatchupPath||u.search||!['GET','POST'].includes(r.method))return reply({error:'invalid-request'},400);
   try{const owner=typeof authorize==='function'?await authorize(r,env):null;if(typeof owner!=='string'||owner!==env.XILE_OWNER_UID)return reply({error:'not-authorized'},403);
    if(r.method==='GET'){if(wantsFormalCatchupHtml(r))return await formalCatchupOwnerHtml();const v=await readFormalProcessedClockContract(env,{readClock});return reply(v,v.ok?200:409)}
    if(r.headers.get('origin')!==ORIGIN||r.headers.get('content-type')!=='application/json'||r.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'invalid-request'},403);
    const raw=await r.text();if(raw.length>40)return reply({error:'invalid-request'},400);const input=JSON.parse(raw);if(!exact(input,['op'])||input.op!=='step')return reply({error:'invalid-operation'},403);
    const result=await step(env);return reply(result,result.ok?200:409)
   }catch{return reply({error:'control-unavailable'},503)}
  },
  // Future explicit scheduling authorization is distinct from owner HTTP scope;
  // no schedule/trigger is created here; disabled by default.
  async scheduled(env){
   if(env.WORLD63_FORMAL_CATCHUP_MODE!==formalWorldScheduledCatchupMode)return fail('not-open');
   return step(env,async(e,t)=>{const s=await approvedConfig(e,t);return s?.allowScheduled===true?s:null})
  }
 })
}
