// Read-only scenario planner. Demand is a model, never an actual purchase,
// inventory, job, site placement, or payment. Uses C38 aggregate groups only.
import {pickIncomeProjection} from './world63-c38-income-distribution.mjs';
export const DEFAULT_COMMERCE_SCENARIO=Object.freeze({
 mealsPerPersonDay:3, preparedMealBps:Object.freeze([1000,1500,2000,2500,3000,3500]),
 reserveDays:3, groceryPerNodeDay:900, preparedPerNodeDay:360,
 processingPerNodeDay:6000, warehousePerNode:18000, deliveryPerNodeDay:3000
});
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const div=(a,b)=>Math.floor(a/b)+Number(a%b!==0);
function scenario(s){
 if(!s||!integer(s.mealsPerPersonDay,1,10)||!integer(s.reserveDays,1,90)||
 !Array.isArray(s.preparedMealBps)||s.preparedMealBps.length!==6||
 !s.preparedMealBps.every(v=>integer(v,0,10000))||
 !['groceryPerNodeDay','preparedPerNodeDay','processingPerNodeDay','warehousePerNode','deliveryPerNodeDay'].every(k=>integer(s[k],1,1000000000)))throw Error('invalid-commerce-scenario');
 return {...s,preparedMealBps:[...s.preparedMealBps]};
}
const stages=['grocery','prepared','processing','warehouse','delivery'];
function demand(agg,cfg){
 if(!agg||!Array.isArray(agg.groups)||agg.groups.length!==6||!integer(agg.people,0,25000000)||
 !agg.groups.every(g=>integer(g?.people,0,25000000))||
 agg.groups.reduce((sum,g)=>sum+g.people,0)!==agg.people)throw Error('invalid-aggregate');
 const meals=agg.people*cfg.mealsPerPersonDay;
 // Round once per district/area; keep the two channels strictly complementary.
 const prepared=Math.floor(agg.groups.reduce((sum,g,i)=>sum+g.people*cfg.mealsPerPersonDay*cfg.preparedMealBps[i],0)/10000);
 const grocery=meals-prepared;
 return {people:agg.people,meals,grocery,prepared,processing:meals,warehouse:meals*cfg.reserveDays,delivery:meals};
}
function capacity(d,cfg){
 return {grocery:div(d.grocery,cfg.groceryPerNodeDay),prepared:div(d.prepared,cfg.preparedPerNodeDay),processing:div(d.processing,cfg.processingPerNodeDay),
 warehouse:div(d.warehouse,cfg.warehousePerNode),delivery:div(d.delivery,cfg.deliveryPerNodeDay)};
}
function sumRows(rows,keys){return Object.fromEntries(keys.map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]));}
export function planDistrictCommerce(projection,options={}){
 const cfg=scenario(options.scenario??DEFAULT_COMMERCE_SCENARIO);
 if(!pickIncomeProjection(projection))throw Error('invalid-income-projection');
 const seen=new Set(),districts=[];
 for(const r of projection.districts){
  if(typeof r.district!=='string'||!r.district||seen.has(r.district)||!integer(r.city,0,62))throw Error('invalid-district');
  seen.add(r.district);
  const urban=demand(r.urban,cfg),rural=demand(r.rural,cfg);
  const total=sumRows([urban,rural],['people','meals',...stages]);
  const all=demand(r.all,cfg);
  if(total.people!==all.people||r.all.groups.some((g,i)=>g.people!==r.urban.groups[i].people+r.rural.groups[i].people))throw Error('district-population-mismatch');
  const targets=capacity(total,cfg);
  districts.push({district:r.district,city:r.city,urban,rural,total,targetNodes:targets,
   // No authoritative capacity is supplied by the income projection.
   targetNodesByArea:{urban:capacity(urban,cfg),rural:capacity(rural,cfg)},actualCapacity:null,actualShortfall:null});
 }
 const total=sumRows(districts.map(d=>d.total),['people','meals',...stages]);
 if(total.people!==projection.population)throw Error('national-population-mismatch');
 const cities=Array.from({length:63},(_,city)=>{
  const rows=districts.filter(d=>d.city===city);
  if(!rows.length)throw Error('missing-city');
  return {city,districtCount:rows.length,total:sumRows(rows.map(d=>d.total),['people','meals',...stages]),targetNodes:sumRows(rows.map(d=>d.targetNodes),stages)};
 });
 return {scope:'world63-district-commerce-scenario-v1',planningOnly:true,formalChange:false,writes:0,
   units:{demand:'meal-equivalents/game-day',warehouse:'meal-equivalents',targetNodes:'scenario facilities'},
   scenario:cfg,total,targetNodes:sumRows(districts.map(d=>d.targetNodes),stages),cities,districts};
}
