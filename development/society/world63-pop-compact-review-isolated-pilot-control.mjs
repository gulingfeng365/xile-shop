// One-shot, owner-only isolated review. Deployment pin defaults to null.
// Physical D1 scope is verified independently by authorized release control;
// never derived from the browser or the same environment scope value.
import {createIsolatedC38ReviewPilot,isolatedC38ReviewPilotAuthority,parseIsolatedC38ReviewPilotScope} from './world63-pop-compact-review-isolated-pilot.mjs';
export const isolatedC38ReviewPilotFeed='occupation-population-compact-isolated-pilot';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',Vary:'Cookie'};
const fields=['pilotId','scopeDigest','isolatedDatabaseHash','officialDatabaseHash','markerNonceHash','issuedRealMs','expiresRealMs','approvalReceipt'];
const keys=(x,a)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
const no=(code,status)=>Response.json({ok:false,code,isolatedOnly:true,officialWrites:0,actualEmploymentAdded:0,domainEventsAdded:0,rightsAuthority:false},{status,headers});
const safeLane=(x,sample)=>({sample,ok:x?.ok===true,code:x?.ok===true?'reviewed':x?.code||'unverified',count:x?.ok===true?x.count:0,newIsolatedReviewed:x?.newIsolatedReviewed??0,replayed:x?.replayed===true,isolatedReceiptWrites:x?.isolatedReceiptWrites??null,receiptId:x?.ok===true?x.receiptId:null,merkleRoot:x?.ok===true?x.merkleRoot:null,phases:x?.ok===true?x.phases:null});
function page(){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>独立人口核验回执试点</title><style nonce="'+nonce+'">body{font:16px system-ui;max-width:45rem;margin:2rem auto;padding:0 1rem}button{min-height:44px;padding:.8rem 1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>独立人口核验回执试点</h1><p>只核验已批准的三个固定批片，共1536名。仅向物理隔离数据库写核验回执，不录用、不发薪、不实体化、不改正式世界。只执行一次，若结果不明由发布负责人核验隔离库，不自动重试。</p><button type="button" id="run">执行一次并行核验及保存回执</button><p id="status" role="status">等待操作</p><pre id="result"></pre><script nonce="'+nonce+'">"use strict";const b=document.getElementById("run"),s=document.getElementById("status"),o=document.getElementById("result");b.addEventListener("click",async()=>{b.disabled=true;s.textContent="正在核验…";try{const r=await fetch("/api/world/world63/society?feed=occupation-population-compact-isolated-pilot",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify({op:"run-once"})});const v=await r.json();if(v.isolatedOnly!==true||v.officialWrites!==0)throw Error("invalid");s.textContent=r.ok&&v.ok===true?"隔离回执已保存":"未确认完整结果，停止操作";o.textContent=JSON.stringify(v,null,2)}catch{s.textContent="结果不明，停止操作，不自动重试。"}})</script></html>';
 return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'","Permissions-Policy":"camera=(), microphone=(), geolocation=()"}});
}
export function createIsolatedC38ReviewPilotControl({authorize,c38,deploymentApproval=null,now=()=>Date.now()}={}){
 const approved=deploymentApproval&&keys(deploymentApproval,['verified','physicallyDistinct',...fields])&&deploymentApproval.verified===true&&deploymentApproval.physicallyDistinct===true?Object.freeze({...deploymentApproval}):null;
 const trusted=async(env,c)=>approved&&fields.every(k=>approved[k]===c[k])?approved:null;
 const pilot=createIsolatedC38ReviewPilot({c38,readVerifiedIsolationApproval:trusted,now});
 return async function control(request,env){
  const cfg=await parseIsolatedC38ReviewPilotScope(env?.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE,now());
  if(!cfg||!await trusted(env,cfg)||!env?.COMPACT_REVIEW_PILOT_DB||env.COMPACT_REVIEW_PILOT_DB===env.XILE_DB||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||typeof authorize!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return no('not-open',404);
  const u=new URL(request.url),q=u.searchParams;
  if(u.origin!==host||u.pathname!==path||q.get('feed')!==isolatedC38ReviewPilotFeed||q.getAll('feed').length!==1)return no('not-open',404);
  const get=request.method==='GET'&&q.get('view')==='control'&&q.getAll('view').length===1&&[...q.keys()].length===2;
  const post=request.method==='POST'&&[...q.keys()].length===1&&request.headers.get('Origin')===host&&request.headers.get('X-Xile-Map-Mode')==='national-63'&&/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'');
  if(!get&&!post)return no('invalid-owner-request',400);
  if(!['same-origin','none',''].includes(request.headers.get('Sec-Fetch-Site')??'')||(request.headers.get('Origin')!==null&&request.headers.get('Origin')!==host))return no('invalid-owner-request',400);
  let uid;try{uid=await authorize(request,env)}catch{return no('owner-authority-unavailable',503)}
  if(uid!==env.XILE_OWNER_UID)return no('not-authorized',get?404:403);
  if(get)return page();
  let x;try{const r=request.body?.getReader();if(!r)return no('invalid-request',400);let a=[],len=0;for(;;){const v=await r.read();if(v.done)break;len+=v.value.length;if(len>64){await r.cancel();return no('invalid-request',400)}a.push(v.value)}const joined=new Uint8Array(len);let i=0;for(const p of a){joined.set(p,i);i+=p.length}x=JSON.parse(new TextDecoder().decode(joined))}catch{return no('invalid-request',400)}
  if(!keys(x,['op'])||x.op!=='run-once')return no('invalid-request',400);
  // Atomic seed is the durable one-shot reservation (not an in-memory lock).
  // A replay never dispatches identity reads. An incomplete reserved pilot
  // is intentionally not retried by this route, even in another isolate.
  const start=now(),seed=await pilot.seed(env,isolatedC38ReviewPilotAuthority);
  if(!seed?.ok)return no(seed?.code||'seed-unverified',409);
  if(seed.replayed===true)return no('one-shot-already-reserved',409);
  const settled=await Promise.allSettled([0,1,2].map(i=>pilot.runSlice(env,i,isolatedC38ReviewPilotAuthority)));
  const results=settled.map((x,i)=>safeLane(x.status==='fulfilled'?x.value:null,i)),ok=results.every(x=>x.ok&&x.count===512);
  return Response.json({ok,code:ok?'isolated-receipts-complete':'isolated-receipts-incomplete',isolatedOnly:true,formalCheckpoint:false,rightsAuthority:false,officialWrites:0,identityMembersAdded:0,actualEmploymentAdded:0,domainEventsAdded:0,isolatedCampaignWrites:3,reviewed:results.reduce((a,x)=>a+x.count,0),newIsolatedReviewed:results.reduce((a,x)=>a+x.newIsolatedReviewed,0),totalWallMs:Math.max(0,now()-start),results},{status:ok?200:409,headers});
 }
}
