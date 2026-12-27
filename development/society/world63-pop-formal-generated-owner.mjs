// Formal 600k initial range activation owner route. No public writes or proof
// creation. Scope is server configuration pinned to an independently swept
// exact approval plan in the existing formal D1. Only signed owner may click.
import {generatedAdmissionAuthority as A,activateGeneratedAdmission,readGeneratedAdmissionCounts} from './world63-pop-formal-generated-admission.mjs';
import {readFormalPopDurableCounts,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const generatedAdmissionOwnerPath='/api/world/world63/pop-generated-admit';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(error,status)=>Response.json({error},{status,headers});
const nat=x=>Number.isSafeInteger(x)&&x>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function scopeOf(env){
 if(env?.WORLD63_POP_GENERATED_ROLLOUT!=='owner-approved-generated-admission-v1')return null;
 try{const s=JSON.parse(env.WORLD63_POP_GENERATED_SCOPE);
 if(!s||Object.keys(s).some(k=>!['epochId','epochAt','approvalId','planHash','worldVersion','target'].includes(k))||!['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(s.epochId)||!nat(s.epochAt)||!key(s.approvalId)||!hex(s.planHash)||!nat(s.worldVersion)||s.worldVersion===0||s.target!==600000)return null;
 return s}catch{return null}
}
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const row=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
async function state(db,s,uid){
 const p=await row(db,`SELECT w.version currentVersion,EXISTS(SELECT 1 FROM society_pop_generated_approvals a WHERE a.epoch_id=? AND a.epoch_at=? AND a.approval_id=? AND a.operator_uid=? AND a.world_version=? AND a.plan_hash=? AND length(a.collision_sweep_sha)=64 AND json_extract(a.plan_json,'$.target')=600000) proofReady
 FROM society_world w WHERE w.singleton=1 AND w.version>=? AND json_extract(w.body,'$.format')=2 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)`,s.epochId,s.epochAt,s.approvalId,uid,s.worldVersion,s.planHash,s.worldVersion,s.epochId,s.epochAt);
 if(!p)return null;
 const counts=await readGeneratedAdmissionCounts(db,s,A);
 if(counts&&counts.rangeApprovalId!==s.approvalId)return null;
 const durable=await readFormalPopDurableCounts(db,s,formalPopDurableAuthority);
 if(!durable)return null;
 return {proofReady:p.proofReady===1,currentWorldVersion:p.currentVersion,approvedWorldVersion:s.worldVersion,
  active:!!counts,counts:counts?{...counts,formalStateEvents:durable.events,formalStateMaterializedAll:durable.materialized}:null,target:600000};
}
function page(s,st){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
 const safe=JSON.stringify({approvalId:s.approvalId,planHash:s.planHash,approvedWorldVersion:s.worldVersion}).replaceAll('<','\\u003c');
 const enabled=st.proofReady&&st.active;
 const body=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全国人口正式范围准入</title><style>body{font:18px system-ui;max-width:54rem;margin:auto;padding:1rem}button{min-height:3rem;max-width:100%;font:inherit}p{overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>
 <h1>正式全国人口首批范围准入</h1><p>固定目标：600,000 个正式身份。不会重复叠加2,500万基础人口，也不批量生成个人宽行、岗位、工资或资产。</p><p>已批准来源版本：<strong>${st.approvedWorldVersion}</strong>；当前正式世界版本：<strong>${st.currentWorldVersion}</strong></p>
 <p>独立全量CID碰撞扫证明：<strong>${st.proofReady?'已绑定':'待准备'}</strong>。正式准入：<strong>${st.active?'已激活':'未激活'}</strong></p>
 <button id="activate" ${enabled?'':'disabled'}>核验既有批准范围60万正式身份</button><p id="status" role="status">${st.active?'已激活，可按此按钮仅核验既有批准；本页打开不写入。':'该在线入口不创建或激活新范围。'}</p>
 <script nonce="${nonce}">const config=${safe};const b=document.getElementById('activate'),status=document.getElementById('status');b.onclick=async()=>{b.disabled=true;status.textContent='正在核验既有准入…';try{const r=await fetch(location.pathname,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(config)});const j=await r.json();if(!r.ok||!j.ok){status.textContent='未确认准入：'+(j.error||j.code||r.status);b.disabled=false;return}const c=j.state.counts;status.textContent='正式准入已确认 '+(c.generatedRangeAdmitted+c.verifiedLinkedOldAtApproval).toLocaleString('zh-CN')+'；生成身份 '+c.generatedRangeAdmitted.toLocaleString('zh-CN')+'，批准时已关联旧人 '+c.verifiedLinkedOldAtApproval+'，实际物化 '+c.generatedStateMaterialized+'。';}catch{status.textContent='响应未确认。刷新本页读取真实状态再决定是否重试。';}};</script></html>`;
 return new Response(body,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':`default-src 'none';script-src 'nonce-${nonce}';style-src 'unsafe-inline';connect-src 'self';base-uri 'none';frame-ancestors 'none';form-action 'none'`}})
}
export async function world63GeneratedAdmissionOwner(request,env,authorizeWorld63){
 const url=new URL(request.url),s=scopeOf(env);if(url.pathname!==generatedAdmissionOwnerPath||!s)return reply('正式人口范围未开放。',404);
 if(!['GET','POST'].includes(request.method))return reply('仅允许读取和经批准激活。',405);
 try{
  if(!key(env.XILE_OWNER_UID)||typeof authorizeWorld63!=='function'||!env.XILE_DB?.prepare)return reply('正式人口准入暂不可用。',503);
  const uid=await authorizeWorld63(request,env);if(typeof uid!=='string')return uid;
  if(uid!==env.XILE_OWNER_UID)return reply('仅站长可操作正式范围准入。',403);
  const st=await state(env.XILE_DB,s,uid);if(!st)return reply('正式来源或范围状态已变化。',409);
  if(request.method==='GET')return request.headers.get('accept')?.includes('text/html')?page(s,st):Response.json({state:st},{headers});
  if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')return reply('请在本站激活已批准范围。',403);
  const bytes=await request.text();if(bytes.length>1024)return reply('无效批准请求。',400);
  let q;try{q=JSON.parse(bytes)}catch{return reply('无效批准请求。',400)}
  if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).length!==3||q.approvalId!==s.approvalId||q.planHash!==s.planHash||q.approvedWorldVersion!==s.worldVersion)return reply('仅允许激活精确批准范围。',400);
  if(!st.proofReady||!st.active)return reply('该页面只核验既有正式批准，不创建新范围。',409);
  const result=await activateGeneratedAdmission(env.XILE_DB,{...s,operatorUid:uid},A);
  if(!result.ok||!result.replayed)return Response.json({error:result.code??'unexpected-new-activation',code:result.code??'unexpected-new-activation'},{status:409,headers});
  const after=await state(env.XILE_DB,s,uid);
  if(!after?.active||after.counts.generatedRangeAdmitted+after.counts.verifiedLinkedOldAtApproval!==600000)return reply('准入提交状态尚未核实，请刷新读取。',503);
  return Response.json({ok:true,replayed:!!result.replayed,state:after},{headers});
 }catch{return reply('正式人口准入暂不可用。',503)}
}
