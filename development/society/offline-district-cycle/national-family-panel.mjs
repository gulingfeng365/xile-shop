// Optional local reader for the day checkpoint. The standalone HTML export
// contains only aggregate figures. It never requests a family or a network.
import {mountFollow,followPanel} from './national-follow.mjs';

function mount(mountFollow,read=(...args)=>fetch(...args)){
 const $=id=>document.getElementById(id),dialog=$('family');
 const activity={home:'在家',outbound:'上班途中',working:'在岗',returning:'下班途中',shopping:'采买',
  workLunch:'单位食堂',schoolLunch:'学校食堂',delivering:'配送外卖',market:'买菜',eatingOut:'餐厅堂食',accompanying:'陪同家人',
  collectMeal:'社区取餐',takeout:'接收外卖',cooking:'在家做饭',preparing:'在家备餐',dinner:'在家用餐',homework:'在家温习',helping:'陪伴学习',rest:'轮休',cancelled:'未能出勤',study:'学习',retired:'退休生活',training:'参加培训',inactive:'未求职',seeking:'求职'};
 const mode={cycle:'骑行',collect:'领取餐包',walk:'步行',bus:'车上',waiting:'候车或候岗'};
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
 let household=null,chosen=1,pending,update;
 const follow=mountFollow({$,clock,moment,activity,mode,seek,show,read});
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
  $('sameTrip').hidden=!x.movement;
  $('nextTraveler').disabled=false;
  $('nextTraveler').onclick=()=>load({place:x.place,group:x.movement,after:x.selected});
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
   b.onclick=()=>{
    if(x.minute!==Number(moment.value))load({slot:p.slot});
    else{
     clearTimeout(update);pending?.abort();
     $('familyMessage').textContent='';
     render({...x,selected:p.slot,movement:null});
     $('members').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
   };
  }
  const p=x.members.find(m=>m.slot===chosen),j=p.job,job=$('familyJob'),money=$('familyMoney');
  job.replaceChildren();money.replaceChildren();
  $('familyBody').hidden=false;
  follow.set(p,x);
  const caption='居民 '+p.slot+' · '+(events[p.event]??status[p.labourStatus]);
  show(job,'b',caption);
  const base=p.openingJob;
  show(job,'p',base?'开局任职于 '+base.workplace.name+'，担任'+base.title:'开局无任职记录');
  const seat=p.seat,comparison=$('comparison');
  comparison.replaceChildren();
  if(seat?.status==='model-employed'){
   show(comparison,'b','开局岗位对照 · '+(seat.roleMatches?'职务相同':'职务不同'));
   show(comparison,'p','开局编号 '+seat.ordinal+' · '+seat.unit+' · 第 '+seat.post+' 席');
   show(comparison,'p','开局索引职务 '+seat.indexTitle+' · 模拟名册职务 '+seat.rosterTitle);
   show(comparison,'small','只对照开局岗位，不代表同一人，不推断家庭或其他身份。');
  }else if(seat?.status==='unclassified')show(comparison,'p','开局未分类，没有可对照的岗位。');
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
  if(p.pocket!=null)show(job,'p',p.ageGroup==='minor'?'未成年人的开销由本户承担。':
   (p.personal?'本人余额 · 日初 ':'本人成年份额 · 日初 ')+fmt(p.openingPocket)+' → 日末 '+fmt(p.pocket)+' 联邦币（已计入家庭余额）');
  if(p.personal){
   const a=p.personal;
   show(job,'p','应发工资 '+fmt(a.gross)+'，缴费 '+fmt(a.deduction)+'，本人实收 '+fmt(a.net)+' 联邦币。');
   show(job,'p','养老金 '+fmt(a.pension)+'，补助 '+fmt(a.support)+'，返还 '+fmt(a.benefit)+'，分担家庭餐费 '+fmt(a.spent)+' 联邦币。');
  }
  if(p.lunch){
   const b=show(job,'button',p.lunch==='work'?'查看单位午餐':'查看学校午餐');
   b.onclick=()=>seek(690);
  }
  const r=x.receipt;
  show(money,'b','家庭当日收支');
  if(r){
   const grid=show(money,'div','','familyGrid');
   for(const [label,value] of [['早间余额',r.openingCash],['工资',x.earned],['税费返还',r.benefit],
    ...(r.incomeDays?[['养老金',r.pensions],['家庭补助',r.incomeSupport],['工资缴费',r.contributions]]:[]),
    ['买餐支出',r.spent],['晚间余额',x.closingCash],['餐包实收份数',r.incoming??2*r.bought],['受赠份数',r.received],['赠出份数',r.donated]]){
    const cell=show(grid,'div',label);
    show(cell,'strong',fmt(value));
   }
   if(r.incomeDays)show(money,'p','本月已结算 '+r.incomeDays+' 天，可支配收入合计 '+fmt(r.periodIncome)+' 联邦币。');
   show(money,'p','原有 '+r.openingPantry+' 份，今天全家吃了 '+x.served+' 份，剩余 '+x.pantry+' 份。');
   if(r.packSales!=null){
    show(money,'p','餐包 '+fmt(r.packSales)+'，其他餐食 '+fmt(r.mealSales)+'，购餐抵扣 '+fmt(r.mealAid)+
     ' 联邦币。餐包以外取得 '+fmt(r.otherPortions)+' 份。');
    if(r.order){
     const o=r.order;
     const label={cooking:'买菜做饭',delivery:'外卖',community:'社区取餐',restaurant:'餐厅堂食'}[o.kind];
     const b=show(money,'button',clock(o.start)+' · '+label+' '+(o.item?o.item+' '+o.count+' 件':o.count+' 份')+' · '+fmt(o.paid)+' 元');
     b.onclick=()=>{chosen=o.adult;seek(o.start)};
    }
   }
   if(r.buyer)show(money,'p','由居民 '+r.buyer+' 负责本户采购。');
   if(r.joint){
    show(money,'p','与另一户合购一包 '+r.joint.price+' 元的餐食，各取一份。本户付 '+r.joint.paid+' 元，已计入买餐支出。');
    const pair=show(money,'button','查看合购人 '+r.joint.partnerBuyer);
    pair.onclick=()=>load({slot:r.joint.partnerBuyer});
   }
  }else show(money,'p','此旧版存档没有逐户采购明细。');
  $('jumpHome').disabled=false;
 }
 async function load(query){
  clearTimeout(update);
  follow.disable();
  pending?.abort();
  const request=pending=new AbortController();
  const url=new URL('household',location.href);
  url.search=new URLSearchParams({...query,minute:moment.value});
  $('familyMessage').textContent='读取记录中…';
  $('jumpHome').disabled=true;
  $('nextTraveler').disabled=true;
  try{
   const r=await read(url,{signal:request.signal,cache:'no-store',credentials:'omit'});
   if(!r.ok)throw Error();
   const x=await r.json();
   if(pending!==request||request.signal.aborted)return;
   render(x);
   $('familyMessage').textContent='';
  }catch{
   if(pending!==request||request.signal.aborted)return;
   if(query.group&&query.after&&household?.selected===query.after){
    render(household);
    $('nextTraveler').disabled=true;
    $('familyMessage').textContent='这一组没有更多可核对的行人或乘客。';
    return;
   }
   $('familyBody').hidden=true;
   $('homePrev').disabled=$('homeNext').disabled=true;
   $('familyMessage').textContent=query.opening?'没有可核实的开局岗位。未分类编号不能用于查询居民。':'未找到当前模拟日的家庭记录。请检查编号和存档日期。';
  }
 }
 function inspect(group){
  if($('play').textContent==='暂停')$('play').click();
  $('familyBody').hidden=true;
  $('homePrev').disabled=$('homeNext').disabled=true;
  moment.value=$('clock').value;
  dialog.showModal();
  load({place:$('place').dataset.id,...(group?{group,after:0}:{})});
 }
 $('inspect').onclick=()=>inspect();
 $('stage')?.addEventListener('inspect-resident',event=>inspect(event.detail));
 $('familyClose').onclick=()=>dialog.close();
 dialog.onclose=()=>{clearTimeout(update);pending?.abort();follow.stop()};
 $('openingFind').onclick=()=>{if(f.reportValidity())load({opening:f.value})};
 $('findHome').onsubmit=e=>{e.preventDefault();load({slot:f.value})};
 $('homePrev').onclick=()=>load({slot:household.householdFirst-1});
 $('homeNext').onclick=()=>load({slot:household.householdFirst+household.members.length});
 moment.oninput=()=>{
  follow.disable();
  $('homeClock').textContent=clock(Number(moment.value));
  pending?.abort();
  $('jumpHome').disabled=true;
  clearTimeout(update);
  update=setTimeout(()=>{if(dialog.open)load({slot:chosen})},75);
 };
 $('jumpHome').onclick=()=>{
  $('search').value=household.place;
  $('search').dispatchEvent(new Event('input'));
  $('clock').value=moment.value;
  $('clock').dispatchEvent(new Event('input'));
  dialog.close();
 };
}

export function withFamilyPanel(html,{portable=false}={}){
 const button='<button id="inspect" data-pick="true">查家庭</button>';
 const panel=`<dialog id="family" aria-labelledby="familyTitle">
<div class="line"><h2 id="familyTitle">家庭工作日</h2><button id="familyClose" aria-label="关闭家庭查询">关闭</button></div>
<small>编号范围 1 至 25,000,000。开局编号仅查同一岗位，不对应正式角色身份。</small>
<form id="findHome"><input id="findSlot" aria-label="模拟居民编号或开局岗位编号" type="number" inputmode="numeric" min="1" max="25000000" required>
<button type="submit">查居民</button><button type="button" id="openingFind">按开局编号查岗位</button><button type="button" id="homePrev">上一户</button><button type="button" id="homeNext">下一户</button></form>
<p id="familyMessage" role="status"></p>
<div id="familyBody" hidden>
<div id="sameTrip" hidden><span>同一时刻、同一出行组</span> <button id="nextTraveler">下一位同行居民</button></div>
<b id="homePlace"></b><p id="homeUnit"></p>
<div class="line"><output id="homeClock" for="familyTime"></output>
<input type="range" id="familyTime" aria-label="家庭活动时刻" min="0" max="1439" step="1">
<button id="follow" aria-pressed="false">播放</button><button id="jumpHome">看街面</button></div>
<div id="followLayout"><div>${followPanel}<div id="members"></div></div>
<div><section id="familyJob"></section><section id="comparison"></section><section id="familyMoney"></section></div></div>
<small>拖动时间查看此刻的活动。工资、余额和餐点按全天结算。</small>
</div></dialog>
<style>
#inspect,#jumpHome,#findHome button[type=submit]{background:#136352;color:white}
#family{color:#193834;border:none;border-radius:18px;padding:22px;width:min(1050px,96vw);max-height:94dvh;overflow:auto}
#family::backdrop{background:#10292377}#family input{font-size:16px}
#family small{display:block;margin:4px 0}#family p{margin:6px 0}
#sameTrip{background:#eff5f0;padding:7px 12px;margin-bottom:10px;border-radius:10px}
#sameTrip span{font-size:13px}#nextTraveler{color:#105749;background:white}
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
#members button[aria-pressed=true] strong,#members button[aria-pressed=true] span{color:#fff}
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
#followLayout{display:grid;grid-template-columns:1.2fr 1fr;gap:22px;margin-top:12px}
#followLayout>div{min-width:0}#followCard{background:#eff5f0;border:1px solid #d4e4d9;border-radius:14px;overflow:hidden}
#followState{padding:10px 12px;font-weight:bold;background:#194f47;color:white}
#routeMap{display:block;width:100%;height:clamp(175px,29vh,300px)}
#mapNotes{display:flex;flex-wrap:wrap;justify-content:space-between;padding:4px 9px;font-size:12px;color:#344e47;gap:2px}
#milestones{padding:7px;display:flex;flex-wrap:wrap;gap:5px}
#milestones:empty,#comparison:empty{display:none}
#family #milestones button{padding:5px 7px;font-size:12px;color:#195744;background:white}
#family #milestones button:hover{background:#d2e9dd}
#comparison{background:#ecf3f5;padding:9px 12px;border-radius:10px;font-size:13px;color:#2b505e}
#follow{color:#195744;font-weight:bold}
#familyJob{border:0;padding-top:0;margin-top:0}
#homeClock{font-variant-numeric:tabular-nums}
#family :focus-visible{outline:3px solid #c7681d;outline-offset:1px}
@media(max-width:850px){
 #followLayout{grid-template-columns:1fr;gap:6px}
 #routeMap{height:175px}
 #familyTime{min-width:35px}
}
@media(max-width:600px){
 #findHome{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin:9px 0}
 #findHome input{grid-column:span 4;width:100%}
 #findHome button[type=submit]{grid-column:span 2}
 #family #openingFind{grid-row:2;grid-column:1/-1}
 #homePrev,#homeNext{grid-column:span 3}
 #family .line{gap:4px}#family #members button{padding:6px 9px}
 #family #milestones button{padding:6px}
 #family .familyGrid{grid-template-columns:1fr 1fr}
 #family{padding:12px}
 #family small{font-size:11px}
}
</style>${portable?'<script src="reader.js"></script>':''}
<script>(${mount.toString()})(${mountFollow.toString()}${portable?',nationalView.read':''});</script>`;
 return html.replace('</header>',button+'</header>').replace('</body>',panel+'</body>');
}
