// Isolated, deterministic, daily scenario. The caller owns its clock. Reading a
// different city never changes the time, population, stock or waiting lists.
import {createMarket,step as marketStep} from './city2d-national-market.js';
import {restrictionAt,compareProduction} from './market-exercise.js';
import {createHousing,advanceHousing} from './housing-cycle.js';
import {stepServices} from './city2d-national-services.js';
import {createServices,expandedServices} from './service-cycle.js';
import {national} from '../../../site/city2d-grid.js';
import {cities} from '../../../site/city2d-jobs.js';

const total=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const check=(ok,name)=>{if(!ok)throw Error('全国推演校验失败 · '+name)};
export const defaultSettings=Object.freeze({incomePct:100,pricePct:100,capacityPct:100,schoolPct:100,clinicPct:100});
export function settingsFor(input={}){
 const settings={...defaultSettings,...input};
 for(const [k,v] of Object.entries(settings)){
   check(Object.hasOwn(defaultSettings,k)&&Number.isInteger(v)&&v>=0&&v<=500,k);
 }
 return settings;
}
export function startNation(data,{built=true}={}){
 check(national && ['xile-national-life-v3','xile-national-life-v4'].includes(data.format)&&data.cities.length===63,'需要 63 城数据');
 const districts=data.cities.flatMap(c=>c.districts);
 check(districts.length===296&&new Set(districts.map(d=>d.district)).size===296,'辖区');
 const markets=data.cities.map((c,i)=>{
   check(c.city===i&&cities[i].id===c.id&&c.homes.cityId===c.id,c.name);
   const m=createMarket(i,c.districts,c.region);
   check(m.people===c.homes.summary.people&&m.households===c.homes.summary.households,c.name+' 户数');
   return m;
 });
 check(total(markets,m=>m.people)===25000000&&total(markets,m=>m.households)===13227834,'人口与家庭');
 return {day:0,formal:false,writes:0,districts,markets,housing:createHousing(data,built),
   serviceBuild:createServices(data),cutoffWorldMs:data.cutoffWorldMs};
}
export function marketTotals(markets){
 const result={};
 for(const key of Object.keys(markets[0].totals)){
   result[key]=total(markets,m=>m.totals[key]);
   check(Number.isSafeInteger(result[key]),key);
 }
 return result;
}

// The original map, expanded map and district plans are counterfactuals
// for the same population. Never add the networks to form a total.
export function advanceNation(previous,options={},venues={}){
 const settings=settingsFor(options);
 const {districts}=previous;
 const day=previous.day+1;
 const housing=advanceHousing(previous.housing,day,settings.incomePct);
 const markets=previous.markets.map((m,i)=>{
   const next=marketStep(m,settings,housing?.cities[i].bills,restrictionAt(previous.study,i,day));
   check(next.day===day&&next.city===i,'城市日期');
   return next;
 });
 const study=compareProduction(previous.study,markets,settings,housing);
 const economy=marketTotals(markets);
 const before=previous.economy??marketTotals(previous.markets);
 if(housing){
   check((before.rentArrears??0)+economy.rentDue===economy.rentPaid+economy.rentArrears,'租金');
   check(economy.rentPaid<=economy.expenses,'住房支出');
 }
 check(economy.cash-before.cash===economy.income-economy.expenses-economy.spent,'家庭收支');
 check(economy.firmCash-before.firmCash===economy.profit&&economy.profit===economy.spent-economy.operatingCosts,'企业收支');
 check(before.stock+economy.produced-economy.sold===economy.stock,'商品库存');
 const params={day,districts,capacityPct:settings.clinicPct,schoolPct:settings.schoolPct};
 const inputs={...params,snapshots:venues.snapshots,verifiedOnly:venues.verifiedOnly,trial:venues.trial};
 const mapped=stepServices({...inputs,scenario:'mapped'},previous.mapped);
 const expanded=expandedServices(previous,inputs,mapped);
 const planned=stepServices({...params,scenario:'planned'},previous.planned);
 for(const service of [mapped,planned,expanded]){
   const t=service.totals;
   check(t.population===25000000&&t.schoolDemand===t.enrolled+t.waitingSchool,'学位');
   check(t.medicalDemand+t.previousWaitingMedical===t.waitingMedical+t.treated,'门诊');
 }
 return {day,settings,markets,economy,housing,study,mapped,planned,expanded,serviceBuild:previous.serviceBuild,
   districts,cutoffWorldMs:previous.cutoffWorldMs,formal:false,writes:0};
}

export function reportFor(state,city=null,network='mapped'){
 check(state.day>0,'日期');
 check(city===null||Number.isInteger(city)&&city>=0&&city<63,'城市');
 check(['mapped','expanded','planned'].includes(network),'服务范围');
 const service=state[network];
 const local=city===null?service.totals:service.cities[city];
 const economy=city===null?state.economy:state.markets[city].totals;
 return {day:state.day,city,network,services:local,economy};
}
