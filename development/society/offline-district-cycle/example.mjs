// Reproducible local scenario. All assignments, buildings, stock, service
// capacities and ownership links below are synthetic. No network or daemon.
import {DatabaseSync} from 'node:sqlite';
import regions from '../../../design/world/regions.json' with {type:'json'};
import {cities,shiftMs} from '../../../site/city2d-jobs.js';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {familyActivityFixture} from './world63-family-lifecycle-activity.fixture.mjs';
import {isolatedFamilyLifecycle,familyLifecycleAuthority} from './world63-family-lifecycle.mjs';
import {createUtilityOperations,createUtilityDepot} from './world63-utility-operations.mjs';
import {createPassengerSchedule} from './world63-passenger-flow-schedule.mjs';
import {createNationalSupplyChain} from './world63-supply-chain-network.mjs';
import {createDistrictCycle} from './world63-district-cycle.mjs';
import {isolatedDistrictCycle} from './world63-district-cycle-store.mjs';

export const startMs=Date.UTC(2026,11,27,0),door='road-962793970';
export function example({workdays=false}={}){
 const coverage={};
 const depots=[0,1].map(city=>{
  const rows=regions.filter(r=>r.tier==='district'&&r.cityId===cities[city].id);
  for(const r of rows)coverage[r.id]={buildings:0,roadM2:0};
  const capacity={waterL:20000,powerKWh:2000,wasteKg:60,roadMaterialKg:200};
  return createUtilityDepot(rows.map(row=>createUtilityOperations(row,{startMs})),
   {capacity,stock:{...capacity,wasteKg:0}});
 });
 const [west,east]=depots[0].states.map(s=>s.base.district);
 const mill=depots[1].states[0].base.district;
 coverage[west]={buildings:2,roadM2:5200,door};
 coverage[east]={buildings:2,roadM2:2300,door};
 coverage[mill]={buildings:1,roadM2:4000};
 const locations={19:mill,6:west,[door]:east};
 const firms=[];
 for(const id of [6,8,19,20])firms[id]={open:true,sector:id%12,city:Math.floor(id/12),
  stock:id===19?5:0,cash:1000};
 firms[6].contract=19;
 const freight=createNationalSupplyChain({now:startMs,firms,development:{[door]:{kind:1,phase:'open'}},
  enterprises:{[door]:{kind:1,open:true,cash:250,stock:0}}},{shops:[{door,target:0}],vehicles:[
   {id:'truck',style:'truck',carrier:20,capacity:1},{id:'van',style:'van',carrier:8,capacity:2}]});
 const cross=crosstown({list:[{city:0,number:1,name:'1 路',hub:'总统府站'}]},new Map());
 const entry=cross.book.list[0];
 const passengers=createPassengerSchedule({cross,population:4,startMs,motionMs:0,worldMsPerMotionMs:1,
  lines:[1,-1].map(direction=>({entry,direction,capacity:1}))});

 const {seed,bindings}=familyActivityFixture(startMs,[west,east]);
 const leg=entry.legs[0],back=entry.legs.at(-1);
 for(const {outbound,inbound} of bindings){
  Object.assign(outbound,{service:entry.id+'/1',from:leg.from,to:leg.to});
  Object.assign(inbound,{service:entry.id+'/-1',from:back.from,to:back.to});
 }
 const employment=workdays?{mealPrice:3,contracts:bindings.map(b=>{
  const m=seed.members.find(m=>m.registeredCid===b.cid);
  return {...b,...m.current.occupation,ordinal:m.ordinal,household:m.current.household,
   counter:{door,msPerOrder:3600000},budget:120,wage:12,minimumMs:8*3600000};
 })}:undefined;
 const initial=createDistrictCycle({passengers,freight,depots,coverage,locations,employment});
 const db=new DatabaseSync(':memory:');
 const family=isolatedFamilyLifecycle(db,seed,familyLifecycleAuthority);
 function change(type,at,details={}){
  const f=family.read();
  const result=family.apply({type,expectedRevision:f.revision,processedWorldMs:at,worldVersion:f.worldVersion+1,
   epochId:f.epochId,epochAt:f.epochAt,verified:true,synthetic:true,formal:false,
   eventId:'demo.'+f.revision,sourceRef:'owner.'+f.revision,...details},familyLifecycleAuthority);
  if(!result.ok)throw new Error(result.code);
 }
 function opening(at){
  if(family.read().processedWorldMs!==at)change('advance',at);
  const roster={wasteTrucks:1,wasteCrews:1,fireEngines:1,fireCrews:1,roadCrews:1};
  return {family:family.read(),bindings,cities:{0:{roster},1:{roster}}};
 }
 return {initial,cross,west,east,mill,entry,opening,change,close:()=>db.close()};
}

if(import.meta.main){
 const run=example({workdays:true}),db=new DatabaseSync(':memory:');
 try{
  const store=isolatedDistrictCycle(db,run.initial,run.cross);
  const first=run.opening(startMs);
  let revision=0;
  function sample(t,opening){
   const {report:r}=store.apply({expectedRevision:revision++,nowMs:startMs+t,opening});
   console.log(JSON.stringify({elapsedMs:t,...r}));
  }
  sample(0,first);
  for(const t of [128468,224468,848468,944468,1900000,shiftMs])sample(t);
  for(let i=1;i<6;i++)sample((i+1)*shiftMs,run.opening(startMs+i*shiftMs));
 }finally{run.close();db.close()}
}
