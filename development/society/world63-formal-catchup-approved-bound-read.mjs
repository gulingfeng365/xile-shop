// Read-only proof of an independently signed #970 manual catch-up ceiling
// and a compatible durable ordinary catch-up receipt. No model, storage,
// writer, clock mutation, user/person records or public endpoint imported.
const EPOCH='national-initial-world.formal.v2',PERIOD=14400000,MODE='owner-approved-formal-world-catchup-v1';
const keys=['domain','approvalId','epochId','epochAt','issuedRealMs','expiresRealMs','throughWorldMs','allowScheduled'];
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=160,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),hex=x=>Uint8Array.from(x.match(/../g),z=>parseInt(z,16));
const E=x=>new TextEncoder().encode(JSON.stringify(x)),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',E(x))),b=>b.toString(16).padStart(2,'0')).join('');
export const formalApprovedCatchupBoundBytes=s=>E(keys.map(k=>s[k]));
const denied=code=>({ok:false,code,verifiedSignedScope:false,receiptConfirmed:false,writes:0,worldClockWrites:0});
// Same exact latest-candidate ordering and eligibility predicates, then one
// global predecessor aggregate. The production schema has no version index;
// the three old independent aggregates scanned the same receipt history.
const sql=`WITH epoch AS (
 SELECT request_id epochId,world_ms epochAt FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id='national-initial-world.formal.v2' AND version=2
), head AS (
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedWorldMs,json_extract(w.body,'$.tick') tick,e.epochId,e.epochAt FROM society_world w CROSS JOIN epoch e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2
), candidate AS MATERIALIZED (
 SELECT r.request_id receipt,r.version settledWorldVersion,r.world_ms settledThroughWorldMs,h.* FROM society_receipts r CROSS JOIN head h
 WHERE r.actor='' AND r.command='tick' AND r.delta=0 AND r.request_id LIKE 'formal-idle-catchup:%' AND length(r.request_id)=84 AND r.version>=3 AND r.version<=h.worldVersion AND r.world_ms>=h.epochAt AND r.world_ms<=h.processedWorldMs AND r.world_ms<=?
 ORDER BY r.version DESC LIMIT 1
), previous AS (
 SELECT count(*) previousReceiptCount,min(world_ms) previousMinWorldMs,max(world_ms) previousMaxWorldMs
 FROM society_receipts p WHERE p.version=(SELECT settledWorldVersion-1 FROM candidate)
)
SELECT c.*,p.previousReceiptCount,p.previousMinWorldMs,p.previousMaxWorldMs FROM candidate c CROSS JOIN previous p`;
export async function readFormalApprovedCatchupBound(env,{now=Date.now}={}){
 try{
  if(env?.SOCIETY!=='enabled'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_FORMAL_CATCHUP_MODE!==MODE||typeof now!=='function'||!env.XILE_DB?.prepare)return denied('manual-formal-catchup-not-open');
  const at=now(),cfg=JSON.parse(env.WORLD63_FORMAL_CATCHUP_SCOPE??'null'),key=env.WORLD63_FORMAL_CATCHUP_OWNER_KEY,s=cfg?.scope;
  if(!N(at)||!H(key)||!exact(cfg,['scope','signature'])||typeof cfg.signature!=='string'||!/^[0-9a-f]{128}$/.test(cfg.signature)||!exact(s,keys)||s.domain!=='formal-world-idle-catchup-v1'||!K(s.approvalId)||s.epochId!==EPOCH||!N(s.epochAt)||s.epochAt<=0||!N(s.issuedRealMs)||!N(s.expiresRealMs)||s.issuedRealMs>at||at>=s.expiresRealMs||s.expiresRealMs-s.issuedRealMs>86400000||!N(s.throughWorldMs)||s.throughWorldMs<s.epochAt||s.allowScheduled!==false)return denied('signed-manual-catchup-scope-unverified');
  const pub=await crypto.subtle.importKey('raw',hex(key),'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',pub,hex(cfg.signature),formalApprovedCatchupBoundBytes(s)))return denied('signed-manual-catchup-scope-unverified');
  const r=await env.XILE_DB.prepare(sql).bind(s.throughWorldMs).first();
  if(!r||r.epochId!==s.epochId||r.epochAt!==s.epochAt||!N(r.worldVersion)||r.worldVersion<2||!N(r.processedWorldMs)||r.processedWorldMs<s.epochAt||r.tick!==Math.floor(r.processedWorldMs/PERIOD)||!N(r.settledWorldVersion)||r.settledWorldVersion>r.worldVersion||!N(r.settledThroughWorldMs)||r.settledThroughWorldMs>r.processedWorldMs||r.settledThroughWorldMs>s.throughWorldMs||!N(r.previousReceiptCount)||r.previousReceiptCount<=0||!N(r.previousMinWorldMs)||r.previousMinWorldMs!==r.previousMaxWorldMs||r.previousMinWorldMs<s.epochAt||r.previousMinWorldMs>=r.settledThroughWorldMs||r.settledThroughWorldMs-r.previousMinWorldMs>PERIOD||r.settledThroughWorldMs>(Math.floor(r.previousMinWorldMs/PERIOD)+1)*PERIOD)return denied('compatible-durable-catchup-receipt-missing');
  const expected='formal-idle-catchup:'+await sha([r.epochId,r.epochAt,r.settledWorldVersion-1,r.previousMinWorldMs,r.settledThroughWorldMs]);if(r.receipt!==expected)return denied('deterministic-catchup-receipt-mismatch');
  if(now()>=s.expiresRealMs||JSON.stringify(cfg)!==JSON.stringify(JSON.parse(env.WORLD63_FORMAL_CATCHUP_SCOPE??'null'))||env.WORLD63_FORMAL_CATCHUP_OWNER_KEY!==key||env.WORLD63_FORMAL_CATCHUP_MODE!==MODE)return denied('signed-scope-changed');
  return {ok:true,source:'formal-approved-catchup-bound-v1',verifiedSignedScope:true,allowScheduled:false,epochId:s.epochId,epochAt:s.epochAt,throughWorldMs:s.throughWorldMs,approvalId:s.approvalId,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs,receiptConfirmed:true,settledThroughWorldMs:r.settledThroughWorldMs,settledWorldVersion:r.settledWorldVersion,worldVersion:r.worldVersion,processedWorldMs:r.processedWorldMs,receipt:r.receipt,exactApprovalLink:false,writes:0,worldClockWrites:0};
 }catch{return denied('catchup-bound-source-unavailable')}
}
