// Next-day food rebalancing for the isolated census only. Reports and map
// routes describe a model, not dispatch rights, live lorries or a store order.
import regions from '../../../design/world/regions.json' with {type:'json'};
import network from '../../../design/world/transport-network.json' with {type:'json'};
import {cities,shiftMs} from '../../../site/city2d-jobs.js';
import {orderCost} from '../../../site/city2d-enterprise.js';
import {editionOf} from './national-editions.mjs';
import {access} from '../weather.mjs';
import {createSupplyChain,advanceSupplyChain,checkSupplyChain} from './world63-supply-chain.mjs';

const districts=regions.filter(r=>r.tier==='district');
const cityIds=new Map(cities.map((r,i)=>[r.id,i]));
const batch=6, truckBatches=5, dayMs=86400000;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
function check(ok,reason){
 if(!ok)throw new RangeError('national supply: '+reason);
}

// Every district hub is either its city's seat or joined to it by an
// ordinary road. Only the road graph is used, including both feeder legs.
// Route lengths are the stored XL-KM-SE-1 polyline sums in millionths of km.
const roads=[],feeders=new Map();
for(const r of network.routes){
 if(!r.mode.endsWith('公路'))continue;
 const a=cityIds.get(r.origin),b=cityIds.get(r.destination);
 const length=Math.round(r.km*1e6);
 check(natural(a)&&natural(length)&&length>0,r.id);
 if(r.mode==='普通公路'){
  check(!feeders.has(r.destination)&&b===undefined,r.id);
  feeders.set(r.destination,{city:a,length});
 }else{
  check(natural(b)&&a!==b,r.id);
  roads.push({a,b,length});
 }
}
const hubs=districts.map(d=>{
 const city=cityIds.get(d.cityId);
 const link=d.serviceHub===d.cityId+'/main/0001'?{city,length:0}:feeders.get(d.serviceHub);
 check(natural(city)&&link?.city===city,d.id);
 return {district:d.id,city,population:d.population,length:link.length};
});

function openForTrip(now,city){
 for(let tick=Math.floor(now/shiftMs);tick<=Math.floor((now+shiftMs)/shiftMs);tick++)
  if(!access({tick},city))return false;
 return true;
}
function roadTable(now){
 const distance=cities.map((_,a)=>cities.map((_,b)=>a===b?0:Infinity));
 // No presumed weather clearance. Both end cities and any intermediate
 // cities must be open for the simulated evening round trip.
 const clear=cities.map((_,city)=>openForTrip(now,city));
 for(const {a,b,length} of roads)if(clear[a]&&clear[b])
  distance[a][b]=distance[b][a]=Math.min(distance[a][b],length);
 for(let k=0;k<cities.length;k++)for(const row of distance)if(Number.isFinite(row[k]))
  for(let j=0;j<cities.length;j++)row[j]=Math.min(row[j],row[k]+distance[k][j]);
 return distance;
}

// Verify one wholesale batch on this lane against the existing isolated
// carrier, loading, arrival, return, inventory and cash rules. All batches
// in the manifest use this timing. The six meals already exist in the
// sender ledger. The two wholesale packs here merely price that same lot.
function canDeliver(from,to,km,now){
 const firms=[],supplier=from*12+6,carrier=from*12+8;
 firms[supplier]={city:from,sector:6,open:true,cash:0,stock:2};
 firms[carrier]={city:from,sector:8,open:true,cash:0,stock:0};
 const door='road-1';
 const state=createSupplyChain({now,firms,enterprises:{
  [door]:{kind:1,open:true,cash:orderCost,stock:0}
 }},{
  shops:[{door,city:to,target:batch}],
  lanes:[{routeId:'wholesale',from:supplier,to:door,km}],
  vehicles:[{id:'truck',style:'truck',carrier,capacity:2,until:now+shiftMs}]
 });
 const result=advanceSupplyChain(state,{now:now+shiftMs});
 if(!result.arrived)return false;
 check(result.arrived===1&&!result.vehicles[0].trip&&checkSupplyChain(result).meals===batch&&
  result.nodes[supplier].cash+result.nodes[carrier].cash===orderCost,'wholesale contract changed');
 return true;
}

function availability(r,hub,day,restock){
 check(r&&r.day===day&&r.city===hub.city&&r.population===hub.population,hub.district);
 const shifts=r.tasks?.[8],payroll=r.earned===undefined?0:r.earned;
 check(Array.isArray(shifts)&&shifts.length===5&&
  [r.inventory,r.produced,r.businessCash,r.soldOut,r.bought,payroll,...shifts].every(natural),hub.district);
 const transport=shifts.reduce((n,v)=>n+v,0)*32;
 check(natural(transport),hub.district);
 if(restock)return replenishment(r,hub,transport,payroll);
 // Use the unscheduled fraction of logistics only, with one return trip
 // per freight-driver shift. No local production or new truck is credited.
 const spare=Math.max(0,transport-r.produced);
 const freeStock=Math.max(0,r.inventory-Math.ceil(r.bought/2));
 const funds=Math.max(0,r.businessCash-payroll);
 return {...hub,
  supply:r.soldOut?0:Math.floor(Math.min(freeStock,spare)/batch),
  trucks:shifts[1],
  demand:Math.min(Math.floor(r.soldOut/batch),Math.floor(funds/orderCost),
   Math.floor((Number.MAX_SAFE_INTEGER-r.inventory)/batch)),
  creditLimit:Math.floor((Number.MAX_SAFE_INTEGER-r.businessCash)/orderCost)
 };
}

// Worker summaries carry channel totals, SQLite also carries the edition.
// An upgrade can leave an earlier district in a partially closed day.
const hasKitchens=r=>editionOf(r?.policy)>=13||(!r?.policy&&r?.kitchenPacks!==undefined);
function replenishment(r,hub,transport,payroll){
 const {inventory,produced,businessCash,minor}=r;
 const {kitchenPacks,homeCooked,produceCrates}=hasKitchens(r)?r:
  {kitchenPacks:0,homeCooked:0,produceCrates:0};
 check([minor,kitchenPacks,homeCooked,produceCrates,produced+produceCrates,
  r.bought+kitchenPacks+r.soldOut].every(natural)&&minor<=hub.population&&
  homeCooked<=2*hub.population-minor,hub.district);
 // Today's output is a forecast for tomorrow, never dispatchable stock.
 // Home cooking already met part of the need. A store and a kitchen
 // draw from the same shelf and a missed order is counted just once.
 const daily=Math.max(Math.ceil((2*hub.population-minor-homeCooked)/2),
  r.bought+kitchenPacks+r.soldOut);
 const gap=Math.max(0,daily-produced);
 const reserve=gap+Math.ceil(daily/2);
 check(natural(reserve),hub.district);
 const orders=n=>Math.ceil(Math.max(0,n-inventory)/batch);
 const affordable=Math.min(Math.floor(Math.max(0,businessCash-payroll)/orderCost),
  Math.floor((Number.MAX_SAFE_INTEGER-inventory)/batch));
 return {...hub,
  supply:r.soldOut?0:Math.min(Math.floor(Math.max(0,inventory-reserve)/batch),
   Math.floor((Number.MAX_SAFE_INTEGER-businessCash)/orderCost)),
  targets:[Math.max(0,Math.ceil((hub.population-homeCooked)/2)-produced),gap,reserve]
   .map(n=>Math.min(orders(n),affordable)),
  received:0,trucks:r.tasks[8][1],capacity:Math.floor(Math.max(0,transport-produced-produceCrates)/batch)};
}

// One driver shift covers a single round trip. Its free places can only
// be filled on this same lane in a later priority pass. Both the seller's
// delivery and the buyer's collection use one district's finite fleet.
function load(district,requested,already){
 const empty=(truckBatches-already%truckBatches)%truckBatches;
 const n=Math.min(requested,district.capacity,district.trucks*truckBatches+empty);
 district.trucks-=Math.ceil(Math.max(0,n-empty)/truckBatches);
 district.capacity-=n;
 return n;
}

function restockDistricts(rows,now){
 const sellers=rows.filter(r=>r.supply),buyers=rows.filter(r=>r.targets[2]);
 if(!sellers.length||!buyers.length)return [];
 const paths=roadTable(now),lanes=[];
 // Before a predicted closure, prefer to bring goods across the city
 // boundary while it is still open and keep nearby stores for tomorrow.
 // This forecast never overrides a blocked road on the current trip.
 const closing=cities.map((_,city)=>Number(!openForTrip(now+dayMs,city)));
 for(const buyer of buyers)for(const source of sellers){
  if(!(source.trucks&&source.capacity||buyer.trucks&&buyer.capacity))continue;
  const km=(source.length+paths[source.city][buyer.city]+buyer.length)/1e6;
  const risk=closing[source.city]-closing[buyer.city];
  if(300000+2*Math.ceil(km*60000)<=shiftMs)lanes.push({source,buyer,km,risk,pickup:0,delivery:0});
 }
 lanes.sort((a,b)=>a.risk-b.risk||a.km-b.km);
 // First servings everywhere precede full-day demand, then the half-day
 // buffer. The wholesale price, weather and round-trip time are identical
 // for unloaded outbound vs unloaded return travel on these two-way roads.
 for(let priority=0;priority<3;priority++)for(const lane of lanes){
  const {source,buyer,km}=lane;
  const requested=Math.min(source.supply,buyer.targets[priority]-buyer.received);
  if(!requested)continue;
  lane.open??=canDeliver(source.city,buyer.city,km,now);
  if(!lane.open)continue;
  // Save the receiving fleet for suppliers without a spare lorry.
  const delivery=load(source,requested,lane.delivery);
  const pickup=load(buyer,requested-delivery,lane.pickup);
  lane.pickup+=pickup;
  lane.delivery+=delivery;
  source.supply-=pickup+delivery;
  buyer.received+=pickup+delivery;
 }
 const result=[];
 for(const {source,buyer,km,pickup,delivery} of lanes){
  const n=pickup+delivery;
  if(n)result.push({from:source.district,to:buyer.district,meals:n*batch,price:n*orderCost,km,pickup:pickup*batch});
 }
 return result;
}

// Call once on a complete closing snapshot. Persist the whole plan before
// updating any district. Recomputing from a mixed-day snapshot is rejected.
export function planSupply(reports){
 check(Array.isArray(reports)&&reports.length===hubs.length,'incomplete day');
 const byId=new Map(reports.map(r=>[r?.district,r]));
 check(byId.size===hubs.length,'duplicate district');
 const day=reports[0]?.day, now=natural(day)?(day-1)*dayMs+19*3600000:NaN;
 check(day>0&&natural(now+dayMs),'invalid day');
 const restock=reports.some(hasKitchens);
 const rows=hubs.map(h=>availability(byId.get(h.district),h,day,restock));
 if(restock)return restockDistricts(rows,now);
 const sources=rows.filter(r=>r.supply&&r.trucks&&r.creditLimit),buyers=rows.filter(r=>r.demand);
 if(!sources.length||!buyers.length)return [];
 const paths=roadTable(now),lanes=[];
 for(const buyer of buyers)for(const source of sources){
  const km=(source.length+paths[source.city][buyer.city]+buyer.length)/1e6;
  if(300000+2*Math.ceil(km*60000)<=shiftMs)lanes.push({source,buyer,km});
 }
 // The source list follows the frozen national map. A tie is independent
 // of report arrival order, including after recovery from a checkpoint.
 lanes.sort((a,b)=>a.km-b.km);
 const result=[];
 for(const {source,buyer,km} of lanes){
  const n=Math.min(source.supply,source.trucks*truckBatches,buyer.demand,source.creditLimit);
  if(!n||!canDeliver(source.city,buyer.city,km,now))continue;
  source.supply-=n;
  source.creditLimit-=n;
  source.trucks-=Math.ceil(n/truckBatches);
  buyer.demand-=n;
  result.push({from:source.district,to:buyer.district,meals:n*batch,price:n*orderCost,km});
 }
 return result;
}
