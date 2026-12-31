import {pilotSession} from './world63-pop-panel-session.mjs';
// Protected pilot page body only; caller must authenticate via ordinary
// authorized dedicated account and select isolated D1. No mount in game.
export const utilityPilotEndpoint='/api/world/world63/pop-multi-service/utility';
const byRole=Object.freeze({resident:['walk','report'],clerk:['walk','sign-in','dispatch','verify'],technician:['walk','sign-in','diagnose','replace']});
export const utilityActions=role=>Object.hasOwn(byRole,role)?[...byRole[role]]:[];
export function utilityIntent(role,p){
 if(!Object.hasOwn(byRole,role)||!p||Object.getPrototypeOf(p)!==Object.prototype||!byRole[role].includes(p.action)||!Number.isSafeInteger(p.revision)||p.revision<0||Object.keys(p).some(k=>!['action','revision','choice'].includes(k)))return null;
 const simple=['walk','sign-in'].includes(p.action);if(simple?p.choice!==undefined:!['fixtureA','fixtureB'].includes(p.choice))return null;
 return {op:p.action,actor:role,rev:p.revision,...(simple?{}:{fixture:p.choice})};
}
function client(session){
 const endpoint=location.pathname.slice(0,-3),root=document.querySelector('main'),out=root.querySelector('output'),detail=root.querySelector('pre'),actions=root.querySelector('section'),refresh=root.querySelector('button');
 const roles={clerk:'办事员',technician:'维修员',resident:'报障居民'},opts={fixtureA:'培训模块 A',fixtureB:'培训模块 B'},labels={walk:'继续步行','sign-in':'到岗签到',report:'提交报障',dispatch:'分派工单',diagnose:'检查模块',replace:'更换训练模块',verify:'独立复核'},states={'reported':'已报障','dispatched':'已分派','diagnosed':'已诊断','awaiting-review':'待复核','training-repair-confirmed':'培训维护已确认'};
 const allowed={resident:['walk','report'],clerk:['walk','sign-in','dispatch','verify'],technician:['walk','sign-in','diagnose','replace']};
 let cur=null;
 const guard=session({refresh,controls:actions,detail,status:out,clear:()=>{cur=null}});

 const arrive=(v,k)=>v.people?.[k]?.phase==='arrived';
 const valid=v=>v?.ok===true&&v.formal===false&&v.synthetic===true&&v.profession==='utility'&&typeof v.role==='string'&&Object.hasOwn(roles,v.role)&&Number.isSafeInteger(v.view?.seq)&&v.view.ok===true&&v.view.synthetic===true&&v.view.scope==='municipal-lighting-training-bench'&&v.view.seq>=0&&v.view.actualUtilityNetwork===false&&v.view.formal===false&&v.view.formalJobsCreated===0&&v.view.people&&Array.isArray(v.actions)&&v.actions.every(x=>allowed[v.role].includes(x));
 function visible(v,k,a,f){
  if(a==='walk')return !arrive(v,k);
  if(a==='sign-in')return arrive(v,k)&&!v.duties[k];
  if(!arrive(v,'resident')||!v.duties.clerk)return false;
  const x=v.cases[f];
  return a==='report'?!x:a==='dispatch'?x?.state==='reported'&&!!v.duties.technician:a==='diagnose'?x?.state==='dispatched'&&!!v.duties.technician:a==='replace'?x?.state==='diagnosed'&&v.stock>0&&!!v.duties.technician:a==='verify'&&x?.state==='awaiting-review';
 }
 function render(data){
  const v=data.view,k=data.role,lines=[v.site+' · '+v.departmentName,'本会话：'+roles[k],'独立培训台，不是实际供电设施或正式职业任命。'];
  for(const [r,p] of Object.entries(v.people))lines.push(roles[r]+'：'+(p.phase==='arrived'?'已到岗/窗口':'步行途中')+' · '+p.walkedMetres.toFixed(1)+' 米 · '+p.doors+' 道门'+(v.duties[r]?' · 已签到':''));
  lines.push('训练模块库存 '+v.stock+' 件 · 独立材料成本 '+v.cost+' 联邦币 · 工时 '+v.staffMinutes+' 分钟');
  for(const [id,c] of Object.entries(v.cases))lines.push(opts[id]+'：'+states[c.state]+(c.state==='diagnosed'&&!v.stock?' · 缺配件':''));
  detail.textContent=lines.join('\n');actions.replaceChildren();
  for(const a of data.actions)for(const f of ['walk','sign-in'].includes(a)?[undefined]:Object.keys(opts)){
   if(!visible(v,k,a,f))continue;const b=document.createElement('button');b.type='button';b.dataset.utilityAction=a;if(f)b.dataset.utilityChoice=f;b.textContent=labels[a]+(f?' · '+opts[f]:'');b.onclick=()=>{if(cur===data)call(a,f)};actions.append(b);
  }
  if(!actions.children.length){const p=document.createElement('p');p.textContent='没有当前可执行动作。其他角色完成或材料就绪后刷新。';actions.append(p)}
 }
 async function call(a,f){const token=guard.begin();if(!token)return;
  const timer=setTimeout(()=>token.abort(),15000);
  try{if(a&&(!cur||!visible(cur.view,cur.role,a,f)))return;
   const req=a&&{action:a,revision:cur.view.seq,...(f?{choice:f}:{})};
   actions.replaceChildren();detail.textContent='';out.textContent='正在核对当前状态…';
   const r=await fetch(endpoint,{signal:token.signal,method:req?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Xile-Map-Mode':'national-63',...(req?{'Content-Type':'application/json','X-Xile-Expected-Role':cur.role}:{})},...(req?{body:JSON.stringify(req)}:{})});
   const v=await r.json();if(!guard.current(token))return;
   if(token.signal.aborted||!r.ok||!valid(v)||cur&&(v.role!==cur.role||(req?v.view.seq!==cur.view.seq+1:v.view.seq<cur.view.seq))){guard.forget('请刷新核对试点权限与记录。');return}
   cur=v;render(v);out.textContent=req?'服务器已记录。':'服务器状态已读取。';
  }catch{if(guard.current(token))guard.forget('连接失败，请刷新核对。')}finally{clearTimeout(timer);guard.finish(token)}
 }
 refresh.onclick=()=>call();call();
}
export function utilityPanel(){
 const nonce=crypto.randomUUID().replaceAll('-',''),html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>公共照明维护培训</title><style nonce="'+nonce+'">body{font:16px system-ui;max-width:48rem;margin:1.5rem auto;padding:0 1rem}button{padding:.65rem;margin:.25rem;max-width:100%;min-height:44px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}section{display:flex;flex-wrap:wrap;gap:.25rem}</style><main><h1>公共照明维护培训</h1><button>刷新</button><output aria-live="polite"></output><pre></pre><section></section></main><script nonce="'+nonce+'">('+client.toString()+')('+pilotSession.toString()+')</script></html>';
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; connect-src 'self'; style-src 'nonce-"+nonce+"'; script-src 'nonce-"+nonce+"'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
