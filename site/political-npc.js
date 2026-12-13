const byId = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('zh-CN');
const total = 25000000;
const asDate = t => new Date(t + 28800000).toISOString().slice(0,10);
const labels = {
  resident:'居民', volunteer:'志愿者', 'worker-representative':'职工代表',
  association:'协会成员', journalist:'记者', 'civil-servant':'公务员',
  'poll-worker':'投票站工作人员', scholar:'学者', organizer:'组织者', 'party-member':'党团成员'
};
const within = (x,a,b) => Number.isSafeInteger(x) && x>=a && x<=b;
const valid = (data,n) => {
  const p=data?.profile, s=data?.shard;
  return data?.ok===true && data.total===total && data.ordinal===n && p && s &&
    typeof p.cid==='string' && /^PN[0-9]{9}$/.test(p.cid) && data.uid===p.cid &&
    within(p.age,0,9999) && within(p.district,0,7) && within(p.station,0,127) &&
    Math.floor(p.station/16)===p.district && Number.isSafeInteger(p.birthMs) &&
    Number.isSafeInteger(data.worldMs) && p.birthMs<=data.worldMs &&
    typeof p.education==='string' && typeof p.occupation==='string' &&
    Object.hasOwn(labels,p.role) && within(s.number,1,s.count) && within(s.count,1,total) &&
    within(s.first,1,n) && within(s.last,n,total);
};
let current=0, task=0, active;
function message(text,bad=false) {
  byId('status').textContent=text;
  byId('status').className=bad?'bad':'';
}
function show(data) {
  const {profile:p,shard:s,ordinal:n}=data;
  byId('cid').textContent=p.cid;
  byId('role').textContent=labels[p.role];
  byId('cutoff').textContent='名册基准日 '+asDate(data.worldMs)+' · 游戏时间（UTC+8）';
  const facts=byId('facts');
  facts.replaceChildren();
  for(const [term,value] of [
    ['基准日年龄',p.age+' 岁'],['出生日期',asDate(p.birthMs)],['所属区编号',String(p.district).padStart(2,'0')],
    ['教育阶段',p.education],['职业或状态',p.occupation],['站点编号',String(p.station).padStart(3,'0')]
  ]){
    const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=term;
    dd.textContent=value;
    row.append(dt,dd);
    facts.append(row);
  }
  byId('partition').textContent='第 '+s.number+' / '+s.count+' 卷 · 序号 '+fmt.format(s.first)+' 至 '+fmt.format(s.last);
  byId('census').textContent='共 '+fmt.format(data.total)+' 名虚构居民，按序号逐条查阅。';
  current=n;
  byId('profile').hidden=false;
  byId('browse').hidden=false;
  byId('prev').disabled=n===1;
  byId('next').disabled=n===total;
  message('第 '+fmt.format(n)+' 位 · '+p.cid+' · '+labels[p.role]);
}
async function open(raw) {
  const seq=++task;
  active?.abort();
  const value=String(raw).trim(), n=Number(value);
  byId('profile').hidden=true;
  byId('browse').hidden=true;
  if(!/^[0-9]{1,8}$/.test(value)||!within(n,1,total)){
    byId('ordinal').setAttribute('aria-invalid','true');
    message('序号应为 1 至 25,000,000 的整数。',true);
    byId('ordinal').focus();
    return;
  }
  byId('ordinal').removeAttribute('aria-invalid');
  byId('ordinal').value=String(n);
  message('正在查阅第 '+fmt.format(n)+' 位…');
  const controller=active=new AbortController();
  const timing=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch('/api/world/political-npc?ordinal='+n,{
      credentials:'omit',redirect:'error',signal:controller.signal
    });
    if (!response.ok)throw Error();
    const data=await response.json();
    if(seq!==task)return;
    if(!valid(data,n))throw Error();
    show(data);
  }catch{
    if(seq===task)message('暂时未能调出这份档案，请稍后再查。',true);
  }finally{clearTimeout(timing)}
}
byId('lookup').onsubmit=e=>{e.preventDefault();open(byId('ordinal').value)};
byId('prev').onclick=()=>open(current-1);
byId('next').onclick=()=>open(current+1);
byId('sample').onclick=()=>open(1+Math.floor(Math.random()*total));
window.addEventListener('pagehide',()=>{task++;active?.abort()});
window.addEventListener('pageshow',e=>{if(e.persisted)open(current||1)});
open(1);
