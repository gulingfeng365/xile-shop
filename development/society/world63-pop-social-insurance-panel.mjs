import {pilotSession} from './world63-pop-panel-session.mjs';
// Protected pilot page body only; caller must authenticate via ordinary
// authorized dedicated account and select isolated D1. No mount in game.
export const insurancePilotEndpoint='/api/world/world63/pop-multi-service/social-insurance';
const byRole=Object.freeze({resident:['walk','file','collect'],clerk:['walk','sign-in','assess'],reviewer:['walk','sign-in','review']});
export const insuranceActions=role=>Object.hasOwn(byRole,role)?[...byRole[role]]:[];
export function insuranceIntent(role,p){
 if(!Object.hasOwn(byRole,role)||!p||Object.getPrototypeOf(p)!==Object.prototype||!byRole[role].includes(p.action)||!Number.isSafeInteger(p.revision)||p.revision<0||Object.keys(p).some(k=>!['action','revision','choice'].includes(k)))return null;
 const simple=['walk','sign-in'].includes(p.action);if(simple?p.choice!==undefined:!['qualified','missingMonths','duplicateMonth','wrongClaimant'].includes(p.choice))return null;
 return {op:p.action,actor:role,rev:p.revision,...(simple?{}:{claim:p.choice})};
}
function client(session){
 const endpoint=location.pathname.slice(0,-3),root=document.querySelector('main'),out=root.querySelector('output'),detail=root.querySelector('pre'),actions=root.querySelector('section'),refresh=root.querySelector('button');
 const roles={clerk:'办事员',reviewer:'科长',resident:'申领居民'},opts={qualified:'六个月资料',missingMonths:'缺月资料',duplicateMonth:'重复月份',wrongClaimant:'归属不符'},
 labels={walk:'继续步行','sign-in':'到岗签到',file:'提交申请',assess:'核对缴费资料',review:'独立复核',collect:'领取通知'},
 states={filed:'已申请','awaiting-independent-review':'待独立复核','training-eligibility-notice':'培训资格通知',returned:'已退件'},
 reasons={'insufficient-training-months':'培训月数不足','duplicate-period':'重复缴费月份','claimant-mismatch':'申请人归属不符'};
 const allowed={resident:['walk','file','collect'],clerk:['walk','sign-in','assess'],reviewer:['walk','sign-in','review']};
 let cur=null;
 const guard=session({refresh,controls:actions,detail,status:out,clear:()=>{cur=null}});
 const arrive=(v,k)=>v.people?.[k]?.phase==='arrived';
 const valid=v=>v?.ok===true&&v.formal===false&&v.synthetic===true&&v.profession==='social-insurance'&&Object.hasOwn(roles,v.role)&&Number.isSafeInteger(v.view?.seq)&&v.view.seq>=0&&v.view.grantsFormalBenefit===false&&v.view.formal===false&&v.view.people&&Array.isArray(v.actions)&&v.actions.every(x=>allowed[v.role].includes(x));
 function visible(v,k,a,f){
  if(a==='walk')return !arrive(v,k);if(a==='sign-in')return arrive(v,k)&&!v.duties[k];if(!arrive(v,'resident')||!v.duties.clerk)return false;
  const x=v.cases[f];return a==='file'?!x:a==='assess'?x?.state==='filed':a==='review'?x?.state==='awaiting-independent-review'&&!!v.duties.reviewer:a==='collect'&&['returned','training-eligibility-notice'].includes(x?.state)&&!x.collected;
 }
 function render(data){
  const v=data.view,k=data.role,lines=[v.site+' · '+v.departmentName,'本角色：'+roles[k],'以下缴费金额、月数及资格规则均为合成例，不签发正式资格、不发待遇。'];
  for(const [r,p] of Object.entries(v.people))lines.push(roles[r]+'：'+(p.phase==='arrived'?'已到岗/窗口':'步行途中')+' · '+p.walkedMetres.toFixed(1)+' 米 · '+p.doors+' 道门'+(v.duties[r]?' · 已签到':''));
  lines.push('独立行政成本 '+v.administrativeCost+' 联邦币 · 工时 '+v.staffMinutes+' 分钟 · 实际发放待遇 0 联邦币');
  for(const [id,c] of Object.entries(v.cases))lines.push(opts[id]+'：'+states[c.state]+(c.assessment?' · 核对 '+c.assessment.months+' 个月 · 合成缴费 '+c.assessment.contribution+' 联邦币':'')+(c.assessment?.reason?' · '+reasons[c.assessment.reason]:'')+(c.collected?' · 已领取':''));
  detail.textContent=lines.join('\n');actions.replaceChildren();for(const a of data.actions)for(const f of ['walk','sign-in'].includes(a)?[undefined]:Object.keys(opts)){
   if(!visible(v,k,a,f))continue;const b=document.createElement('button');b.type='button';b.dataset.insuranceAction=a;if(f)b.dataset.insuranceChoice=f;b.textContent=labels[a]+(f?' · '+opts[f]:'');b.onclick=()=>{if(cur===data)call(a,f)};actions.append(b);
  }
  if(!actions.children.length){const p=document.createElement('p');p.textContent='暂无可执行动作，等待其他角色完成后刷新。';actions.append(p);}
 }
 async function call(a,f){const token=guard.begin();if(!token)return;
  try{if(a&&(!cur||!visible(cur.view,cur.role,a,f)))return;
   const req=a&&{action:a,revision:cur.view.seq,...(f?{choice:f}:{})};
   const r=await fetch(endpoint,{signal:token.signal,method:req?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Xile-Map-Mode':'national-63',...(req?{'Content-Type':'application/json'}:{})},...(req?{body:JSON.stringify(req)}:{})});
   const v=await r.json();if(!guard.current(token))return;
   if(!r.ok||!valid(v)||cur&&(v.role!==cur.role||v.view.seq<cur.view.seq)){guard.forget('请刷新核对试点权限与记录。');return}
   cur=v;render(v);out.textContent=req?'服务器已记录。':'服务器状态已读取。';
  }catch{if(guard.current(token))guard.forget('连接失败，请刷新核对。')}finally{guard.finish(token)}
 }
 refresh.onclick=()=>call();call();
}
export function insurancePanel(){
 const nonce=crypto.randomUUID().replaceAll('-',''),html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>社会保险培训窗口</title><style nonce="'+nonce+'">body{font:16px system-ui;max-width:48rem;margin:1.5rem auto;padding:0 1rem}button{padding:.65rem;margin:.25rem;max-width:100%;min-height:44px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}section{display:flex;flex-wrap:wrap;gap:.25rem}</style><main><h1>社会保险培训窗口</h1><button>刷新</button><output aria-live="polite"></output><pre></pre><section></section></main><script nonce="'+nonce+'">('+client.toString()+')('+pilotSession.toString()+')</script></html>';
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; connect-src 'self'; style-src 'nonce-"+nonce+"'; script-src 'nonce-"+nonce+"'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
