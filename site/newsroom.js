const $=id=>document.getElementById(id),api='/api/world/newsroom';
const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const when=x=>Number.isSafeInteger(x)?date.format(new Date(x)):'未记录时间';
const sourcePath={gather:'/community-calendar',notice:'/city-notices',route:'/jobs'};
const kindName={gather:'街区活动',notice:'城市建议',route:'交通图卡'};
const e=(t,s)=>{const n=document.createElement(t);if(s)n.textContent=s;return n;};
let data,nowBusy=false;
const queued=new Map(),hint=x=>{$('status').textContent=x;};
async function get(body){
 const res=await fetch(api,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const j=await res.json().catch(()=>null);
 if(!res.ok||!j?.ok)throw Object.assign(new Error(j?.error||'没有收到编辑台的确认。'),{status:res.status});
 return j;
}
function block(b){nowBusy=b;document.querySelectorAll('main button,main select').forEach(n=>n.disabled=b);$('send').disabled=b||!data?.leads?.length;}
const ref=s=>s.kind+':'+s.id;
function preview(){
 const target=data?.leads.find(n=>ref(n)===$('source').value), p=$('preview');
 if(!target){p.replaceChildren(e('p','暂时没有可供投稿的新来源。'));return;}
 p.replaceChildren(e('strong',target.title),e('p',target.event),e('p',kindName[target.kind]+' · '+when(target.time)));
}
function story(row,canWithdraw){
 const n=e('article');n.className='news';
 const band=e('p',data.marks[row.mark]+' · '+when(row.published)+(row.removed?' · 已撤回':''));band.className='label';
 const a=e('a','查看来源 ↗');a.href=sourcePath[row.source.kind]??'/life';
 n.append(band,e('h3',row.source.title),e('p',row.source.event),a);
 if(canWithdraw&&row.mine&&!row.removed){
  const b=e('button','撤回快讯');b.className='quiet';b.onclick=()=>submit({action:'withdraw',id:row.id,version:row.version});n.append(b);
 }
 return n;
}
async function refreshData(){
 const q=await get();data=q;$('clock').textContent='街区时间 '+when(q.worldMs)+'（UTC+8）';
 const prev=$('source').value,col=$('mark').value;
 $('editor').hidden=!q.authenticated;$('sign').hidden=q.authenticated;$('personal').hidden=!q.authenticated;
 $('feed').replaceChildren(...(q.headlines.length?q.headlines.map(row=>story(row,false)):[e('p','还没有已发布的街区快讯。')]));
 $('mine').replaceChildren(...(q.mine.length?q.mine.map(row=>story(row,true)):[e('p','还没有自己的快讯。')]));
 $('source').replaceChildren(...q.leads.map(s=>new Option('['+kindName[s.kind]+'] '+s.title,ref(s))));
 $('mark').replaceChildren(...Object.entries(q.marks).map(([k,v])=>new Option(v,k)));
 if(q.leads.some(s=>ref(s)===prev))$('source').value=prev;
 if(Object.hasOwn(q.marks,col))$('mark').value=col;
 $('send').disabled=!q.leads.length;preview();
}
async function refresh(){
 if(nowBusy)return;block(true);
 try{await refreshData();hint('');}
 catch(x){hint(x.message);}
 finally{block(false);}
}
async function submit(op){
 if(nowBusy||!data?.authenticated)return;
 const key=JSON.stringify(op);if(!queued.has(key)){
  if(queued.size>=20)queued.delete(queued.keys().next().value);
  queued.set(key,crypto.randomUUID());
 }
 block(true);hint('正在保存…');
 try{
  await get({...op,requestId:queued.get(key)});queued.delete(key);
  try{await refreshData();hint(op.action==='publish'?'快讯已发布。':'快讯已撤回。');}catch{hint('已保存，刷新可查看。');}
 }catch(x){
  if(x.status&&x.status<500&&x.status!==429){queued.delete(key);if(x.status===409)try{await refreshData();}catch{}}
  hint(x.message||'未收到确认，可重试。');
 }finally{block(false);}
}
$('editor').onsubmit=ev=>{ev.preventDefault();const s=data?.leads.find(x=>ref(x)===$('source').value);if(s)void submit({action:'publish',kind:s.kind,sourceId:s.id,mark:$('mark').value});};
$('source').onchange=preview;$('reload').onclick=refresh;void refresh();
