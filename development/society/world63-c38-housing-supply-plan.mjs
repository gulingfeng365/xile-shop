// District-level demand/supply plan. Whole historical groups are never split,
// never assigned parcel addresses, and never converted into titles/tenancies.
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const keys=(b)=>Object.keys(b??{}).every(k=>String(Number(k))===k&&Number(k)>=1&&Number(k)<=4&&valid(b[k]));
const total=b=>[1,2,3,4].reduce((n,s)=>n+(b[s]||0),0),people=b=>[1,2,3,4].reduce((n,s)=>n+s*(b[s]||0),0);
const template=kind=>kind==='satellite'||kind==='urban-core'?{name:'six-storey-compact-apartment',storeys:6,usable:5}:
 kind==='town'?{name:'four-storey-town-apartment',storeys:4,usable:3}:
 ['dispersed','village','hamlet'].includes(kind)?{name:'two-storey-rural-whole-house',storeys:2,usable:2,detached:true}:null;
function apartmentPacking(by,config){
 const small=(by[1]||0)+(by[2]||0),large=(by[3]||0)+(by[4]||0),patterns=[];let s=small,b=large;
 const push=(count,singles,duplexes)=>{if(count<=0)return;if(singles+duplexes*2>config.usable)throw Error('floor packing exceeds physical building');patterns.push({count,singleFloorUnits:singles,twoFloorHomes:duplexes,usedDwellingFloors:singles+duplexes*2,proposedPeopleCapacity:(singles+duplexes*2)*2})};
 if(config.usable===5){
  const pairs=Math.floor(b/2),withSmall=Math.min(s,pairs);push(withSmall,1,2);push(pairs-withSmall,0,2);s-=withSmall;b-=2*pairs;
  if(b){const x=Math.min(s,3);push(1,x,1);s-=x;b=0;}
 }else if(config.usable===3){
  const mixed=Math.min(s,b);push(mixed,1,1);push(b-mixed,0,1);s-=mixed;b=0;
 }else throw Error('unsupported apartment density');
 const full=Math.floor(s/config.usable);push(full,config.usable,0);s-=full*config.usable;if(s)push(1,s,0);
 const sums={buildings:0,singleFloorUnits:0,twoFloorHomes:0,usedDwellingFloors:0,peopleCapacity:0};
 for(const p of patterns){sums.buildings+=p.count;sums.singleFloorUnits+=p.count*p.singleFloorUnits;sums.twoFloorHomes+=p.count*p.twoFloorHomes;sums.usedDwellingFloors+=p.count*p.usedDwellingFloors;sums.peopleCapacity+=p.count*p.proposedPeopleCapacity;}
 if(sums.singleFloorUnits!==small||sums.twoFloorHomes!==large||sums.usedDwellingFloors!==small+large*2)throw Error('whole household conservation');
 return {...sums,plannedUnits:small+large,householdsBySize:{...by},patterns,emptyDwellingFloors:sums.buildings*config.usable-sums.usedDwellingFloors};
}
function detachedPacking(by){
 const h=total(by);return {buildings:h,plannedUnits:h,wholeDetachedHomes:h,usedDwellingFloors:2*h,peopleCapacity:4*h,householdsBySize:{...by},patterns:[{count:h,wholeDetachedHome:1,proposedPeopleCapacity:4}],emptyDwellingFloors:0};
}
// Existing availability can be used only if independently established by
// authoritative housing owner. Otherwise report unknown and deduct nothing.
function accountAvailable(by,stock){
 if(stock==null)return {unserved:{...by},coveredByExisting:null,formalVerifiedAvailability:null};
 if(stock.reviewed!==true||!keys(stock.capacityCounts)||typeof stock.registryDigest!=='string'||!/^[a-f0-9]{64}$/.test(stock.registryDigest))throw Error('unverified existing available housing');
 const groups={...by},capacity={...stock.capacityCounts},used={1:0,2:0,3:0,4:0};
 for(let size=4;size>=1;size--)for(let c=size;c<=4;c++){
  const take=Math.min(groups[size]||0,capacity[c]||0);groups[size]=(groups[size]||0)-take;capacity[c]=(capacity[c]||0)-take;used[size]+=take;
 }
 return {unserved:groups,coveredByExisting:used,formalVerifiedAvailability:{registryDigest:stock.registryDigest,capacityCounts:stock.capacityCounts,notUsed:capacity}};
}
export function planC38HousingSupply(demand,geography,{verifiedStocks=null}={}){
 if(demand?.source!=='verified-historical-c38-catalog-aggregate'||demand.people!==600000||!Array.isArray(demand.districts)||demand.districts.length!==296||
  geography?.definition!=='r535-real-map-next-housing-neighborhood-site-candidates'||!Array.isArray(geography.districts)||!Array.isArray(geography.sites))throw Error('verified demand and actual map geography prerequisite');
 const anchors=new Map(geography.districts.map(d=>[d.district,d])),seen=new Set(),plans=[];
 if(anchors.size!==296)throw Error('geography anchor count');
 for(const d of demand.districts){
  if(seen.has(d.district)||!keys(d.bySize)||people(d.bySize)!==d.people||total(d.bySize)!==d.households)throw Error('district demand conservation');seen.add(d.district);
  const a=anchors.get(d.district),conf=template(a?.kind);if(!conf)throw Error('district physical settlement kind unavailable');
  const {unserved,coveredByExisting,formalVerifiedAvailability}=accountAvailable(d.bySize,verifiedStocks?.[d.district]??null);
  const supply=conf.detached?detachedPacking(unserved):apartmentPacking(unserved,conf);
  const siteRows=geography.sites.filter(s=>s.district===d.district),verifiedAdditionalModels=siteRows.reduce((n,s)=>n+s.physicalHousingModels,0);
  const knownPeople=people(unserved),requiredBlocks=supply.buildings;
  if(supply.plannedUnits!==total(unserved)||supply.peopleCapacity<knownPeople)throw Error('planning capacity less than household demand');
  // One qualifying residence per real 840x720 block; exact cadastral
  // expansion must still be reviewed. This is a land/density planning area,
  // not committed construction, formal occupancy, or a transfer of property.
  const landKm2=requiredBlocks*(840/24000)*(720/24000);
  plans.push({district:d.district,people:d.people,households:d.households,bySize:d.bySize,existingMapAnchor:a,
   existingFormalStock:formalVerifiedAvailability,coveredByExisting,unservedHistoricalGroups:unserved,
   plannedTemplate:conf,requiredPhysicalHousingBuildings:requiredBlocks,requiredNewUnits:supply.plannedUnits,
   grossPeopleCapacity:supply.peopleCapacity,unassignedCapacity:supply.peopleCapacity-knownPeople,usedDwellingFloors:supply.usedDwellingFloors,
   emptyDwellingFloors:supply.emptyDwellingFloors,patterns:supply.patterns,plannedResidentialAndRoadBlockLandKm2:Number(landKm2.toFixed(6)),
   verifiedAdditionalSiteCandidates:siteRows.length,verifiedAdditionalHousingModelsIfConstructed:verifiedAdditionalModels,
   verifiedSiteSources:siteRows.map(s=>s.siteReference??s.source),unverifiedRemainingNewBuildingSites:Math.max(0,requiredBlocks-verifiedAdditionalModels),
   grossPlannedRemainingAfterVerifiedStock:coveredByExisting===null?null:total(unserved),currentOfficialHousingDeficit:null,formalHousingRightsAssigned:0,constructedByPlan:false});
 }
 const sum=k=>plans.reduce((n,d)=>n+d[k],0),unknown=plans.filter(d=>d.existingFormalStock===null).length;
 if(sum('people')!==600000||sum('households')!==demand.households||sum('requiredNewUnits')+plans.reduce((n,d)=>n+(d.coveredByExisting?total(d.coveredByExisting):0),0)!==demand.households)throw Error('national household conservation');
 const stats={people:sum('people'),households:sum('households'),grossRequiredBuildings:sum('requiredPhysicalHousingBuildings'),grossRequiredNewUnits:sum('requiredNewUnits'),grossPlannedPeopleCapacity:sum('grossPeopleCapacity'),plannedResidentialAndRoadBlockLandKm2:Number(sum('plannedResidentialAndRoadBlockLandKm2').toFixed(3)),
  districtsUnknownFormalAvailability:unknown,actualHousingDeficit:null,plannedRemainingAfterVerifiedStock:unknown?null:sum('grossPlannedRemainingAfterVerifiedStock'),verifiedAdditionalSites:sum('verifiedAdditionalSiteCandidates'),additionalGeometricHousingModelsIfConstructed:sum('verifiedAdditionalHousingModelsIfConstructed'),
  buildingSitesStillUnverified:sum('unverifiedRemainingNewBuildingSites'),sourceHouseholdsPreserved:true,officialHousingRightsAssigned:0,formalDataWrites:0,addedPopulation:0};
 return {definition:'first-600k-c38-district-housing-supply-plan-v1',sourceHash:demand.sourceHash,allocationHash:demand.allocationHash,cutoffWorldMs:demand.cutoffWorldMs,stats,districts:plans,roomCapacityRule:'compact apartment floor capacity 2; 3–4 person whole households occupy two adjacent dwelling floors; rural whole house capacity 4; none are formal allocations'};
}
