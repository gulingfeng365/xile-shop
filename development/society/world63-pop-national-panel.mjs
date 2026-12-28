export const nationalPilotHTML=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全国人口职业模拟（独立试点）</title><style>body{margin:0;padding:1rem;background:#f3f5f9;color:#233141;font:16px system-ui,sans-serif}main{margin:auto;max-width:720px}section{background:white;border-radius:10px;padding:1rem;margin:1rem 0}button{font:inherit;min-height:46px;padding:.6rem;margin:.25rem}progress{width:100%;height:20px}table{width:100%;text-align:left}td{padding:.3rem;border-bottom:1px solid #ddd}#notice{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><main><h1>全国人口与职业模拟</h1><p>独立合成试点 · 全国模型非正式雇员名单；不会改变普通玩家、钱包或正式世界时钟。</p><section><b id="status">正在核对…</b><p id="summary"></p><progress id="progress" max="296" value="0"></progress><p><button id="start">启动下一合成年</button><button id="step">推进一地区</button><button id="run">推进 16 地区</button><button id="stop">暂停</button><button id="refresh">刷新状态</button></p><p id="notice" role="status"></p></section><section><h2>当前模型人口</h2><table id="counts"></table></section><section><h2>教育与职业资格模型</h2><p id="education-status">待核对。</p><table id="education-counts"></table><p>仅合成受教育年数与工作经验，不发正式学历、证书或工资。兼职培训按模型容量，不自动改变现任岗位。</p></section></main><script src="/occupation-national-pilot/panel.js" defer></script></body></html>`;
export const nationalPilotJS=`const $=id=>document.getElementById(id);
const labels=['政务','警务','司法','金融','医疗','教育','商业','制造','交通物流','建设服务','农业','传媒文化'],names={minor:'未成年',retired:'退休',unemployed:'待业',otherInactive:'其他非劳动人口',unclassified:'未分类',...Object.fromEntries(labels.map((x,i)=>['employed:'+i,x]))};
const educationNames={school:'在校基础教育',postsecondary:'在校高等教育',vocational:'兼职职业培训',earlyChildren:'未满6岁',education0to8:'已完成教育0–8年',education9to11:'已完成教育9–11年',education12to15:'已完成教育12–15年',education16plus:'已完成教育16年以上',experiencedWorkers5plus:'5年以上经验在岗'};
const nat=n=>Number.isSafeInteger(n)&&n>=0,denied=Symbol();
let state=null,active=null,suspended=document.hidden;
function buttons(){
 const locked=!!active||suspended||document.hidden;
 $('start').disabled=locked||!state?.complete||state.year>=20;
 $('step').disabled=locked||!state||state.complete;
 $('run').disabled=$('step').disabled;
 $('stop').disabled=!active?.batch||active.stop;
 $('refresh').disabled=locked;
}
function clear(message){
 state=null;
 $('summary').textContent=$('notice').textContent=$('education-status').textContent='';
 $('counts').replaceChildren();$('education-counts').replaceChildren();
 $('progress').value=0;$('status').textContent=message;
}
const current=job=>active===job&&!suspended&&!document.hidden;
async function request(job,command){
 if(!current(job))throw denied;
 const options={credentials:'same-origin',cache:'no-store',redirect:'error',signal:job.controller.signal};
 if(command)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
 const response=await fetch('/occupation-national-pilot/api',options);
 if(!current(job)||[401,403,404].includes(response.status))throw denied;
 if(!response.ok)throw Error('unavailable');
 const d=await response.json();
 if(!current(job)||d?.ok!==true||d.synthetic!==true||d.formal!==false)throw denied;
 return d;
}
async function read(job){
 const d=await request(job);
 if(!current(job))return;
 const keys=Object.keys(names),e=d.education;
 if(!nat(d.revision)||d.revision<(state?.revision??0)||!nat(d.year)||d.year>20||
    d.totalDistricts!==296||!nat(d.completedDistricts)||d.completedDistricts>296||d.complete!==(d.completedDistricts===296)||
    d.population!==25000000||!nat(d.cohorts)||d.paid!==0||d.formalWorkersChanged!==0||
    !keys.every(k=>nat(d.counts?.[k]))||keys.reduce((sum,k)=>sum+d.counts[k],0)!==d.population||
    e&&(e.year!==d.year||e.totalDistricts!==296||!nat(e.coverageDistricts)||e.coverageDistricts>d.completedDistricts||
        e.complete!==(e.coverageDistricts===296)||e.formalCredentialsCreated!==0||
        e.coverageDistricts>0&&!e.counts||!Object.values(e.counts??{}).every(nat)))throw Error('unverified');
 state=d;
 $('status').textContent='合成第 '+d.year+' 年 · '+(d.complete?'无待推进地区':'尚有 '+(296-d.completedDistricts)+' 区待推进');$('summary').textContent='人口 '+d.population.toLocaleString()+' · '+d.cohorts.toLocaleString()+' 合成组 · 63 市/296 区 · 版本 '+d.revision;$('progress').value=d.completedDistricts;
 $('counts').replaceChildren(...Object.keys(names).map(k=>{const row=document.createElement('tr'),a=document.createElement('td'),b=document.createElement('td');a.textContent=names[k]||k;b.textContent=d.counts[k].toLocaleString();row.append(a,b);return row}));
 $('education-status').textContent=e?.coverageDistricts?'取得 '+e.coverageDistricts+'/'+e.totalDistricts+' 区模型教育统计'+(e.complete?'（全量）':'（部分区域；非全国值）'):'新教育规则从下一完整合成年开始。';$('education-counts').replaceChildren(...Object.entries(e?.counts||{}).map(([k,v])=>{const row=document.createElement('tr'),a=document.createElement('td'),b=document.createElement('td');a.textContent=educationNames[k]||k;b.textContent=v.toLocaleString();row.append(a,b);return row}));
}
async function send(job,op){
 const before=state;
 const d=await request(job,{id:crypto.randomUUID(),op,expectedRevision:before.revision});
 if(!current(job))return;
 const x=d.receipt;
 if(!x||x.revision!==before.revision+1||x.year!==before.year+(op==='start'?1:0)||
    x.completedDistricts!==(op==='start'?0:before.completedDistricts+1))throw Error('unconfirmed');
 $('notice').textContent='已确认：'+(x.district||'合成时钟')+' · 年龄组 '+(x.ageCohorts||0)+' · 毕业 '+(x.graduates||0)+' · 退休 '+(x.retirees||0)+' · 模拟录用 '+(x.modeledHires||0)+'；未发正式工资。'+(x.learning?' 入学 '+x.learning.schoolEnrolled+'、模拟学习年数 '+x.learning.schoolCredits+' 人年、完成职业培训 '+x.learning.trainingCompleted+'、在岗经验 '+x.learning.experienceCredits+' 人年（不代表正式资格）。':'');
 state={...before,revision:x.revision,year:x.year,completedDistricts:x.completedDistricts,complete:x.completedDistricts===296};
 $('progress').value=x.completedDistricts;
}
async function run(op=null,n=0){
 if(active||suspended||document.hidden||op&&(!state||$('step').disabled&&op==='step'||$('start').disabled&&op==='start'))return;
 const job=active={controller:new AbortController(),batch:n>1,stop:false};
 $('notice').textContent='';buttons();
 try{
  try{
   for(let i=0;i<n&&current(job)&&!job.stop;i++){
    if(op==='step'&&state.complete)break;
    await send(job,op);
   }
  }catch(error){
   if(!current(job)||error===denied)throw error;
   $('notice').textContent='上一步结果未确认，已停止连续推进，正在核对服务器进度。';
  }
  if(!current(job))return;
  job.batch=false;buttons();await read(job);
  if(current(job)&&job.stop)$('notice').textContent+=' 已暂停。';
 }catch(error){
  if(current(job))clear(error===denied?'当前登录或试点权限待核验，请刷新。':'无法确认全国进度，请刷新后继续。');
 }finally{
  if(active===job){active=null;buttons()}
 }
}
function suspend(){
 suspended=true;active?.controller.abort();active=null;
 clear('已暂停，返回后重新核对全国进度。');buttons();
}
function resume(){
 if(document.hidden||!suspended)return;
 suspended=false;run();
}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',event=>{if(event.persisted)resume()});
$('start').onclick=()=>run('start',1);
$('step').onclick=()=>run('step',1);
$('run').onclick=()=>run('step',16);
$('stop').onclick=()=>{
 if(!active?.batch)return;
 active.stop=true;buttons();$('notice').textContent='完成当前请求后暂停；现有进度不会丢失。';
};
$('refresh').onclick=()=>run();
buttons();run();`;
