import {foodMetrics} from './national-dining.mjs';
import {publicTrips} from './national-public-trips.mjs';
import {streetSchedule,streetMotion,paintStreet} from '../../../site/city2d-national-life-street.js';
// Self-contained offline observer. The browser receives only aggregate rows.
import {districtCommute,foodCollection} from './national-commute.mjs';
import {national} from '../../../site/city2d-grid.js';
import territories from '../../../design/world/territories.json' with {type:'json'};
import settlements from '../../../design/world/settlements.json' with {type:'json'};
const territory=new Map(territories.map(t=>[t.id,t.name]));
const jobs=new Map(settlements.map(p=>[p.id,p.jobs]));
const natural=n=>Number.isSafeInteger(n)&&n>=0;

function publicRow(row,ids){
 const {id,name,districtId,cityId,center,population,worked,bought,unmet,commuteLegs,shifts,flows}=row;
 if(![id,name,districtId,cityId].every(x=>typeof x==='string'&&x.trim())||ids.has(id)||
    !Array.isArray(center)||center.length!==2||!center.every(Number.isFinite)||
    ![population,worked,bought,unmet,commuteLegs].every(natural)||worked>population)
  throw new TypeError('invalid or duplicate settlement');
 ids.add(id);
 const r={id,name,districtId,cityId,center,population,worked,bought,unmet,commuteLegs,
  city:territory.get(cityId)??cityId,district:territory.get(districtId)??districtId};
 for(const key of ['day','employed','employedNow','newHires','students','jobseekers','retired','minor',
  'households','earned','spent','fedPeople','shoppers','jobs','resting','underfunded','unreachable',
  'busRiders','walkOnly','busDenied','temporary','workingAge','crossSettlement','paidShifts','promotions','transfers','separations','trained','inactive',
  'portions','hungry','pantry','unaffordable','soldOut','stockGap','sharedPortions','donorHomes','giftPacks','jointPacks','productionTax','residentReturn','relievedHomes',...foodMetrics]){
  if(row[key]==null)continue;
  if(!natural(row[key]))throw TypeError('invalid '+key);
  r[key]=row[key];
 }
 if(r.jobs==null)r.planned=jobs.get(id);
 if(flows!=null){
  if(!Array.isArray(flows)||!flows.every(f=>Array.isArray(f)&&f.length===5&&f.slice(0,4).every(natural)&&
   [240,480].includes(f[1]-f[0])&&f[2]>0&&f[0]>=f[2]&&f[1]+f[2]<=1440&&typeof f[4]==='string'&&f[4])||
   flows.reduce((s,f)=>s+f[3],0)!==worked)throw TypeError('invalid commute flows');
  r.flows=flows;
 }else{
  const groups=shifts??[0,1,2,3].map(i=>Math.floor((worked+3-i)/4));
  if(!Array.isArray(groups)||groups.length!==4||!groups.every(natural)||
    groups.reduce((n,v)=>n+v,0)!==worked)throw new TypeError('invalid shift totals');
  r.flows=groups.map((n,i)=>[480+60*i,720+60*i,30,n,id]);
  r.legacy=true;
 }
 publicTrips(row,r);
 return r;
}

function runStreet(paint,streetSchedule,streetMotion){
 const $=id=>document.getElementById(id);
 const rows=JSON.parse($('data').textContent);
 const format=new Intl.NumberFormat('zh-CN');
 const fmt=n=>n==null?'—':format.format(n);
 const time=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');
 const index=new Map(rows.map(r=>[r.id,r]));
 const words=rows.map(r=>[r.name,r.city,r.district,r.id,r.cityId,r.districtId].join(' ').toLowerCase());
 const clock=$('clock'),input=$('search'),size=6;
 let page=0,tripPage=0,hits=rows,local,timer=null,tab='jobs',flows=[],quick=[];
 function node(tag,text){
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
 }
 function stats(target,values){
  $(target).replaceChildren(...values.map(([label,n])=>{
   const box=node('div',label);
   box.append(node('strong',fmt(n)));
   return box;
  }));
 }
 const stage=$('stage'),picker=$('inspect')?.dataset?.pick==='true';
 let markers=[];
 function choose(item){
  if(item?.group)stage.dispatchEvent(new CustomEvent('inspect-resident',{detail:item.group}));
 }
 if(picker){
  stage.tabIndex=0;
  stage.title='点击行人或公交，查看同一时刻出行的居民。按回车选择第一组。';
  stage.setAttribute('aria-label',stage.title);
  stage.setAttribute('role','button');
  stage.onclick=e=>{
   const rect=stage.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
   const distance=p=>((p.x-x)/p.w)**2+((p.y-y)/p.h)**2;
   const hit=markers.filter(p=>Math.abs(p.x-x)<=p.w&&Math.abs(p.y-y)<=p.h).sort((a,b)=>distance(a)-distance(b))[0];
   choose(hit);
  };
  stage.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(markers[0])}
  };
 }
 function draw(){
  const m=Number(clock.value);
  $('time').textContent=time(m);
  const {atWork,out,back,shopping,entering,waiting,riding,leaving,early,motion,buses,legacyWindow,market,restaurant,community,courier}=streetMotion(local,{flows,quick},m);
  $('activity').textContent='在岗 '+fmt(atWork)+' 人';
  $('out').textContent=(local.rides?'步行上班 ':'上班途中 ')+fmt(out);
  $('back').textContent=(local.rides?'步行返程 ':'返程 ')+fmt(back);
  $('shopping').textContent=local.visits?'采购 '+fmt(shopping)+' 人':legacyWindow?'采购时段':'采购 '+time(quick[2]);
  $('shopping').className=shopping?'active':'';
  $('foodTrips').textContent=local.mealVisits?'买菜 '+fmt(market)+' · 堂食出行 '+fmt(restaurant)+' · 取餐 '+fmt(community)+' · 在岗配送 '+fmt(courier):'';
  $('entering').textContent='进站 '+fmt(entering);
  $('waiting').textContent='候车 '+fmt(waiting);
  $('riding').textContent='车上 '+fmt(riding);
  $('leaving').textContent='出站 '+fmt(leaving);
  $('early').textContent='候岗 '+fmt(early);
  markers=paint(stage,m,motion,buses,local.busRiders>0)??[];
  if(picker){
   stage.style.cursor=markers.length?'pointer':'default';
   stage.setAttribute('aria-disabled',String(!markers.length));
  }
 }
 function setMinute(m){clock.value=m;draw()}
 function details(){
  const r=local;
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(tab===b.dataset.tab));
  $('local').hidden=tab==='routes';
  $('trips').hidden=tab!=='routes';
  if(tab==='jobs')stats('local',[
   ['常住人口',r.population],['家庭户数',r.households],[r.jobs==null?'规划岗位':'岗位数',r.jobs??r.planned],
   ['开局就业',r.employed],['当前就业',r.employedNow],['今日出勤',r.worked],
   ['今日新聘',r.newHires],['求职人数',r.jobseekers],['学生',r.students],['退休',r.retired],
   ['未成年',r.minor],['今日收入',r.earned]]);
  if(tab==='career')stats('local',[
   ['实际出勤',r.worked],['今日轮休',r.resting],['资金不足',r.underfunded],['通勤不可达',r.unreachable],
   ['跨点出勤',r.crossSettlement],['计薪班次',r.paidShifts],['入职',r.newHires],
   ['晋升',r.promotions],['调岗',r.transfers],['离职',r.separations],['培训',r.trained],['未求职',r.inactive],
   ['当日代班',r.temporary],['劳动年龄人口',r.workingAge]]);
  if(tab==='meals')stats('local',[
   ...(r.mealOrders==null?[]:[
    ['单位食堂（份）',r.workMeals],['学校食堂（份）',r.schoolMeals],['自炊（份）',r.homeCooked],
    ['堂食（份）',r.restaurantMeals],['外卖（份）',r.deliveryMeals],['配送（单）',r.deliveries],
    ['社区取餐（份）',r.communityMeals],['餐费抵扣',r.mealAid]]),
   ['采购户数',r.shoppers],['营养餐包',r.bought],['进餐人数',r.fedPeople],['缺口（份）',r.unmet],
   ['采购支出',r.spent],['今日收入',r.earned],['实供（份）',r.portions],['未进餐人数',r.hungry],
   ['余粮（份）',r.pantry],['钱不足（份）',r.unaffordable],['售罄（包）',r.soldOut],['缺货（份）',r.stockGap],
   ['互助餐（份）',r.sharedPortions],['赠餐家庭',r.donorHomes],['加购赠餐（包）',r.giftPacks],['两户合购（包）',r.jointPacks],
   ['生产税',r.productionTax],['居民返还',r.residentReturn],['获返还家庭',r.relievedHomes]]);
  if(tab==='routes'){
   $('tripList').replaceChildren(...flows.slice(tripPage*3,tripPage*3+3).map(([start,end,walk,n,id])=>{
    const line=node('div',''),dest=index.get(id);
    const btn=node('button',time(start)+'–'+time(end)+' · '+walk+' 分 · '+fmt(n)+' 人');
    btn.onclick=()=>setMinute(start-Math.ceil(walk/2));
    const link=node('button',(dest?.name??id)+(dest&&dest!==local?' ↗':''));
    link.disabled=!dest||dest===local;
   link.title=dest?dest.city+' / '+dest.district+' / '+dest.name:id;
    link.onclick=()=>jump(dest);
    line.append(btn,link);
    return line;
   }));
   if(!flows.length)$('tripList').textContent='今日无人出勤';
   $('tripPage').textContent=(tripPage+1)+' / '+Math.max(1,Math.ceil(flows.length/3));
   $('tripPrev').disabled=!tripPage;
   $('tripNext').disabled=(tripPage+1)*3>=flows.length;
  }
 }
 function select(r,reset=false){
  local=r;tripPage=0;
  $('place').textContent=r.name;
  $('place').dataset.id=r.id;
  $('detail').textContent=r.city+' / '+r.district+' · '+r.center.map(n=>n.toFixed(2)).join(', ');
  $('day').textContent=(r.day?'第 '+r.day+' 天 · ':'')+'离线模拟';
  const {flows:groups,stops,quick:times,min,max}=streetSchedule(r);
  flows=groups;quick=times;
  $('bus').hidden=!stops.length;
  $('bus').onclick=()=>setMinute(stops.find(t=>t>Number(clock.value))??stops[0]);
  $('transit').hidden=!r.busRiders;
  $('daily').hidden=!r.rides;
  $('daily').textContent='全天公交 '+fmt(r.busRiders)+' · 未配座 '+fmt(r.busDenied)+' · 纯步行 '+fmt(r.walkOnly);
  $('duration').textContent=(r.legacy?'估算单程 ':'步行单程 ')+(max?(min===max?max:min+'–'+max)+' 分钟':'—');
  $('scale').textContent='按居住地统计 · 匿名示意，非实际路网。'+(r.visits?'采购按到家时间分批。':r.legacy?'旧版按半小时估算。':'采购按最迟返家时间估算。');
  if(picker)$('scale').textContent='按居住地分组，点击行人或公交查看同行居民。进入店内后不画行人。';
  details();
  if(reset)setMinute(quick[0]);else draw();
 }
 function list(){
  $('list').replaceChildren(...hits.slice(page*size,(page+1)*size).map(r=>{
   const b=node('button',r.name);
   b.append(node('small',r.city+' · '+r.district));
   b.setAttribute('aria-pressed',String(local===r));
   b.onclick=()=>{select(r);list();close()};
   return b;
  }));
  $('page').textContent=hits.length?(page+1)+' / '+Math.ceil(hits.length/size):'0 / 0';
  $('prev').disabled=!page;
  $('next').disabled=(page+1)*size>=hits.length;
 }
 function jump(r){
  if(!hits.includes(r)){input.value='';search()}
  page=Math.floor(hits.indexOf(r)/size);
  select(r);list();close();
 }
 function search(){
  const terms=input.value.trim().toLowerCase().split(/\s+/);
  hits=input.value.trim()?rows.filter((_,i)=>terms.every(t=>words[i].includes(t))):rows;
  page=0;
  $('count').textContent=fmt(hits.length)+' 个聚居点';
  const sum=k=>hits.reduce((n,r)=>n+r[k],0);
  stats('summary',[['人口',sum('population')],['出勤',sum('worked')],['营养餐包',sum('bought')],['缺口（份）',sum('unmet')]]);
  $('empty').hidden=!!hits.length;
  $('scene').hidden=!hits.length;
  if(hits.length)select(hits[0],true);
  list();
 }
 function close(){
  if(!hits.length){input.value='';search()}
  $('directory').classList.remove('open');
 }
 $('open').onclick=()=>{$('directory').classList.add('open');input.focus()};
 $('close').onclick=close;
 input.oninput=search;
 input.onkeydown=e=>{if(e.key==='Enter'&&hits.length)close();if(e.key==='Escape')close()};
 $('reset').onclick=()=>{input.value='';search()};
 $('prev').onclick=()=>{page--;list()};
 $('next').onclick=()=>{page++;list()};
 $('tripPrev').onclick=()=>{tripPage--;details()};
 $('tripNext').onclick=()=>{tripPage++;details()};
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;details();draw()};
 for(const b of document.querySelectorAll('[data-quick]'))b.onclick=()=>setMinute(Math.min(1439,quick[+b.dataset.quick]+(b.dataset.quick==='2'?15:0)));
 clock.oninput=draw;
 $('play').onclick=()=>{
  if(timer!==null){clearInterval(timer);timer=null}
  else timer=setInterval(()=>setMinute((Number(clock.value)+1)%1440),300);
  $('play').textContent=timer===null?'播放':'暂停';
 };
 search();
 window.addEventListener('resize',draw);
}

// Reconstruct the same pickup path as districtReader, including for v7
// snapshots that already have a visit schedule but no on-street duration.
let pickups;
export function pickupMinutes(){
 if(pickups)return pickups;
 const grouped=new Map(),out=new Map();
 for(const p of settlements){
  if(!grouped.has(p.districtId))grouped.set(p.districtId,[]);
  grouped.get(p.districtId).push(p);
 }
 for(const [district,places] of grouped){
  const routes=districtCommute({district,places});
  for(const [k,p] of places.entries())out.set(p.id,foodCollection(routes.plan(k,6,0,0,k))?.walk??0);
 }
 return pickups=out;
}
export function streetHtml(rows){
 if(!Array.isArray(rows)||!rows.length)throw new TypeError('missing settlement rows');
 const ids=new Set();
 const payload=JSON.stringify(rows.map(row=>{
  const result=publicRow(row,ids);
  if(row.visits&&national&&rows.length===18138)result.shopWalk=pickupMinutes().get(row.id);
  return result;
 })).replaceAll('<','\\u003c');
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>全国居民工作日 · 街面模拟</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#193834;background:#eef1ec;font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
h1,h2,p{margin:0}h1{font-size:19px}h2{font-size:21px}small,#detail,#scale,#count{color:#5d706c;font-size:12px}
input,button{min-width:0;font:inherit;color:inherit;border:0;border-radius:8px;background:#eff3f0;padding:7px 12px}
button{cursor:pointer;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-weight:600}
button:disabled{opacity:.45;cursor:default}button:not(:disabled):hover{background:#cee9dc;color:#143c35}
button[aria-pressed=true],#play,#open{background:#136352;color:white}
[hidden]{display:none!important}
main{height:100dvh;min-height:680px;max-width:1580px;margin:auto;padding:14px 20px 18px;display:flex;flex-direction:column;gap:12px}
header,nav,.line{display:flex;align-items:center;gap:8px}header{height:34px}
header svg{flex:none}#day{margin-left:auto;color:#44625b;font-size:13px}
#open,#close{display:none}
.layout{flex:1;min-height:0;display:grid;grid-template-columns:clamp(250px,22vw,318px) minmax(0,1fr);gap:16px}
aside,article{border-radius:16px;background:white;box-shadow:0 1px 4px #123d330c}
aside,#scene,article{min-height:0;display:flex;flex-direction:column;gap:10px}
aside{padding:16px}#search{width:100%;background:#f5f7f5;border:1px solid #ccd7d3;padding:10px;font-size:15px}
.line{justify-content:space-between}#reset{padding:4px 8px;font-size:12px}
.metrics{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px 12px;font-size:12px;color:#60716b}
strong{font-size:clamp(15px,1.3vw,21px);font-weight:680;display:block;color:#193834}
#summary{background:#133e37;color:#c3dfd4;grid-template-columns:1fr 1fr;border-radius:11px;padding:12px}
#summary strong{color:#fff;font-size:17px}
#list{display:grid;grid-template-rows:repeat(6,1fr);gap:3px;flex:1;min-height:0}
#list button{display:block;text-align:left;padding:2px 10px;background:white;font-size:15px}
#list small{display:block;font-weight:400;overflow:hidden;text-overflow:ellipsis}
#list button[aria-pressed=true]{color:#105749;background:#e1f0e7;box-shadow:inset 3px 0 #136352}
#list button:hover{background:#f4f6f2}
#empty{align-self:center;text-align:center;padding:32px}
#scene{gap:12px}article{padding:14px 18px}
#view{flex:1}#place,#detail{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#detail{flex:1}
#duration{font-size:13px;color:#136352;font-weight:bold}
canvas{display:block;width:100%;height:0;flex:1;min-height:165px;border-radius:10px}
#legend{display:flex;align-items:center;gap:20px;font-weight:600}
#legend span:before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;background:#136352}
#legend #out:before{background:#135ca3}#legend #back:before{background:#b94426}
#legend #shopping:before{background:#c28327}#shopping.active{color:#a66718}
#time{font-weight:700;font-size:25px;letter-spacing:-.6px}
#clock{width:100%;margin:0;accent-color:#136352;padding:0;cursor:ew-resize}
#play{margin-right:auto}#scale{text-align:center}
#facts{height:204px;gap:13px}
#facts nav{border-bottom:1px solid #e5ebe6;padding-bottom:9px}
#tripList>div{display:flex;justify-content:space-between;gap:5px}
#tripList button{padding:4px 8px;background:white;text-align:left;color:#136352}
#tripList button:disabled{opacity:1;color:#60716b}
#trips .line{font-size:12px}#trips .line button{padding:2px 8px}
@media(max-height:780px){main{padding:8px 14px 12px;gap:8px}aside,article{padding:10px 14px;gap:7px}#scene{gap:9px}#facts{height:185px;gap:8px}#summary{gap:5px;padding:9px}#tripList button{padding:2px 6px}}
@media(max-width:1000px){.metrics{grid-template-columns:repeat(4,minmax(0,1fr))}#facts{height:230px}#legend{gap:10px;font-size:12px}#detail{display:none}}
@media(max-width:840px){
 main{padding:10px;min-height:690px;gap:9px}
 .layout{display:flex}#scene{width:100%;min-width:0}
 #directory{display:none}#directory.open{display:flex;position:fixed;inset:6px;z-index:3;box-shadow:0 0 0 40px #10292388;overflow:auto}
 #directory.open #list{min-height:260px}
 #close,#open{display:block}#open{font-size:13px;padding:7px 10px}
 #search{font-size:16px}#detail{display:block}#view{padding:10px;gap:8px}
 h1{font-size:16px}h2{font-size:17px}#day{font-size:11px}
 #legend{display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:13px}
 #scale{font-size:11px;text-align:left}
 #facts{padding:11px;gap:8px;height:228px}#facts nav{gap:6px;padding-bottom:7px}
 .metrics{gap:6px}
 button{padding:7px 10px}nav{gap:5px}#time{font-size:22px}
 #tripList button{font-size:13px;padding:5px 3px}
}
@media(max-width:600px){
 #detail{display:none}#duration{font-size:12px}main{padding:8px}
 #facts{height:248px}.metrics{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
 strong{font-size:15px}#facts nav button{flex:1;padding:7px 1px;font-size:13px}
}
@media(max-width:360px){main{padding:5px}h1{font-size:14px}button{padding:6px}#day{font-size:10px}#scale{font-size:10px}}
#daily{color:#246555;font-size:13px;font-weight:600}
#transit{display:flex;justify-content:space-between;padding:5px 12px;border-radius:7px;background:#e8f3ef;color:#225948;font-size:13px}
#riding{font-weight:bold;color:#0b585b}
#facts:has(:is([data-tab="meals"],[data-tab="career"])[aria-pressed=true]) .metrics{row-gap:5px;line-height:1.18}
#facts:has(:is([data-tab="meals"],[data-tab="career"])[aria-pressed=true]) strong{font-size:15px}
@media(max-height:780px){#local strong{font-size:15px}#facts nav{padding-bottom:5px}}
@media(max-width:1000px){#facts:has(:is([data-tab="meals"],[data-tab="career"])[aria-pressed=true]) .metrics{font-size:11px;row-gap:2px}}
@media(max-width:600px){
 #daily{font-size:12px}#transit{font-size:12px;padding:5px 4px}
 #facts:has(:is([data-tab="meals"],[data-tab="career"])[aria-pressed=true]){height:277px;padding:6px 10px;gap:5px}
 #view{gap:6px}#view nav button{padding:6px 8px}
 #facts:has(:is([data-tab="meals"],[data-tab="career"])[aria-pressed=true]) .metrics{line-height:1.12;row-gap:3px}
 #scale{font-size:10px}
}
@media(max-width:365px){#view canvas{min-height:135px}#view nav button{padding:6px}#daily{font-size:11px}#view{gap:5px}}
</style><body><main>
<header><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="8" fill="#136352"/><path fill="#f8e4aa" d="M6 23V12l5-4 5 4v11zm12 0V6h6v17z"/><path fill="#136352" d="M10 23v-6h3v6zm10-11V9h2v3zm0 5v-3h2v3z"/></svg>
<h1>全国居民工作日</h1><span id="day"></span><button id="open">选地点</button></header>
<div class="layout">
<aside id="directory">
<div class="line"><b>地点检索</b><button id="close">返回街面</button></div>
<input type="search" id="search" aria-label="检索地点" placeholder="城市、区、聚居点或编号">
<div class="line"><span id="count"></span><button id="reset">查看全国</button></div>
<div id="summary" class="metrics"></div>
<div id="list"></div>
<div class="line"><button id="prev">上一页</button><span id="page"></span><button id="next">下一页</button></div>
</aside>
<p id="empty" hidden>没有匹配的聚居点，请调整检索条件。</p>
<section id="scene"><article id="view">
<div class="line"><h2 id="place"></h2><span id="detail"></span><span id="duration"></span></div>
<small id="daily"></small>
<canvas id="stage" aria-label="居住地、食品店和工作地的模拟街景"></canvas>
<div id="foodTrips" style="font-size:12px;color:#136352"></div><div id="legend"><span id="activity"></span><span id="out"></span><span id="back"></span><span id="shopping"></span></div>
<div id="transit"><span id="entering"></span><span id="waiting"></span><span id="riding"></span><span id="leaving"></span><span id="early"></span></div>
<nav><output id="time" for="clock"></output><button id="play">播放</button>
<button data-quick="0">上班</button><button id="bus" title="跳到下一次乘车">公交</button><button data-quick="1">返程</button><button data-quick="2">采购</button></nav>
<input id="clock" type="range" min="0" max="1439" step="1" value="465" aria-label="一天中的分钟">
<p id="scale"></p></article>
<article id="facts">
<nav><button data-tab="jobs">人口就业</button><button data-tab="career">职工动态</button><button data-tab="routes">班次去向</button><button data-tab="meals">家庭就餐</button></nav>
<div id="local" class="metrics"></div>
<div id="trips" hidden><div class="line"><span>班次 · 单程 · 人数</span><button id="tripPrev">上一页</button><span id="tripPage"></span><button id="tripNext">下一页</button></div>
<div id="tripList"></div><small>点班次查看途中，点异地工作地跳转。按居住点统计。</small></div>
</article></section></div></main>
<script type="application/json" id="data">${payload}</script><script>(${runStreet.toString()})(${paintStreet.toString()},${streetSchedule.toString()},${streetMotion.toString()});</script></body></html>`;
}
