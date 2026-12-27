// An owner-only view over the existing signed entry-employer API. Never
// exposes scope, signature, keys, identity numbers, receipts or raw errors.
export const formalEntryEmployerControlPath='/api/world/world63/society/formal-entry-employer/control';
const canonical='https://xn--fjqs1p.shop';
const secureHeaders={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const reply=(error,status)=>Response.json({error},{status,headers:secureHeaders});
const modes={
 'owner-inspection-entry-v1':{name:'只读检查',actions:[['inspect','检查已签署范围']]},
 'owner-approved-entry-v1':{name:'正式录用',actions:[['inspect','检查已签署范围'],['run','执行已授权录用']]},
 'owner-cleanup-entry-v1':{name:'到期离任',actions:[['close','结束已授权到期岗位']]}
};
const labels={inspect:'检查',run:'录用',close:'离任'};
const stages={
 'signed-cohort-approval-required':'授权范围未核证',
 'actual-demand-site-capacity-budget-or-clock-unavailable':'需求、工位、预算或时钟未核证',
 'entry-clock-head-unverified':'世界存档或时钟快照未核证',
 'entry-clock-paused':'正式世界时钟未运行',
 'entry-clock-before-head':'正式时钟早于已处理存档',
 'entry-clock-lag':'已处理存档落后正式时钟',
 'entry-shift-window':'原签署班次窗口未满足',
 'entry-admission-world-advanced':'身份核证期间世界版本前移',
 'entry-admission-unverified':'正式人口准入或地区未核证',
 'entry-unit-unverified':'原单位经营权限或状态未核证',
 'entry-role-occupied':'当前岗位已有真人占用',
 'entry-role-eligibility':'原岗位角色或资格门槛未核证',
 'entry-budget-or-stock':'当前预算、工资报价或库存不足',
 'entry-legacy-schedule':'原班次与既有员工时段冲突',
 'entry-legacy-cover':'既有岗位临时替班尚未结束',
 'entry-demand-player':'原玩家购买需求回执未核证',
 'entry-demand-legacy':'原NPC真实消费需求回执未核证',
 'entry-site-unverified':'原地图实际工位未核证',
 'entry-post-inventory':'当前已发岗位集合未核证',
 'entry-post-contract':'已发布原岗位合同字段不匹配',
 'entry-post-overlap':'实际岗位或人物存在时间冲突',
 'entry-budget-reserved':'当前预算已有占用或未核证',
 'signed-adult-birth-unavailable':'成年条件未核证',
 'post-receipt-cas-conflict':'岗位发布并发冲突或结果未核证',
 'post-revalidation-rejected':'岗位发布重核未通过',
 'post-currently-unverified':'岗位已提交但当前状态待核证',
 'actor-activation-receipt-unverified':'自主决策回执待核证',
 'member-recoverable-pending':'正式人口身份待核证',
 'activation-event-recoverable':'生活状态事件待核证',
 'current-actor-not-available':'人物当前不满足任用条件',
 'already-employed':'人物已存在其他任用',
 'prior-selected-receipt-current-domain-mismatch':'既有选择状态已变化',
 'prior-selected-receipt-unverified':'既有选择回执待核证',
 'candidate-not-currently-selected':'职位选择条件未确认',
 'selected-receipt-unverified':'职位选择回执待核证',
 'appointment-recoverable-pending':'任用事件待核证',
 'contract-not-ended-or-clock-unverified':'合同期限或时钟未核证',
 'previous-actor-unverified':'既有自主决策待核证',
 'previous-post-unavailable':'既有岗位不可核证',
 'previous-post-unverified':'既有岗位待核证',
 'unrelated-assignment-or-actual-duty-owner-required':'其他任用或实际勤务待核证',
 'leave-proof-invalid':'离任证明未核证',
 'contract-close-recoverable':'离任事件待核证',
 'contract-close-source-unavailable':'离任服务暂不可用',
 'entry-employer-source-unavailable':'录用服务暂不可用',
 'entry-event-runtime-contract-unavailable':'原子任用接口未正确接入',
 'entry-internal-subrequest-limit':'录用子请求达到运行限制',
 'entry-internal-db-error':'录用数据库操作异常',
 'entry-internal-remote-error':'人口授权远端服务异常',
 'entry-internal-type-error':'录用运行接口类型异常'
};
const safeResult=r=>({ok:r?.ok===true,
 ...(r?.ok!==true&&Object.hasOwn(stages,r?.code)?{stage:stages[r.code]}:{}),
 ...(r?.adultVerified===true?{adultVerified:true}:{}),
 ...(r?.appointmentConfirmed===true?{appointmentConfirmed:true}:{}),
 ...(r?.contractClosed===true?{contractClosed:true}:{}),
 ...(r?.replayed===true?{replayed:true}:{}),
 authorizesPay:false
});
const errorCodes=new Set(['not-open','invalid-owner-request','auth-unavailable','not-authorized','invalid-request','invalid-op','operation-not-open','invalid-scope','scope-not-verified','scope-verification-unavailable']);
export function createFormalEntryEmployerControl({authorize,enabled,api,apiPath}={}){
 return async (request,env)=>{
  if(!enabled(env)||typeof authorize!=='function'||typeof api!=='function')return reply('not-open',404);
  const u=new URL(request.url);if(u.origin!==canonical||u.pathname!==formalEntryEmployerControlPath||u.search||!['GET','POST'].includes(request.method))return reply('invalid-owner-request',400);
  const mode=modes[env.WORLD63_NPC_ENTRY_ACTIVE];if(!mode)return reply('not-open',404);
  if(request.method==='POST'){
   // No client-selected path, ordinal, scope or price. Delegate to the exact
   // pre-existing POST gate: same origin, content-type, map mode, real owner
   // authentication, signed cohort and all domain checks.
   let delegated;
   try{delegated=await api(new Request(new URL(apiPath,u.origin),request),env)}catch{return reply('operation-delegate-failed',503)}
   let raw;try{raw=await delegated.json()}catch{return reply('operation-response-unreadable',503)}
   if(!delegated.ok)return reply(errorCodes.has(raw?.error)?raw.error:'operation-unavailable',delegated.status);
   if(!Object.hasOwn(labels,raw?.op)||!Array.isArray(raw.results))return reply('operation-response-invalid',503);
   // Alpha controls never leak the API's operator-only identifiers, birth,
   // candidate receipts, price, site, scope, signed body, or proof metadata.
   return Response.json({ok:raw.ok===true,op:raw.op,results:raw.results.map(safeResult),authorizesPay:false},{headers:secureHeaders});
  }
  let uid;try{uid=await authorize(request,env)}catch{return reply('auth-unavailable',503)}
  if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return reply('not-authorized',403);
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
  // The mode is a fixed server-side enum, never signed data or client input.
  const buttons=mode.actions.map(([op,label])=>'<button type="button" data-op="'+op+'">'+label+'</button>').join('');
  const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>站长 · 正式NPC录用控制</title><style nonce="'+nonce+'">*{box-sizing:border-box}body{margin:0;background:#f3f5f7;color:#162332;font:16px/1.6 system-ui,sans-serif}main{max-width:620px;margin:24px auto;padding:20px}section{background:white;border:1px solid #dce1e6;border-radius:14px;padding:18px}h1{font-size:23px;margin:0 0 8px}p{margin:8px 0}small{color:#566476}button{display:block;width:100%;margin:12px 0;padding:13px;border:1px solid #1e4b72;background:#245d8c;color:white;border-radius:9px;font:inherit;cursor:pointer}button:disabled{opacity:.6;cursor:wait}output{display:block;min-height:48px;padding:12px;margin-top:12px;border-radius:8px;background:#eef2f7;white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><main><section><h1>正式NPC录用控制</h1><p>当前模式：<strong>'+mode.name+'</strong></p><p><small>只处理已独立签署的范围。不会发放工资、改变人物位置或伪造出勤。仅点击按钮才发送请求。</small></p>'+buttons+'<output role="status" aria-live="polite">尚未执行</output></section></main><script nonce="'+nonce+'">const b=[...document.querySelectorAll("button[data-op]")],o=document.querySelector("output");let busy=false;function s(r){if(!r.ok)return "未完成："+(r.stage||"请站长核对当前条件");if(r.appointmentConfirmed)return "正式录用已确认";if(r.contractClosed)return "到期离任已确认";if(r.adultVerified)return "当前成年与岗位条件已核证（未写入）";return "已核对，未取得正式录用或离任证明"}async function go(op){if(busy)return;if(op!=="inspect"&&!confirm(op==="run"?"执行签署范围内的正式录用？":"结束签署范围内已到期的岗位？"))return;busy=true;b.forEach(x=>x.disabled=true);o.textContent="处理中…";try{const r=await fetch(location.pathname,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify({op})});const v=await r.json();if(!r.ok){const label={"auth-unavailable":"站长登录核证服务暂不可用","scope-verification-unavailable":"签名核证服务暂不可用","operation-delegate-failed":"录用委托服务异常","operation-response-unreadable":"录用回执不可读取","operation-response-invalid":"录用回执结构未核证","operation-not-open":"执行入口已关闭","scope-not-verified":"授权签名未核证","not-authorized":"站长身份未核证"}[v.error];if(label){o.textContent=label+"；请核对已提交记录，勿重复操作";return}throw Error("unavailable")}if(v.ok!==true||!Array.isArray(v.results))throw Error("unavailable");o.textContent=v.results.map(s).join(String.fromCharCode(10))||"未取得有效回执"}catch{o.textContent="请求未完成；请核对授权及已提交记录，勿重复操作"}finally{busy=false;b.forEach(x=>x.disabled=false)}}b.forEach(x=>x.addEventListener("click",()=>go(x.dataset.op)));</script></body></html>';
  return new Response(html,{headers:{...secureHeaders,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
 };
}
