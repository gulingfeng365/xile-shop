// Two independent economic cohorts. No accounts, city inventories, assets or
// permissions are written by this read model. Amounts retain source units.
import {publishedMonth} from './world63-national-life-income.mjs';
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const add=(a,b)=>{const x=a+b;if(!nat(x))throw Error('unsafe model aggregate');return x};
const dailyPoints=['population','households','employed','employedNow','jobseekers','minor','retired'];
export const modelDailyFlows=['worked','resting','paidShifts','newHires','separations','commuteLegs','busRiders','shoppers','earned','spent',
 'bought','portions','hungry','unmet','unaffordable','stockGap','pensions','incomeSupport','contributions','workMeals','schoolMeals',
 'homeCooked','restaurantMeals','deliveryMeals','deliveries','communityMeals','mealOrders','mealSales','mealAid','aidHomes','packSales'];
const fields=[...dailyPoints,...modelDailyFlows];
const all=(list,fn)=>list.reduce((n,r)=>add(n,fn(r)),0);
const pick=(r,keys)=>Object.fromEntries(keys.map(k=>[k,r[k]]));
function geography(territories){
 if(!Array.isArray(territories)||territories.length!==372||territories.some(t=>!t||typeof t.id!=='string'||!t.id))return null;
 const reg=new Map(territories.map(t=>[t.id,t])),cities=territories.filter(r=>r.tier==='city');
 if(reg.size!==372||cities.length!==63||territories.filter(r=>r.tier==='district').length!==296||
 territories.filter(r=>r.tier==='state').length!==12||territories.filter(r=>r.tier==='federal').length!==1)return null;
 for(const t of territories){const p={district:'city',city:'state',state:'federal'}[t.tier];if(p&&reg.get(t.parentId)?.tier!==p||t.tier==='federal'&&t.parentId!=null)return null;}
 return {reg,cities,federal:territories.find(r=>r.tier==='federal').id};
}
const scopeKeys=['epochId','epochAt','worldVersion','worldMs'];
function modelRows(frame,territories,geo){
 if(frame?.schema!=='xl5-model-economic-frame-v1'||frame.modelOnly!==true||frame.formal!==false||
 !hash(frame.root)||!hash(frame.seal)||!hash(frame.publicHash)||!nat(frame.day)||frame.day<1||
 !nat(frame.through)||!nat(frame.worldVersion)||frame.worldVersion<1||!Array.isArray(frame.rows)||frame.rows.length!==296||
 !frame.rows.every(r=>fields.every(k=>nat(r[k]))&&r.earned>=r.contributions&&r.spent+r.mealAid===r.packSales+r.mealSales))return null;
 const seen=new Set(),values=new Map(territories.map(t=>[t.id,Object.fromEntries(fields.map(k=>[k,0]))]));
 for(const r of frame.rows){
  if(seen.has(r.district)||geo.reg.get(r.district)?.tier!=='district')return null;
  seen.add(r.district);
  let area=geo.reg.get(r.district);
  while(area){
   const x=values.get(area.id);
   for(const k of fields)x[k]=add(x[k],r[k]);
   area=geo.reg.get(area.parentId);
  }
 }
 const total=values.get(geo.federal);
 if(total.population!==25000000||total.households!==13227834||
 !fields.every(k=>total[k]===frame.totals?.[k]))return null;
 return territories.map(t=>({id:t.id,parentId:t.parentId,tier:t.tier,modelOnly:true,formal:false,unit:'legacy-model-unit',
  day:frame.day,through:frame.through,...values.get(t.id),netWages:values.get(t.id).earned-values.get(t.id).contributions,
  rentPaid:null,marketGdp:null,productTax:null}));
}
function nationalClose(frame){
 const c=frame?.nationalClose;
 const keys=['openingCash','cash','openingBusiness','businessCash','productionTax','residentReturn','inventory','sent','received','freightPaid','freightEarned'];
 if(!c||!keys.every(k=>nat(c[k]))||c.productionTax!==c.residentReturn||
 // Original national closure proves this redistribution balances overall.
 // Do not erase these fields or silently accept non-reconciled transfers.
 frame.totals.contributions!==add(frame.totals.pensions,frame.totals.incomeSupport)||
 c.sent!==c.received||c.freightPaid!==c.freightEarned||c.freightPaid!==8*c.sent||
 add(c.openingCash,c.openingBusiness)!==add(c.cash,c.businessCash)||
 add(add(c.openingCash,frame.totals.earned),c.residentReturn)!==add(c.cash,frame.totals.spent)||
 add(c.openingBusiness,frame.totals.spent)!==add(add(c.businessCash,frame.totals.earned),c.productionTax))return null;
 return pick(c,keys);
}
function sameFrame(head,frame){
 return frame?.epochId===head.epochId&&frame.epochAt===head.epochAt&&nat(frame.worldVersion)&&frame.worldVersion<=head.worldVersion&&
 nat(frame.through)&&frame.through<=head.worldMs;
}
// Existing #1410 approved-model projection, if any. We do not join its
// calibration to #1316 activity or interpret it as formal market GDP.
function forecastLayer(macro,area){
 if(macro?.schema!=='xl5_macro_view_1'||macro.available!==true||macro.area!==area)return null;
 const model=macro.groups?.['approved-model']?.months;
 if(!Array.isArray(model)||model.length>240)return null;
 const rows=model.map(r=>{
  if(r?.kind!=='estimate'||typeof r.period!=='string'||r.currency!=='cent-v2')return null;
  const v={period:r.period,kind:'estimate',currency:'cent-v2',gdp:null};
  for(const k of ['output','intermediate','productTax','productSubsidy','valueAdded','payroll','netSales','index'])v[k]=Number.isFinite(r[k])?r[k]:null;
  return v;
 });
 if(rows.some(r=>!r))return null;
 return {formal:false,modelOnly:true,source:'xl5-approved-model-projection',area,rows};
}
// Optional #1410 rent sensitivity belongs to its own scenario, never to
// #1316's simulated household payments or a real rental contract.
function rentReference(estimate,area,geo){
 if(estimate?.formal!==false||estimate.kind!=='paying-renter-sensitivity'||estimate.unit!=='people'||
 !Array.isArray(estimate.cities)||estimate.cities.length!==63)return null;
 let rows=area===geo.federal?estimate.cities:estimate.cities.filter(r=>{
  const city=geo.reg.get(r.id);return city?.id===area||city?.parentId===area;
 });
 if(!rows.length)return null;
 const keys=['paid','market','shortPeople'];
 if(!rows.every(r=>geo.reg.get(r.id)?.tier==='city'&&keys.every(k=>Number.isFinite(r[k])&&r[k]>=0))||
 new Set(rows.map(r=>r.id)).size!==rows.length)return null;
 return {formal:false,modelOnly:true,source:'xl5-paying-renter-sensitivity',unit:'people-estimate',area,
  ...Object.fromEntries(keys.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)])),actualRentPaid:null};
}
export function buildTwoLayerEconomy(head,{territories,formal,model,macro=null,rent=null,area='YD'}={}){
 const geo=geography(territories);
 if(!geo||!geo.reg.has(area)||!head||!scopeKeys.every(k=>head[k]!=null))return null;
 let modelRegions=null,close=null;
 try{if(sameFrame(head,model)){modelRegions=modelRows(model,territories,geo);if(modelRegions)close=nationalClose(model);if(!close)modelRegions=null}}catch{}
 const real=formal?.schema==='xl5-regional-observed-ledger-v1'&&formal.readOnly===true&&
 formal.visibility==='owner'&&formal.formalMonthSettled===false&&scopeKeys.every(k=>formal[k]===head[k])&&
 Array.isArray(formal.regions)&&formal.regions.length===372&&formal.regions.every(x=>x&&
 geo.reg.get(x.id)?.tier===x.tier&&geo.reg.get(x.id)?.parentId===x.parentId&&Array.isArray(x.observations))&&
 new Set(formal.regions.map(x=>x.id)).size===372?formal:null;
 // #1480 observes recorded bookkeeping timestamps; even older source
 // names calling it "elapsed" do not prove a separate cumulative clock.
 const formalPeriodBasis=real&&['recorded-world-ms-30-day-window','elapsed-30-game-day-window'].includes(real.basis)?
  'recorded-world-ms-30-day-window':null;
 const selectedModel=modelRegions?.find(x=>x.id===area)??null,selectedActual=real?.regions.find(x=>x.id===area)??null;
 return {schema:'xl5-two-layer-economy-v1',readOnly:true,visibility:'owner',area,...pick(head,scopeKeys),
  model:{available:!!selectedModel,source:'national-settled-model-v1',formal:false,modelOnly:true,unit:'legacy-model-unit',
   root:modelRegions?model.root:null,seal:modelRegions?model.seal:null,day:modelRegions?model.day:null,
   through:modelRegions?model.through:null,lagGameMs:null,
   recordedWorldClockLagMs:modelRegions?head.worldMs-model.through:null,
   selected:selectedModel,nationalClose:modelRegions?close:null,
   // All 372 regions already belong to this owner-only view. Keep national
   // statistics available when a selector starts in a city or district.
   lastCompletedIncomeMonth:modelRegions?publishedMonth(model.lastMonth,model.day,model.totals):null,
   regions:modelRegions??null,actualAssignment:false},
  formal:{available:!!selectedActual,source:'xl5-regional-observed-ledger-v1',unit:'cent-view-v1',
   selected:selectedActual,regions:real?.regions??null,period:real?.period??null,
   periodBasis:formalPeriodBasis,elapsedClockVerified:false,formalMonthSettled:false},
  forecast:forecastLayer(macro,area),rentReference:rentReference(rent,area,geo),
  crossCohortTotal:null,formalGdpCents:null,calendarMonth:null,
  note:'模型经营、工资、消费是同一匿名模型账；正式回执单列。不加总两种余额、不将模型户籍或收入变成正式产权。'};
}
// For explicitly loaded and already verified archive frames, aggregate
// exactly one closed model month. Point-in-time population/jobs are the
// final day, not sums. Repeated day/seal or cross-epoch input is rejected.
export function sumDistinctModelDays(frames,territories){
 const geo=geography(territories);
 if(!geo||!Array.isArray(frames)||frames.length!==30)return null;
 try{
  const first=frames[0],last=frames[29],seals=new Set();
  if(!nat(last.day)||last.day%30!==0||first.day!==last.day-29||!publishedMonth(last.lastMonth,last.day,last.totals))return null;
  const district=new Map(territories.map(r=>[r.id,Object.fromEntries(modelDailyFlows.map(k=>[k,0]))]));
  let income=0,closing=null;
  for(let i=0;i<30;i++){
   const r=frames[i],rows=modelRows(r,territories,geo),close=nationalClose(r);
   if(!rows||!close||r.root!==first.root||r.epochId!==first.epochId||r.epochAt!==first.epochAt||
    r.day!==first.day+i||r.through!==first.through+i*86400000||seals.has(r.seal)||
    i>0&&(r.previousSeal!==frames[i-1].seal||r.worldVersion<frames[i-1].worldVersion))return null;
   seals.add(r.seal);
   const gross=add(add(r.totals.earned,close.residentReturn),add(r.totals.pensions,r.totals.incomeSupport));
   income=add(income,gross-r.totals.contributions);
   for(const x of rows){const d=district.get(x.id);for(const k of modelDailyFlows)d[k]=add(d[k],x[k]);}
   closing=rows;
  }
  if(income!==last.lastMonth.periodIncome)return null;
  return {formal:false,modelOnly:true,unit:'legacy-model-unit',firstDay:first.day,lastDay:last.day,distinctDays:30,
   periodIncome:income,seal:last.seal,regions:closing.map(r=>({id:r.id,parentId:r.parentId,tier:r.tier,
    ...pick(r,dailyPoints),...district.get(r.id)})),formalGdp:null};
 }catch{return null}
}
