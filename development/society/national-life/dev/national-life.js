import {beginProductionTest,productionLimit} from '../market-exercise.js';
import {mountProduction} from './national-market-view.js';
import {mountServiceMap,networkNames} from './national-service-build.js';
import {finishServices} from '../service-cycle.js';
import {mountServiceTrial} from './national-service-view.js';
import {serviceTrial} from '../city2d-national-services.js';
import {startNation,advanceNation,reportFor,defaultSettings,settingsFor} from '../city2d-national-life.js';
import {unpackGzip} from '../city2d-national-streets.js';
import {overview,market,services,fmt,pct,el,mountPages} from './national-views.js';
import {finishConstruction} from '../housing-cycle.js';
import {property,mountProperty,propertyRows} from './national-property.js';
import {loadRemodels} from './national-remodel.js';
import {housing,mountHousing} from './national-housing.js';
const screens={overview,property,market,services,homes:housing};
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
 ctx.networkName=networkNames[network];
 ctx.pages=[];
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
 if(tab==='market')mountProduction(ctx,(production,days)=>advance([{days,values:settings,production}]),maxDays);
 if(tab==='homes')mountHousing(ctx,reportError);
 if(tab==='services'){
   mountPages(ctx);
   mountServiceMap(ctx).catch(reportError);
   mountServiceTrial(ctx,trial=>advance([{days:1,values:settings,trial}]));
   if(el('runTrial'))el('runTrial').disabled=state.day>=maxDays;
 }
 if(tab==='property'){
   mountProperty(ctx);
   el('exportProperty').onclick=()=>csvFile(propertyRows(ctx),'片区行情-'+ctx.label);
 }
}
function recordDay(state,history){
 const values=Array.from({length:64},(_,i)=>{
   const market=i===63?state.economy:state.markets[i].totals;
   const pending=net=>(i===63?state[net].totals:state[net].cities[i]).waitingMedical;
   return [market.sold,pending('mapped'),pending('planned'),market.profit,pending('expanded')];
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
function appendChange(changes,policy,trial){
 if(trial){changes.push({days:1,values:{...policy},trial});return}
 const previous=changes.at(-1);
 if(previous&&!previous.trial&&!previous.production&&Object.keys(levers).every(k=>previous.values[k]===policy[k]))previous.days++;
 else changes.push({days:1,values:{...policy}});
}
async function advance(segments,reset=false,completion=null,serviceDates=null,remodels=[]){
 if(busy)return;
 lock(true);
 try{
   const edited=reset?await loadRemodels(ctx.data,remodels):ctx.remodels;
   let state=reset?startNation(ctx.data,{built:!completion}):ctx.state;
   const events=new Map();
   for(const [dates,finish] of [[completion,finishConstruction],[serviceDates,finishServices]]){
     for(const [city,date] of (dates??[]).entries()){
       if(date===null)continue;
       if(!events.has(date))events.set(date,new Map());
       const actions=events.get(date);
       if(!actions.has(finish))actions.set(finish,[]);
       actions.get(finish).push(city);
     }
   }
   const applyBuild=s=>{
     for(const [finish,list] of events.get(s.day)??[]){
       s=list.length===63?finish(s):list.reduce((next,c)=>finish(next,c),s);
     }
     return s;
   };
   state=applyBuild(state);
   ctx.batchMessage='';
   const history=reset?[]:ctx.history.slice();
   const changes=reset?[]:ctx.changes.map(s=>({...s}));
   const total=segments.reduce((n,s)=>n+s.days,0),stop=state.day+total;
   if(!Number.isSafeInteger(stop)||stop>maxDays)throw Error('单轮可推演最多 3,650 天');
   let last=performance.now();
   message('');
   for(const segment of segments){
     const policy=settingsFor(segment.values);
     const trial=segment.trial===undefined?null:serviceTrial(segment.trial);
     if(trial&&segment.days!==1)throw Error('单次网点推演只适用一天');
     const production=segment.production===undefined?null:productionLimit(segment.production,segment.days);
     if(production){
       if(trial)throw Error('限产和网点调整须分段推演');
       state=beginProductionTest(state,production,segment.days);
       changes.push({days:segment.days,values:{...policy},production});
     }
     for(let day=0;day<segment.days;day++){
       state=applyBuild(advanceNation(state,policy,{trial}));
       recordDay(state,history);
       if(!production)appendChange(changes,policy,trial);
       if(performance.now()-last>60&&state.day<stop){
         el('clock').textContent=state.day+' / '+stop+' 天';
         await nextFrame();
         last=performance.now();
       }
     }
   }
   ctx.remodels=edited;ctx.state=state;ctx.history=history;ctx.changes=changes;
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
 const payload={schema:ctx.data.format,cutoff:ctx.data.cutoffWorldMs,changes:ctx.changes,builtOn:ctx.state.housing.builtOn,servicesBuiltOn:ctx.state.serviceBuild.builtOn,
   remodels:Array.from(ctx.remodels.values(),p=>p.request)};
 download(JSON.stringify(payload),'喜乐-开发推演-'+ctx.state.day+'.json','application/json');
}
async function restore(file){
 if(!file||busy)return;
 try{
   if(file.size>4000000)throw Error('进度文件过大');
   const p=JSON.parse(await file.text());
   if(![ctx.data.format,'xile-national-life-v3'].includes(p.schema)||p.cutoff!==ctx.data.cutoffWorldMs||!Array.isArray(p.changes)||!p.changes.length)
     throw Error('文件与当前全国数据版本不符');
   const segments=p.changes.map(s=>{
     if(!Number.isSafeInteger(s.days)||s.days<1||!s.values||Object.keys(s.values).length!==5)
       throw Error('进度参数不完整');
     const values=settingsFor(s.values);
     if(Object.values(values).some(value=>value>300||value%5!==0))throw Error('参数超出开发页可调范围');
     if(s.production!==undefined){
       if(p.schema!==ctx.data.format||s.trial!==undefined)throw Error('限产记录版本或参数不符');
       return {days:s.days,values,production:productionLimit(s.production,s.days)};
     }
     if(s.trial!==undefined){
       if(s.days!==1||p.schema!==ctx.data.format)throw Error('网点推演版本或时长不符');
       return {days:1,values,trial:serviceTrial(s.trial)};
     }
     return {days:s.days,values};
   });
   const days=segments.reduce((n,s)=>n+s.days,0);
   if(!Number.isSafeInteger(days)||days>maxDays)throw Error('单次可回放最多 3,650 天');
   const servicesBuiltOn=Object.hasOwn(p,'servicesBuiltOn')?p.servicesBuiltOn:Array(63).fill(null);
   for(const dates of [p.builtOn,servicesBuiltOn]){
     if(!Array.isArray(dates)||dates.length!==63||!dates.every(x=>x===null||(Number.isInteger(x)&&x>=0&&x<=days)))
       throw Error('补建记录与当前城市或日期不符');
   }
   if(p.remodels!==undefined&&(!Array.isArray(p.remodels)||p.schema!==ctx.data.format&&p.remodels.length))
     throw Error('改造方案版本或内容无效');
   await advance(segments,true,p.builtOn,servicesBuiltOn,p.remodels);
 }catch(e){reportError(e)}
}
function csvFile(rows,name){
 const cell=x=>/[",\n\r]/.test(String(x))?'"'+String(x).replace(/"/g,'""')+'"':String(x);
 const text=rows.map(row=>row.map(cell).join(',')).join('\r\n');
 download('\uFEFF'+text,'喜乐-开发推演-'+name+'-'+ctx.state.day+'.csv','text/csv;charset=utf-8');
}
function csv(){
 const rows=[['模拟日','城市','总人口','家庭户数','单人户','城镇地图候选','农村门牌','增建规划','日收入','餐食需求','餐食销售','预算不足','缺货','货架结存','企业盈亏',
   '学龄需求','地图入学','地图候学','地图新增就医','地图接诊','地图候诊','规划入学','规划候学','规划新增就医','规划接诊','规划候诊','原物理缺口','已补建','补建后缺口','租住需求','租住供给','估算租出','空置','租金预算不足','家庭实付租金','租金欠费',
   '设施补建日','补建情景入学','补建情景候学','补建情景新增就医','补建情景接诊','补建情景候诊']];
 for(const c of ctx.data.cities){
   const m=ctx.state.markets[c.city].totals,a=ctx.state.mapped.cities[c.city],b=ctx.state.planned.cities[c.city],g=ctx.data.geo.streets[c.city];
   const e=ctx.state.expanded.cities[c.city];
   const h=ctx.state.housing.cities[c.city].totals,total=ctx.data.construction.projects[c.city].stats.units;
   rows.push([ctx.state.day,c.name,c.region.population,c.homes.summary.households,c.homes.summary.singleHouseholds,g.mix.units,
    g.rural.units,c.homes.summary.addedUnits,m.income,m.demand,m.sold,m.unaffordable,m.stockout,m.stock,m.profit,
    a.schoolDemand,a.enrolled,a.waitingSchool,a.medicalDemand,a.treated,a.waitingMedical,b.enrolled,b.waitingSchool,b.medicalDemand,b.treated,b.waitingMedical,total,total-h.shortage,h.shortage,h.rentalDemand,h.listings,h.leased,h.vacant,h.unaffordable,m.rentPaid,m.rentArrears,
    ctx.state.serviceBuild.builtOn[c.city]??'',e.enrolled,e.waitingSchool,e.medicalDemand,e.treated,e.waitingMedical]);
 }
 csvFile(rows,'63城日报');
}
function setup(){
 el('city').add(new Option('全国 · 63 城','all'));
 for(const c of ctx.data.cities)el('city').add(new Option(c.name,c.city));
 el('policy').innerHTML=Object.entries(levers).map(([key,name])=>'<label>'+name+
   '<input id="'+key+'" type="range" min="0" max="300" step="5" value="100"><output>100%</output></label>').join('');
 el('policy').oninput=e=>{settings[e.target.id]=+e.target.value;rangeValues()};
 el('defaults').onclick=()=>{settings={...defaultSettings};rangeValues()};
 el('city').onchange=e=>{ctx.batchMessage='';ctx.city=e.target.value==='all'?null:+e.target.value;render()};
 for(const b of all('[data-tab]'))b.onclick=()=>{ctx.tab=b.dataset.tab;render()};
 for(const b of all('[data-network]'))b.onclick=()=>{ctx.network=b.dataset.network;render()};
 el('content').addEventListener('change',e=>{
   if(e.target.id==='metric'){ctx.metric=+e.target.value;render()}
 });
 const choose=e=>{
   if(busy)return;
   if(e.type==='click'&&e.target.id==='completeServices'){
     ctx.state=finishServices(ctx.state,ctx.city);
     ctx.network='expanded';
     render();return;
   }
   if(e.type==='click'&&e.target.id==='completeBuild'){
     const before=ctx.state;
     const next=finishConstruction(before,ctx.city);
     if(next===before)return;
     const n=before.housing.cities.reduce((v,m,i)=>v+m.totals.shortage-next.housing.cities[i].totals.shortage,0);
     ctx.batchMessage='第 '+next.day+' 天 · '+ctx.label+' 补建 '+fmt(n)+' 套，完成路网和入口检查。租金从次日计入开支。';
     ctx.state=next;
     render();return;
   }
   if(e.target.dataset.city===undefined)return;
   ctx.batchMessage='';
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
 el('empty').onclick=()=>{
   el('confirm').close();
   ctx.tab='homes';
   advance([{days:1,values:defaultSettings}],true,Array(63).fill(null));
 };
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
