// One independent, synthetic district cycle per city. The surveyed route IDs,
// paired stops, timetable, development entrances and district polygons come
// from the map. A parcel does not prove an operating business. Staffing,
// inventory, households and the link from the stop to the shop are fixtures.
import {DatabaseSync} from 'node:sqlite';
import regions from '../../../design/world/regions.json' with {type:'json'};
import {cities,shiftMs} from '../../../site/city2d-jobs.js';
import {byDoor,developmentEntrance} from '../../../site/city2d-development.js';
import {survey} from '../../../site/city2d-crosstown-survey.js';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {formalDistrictAtScene} from '../world63-pop-formal-local-scene.mjs';
import {familyActivityFixture} from './world63-family-lifecycle-activity.fixture.mjs';
import {isolatedFamilyLifecycle,familyLifecycleAuthority} from './world63-family-lifecycle.mjs';
import {createUtilityOperations,createUtilityDepot} from './world63-utility-operations.mjs';
import {createPassengerSchedule} from './world63-passenger-flow-schedule.mjs';
import {createNationalSupplyChain} from './world63-supply-chain-network.mjs';
import {createDistrictCycle,advanceDistrictCycle,districtCycleReport} from './world63-district-cycle.mjs';

const startMs=Date.UTC(2026,11,27);
function select(city,routes,parcels){
 const sites=parcels.filter(p=>p.city===city&&p.phase==='vacant').flatMap(p=>{
  const entrance=developmentEntrance(p.id);
  const district=entrance&&formalDistrictAtScene(entrance.x,entrance.y,city);
  return district?[{door:p.id,district,...entrance}]:[];
 });
 if(!sites.length)return {missing:'no-mapped-food-parcel'};
 let best;
 for(const key of routes){
  const [town,number]=key.split('|').map(Number);
  if(town!==city||!Object.hasOwn(survey,key))continue;
  // Use the survey key as a local stop namespace; no guessed public name.
  const cross=crosstown({list:[{city,number,name:number+' 路',hub:key}]},new Map());
  const entry=cross.book.list[0],legs=entry.legs;
  for(let i=0;i<legs.length/2;i++){
   const out=legs[i],back=legs[legs.length-1-i];
   const from=cross.point(entry.stops[i]),to=cross.point(entry.stops[i+1]);
   for(const site of sites){
    const distance=Math.hypot(site.x-to.x,site.y-to.y);
    if(best&&distance>=best.distance)continue;
    const home=formalDistrictAtScene(from.x,from.y,city);
    if(!home||formalDistrictAtScene(to.x,to.y,city)!==site.district)continue;
    best={cross,entry,out,back,home,site,distance};
   }
  }
 }
 return best??{missing:'no-surveyed-stop-in-shop-district'};
}

function runCity(city,areas,{cross,entry,out,back,home,site,distance}){
 const {door,district}=site;
 const capacity={waterL:20000,powerKWh:2000,wasteKg:60,roadMaterialKg:200};
 const depot=createUtilityDepot(areas.map(a=>createUtilityOperations(a,{startMs})),
  {capacity,stock:{...capacity,wasteKg:0}});
 const coverage=Object.fromEntries(areas.map(a=>[a.id,{buildings:0,roadM2:0}]));
 Object.assign(coverage[home],{door,buildings:2,roadM2:5200});
 coverage[district].buildings++;
 const freight=createNationalSupplyChain({now:startMs,firms:[],development:{[door]:{kind:1,phase:'open'}},
  enterprises:{[door]:{kind:1,open:true,cash:0,stock:4}}},{shops:[{door,target:0}],vehicles:[]});
 const passengers=createPassengerSchedule({cross,population:4,startMs,motionMs:0,worldMsPerMotionMs:1,
  lines:[1,-1].map(direction=>({entry,direction,capacity:1}))});
 const {seed,bindings}=familyActivityFixture(startMs,[home,home]);
 seed.epochId='synthetic.workday.'+city;
 for(const row of [...seed.members,...seed.housingLinks])row.epochId=seed.epochId;
 // Lower bound for the unverified connection. Exclude both directions
 // from paid time. The clock rate matches the isolated indoor walk owner.
 const approachMs=Math.max(60000,Math.ceil(distance*1000/36));
 const contracts=bindings.map(b=>{
  const m=seed.members.find(m=>m.registeredCid===b.cid);
  m.current.occupation.employerId=door;
  return {...b,...m.current.occupation,ordinal:m.ordinal,household:m.current.household,
   outbound:{service:entry.id+'/1',from:out.from,to:out.to,atMs:startMs},
   inbound:{service:entry.id+'/-1',from:back.from,to:back.to,atMs:startMs+36000000},
   approachMs,toReturnStopMs:approachMs,budget:12,wage:12,minimumMs:8*3600000,counter:{door,msPerOrder:3600000}};
 });
 let state=createDistrictCycle({passengers,freight,depots:[depot],coverage,locations:{[door]:district},
  employment:{contracts,mealPrice:3}});
 const db=new DatabaseSync(':memory:');
 try{
  const family=isolatedFamilyLifecycle(db,seed,familyLifecycleAuthority);
  for(let i=0;i<3;i++){
   if(i){
    const v=family.read();
    const event={type:'advance',expectedRevision:v.revision,processedWorldMs:state.nowMs,
     worldVersion:v.worldVersion+1,epochId:v.epochId,epochAt:v.epochAt,verified:true,synthetic:true,
     formal:false,eventId:'shift.'+i,sourceRef:'fixture.'+i};
    const result=family.apply(event,familyLifecycleAuthority);
    if(!result.ok)throw Error(result.code);
   }
   const roster={wasteTrucks:1,wasteCrews:1,fireEngines:1,fireCrews:1,roadCrews:1};
   state=advanceDistrictCycle(state,{nowMs:state.nowMs+shiftMs,
    opening:{family:family.read(),cities:{[city]:{roster}}}},cross);
  }
  const {completed,population,workday,entered,leftBehind}=districtCycleReport(state);
  return {city,home,district,door,route:entry.id,leg:out.key,back:back.key,
   gapMapUnits:Math.ceil(distance),approachMs,population,entered,completed,leftBehind,...workday};
 }finally{db.close()}
}

export function surveyedRouteFixture({routes=Object.keys(survey),parcels=[...byDoor.values()]}={}){
 if(cities.length!==63||!byDoor.size)throw Error('CITY_NATIONAL=1 required');
 const samples=[],missing=[];
 for(const [city,{id}] of cities.entries()){
  const areas=regions.filter(r=>r.tier==='district'&&r.cityId===id);
  const selected=select(city,routes,parcels);
  if(selected.missing)missing.push({city,reason:selected.missing});
  else samples.push(runCity(city,areas,selected));
 }
 const sum=k=>samples.reduce((n,r)=>n+r[k],0);
 return {formal:false,synthetic:true,elapsedMs:3*shiftMs,missing,samples,
  totals:{cities:samples.length,homeDistricts:new Set(samples.map(x=>x.home)).size,
   population:sum('population'),entered:sum('entered'),completed:sum('completed'),
   paidShifts:sum('paidShifts'),wages:sum('wages'),spent:sum('spent'),consumed:sum('consumed'),unmet:sum('unmet')}};
}
if(import.meta.main)console.log(JSON.stringify(surveyedRouteFixture()));
