import {pilotSession} from './world63-pop-panel-session.mjs';
import {createResearchOwner} from './world63-pop-research-owner.mjs';
export const researchPath='/api/world/world63/pop-research-pilot';
const roles=['researcher','reviewer'],actions={researcher:['start-commute','advance-commute','check-in','wait-for-shift','collect','submit'],reviewer:['start-commute','advance-commute','check-in','wait-for-shift','review']};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(n,out)=>Response.json(out,{status:n,headers}),bad=(n,code)=>reply(n,{ok:false,formal:false,code});
function panel(role){return new Response(`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>独立科研专业服务</title><main><h1>云埠大学合成资料核算试点</h1><p>仅虚构试点记录，不是现实科研样本，不影响正式教育、钱包或工资。</p><p id="notice" role="status"></p><label>三张合成资料的平均值：<input id="mean" type="number" min="0" max="100000"></label><div id="controls"></div><button id="refresh" type="button">刷新</button></main><style>body{font:16px system-ui;margin:16px}button{padding:12px;border:1px solid #656565;margin:4px}#controls{display:flex;flex-wrap:wrap;gap:4px}p{overflow-wrap:anywhere}</style><script>
const base=${JSON.stringify(researchPath)},role=${JSON.stringify(role)},labels={"start-commute":"从家出发","advance-commute":"继续步行","check-in":"签到","wait-for-shift":"等候上班","collect":"采集资料","submit":"提交平均值报告","review":"独立审核"},stage={"waiting":"等待采集","collected":"已采集","submitted":"待审核","approved":"通过交付","rejected":"审核退回"};
const note=document.querySelector('#notice'),buttons=document.querySelector('#controls');const refresh=document.querySelector('#refresh');
const answer=document.querySelector('#answer'),mean=document.querySelector('#mean');
let confirmed=false;
const guard=(${pilotSession.toString()})({refresh,controls:buttons,status:note,detail:note,clear(){
 confirmed=false;
 if(answer){answer.replaceChildren();answer.disabled=true}
 if(mean){mean.value='';mean.disabled=true}
}});
function present(){
 if(confirmed)return;
 confirmed=true;
 if(answer)answer.disabled=false;
 if(mean)mean.disabled=false;
 for(const key of ${JSON.stringify(actions[role])}){
  const b=document.createElement('button');b.type='button';b.textContent=labels[key];
  b.onclick=()=>{if(buttons.contains(b))run(key)};
  buttons.append(b);
 }
}
async function run(action){if(action&&!confirmed)return;
 const token=guard.begin();if(!token)return;
 buttons.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{const body=action?{action,...(['start-commute','advance-commute','check-in','wait-for-shift'].includes(action)?{requestId:crypto.randomUUID()}:(action==="submit"?{answer:Number(document.querySelector("#mean").value)}:{}))}:null;
 const r=await fetch(base,{signal:token.signal,redirect:'error',cache:'no-store',method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},credentials:'same-origin',...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();
 if(!guard.current(token))return;
 if(!r.ok||j.ok!==true||j.formal!==false||j.role!==role||!j.view||j.view.formal!==false){
  guard.forget('请刷新核对当前试点身份与记录。');return;
 }
 const v=j.view,p=v.scene;present();
 note.textContent=stage[v.stage]+' · '+(v.samples?'合成资料：'+v.samples.map(x=>x.count).join('、')+' · ':'')+(v.claim!==null?'平均值提交：'+v.claim+' · ':'')+(p?.confirmedOnDuty?'已签到':p?.phase==='arrived'?'等待签到':p?'步行 '+p.walkedMetres.toFixed(1)+' 米':'尚未出发')+' · 收入 '+v.syntheticMoney.revenue+' · 成本 '+v.syntheticMoney.cost+' 联邦币';
 }catch{if(guard.current(token))guard.forget('连接中断，请刷新确认，不自动重发。')}
 finally{
  if(guard.current(token))buttons.querySelectorAll('button').forEach(b=>b.disabled=false);
  guard.finish(token);
 }
}
refresh.onclick=()=>run();run();
</script></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"}})}
export function researchGateway({authorize}={}){
 return async(req,env)=>{
  const u=new URL(req.url),db=env?.POP_RESEARCH_DB;
  if(![researchPath,researchPath+'/ui'].includes(u.pathname)||u.search||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_POP_RESEARCH_ACTIVE!=='isolated-nonplayer-v1'||!db?.prepare||!db?.batch||!env.XILE_DB?.prepare||Object.entries(env).some(([k,v])=>k!=='POP_RESEARCH_DB'&&v===db))return bad(404,'not-available');
  const ids=[env.WORLD63_POP_RESEARCH_RESEARCHER_UID,env.WORLD63_POP_RESEARCH_REVIEWER_UID];if(ids.some(x=>typeof x!=='string'||!x)||new Set(ids).size!==2)return bad(404,'not-available');
  try{
   const role=roles[ids.indexOf(await authorize(req,env))];if(!role)return bad(404,'not-available');
   const owner=createResearchOwner(db);
   if(u.pathname.endsWith('/ui')){if(req.method!=='GET')return bad(404,'not-available');return (await owner.get(role))?.ok?panel(role):bad(404,'not-available')}
   if(req.headers.get('X-Xile-Map-Mode')!=='national-63')return bad(400,'map-mode-required');
   if(!['GET','POST'].includes(req.method))return bad(405,'method');
   let view;
   if(req.method==='POST'){
    if(req.headers.get('origin')!==u.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')return bad(403,'same-origin-required');
    if(!req.body)return bad(400,'body');
    const read=req.body.getReader(),buf=new Uint8Array(512);let n=0;for(;;){const {done,value}=await read.read();if(done)break;if(n+value.length>buf.length){await read.cancel();return bad(413,'body')}buf.set(value,n);n+=value.length}
    let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)))}catch{return bad(400,'body')}
    if(!v||Array.isArray(v)||!actions[role].includes(v.action))return bad(403,'action-not-admitted');
    const walk=['start-commute','advance-commute','check-in','wait-for-shift'].includes(v.action);
    if(walk?(Object.keys(v).length!==2||typeof v.requestId!=='string'||!/^[A-Za-z0-9_-]{16,96}$/.test(v.requestId)):(v.action==='submit'?(Object.keys(v).length!==2||!Number.isInteger(v.answer)||v.answer<0||v.answer>100000):Object.keys(v).length!==1))return bad(403,'body-not-admitted');
    view=await owner.action(v,role);
   }else view=await owner.get(role);
   return view?.ok&&view.formal===false?reply(200,{ok:true,formal:false,role,view}):bad(409,'meal-action-unavailable');
  }catch{return bad(503,'pilot-unavailable')}
 }
}
