// Optional local reader for the day checkpoint. The standalone HTML export
// contains only aggregate figures. It never requests a family or a network.
function mount(){
 const $=id=>document.getElementById(id),dialog=$('family');
 const activity={home:'在家',outbound:'上班途中',working:'在岗',returning:'下班途中',shopping:'采买',
  rest:'轮休',cancelled:'未能出勤',study:'学习',retired:'退休生活',training:'参加培训',inactive:'未求职',seeking:'求职'};
 const mode={walk:'步行',bus:'车上',waiting:'候车或候岗'};
 const status={minor:'未成年',retired:'退休',student:'在读',employed:'在职',seeking:'求职',inactive:'未求职',temporary:'当天代班'};
 const reason={underfunded:'单位工资不足',unreachable:'通勤路线不可达',rest:'轮休保留岗位'};
 const events={hire:'今日入职',promotion:'今日晋升',transfer:'今日调岗',separation:'今日离职',training:'今日培训'};
 const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 const fmt=n=>n==null?'—':Number(n).toLocaleString('zh-CN');
 const kind={house:'独栋','low-rise':'低层','high-rise':'高层'};
 const show=(parent,tag,text,cl)=>{
  const el=document.createElement(tag);
  if(cl)el.className=cl;
  el.textContent=text;
  parent.append(el);
  return el;
 };
 const f=$('findSlot'),moment=$('familyTime');
 let household=null,chosen=1,pending;
 function seek(m){
  moment.value=m;
  load({slot:chosen});
 }
 function render(x){
  household=x;
  chosen=x.selected;
  f.value=chosen;
  $('homePrev').disabled=x.householdFirst===1;
  $('homeNext').disabled=x.householdFirst+x.members.length>25000000;
  $('homePlace').textContent=x.label+' · '+x.district;
  $('homeClock').textContent=clock(x.minute);
  const u=x.home;
  $('homeUnit').textContent='第 '+x.day+' 天 · '+kind[u.type]+' '+u.building+' 栋 '+u.level+' 层 '+u.door+' 号 · '+x.members.length+' 人户';
  const people=$('members');
  people.replaceChildren();
  for(const p of x.members){
   const b=show(people,'button','');
   b.type='button';
   b.setAttribute('aria-pressed',String(p.slot===chosen));
   show(b,'small',status[p.labourStatus]+' · '+p.slot);
   show(b,'strong',p.job?.title??activity[p.activity]);
   show(b,'span',activity[p.activity]+(mode[p.travelMode]?' · '+mode[p.travelMode]:''));
   b.onclick=()=>render({...x,selected:p.slot});
  }
  const p=x.members.find(m=>m.slot===chosen),j=p.job,job=$('familyJob'),money=$('familyMoney');
  job.replaceChildren();money.replaceChildren();
  const caption='居民 '+p.slot+' · '+(events[p.event]??status[p.labourStatus]);
  show(job,'b',caption);
  const base=p.openingJob;
  show(job,'p',base?'开局任职于 '+base.workplace.name+'，担任'+base.title:'开局无任职记录');
  if(j){
   show(job,'h3',j.workplace.name+' · '+j.title);
   show(job,'p',j.industry+' · '+j.duty+' · 每班 '+j.pay+' 元');
   const c=j.employer;
   show(job,'p','本单位在职 '+fmt(c.currentStaff)+' 人，今日出勤 '+fmt(c.present)+' 人，空缺 '+fmt(c.vacancies)+' 个');
   if(p.worked){
    const phases=show(job,'div','', 'buttons');
    for(const [title,m] of [['出发',j.depart],['开班',j.start],['下班',j.end],['回到住地',j.arrive]]){
     const b=show(phases,'button',title+' '+clock(m));
     b.onclick=()=>seek(m);
    }
    const trip=j.bus;
    show(job,'p',trip?'公交往返 · 去程 '+trip.outbound.seat+' 号座，回程 '+trip.inbound.seat+' 号座':
     '步行往返 · 单程 '+j.walkMinutes+' 分钟');
    show(job,'p','工作地 '+j.destination+' · '+p.paidShifts+' 班共 '+p.earned+' 元');
   }else show(job,'p',reason[p.absence]??'当日未出勤');
  }
  show(job,'p','全天进餐 '+p.servings+' 份'+(p.daysWithoutFood?' · 已连续 '+p.daysWithoutFood+' 天没有进餐':''));
  if(p.buyer){
   const b=show(job,'button','查看采购时段 '+clock(p.shopAt));
   b.onclick=()=>seek(p.shopAt);
  }
  const r=x.receipt;
  show(money,'b','家庭当日收支');
  if(r){
   const grid=show(money,'div','','familyGrid');
   for(const [label,value] of [['早间余额',r.openingCash],['工资',x.earned],['税费返还',r.benefit],
    ['买餐支出',r.spent],['晚间余额',x.closingCash],['买入餐包',r.bought],['受赠份数',r.received],['赠出份数',r.donated]]){
    const cell=show(grid,'div',label);
    show(cell,'strong',fmt(value));
   }
   show(money,'p','原有 '+r.openingPantry+' 份，今天全家吃了 '+x.served+' 份，剩余 '+x.pantry+' 份。');
   if(r.buyer)show(money,'p','由居民 '+r.buyer+' 负责本户采购。');
  }else show(money,'p','此旧版存档没有逐户采购明细。');
  $('jumpHome').disabled=false;
  $('familyBody').hidden=false;
 }
 async function load(query){
  pending?.abort();
  const request=pending=new AbortController();
  const url=new URL('household',location.href);
  url.search=new URLSearchParams({...query,minute:moment.value});
  $('familyMessage').textContent='读取记录中…';
  $('jumpHome').disabled=true;
  try{
   const r=await fetch(url,{signal:request.signal,cache:'no-store',credentials:'omit'});
   if(!r.ok)throw Error();
   const x=await r.json();
   if(pending!==request)return;
   render(x);
   $('familyMessage').textContent='';
  }catch{
   if(pending!==request||request.signal.aborted)return;
   $('familyBody').hidden=true;
   $('familyMessage').textContent='未找到当前模拟日的家庭记录。请检查编号和存档日期。';
  }
 }
 $('inspect').onclick=()=>{
  if($('play').textContent==='暂停')$('play').click();
  $('familyBody').hidden=true;
  $('homePrev').disabled=$('homeNext').disabled=true;
  moment.value=$('clock').value;
  dialog.showModal();
  load({place:$('place').dataset.id});
 };
 $('familyClose').onclick=()=>dialog.close();
 dialog.onclose=()=>{clearTimeout(update);pending?.abort()};
 $('findHome').onsubmit=e=>{e.preventDefault();load({slot:f.value})};
 $('homePrev').onclick=()=>load({slot:household.householdFirst-1});
 $('homeNext').onclick=()=>load({slot:household.householdFirst+household.members.length});
 let update;
 moment.oninput=()=>{
  $('homeClock').textContent=clock(Number(moment.value));
  pending?.abort();
  $('jumpHome').disabled=true;
  clearTimeout(update);
  update=setTimeout(()=>{if(dialog.open)load({slot:chosen})},75);
 };
 $('jumpHome').onclick=()=>{
  $('search').value=household.place;
  $('search').dispatchEvent(new Event('input'));
  $('clock').value=household.minute;
  $('clock').dispatchEvent(new Event('input'));
  dialog.close();
 };
}

export function withFamilyPanel(html){
 const button='<button id="inspect">查家庭</button>';
 const panel=`<dialog id="family" aria-labelledby="familyTitle">
<div class="line"><h2 id="familyTitle">家庭工作日</h2><button id="familyClose" aria-label="关闭家庭查询">关闭</button></div>
<small>查询 1 至 25,000,000 的本地模拟编号。与正式角色编号无对应关系。</small>
<form id="findHome"><input id="findSlot" aria-label="模拟居民编号" type="number" inputmode="numeric" min="1" max="25000000" required>
<button type="submit">查询</button><button type="button" id="homePrev">上一户</button><button type="button" id="homeNext">下一户</button></form>
<p id="familyMessage" role="status"></p>
<div id="familyBody" hidden>
<b id="homePlace"></b><p id="homeUnit"></p>
<div class="line"><output id="homeClock" for="familyTime"></output>
<input type="range" id="familyTime" aria-label="家庭活动时刻" min="0" max="1439" step="1">
<button id="jumpHome">看街面</button></div>
<div id="members"></div><section id="familyJob"></section><section id="familyMoney"></section>
<small>拖动时间查看此刻的活动。工资、余额和餐点按全天结算。</small>
</div></dialog>
<style>
#inspect,#jumpHome,#findHome button[type=submit]{background:#136352;color:white}
#family{color:#193834;border:none;border-radius:18px;padding:22px;width:min(670px,96vw);max-height:94dvh;overflow:auto}
#family::backdrop{background:#10292377}#family input{font-size:16px}
#family small{display:block;margin:4px 0}#family p{margin:6px 0}
#family h3{font-size:16px;margin:12px 0 5px}
#family .line,#findHome,#members,.buttons{display:flex;align-items:center;gap:7px}
#findHome{margin:16px 0}#findHome input,#familyTime{flex:1;width:0}
#homeClock{font-weight:bold;color:#136352;font-size:20px}
#familyTime{accent-color:#136352;padding:0}
#familyBody>.line{margin-top:14px}
#members{align-items:stretch;margin:12px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}
#members button{text-align:left;padding:10px;font-size:13px;white-space:normal}
#members strong{display:block;font-size:15px;margin:4px 0}
#members button[aria-pressed=true],#members button[aria-pressed=true]:hover{background:#136352;color:#fff}
#members button[aria-pressed=true] small{color:#deeee6}
#familyJob,#familyMoney{margin:12px 0 0;border-top:1px solid #dbe9e6;padding:12px 0 4px}
#familyJob b,#familyMoney b{color:#136352}
.familyGrid,.buttons{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}
.familyGrid{font-size:12px} .familyGrid strong{display:block;font-size:17px}
.buttons button{padding:6px 2px;color:#136352}
@media(max-width:600px){
 header{gap:5px}header svg{display:none}header h1{font-size:14px}#day{font-size:10px;max-width:86px}
 #inspect,#open{padding:7px;font-size:12px}#family{padding:14px}
 #family button{padding:7px 8px;font-size:13px}#family .buttons{grid-template-columns:1fr 1fr}
 #findHome{gap:4px}
}
</style><script>(${mount.toString()})();</script>`;
 return html.replace('</header>',button+'</header>').replace('</body>',panel+'</body>');
}
