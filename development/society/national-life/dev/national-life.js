import {startNation,advanceNation,reportFor,defaultSettings,settingsFor} from '../city2d-national-life.js';
import {unpackGzip} from '../city2d-national-streets.js';
import {overview,market,services,fmt,pct,el} from './national-views.js';
import {housing,mountHousing} from './national-housing.js';
const screens={overview,market,services,homes:housing};
const levers={incomePct:'家庭收入',pricePct:'餐食单价',capacityPct:'生产能力',schoolPct:'学位容量',clinicPct:'门诊容量'};
const ctx={city:null,tab:'overview',metric:0,network:'mapped',history:[],changes:[]};
let busy=false,settings={...defaultSettings};
const all=selector=>Array.from(document.querySelectorAll(selector));
const maxDays=3650;
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function message(text){el('message').textContent=text}
function reportError(error){message('推演未完成。'+error.message);console.error(error)}
function rangeValues(){
 for(const input of all('#policy input')){
   input.value=settings[input.id];
   input.nextElementSibling.value=input.value+'%';
 }
 const names=Object.keys(levers).filter(k=>settings[k]!==100).map(k=>levers[k]+' '+settings[k]+'%');
 el('effect').textContent=(names.join(' · ')||'全国基准值')+' · 下一天起';
}
function render(){
 const {data,state,network,city,tab}=ctx;
 const r=reportFor(state,city,network),local=city===null?null:data.cities[city];
 ctx.label=local?.name??'全国';
 ctx.networkName=network==='mapped'?'地图网点':'区级规划';
 ctx.service=r.services;
 ctx.economy=r.economy;
 ctx.homes=local?.homes.summary??data.summary;
 el('city').value=city??'all';
 el('clock').textContent='第 '+state.day+' 天';
 el('city-info').textContent=(local?local.districts.length+' 区 · '+local.industry+' · ':'')+
   '城镇化率 '+pct((local?.homes??data).urban.people,ctx.homes.people);
 for(const b of all('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===tab);
 for(const b of all('[data-network]'))b.setAttribute('aria-pressed',b.dataset.network===network);
 el('content').innerHTML=screens[tab](ctx);
 if(tab==='homes')mountHousing(ctx,reportError);
}
function recordDay(state,history){
 const values=Array.from({length:64},(_,i)=>{
   const market=i===63?state.economy:state.markets[i].totals;
   const pending=net=>(i===63?state[net].totals:state[net].cities[i]).waitingMedical;
   return [market.sold,pending('mapped'),pending('planned'),market.profit];
 });
 history.push({day:state.day,values});
 if(history.length>90)history.shift();
}
function lock(value){
 busy=value;
 for(const control of all('header button,#app > .bar button,#app > .bar select,.settings input,.settings button,nav button,footer button'))control.disabled=value;
 for(const b of all('[data-days]'))b.disabled=value||(ctx.state?.day??0)+Number(b.dataset.days)>maxDays;
 el('content').inert=value;
}
function appendChange(changes,policy){
 const previous=changes.at(-1);
 if(previous&&Object.keys(levers).every(k=>previous.values[k]===policy[k]))previous.days++;
 else changes.push({days:1,values:{...policy}});
}
async function advance(segments,reset=false){
 if(busy)return;
 lock(true);
 try{
   let state=reset?startNation(ctx.data):ctx.state;
   const history=reset?[]:ctx.history.slice();
   const changes=reset?[]:ctx.changes.map(s=>({...s}));
   const total=segments.reduce((n,s)=>n+s.days,0),stop=state.day+total;
   if(!Number.isSafeInteger(stop)||stop>maxDays)throw Error('单轮可推演最多 3,650 天');
   let last=performance.now();
   message('');
   for(const segment of segments){
     const policy=settingsFor(segment.values);
     for(let day=0;day<segment.days;day++){
       state=advanceNation(state,policy);
       recordDay(state,history);
       appendChange(changes,policy);
       if(performance.now()-last>60&&state.day<stop){
         el('clock').textContent=state.day+' / '+stop+' 天';
         await nextFrame();
         last=performance.now();
       }
     }
   }
   ctx.state=state;ctx.history=history;ctx.changes=changes;
   settings={...state.settings};
   rangeValues();
   render();
 }catch(e){
   el('clock').textContent=ctx.state?'第 '+ctx.state.day+' 天':'未加载';
   reportError(e);
 }finally{lock(false)}
}
function download(text,name,type){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const link=document.createElement('a');link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function save(){
 const payload={schema:ctx.data.format,cutoff:ctx.data.cutoffWorldMs,changes:ctx.changes};
 download(JSON.stringify(payload),'喜乐-开发推演-'+ctx.state.day+'.json','application/json');
}
async function restore(file){
 if(!file||busy)return;
 try{
   if(file.size>4000000)throw Error('进度文件过大');
   const p=JSON.parse(await file.text());
   if(p.schema!==ctx.data.format||p.cutoff!==ctx.data.cutoffWorldMs||!Array.isArray(p.changes)||!p.changes.length)
     throw Error('文件与当前全国数据版本不符');
   const segments=p.changes.map(s=>{
     if(!Number.isSafeInteger(s.days)||s.days<1||!s.values||Object.keys(s.values).length!==5)
       throw Error('进度参数不完整');
     const values=settingsFor(s.values);
     if(Object.values(values).some(value=>value>300||value%5!==0))throw Error('参数超出开发页可调范围');
     return {days:s.days,values};
   });
   const days=segments.reduce((n,s)=>n+s.days,0);
   if(!Number.isSafeInteger(days)||days>maxDays)throw Error('单次可回放最多 3,650 天');
   await advance(segments,true);
 }catch(e){reportError(e)}
}
function csv(){
 const rows=[['模拟日','城市','总人口','家庭户数','单人户','城镇地图候选','农村门牌','增建规划','日收入','餐食需求','餐食销售','预算不足','缺货','货架结存','企业盈亏',
   '学龄需求','地图入学','地图候学','地图新增就医','地图接诊','地图候诊','规划入学','规划候学','规划新增就医','规划接诊','规划候诊']];
 for(const c of ctx.data.cities){
   const m=ctx.state.markets[c.city].totals,a=ctx.state.mapped.cities[c.city],b=ctx.state.planned.cities[c.city],g=ctx.data.geo.streets[c.city];
   rows.push([ctx.state.day,c.name,c.region.population,c.homes.summary.households,c.homes.summary.singleHouseholds,g.mix.units,
    g.rural.units,c.homes.summary.addedUnits,m.income,m.demand,m.sold,m.unaffordable,m.stockout,m.stock,m.profit,
    a.schoolDemand,a.enrolled,a.waitingSchool,a.medicalDemand,a.treated,a.waitingMedical,b.enrolled,b.waitingSchool,b.medicalDemand,b.treated,b.waitingMedical]);
 }
 download('\uFEFF'+rows.map(r=>r.join(',')).join('\r\n'),'喜乐-开发推演-63城日报-'+ctx.state.day+'.csv','text/csv;charset=utf-8');
}
function setup(){
 el('city').add(new Option('全国 · 63 城','all'));
 for(const c of ctx.data.cities)el('city').add(new Option(c.name,c.city));
 el('policy').innerHTML=Object.entries(levers).map(([key,name])=>'<label>'+name+
   '<input id="'+key+'" type="range" min="0" max="300" step="5" value="100"><output>100%</output></label>').join('');
 el('policy').oninput=e=>{settings[e.target.id]=+e.target.value;rangeValues()};
 el('defaults').onclick=()=>{settings={...defaultSettings};rangeValues()};
 el('city').onchange=e=>{ctx.city=e.target.value==='all'?null:+e.target.value;render()};
 for(const b of all('[data-tab]'))b.onclick=()=>{ctx.tab=b.dataset.tab;render()};
 for(const b of all('[data-network]'))b.onclick=()=>{ctx.network=b.dataset.network;render()};
 el('content').addEventListener('change',e=>{
   if(e.target.id==='metric'){ctx.metric=+e.target.value;render()}
 });
 const choose=e=>{
   if(busy||e.target.dataset.city===undefined)return;
   ctx.city=+e.target.dataset.city;render();
   window.scrollTo({top:0,behavior:'instant'});
 };
 el('content').addEventListener('click',choose);
 el('content').addEventListener('keydown',e=>{
   if(e.target.tagName==='path'&&['Enter',' '].includes(e.key)){e.preventDefault();choose(e)}
 });
 for(const b of all('[data-days]'))b.onclick=()=>advance([{days:+b.dataset.days,values:settings}]);
 el('save').onclick=save;el('export').onclick=csv;
 el('restore').onclick=()=>el('file').click();
 el('file').onchange=e=>{const f=e.target.files[0];e.target.value='';restore(f)};
 el('reset').onclick=()=>el('confirm').showModal();
 el('cancel').onclick=()=>el('confirm').close();
 el('restart').onclick=()=>{
   el('confirm').close();
   advance([{days:1,values:defaultSettings}],true);
 };
}
async function start(){
 lock(true);
 const source=el('scenario');
 if(!source)throw Error('请使用构建后的离线文件');
 ctx.data=JSON.parse(new TextDecoder().decode(await unpackGzip(source.textContent)));
 source.remove();setup();lock(false);
 await advance([{days:1,values:defaultSettings}],true);
 if(ctx.state)el('app').hidden=false;
}
start().catch(reportError);
