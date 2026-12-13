const el=id=>document.getElementById(id),api='/api/world/city-museum';
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const title={'park-walk':'银杏树下散步','book-club':'街坊读书会','photo-meet':'街景摄影交流'};
const mark={brief:'消息',local:'街坊观察',guide:'办事提示'};
const phase={plan:'尚未开始',open:'登记时段内',past:'登记时段已过',cancelled:'已取消',unknown:'来源待核'};
const stamp=t=>new Date(t+28800000).toISOString().slice(0,16).replace('T',' ');
const year=t=>Number(stamp(t).slice(0,4));
let busy=false,seq=0,where='',abort;
const status=text=>el('status').textContent=text;
function reset(){
 for(const k of ['login','curate','source','timeline'])el(k).hidden=true;
 for(const k of ['list','source','drafts'])el(k).replaceChildren();
}
function render(x){
 reset();
 el('login').hidden=x.authenticated;el('curate').hidden=!x.authenticated;
 if(!x.eligible.length)el('drafts').append(node('p','暂无可入馆的活动快讯。'));
 for(const c of x.eligible){
   const a=node('article',''),b=node('button','确认公开入馆');
   const body={action:'archive',post:c.post,proof:c.proof,requestId:crypto.randomUUID()};
   b.onclick=()=>go('',body);
   a.append(node('h3',title[c.kind]+' · '+mark[c.mark]),node('p','发布 '+stamp(c.published)+' · 登记开始 '+stamp(c.starts)),node('p','当前状态：'+phase[c.phase]),b);el('drafts').append(a);
 }
 el('timeline').hidden=false;el('input').value=x.period;el('year').textContent=x.period+' 年';
 for(const side of ['older','newer']){
   const t=x[side];el(side).disabled=t==null;el(side).hidden=t==null;
   if(t!=null){el(side).textContent=side==='older'?'← '+year(t):year(t)+' →';el(side).onclick=()=>go('?year='+year(t))}
 }
 for(const r of x.items){
   const a=node('article','');
   a.append(node('strong','馆藏第 '+r.serial+' 号 · 第 '+r.edition+' 版'),node('h3',title[r.kind]+' · '+mark[r.mark]),
    node('p','快讯发布 '+stamp(r.published)),node('p','入馆冻结 '+stamp(r.frozen)),
    node('p','登记时段 '+stamp(r.starts)+' 至 '+stamp(r.ends)),node('p','入馆时：'+phase[r.phase]));
   if(r.current!==r.phase)a.append(node('strong','日历现况：'+phase[r.current]));
   if(r.removed)a.append(node('p','快讯已撤回 · '+stamp(r.removed)));
   else if(!r.missing){const b=node('button','查阅快讯原件');b.onclick=()=>go('?original='+r.post);a.append(b)}
   el('list').append(a);
 }
 if(!x.items.length)el('list').append(node('p','这页还没有馆藏。'));
 el('more').hidden=!x.before;el('more').onclick=()=>go('?year='+x.period+'&before='+x.before);
}
function inspect(x){
 const s=el('source'),r=x.source;s.hidden=false;s.replaceChildren(node('h2','社区快讯原件'));
 if(r.removed)s.append(node('p','原件已于 '+stamp(r.removed)+' 撤回。'));
 else s.append(node('h3',title[r.kind]+' · '+mark[r.mark]),node('p','发布 '+stamp(r.published)+' · 第 '+r.edition+' 版'),node('p','登记时段 '+stamp(r.starts)+' 至 '+stamp(r.ends)),node('strong','当前日历：'+phase[r.current]));
 const b=node('button','收起原件');b.onclick=()=>{s.hidden=true};s.append(node('p',''),b);s.focus();
}
async function go(query='',body){
 if(busy)return;busy=true;const tag=++seq;abort=new AbortController();
 const lock=x=>document.querySelectorAll('button,input').forEach(n=>n.disabled=x);
 lock(true);status('正在核对馆藏…');
 async function fetchOne(q,op){
   const res=await fetch(api+q,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(12000)]),
    ...(op?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(op)}:{})});
   const v=await res.json();if(!v.ok||!res.ok)throw Error(v.error||'暂不可用。');return v;
 }
 try{
   const x=await fetchOne(query,body);if(tag!==seq)return;
   if(x.source){inspect(x);status('已查阅最新公开状态。');return}
   const q=body?'?year='+year(x.frozen):query;
   const data=body?await fetchOne(q):x;if(tag!==seq)return;
   where=q;render(data);status((body?'已入馆，第 '+x.serial+' 号。':'')+'世界时间 '+stamp(data.worldMs));
 }catch(e){
   if(tag!==seq)return;
   reset();status(/[\u4e00-\u9fa5]/.test(e.message)?e.message:'无法确认，请刷新馆藏。');
 }finally{if(tag===seq){busy=false;lock(false)}}
}
el('jump').onsubmit=e=>{e.preventDefault();go('?year='+el('input').value)};
el('refresh').onclick=()=>go(where);el('today').onclick=()=>go();
window.addEventListener('pagehide',()=>{seq++;abort?.abort();reset();busy=false});
window.addEventListener('pageshow',e=>{if(e.persisted)go()});
go();
