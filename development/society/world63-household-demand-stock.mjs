// Trusted, discrete-day bridge. One physical shop can be counted in one
// approved catchment only. No inference that every district can visit it.
// Neither an allocation nor the presence of a door proves a walked trip.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {validWorld63} from './world63-boundary.mjs';
import {natural,key} from './world63-household-demand-plan.mjs';
import {approvedHouseholdOwner,householdOutlet,requireHousehold as check} from './world63-household-demand-family.mjs';

export function projectHouseholdStock({project,state,version,lifecycle,grant,workplaceDoorApproach}={},authority){
 check(authority===approvedHouseholdOwner&&grant?.source==='approved-synthetic-household-catchments'&&
  grant.formal===false&&grant.synthetic===true&&grant.epoch===lifecycle?.epoch&&grant.epoch?.startsWith('synthetic.')&&
  grant.revision===lifecycle.revision&&natural(version,1)&&grant.worldVersion===version&&validWorld63(state)&&
  natural(state.now)&&grant.worldMs===state.now&&Array.isArray(grant.districts)&&grant.districts.length<=296&&
  typeof project==='function','stale-or-unapproved-market');
 const map=expand(region(simulate(0)),0,()=>{});
 map.syncFronts(state.firms);map.syncSites(state.development??{});map.syncWorks(state.works??{});
 const {epoch,revision,worldMs}=grant,seen=new Set(),districts=new Set();
 let available=0;
 const markets=grant.districts.map(({city,districtId,bands,doors})=>{
  check(natural(city,0,62)&&key(districtId)&&!districts.has(districtId)&&
   lifecycle.career.groups.some(g=>g.city===city&&g.districtId===districtId)&&
   Array.isArray(doors)&&doors.length<=32,'invalid-market-catchment');
  districts.add(districtId);
  const offers=doors.map(door=>{
   check(key(door)&&!seen.has(door),'duplicate-or-invalid-stock');
   seen.add(door);
   const service={city,districtId};
   const {key:id,price,currency,stock,open,category}=householdOutlet(map,state,service,{...service,door},epoch,version,workplaceDoorApproach);
   if(open)available+=stock;
   check(natural(available),'unsafe-total-stock');
   return {key:id,category,currency,price,stock,open};
  });
  return {epoch,revision,worldMs,city,districtId,bands,offers};
 });
 // Caller reuses the compiled settlement index across days. Members of
 // districts with no approved supply stay unknown and never receive stock.
 const report=project({worldMs,lifecycle,expectedRevision:revision,markets});
 check(report.projectionOnly&&report.formal===false&&report.totals.food.allocated<=available,'stock-overcommit');
 return {...report,marketVersion:version,observedStores:seen.size,observedFood:available};
}
