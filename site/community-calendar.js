const $=id=>document.getElementById(id);
const status=$('status');
const route='/api/world/community-calendar';
const timeFmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const stamp=n=>timeFmt.format(new Date(n));
const labels={cancelled:'已取消',ended:'已结束',running:'进行中',upcoming:'未开始'};
let data=null,working=false;
const pending=new Map();
function tag(name,text){const n=document.createElement(name);if(text)n.textContent=text;return n;}
function buttons(disabled){working=disabled;document.querySelectorAll('button,select,input').forEach(n=>n.disabled=disabled);}
function eventCard(e,controls){
  const kind=data.kinds[e.kind];if(!kind)return null;
  const row=tag('article');row.className='event';
  const summary=tag('div');summary.append(tag('h3',kind.name),tag('p',kind.venue+' · '+stamp(e.startMs)),tag('p',labels[e.status]+' · '+e.booked+'/'+e.capacity+' 人'+(e.role==='organizer'?' · 你发起的':e.role==='guest'?' · 你已报名':'')));
  row.append(summary);
  if(!controls||e.status!=='upcoming'||!data.authenticated)return row;
  let action,label;
  if(e.role==='organizer'){action='cancel';label='取消活动';}
  else if(e.role==='guest'){action='leave';label='退出活动';}
  else if(e.booked<e.capacity){action='join';label='报名';}
  if(action){
    const b=tag('button',label);b.type='button';b.setAttribute('aria-label',label+'：'+kind.name+' '+stamp(e.startMs));
    if(action==='cancel')b.className='danger';
    b.onclick=()=>{if(action==='cancel'){const yes=window.confirm('取消「'+kind.name+'」？活动会从街区日历撤下，报名人仍可查看取消状态。');if(!yes)return;}void submit({action,eventId:e.id});};
    row.append(b);
  }
  return row;
}
function render(d){
  data=d;
  $('clock').textContent='街区时间 '+stamp(d.worldMs)+'（UTC+8）';
  for(const [id,list,empty,controls] of [['events',d.events,'接下来还没有活动。',true],['mine',d.mine,'还没有组织或报名的活动。',false]]){
    const rows=list.map(x=>eventCard(x,controls)).filter(Boolean);
    $(id).replaceChildren(...(rows.length?rows:[tag('p',empty)]));
  }
  $('signin').hidden=d.authenticated;
  $('create').hidden=!d.authenticated;
  $('personal').hidden=!d.authenticated;
  if(!d.authenticated)return;
  const previousKind=$('kind').value,previousStart=$('start').value;
  $('kind').replaceChildren(...Object.entries(d.kinds).map(([value,{name,venue}])=>new Option(name+' · '+venue,value)));
  if(Object.hasOwn(d.kinds,previousKind))$('kind').value=previousKind;
  const H=1800000,first=Math.ceil((d.worldMs+7200000)/H)*H;
  const times=Array.from({length:24},(_,i)=>first+i*2*H);
  const earlier=Number(previousStart);
  if(earlier>=d.worldMs+900000&&earlier<first)times.unshift(earlier);
  $('start').replaceChildren(...times.map(x=>new Option(stamp(x),String(x))));
  if(times.includes(earlier))$('start').value=previousStart;
}
async function fetchJson(opt){
  const r=await fetch(route,{cache:'no-store',credentials:'same-origin',...opt});
  let body;
  try{body=await r.json();}catch{throw new Error('没能连接日历。');}
  if(!r.ok||body.ok!==true){
    const e=new Error(body.error||'操作未完成。');e.http=r.status;throw e;
  }
  return body;
}
async function load(){
  const d=await fetchJson();
  if(!Number.isSafeInteger(d.worldMs)||!d.kinds||!Array.isArray(d.events)||!Array.isArray(d.mine))throw new Error('日历数据暂未就绪。');
  render(d);
}
async function refresh(){
  if(working)return;
  buttons(true);status.textContent='正在更新日历…';
  try{await load();status.textContent='';}
  catch(e){status.textContent=e.message||'日历暂不可用。';}
  finally{buttons(false);}
}
async function submit(op){
  if(working||!data?.authenticated)return;
  const key=JSON.stringify(op);
  if(!pending.has(key)){
    if(pending.size>=20)pending.delete(pending.keys().next().value);
    pending.set(key,crypto.randomUUID());
  }
  buttons(true);status.textContent='正在保存…';
  try{
    await fetchJson({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...op,requestId:pending.get(key)})});
    pending.delete(key);
    try{await load();status.textContent=({create:'活动已发布。',join:'已报名。',leave:'已退出。',cancel:'已取消。'})[op.action];}
    catch{status.textContent='已保存，刷新可查看最新日历。';}
  }catch(e){
    if(e.http&&e.http<500&&e.http!==429)pending.delete(key);
    if(e.http===409||e.http===401)try{await load();}catch{}
    status.textContent=e.http?e.message:'没有收到确认，可按原选项重试。';
  }finally{buttons(false);}
}
$('create').addEventListener('submit',e=>{
  e.preventDefault();
  void submit({action:'create',kind:$('kind').value,startMs:Number($('start').value),capacity:Number($('capacity').value)});
});
$('reload').onclick=refresh;
void refresh();
