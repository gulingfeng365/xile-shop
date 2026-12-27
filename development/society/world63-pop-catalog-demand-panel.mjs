export const nationalDemandHTML=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全国职业供需独立建议</title><style>body{margin:0;background:#f3f5f9;color:#203040;font:16px system-ui,sans-serif}main{max-width:980px;margin:auto;padding:16px}section{padding:12px;margin:12px 0;background:white;border-radius:10px}h1{font-size:1.6rem}label,button,select{font:inherit}select,button{max-width:100%;min-height:44px;margin:.25rem;padding:.3rem}select{width:min(100%,440px)}button{white-space:normal}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:8px}.card{padding:10px;border:1px solid #ddd;border-radius:6px;overflow-wrap:anywhere}.card p{margin:.35rem 0}p{overflow-wrap:anywhere}small{display:block}</style></head><body><main><h1>全国职业供需独立建议</h1><p>独立合成模型与独立获准招聘报价的只读匹配。模型人数不是已任用的正式人员，不创建岗位、身份、工资或修改世界数据。</p><section><label for="district">选择地区</label><select id="district"></select><button id="refresh" type="button">刷新建议</button><p id="status" role="status">正在核对…</p><p id="summary"></p></section><section><h2>年龄与教育（匿名劳动力）</h2><div id="supply" class="grid"></div></section><section><h2>12行业：模型就业与岗位缺额</h2><div id="sectors" class="grid"></div></section><section><h2>经核验的试点工资预算</h2><p id="budget-note"></p><div id="budgets" class="grid"></div></section><section><h2>204职业明细</h2><label for="sector">筛选行业</label><select id="sector"></select><p id="role-count"></p><div id="roles" class="grid"></div></section></main><script src="/occupation-national-pilot/panel.js?view=catalog-demand" defer></script></body></html>`;
export const nationalDemandJS=`const $=id=>document.getElementById(id),fmt=v=>v==null?'未知/无核验报价':typeof v==='number'?v.toLocaleString('zh-CN'):String(v);
let view=null,districts=[],index=null,reading=null,suspended=document.hidden;const node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
function card(parent,title,lines){let e=node('article','');e.className='card';e.append(node('b',title));for(const l of lines)e.append(node('p',l));parent.append(e);}
function option(value,label){const e=node('option',label);e.value=value;return e}
function roles(){const root=$('roles');root.replaceChildren();if(!view)return;
const sector=Number($('sector').value),list=view.roles.filter(x=>x.sector===sector);
$('role-count').textContent='已列出 '+list.length+' 类（全国职业目录 '+view.roles.length+' 类）';
for(const r of list)card(root,r.title,['模型岗位：'+fmt(r.modelJobsBefore)+' → '+fmt(r.modelJobsAfter),'模型空缺：'+fmt(r.modelVacanciesBefore)+' → '+fmt(r.modelVacanciesAfter),'经核验的计划需求：'+fmt(r.approvedModelDemand),'每班报价：'+fmt(r.approvedWageOffers?.join('、')),'匿名符合资格：'+fmt(r.eligibleAnonymousBefore),'预计匹配：'+fmt(r.projectedPlacements),'正式员工：未核验']);}
function render(d,prev){view=d;
$('summary').textContent='合成第 '+d.year+' 年 · '+districts.find(x=>x.district===d.district)?.label+' · 模型人口 '+fmt(d.population)+' · 失业 '+fmt(d.modelUnemployed)+' → '+fmt(d.predictedUnemployed)+' · 预计匹配 '+fmt(d.projectedPlacements)+' 人；已付工资 '+fmt(d.paid)+' 联邦币';
$('status').textContent=d.quoteAvailable?'已核验该地区独立招聘义务与预算；模型推荐并不等于正式录用。':'该地区仅有模型岗位分布，无经核验的招聘预算与报价。';
$('supply').replaceChildren();for(const a of d.supply.age)card($('supply'),a.label,['模型人口 '+fmt(a.population),'匿名求职 '+fmt(a.seeking)]);
for(const a of d.supply.education)card($('supply'),'教育 '+a.label,['匿名求职 '+fmt(a.seeking)]);
card($('supply'),'资格',['有合成证书的匿名求职 '+fmt(d.supply.qualifiedAnonymous),'年龄未知 '+fmt(d.supply.unassignedAge)]);
$('sectors').replaceChildren();for(const s of d.sectors)card($('sectors'),s.label,['已有模型就业 '+fmt(s.modelEmployed),'模型岗位 '+fmt(s.modelJobs),'模型空缺 '+fmt(s.modelVacancies),'模拟匹配 '+fmt(s.projectedPlacements)]);
$('budgets').replaceChildren();$('budget-note').textContent=d.quoteAvailable?'获准试点单位共有预算，可负担成本的保守下界；不发工资。':'该地区暂无经核验的预算，不能根据模型空缺虚构发薪能力。';
for(const u of d.units||[])card($('budgets'),d.sectors[u.sector].label,['可供分配的共享岗位上限 '+fmt(u.sharedApprovedSeats),'保守可用工资预算 '+fmt(u.conservativeWageBudget)+' 联邦币','预计下班次成本 '+fmt(u.projectedNextShiftCost)+' 联邦币','预计余额 '+fmt(u.unallocatedBudget)+' 联邦币']);
$('sector').replaceChildren(...d.sectors.map(s=>option(s.sector,s.label)));if(prev!=='')$('sector').value=prev;roles();}
function clear(all){
 view=null;
 for(const id of ['summary','budget-note','role-count'])$(id).textContent='';
 for(const id of ['supply','sectors','budgets','roles','sector'])$(id).replaceChildren();
 if(all){index=null;districts=[];$('district').replaceChildren()}
}
const current=token=>reading===token&&!suspended&&!document.hidden;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
async function get(token,district=null){
 const init={method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:token.signal};
 // Preserve the old internal selector transport; the existing exact-route
 // adapter replaces only this request line with same-origin GET + header.
 const r=await fetch('/occupation-national-pilot/api?view=catalog-demand'+(district===null?'':'&district='+encodeURIComponent(district)),init);
 if(!current(token)||!r.ok)throw Error('unavailable');
 const d=await r.json();
 if(!current(token)||d?.ok!==true||d.formal!==false||d.synthetic!==true||!nat(d.year)||!nat(d.nationalRevision))
  throw Error('unverified');
 return d;
}
async function refresh(init=false){
 if(suspended||document.hidden)return;
 reading?.abort();
 const token=reading=new AbortController(),previous=$('district').value,sector=$('sector').value;
 clear(init);
 $('refresh').disabled=true;$('status').textContent='正在核对同年、分区和报价版本…';
 try{
  if(init){
   const d=await get(token);
   if(!current(token))return;
   if(!Array.isArray(d.districts)||d.districts.length!==296||
      d.districts.some(x=>!nat(x?.city)||x.city>=63||typeof x.label!=='string'||typeof x.district!=='string'||!/^[-A-Z0-9]{1,40}$/.test(x.district)||typeof x.quoteAvailable!=='boolean')||
      new Set(d.districts.map(x=>x.district)).size!==296||new Set(d.districts.map(x=>x.city)).size!==63||
      !d.districts.some(x=>x.district===d.defaultDistrict))throw Error('directory');
   index=d;districts=d.districts;
   $('district').replaceChildren(...districts.map(x=>option(x.district,x.label+(x.quoteAvailable?'（有报价）':''))));
   $('district').value=districts.some(x=>x.district===previous)?previous:d.defaultDistrict;
  }
  const selected=$('district').value,entry=districts.find(x=>x.district===selected);
  if(!entry)throw Error('district');
  const d=await get(token,selected);
  if(!current(token))return;
  if(d.nationalRevision!==index.nationalRevision||d.year!==index.year||d.district!==selected||d.city!==entry.city||
     d.quoteAvailable!==entry.quoteAvailable||d.commitAllowed!==false||d.formalWorkersChanged!==0||d.paid!==0||
     d.confirmedFormalWorkers!==null||!nat(d.population)||!nat(d.modelUnemployed)||d.modelUnemployed>d.population||
     (d.quoteAvailable?!nat(d.quoteRevision)||!Array.isArray(d.units):d.quoteRevision!==null||d.units!==null||d.projectedPlacements!==null))
   throw Error('source-changed');
  render(d,sector);
 }catch{
  if(!current(token))return;
  clear(true);$('status').textContent='地区、报价版本或试点权限未能核验，请刷新建议。';
 }finally{
  if(reading===token){reading=null;$('refresh').disabled=false}
 }
}
function suspend(){
 suspended=true;reading?.abort();reading=null;clear(true);
 $('status').textContent='已暂停，返回后重新核验。';$('refresh').disabled=true;
}
function resume(){if(!document.hidden&&suspended){suspended=false;refresh(true)}}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',event=>{if(event.persisted)resume()});
$('refresh').onclick=()=>refresh(true);$('district').onchange=()=>refresh();$('sector').onchange=roles;refresh(true);`;
