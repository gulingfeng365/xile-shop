import {createLibraryOwner} from './world63-pop-library-owner.mjs';
export const libraryPath='/api/world/world63/pop-library-pilot';
const roles=['teacher','staff'],actions={teacher:['start-commute','advance-commute','check-in','wait-for-shift','request','note','return'],staff:['start-commute','advance-commute','check-in','wait-for-shift','issue','inspect']};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(n,out)=>Response.json(out,{status:n,headers}),bad=(n,code)=>reply(n,{ok:false,formal:false,code});
function panel(role){return new Response(`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>独立教学借阅服务</title><main><h1>云埠大学图书角独立借阅试点</h1><p>仅虚构试点记录，只使用合成书目副本，不影响正式书架、工资或钱包。</p><p id="notice" role="status"></p><label>选答：<select id="answer" aria-label="读书选答"></select></label><div id="controls"></div></main><style>body{font:16px system-ui;margin:16px}button{padding:12px;border:1px solid #656565;margin:4px}#controls{display:flex;flex-wrap:wrap;gap:4px}p{overflow-wrap:anywhere}</style><script>
const base=${JSON.stringify(libraryPath)},role=${JSON.stringify(role)},labels={"start-commute":"从家出发","advance-commute":"继续步行","check-in":"签到","wait-for-shift":"等候上班","request":"申请借阅","issue":"核对并借出","note":"保存读书笔记","return":"归还图鉴","inspect":"归还核验"},stage={"available":"在架","requested":"已申请","loaned":"已借出","noted":"已记读书笔记","awaiting-inspection":"归还待核验","returned":"已归还入架"};
const note=document.querySelector('#notice'),buttons=document.querySelector('#controls');let busy=false;
async function run(action){if(busy)return;busy=true;buttons.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{const body=action?{action,...(['start-commute','advance-commute','check-in','wait-for-shift'].includes(action)?{requestId:crypto.randomUUID()}:(action==="note"?{answer:document.querySelector("#answer").value}:{}))}:null;
 const r=await fetch(base,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},credentials:'same-origin',...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();
 if(!r.ok||j.formal!==false||j.role!==role){note.textContent='当前条件不满足，请刷新后再试。';return}const v=j.view,p=v.scene;
 const select=document.querySelector('#answer');select.replaceChildren();if(v.exercise){for(const opt of v.exercise.options){const el=document.createElement('option');el.value=opt;el.textContent=opt;select.append(el)}}
 note.textContent=v.title+'（'+v.copyNo+'） · '+stage[v.stage]+' · '+(v.exercise?v.exercise.prompt+' · ':'')+(p?.confirmedOnDuty?'已签到':p?.phase==='arrived'?'等待签到':p?'步行 '+p.walkedMetres.toFixed(1)+' 米':'尚未出发')+' · 免费借阅 · 材料成本 '+v.syntheticMoney.cost+' 联邦币 · 在架 '+v.inventory.onShelf;

 }catch{note.textContent='试点暂不可用。'}finally{busy=false;buttons.querySelectorAll('button').forEach(b=>b.disabled=false)}}
for(const key of ${JSON.stringify(actions[role])}){const b=document.createElement('button');b.textContent=labels[key];b.onclick=()=>run(key);buttons.append(b)}
const r=document.createElement('button');r.textContent='刷新';r.onclick=()=>run();buttons.append(r);run();
</script></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"}})}
export function libraryGateway({authorize}={}){
 return async(req,env)=>{
  const u=new URL(req.url),db=env?.POP_LIBRARY_DB;
  if(![libraryPath,libraryPath+'/ui'].includes(u.pathname)||u.search||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_POP_LIBRARY_ACTIVE!=='isolated-nonplayer-v1'||!db?.prepare||!db?.batch||!env.XILE_DB?.prepare||Object.entries(env).some(([k,v])=>k!=='POP_LIBRARY_DB'&&v===db))return bad(404,'not-available');
  const ids=[env.WORLD63_POP_LIBRARY_TEACHER_UID,env.WORLD63_POP_LIBRARY_STAFF_UID];if(ids.some(x=>typeof x!=='string'||!x)||new Set(ids).size!==2)return bad(404,'not-available');
  try{
   const role=roles[ids.indexOf(await authorize(req,env))];if(!role)return bad(404,'not-available');
   const owner=createLibraryOwner(db);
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
    if(walk?(Object.keys(v).length!==2||typeof v.requestId!=='string'||!/^[A-Za-z0-9_-]{16,96}$/.test(v.requestId)):(v.action==='note'?(Object.keys(v).length!==2||typeof v.answer!=='string'||v.answer.length>64):Object.keys(v).length!==1))return bad(403,'body-not-admitted');
    view=await owner.action(v,role);
   }else view=await owner.get(role);
   return view?.ok&&view.formal===false?reply(200,{ok:true,formal:false,role,view}):bad(409,'meal-action-unavailable');
  }catch{return bad(503,'pilot-unavailable')}
 }
}
