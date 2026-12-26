// Incremental district plans from verified anonymous whole-household counts.
// Existing listing availability is NOT allocated to either population scope.
// All places, capacity and open roads are measured against actual map proof;
// larger site counts are planning needs, never claims of completed buildings.
const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0),ceil=Math.ceil;
const n=x=>Number.isSafeInteger(x)&&x>=0;
const sizes=b=>[1,2,3,4].map(s=>b?.[s]??0);
const groups=b=>sum(sizes(b),x=>x);
const weighted=b=>sizes(b).reduce((n,x,i)=>n+x*(i+1),0);
function compactLowRise(b,usable){
 const [one,two,three,four]=sizes(b);let s=one+two,d=three+four,buildings=0;
 if(usable===5){const pairs=Math.floor(d/2),mixed=Math.min(s,pairs);buildings+=pairs;d-=pairs*2;s-=mixed;if(d){buildings++;s-=Math.min(s,3)}}
 else if(usable===3){const mixed=Math.min(s,d);buildings+=d;s-=mixed;}
 else throw Error('low-rise floor template');
 buildings+=ceil(s/usable);
 const requiredFloors=one+two+2*(three+four);
 if(buildings*usable<requiredFloors)throw Error('floor conservation');
 return {buildings,requiredDwellingFloors:requiredFloors,households:groups(b),grossPeopleCapacity:requiredFloors*2,landKm2:buildings*.00105};
}
function dense(b,storeys,verifiedGrade){
 const [one,two,three,four]=sizes(b),small=one+two,families=three+four;
 const mixed=ceil(families/2),smallInMixed=Math.min(small,mixed*2),compact=ceil((small-smallInMixed)/6),floors=mixed+compact;
 const towers=ceil(floors/(storeys-2)),superblocks=ceil(towers/4),unitCapacity=mixed*4+compact*6,occupants=floors*12;
 if(unitCapacity<groups(b)||occupants<weighted(b))throw Error('high-rise household or person capacity');
 return {storeys,verifiedSettlementGrade:verifiedGrade,mixedFloors:mixed,compactFloors:compact,towers,superblocks,proposedUnitCapacity:unitCapacity,proposedPeopleCapacity:occupants,spareRooms:unitCapacity-groups(b),landKm2:superblocks*.0168};
}
function fromHistorical(a,kind){
 if(a?.definition!=='c38-historical-eligibility-household-housing-v1'||a.verification?.sourceEligibilityMatchesArchiveAggregate!==true||a.writes!==0||!Array.isArray(a.districts)||a.districts.length!==296)throw Error('historical aggregate unverified');
 if(kind==='historical-eligible-households')return {scope:kind,counts:a.stats.all,people:a.stats.all.peopleInEligibleHouseholds,households:a.stats.all.eligibleHouseholds,sourceHash:a.sourceHash,selectionHash:a.allocationHash,
  districts:a.districts.map(d=>({district:d.district,people:d.all.peopleInEligibleHouseholds,households:d.all.eligibleHouseholds,bySize:d.all.eligibleHouseholdsBySize,eligible:d.all.eligiblePeople})),admissionClaim:false};
 if(kind==='admitted-600k-all-households')return {scope:kind,counts:a.stats.admitted600k,people:a.stats.admitted600k.people,households:a.stats.admitted600k.households,sourceHash:a.sourceHash,selectionHash:a.allocationHash,
  districts:a.districts.map(d=>({district:d.district,people:d.admitted600k.people,households:d.admitted600k.households,bySize:d.admitted600k.bySize,eligible:d.admitted600k.eligiblePeople})),admissionClaim:true};
 throw Error('unknown historical scenario');
}
// Reusable for a future separately verified selected source range. Caller
// must pass the exact verified selection hash/count, not an arbitrary cohort.
export function fromApprovedSelection(a,{expectedSelectionHash,expectedPeople}){
 if(a?.source!=='verified-historical-c38-selected-households'||a.selectionHash!==expectedSelectionHash||a.people!==expectedPeople||a.writes!==0||
    a.addedPopulation!==0||a.actualResidenceAssigned!==false||a.sourceHouseholdsAreHistorical!==true)throw Error('exact verified selection aggregate required');
 return {scope:'separately-verified-approved-range-housing-demand',people:a.people,households:a.households,districts:a.districts,sourceHash:a.sourceHash,selectionHash:a.selectionHash,admissionClaim:false};
}
export function planHousingScope(scope,{mapStock,formalStock,geo,largeSiteProof,designLoads,candidateRoadBuildings}){
 if(mapStock?.definition!=='actual-world63-housing-map-and-market-catalogue-verification-v1'||!n(mapStock.stat?.formalMarketCatalogue)||mapStock.stat?.actualListedRooms!==mapStock.stat.formalMarketCatalogue||mapStock.stat?.actualRoadShoulder!==mapStock.stat.formalMarketCatalogue||
  formalStock?.definition!=='formal-xile-home-market-aggregate-read-v1'||formalStock.writes!==0||!n(formalStock.version)||!Array.isArray(formalStock.rows)||formalStock.rows.length<1||formalStock.rows.length>296||
  geo?.definition!=='r535-real-map-next-housing-neighborhood-site-candidates'||!Array.isArray(geo.districts)||geo.districts.length!==296||!Array.isArray(largeSiteProof?.sites)||!Array.isArray(designLoads)||designLoads.length!==296||
  candidateRoadBuildings?.sites!==40||candidateRoadBuildings.buildings!==160||candidateRoadBuildings.registeredUnits!==0)throw Error('verified actual housing/market/map prerequisites');
 const geoBy=new Map(geo.districts.map(d=>[d.district,d])),largeBy=new Map(largeSiteProof.sites.map(s=>[s.district,s])),loads=new Map(designLoads.map(d=>[d.district,d])),marketBy=new Map(formalStock.rows.map(r=>[r.district,r]));
 if(geoBy.size!==296||loads.size!==296||marketBy.size!==formalStock.rows.length||!n(scope.people)||!n(scope.households))throw Error('district identity conservation');
 const knownMap=new Map(),addedMap=new Map(),candidateBy=new Map(),futureSite=new Map(),seen=new Set();
 for(const r of mapStock.rows){if(seen.has(r.unit)||!r.actualListedRoom||!r.actualBuilding||!r.walkToRoadShoulderVerified)throw Error('unverified listed home');seen.add(r.unit);let a=knownMap.get(r.district)??{listed:0,physicalRooms:0,dwellingFloors:0,verifiedRoadDoors:0};a.listed++;a.physicalRooms+=r.physicalCatalogueRoomCapacity;a.dwellingFloors+=r.physicalDwellingFloors;a.verifiedRoadDoors++;knownMap.set(r.district,a);}
 for(const r of mapStock.additionalMapModels){if(r.registered!==false||r.geometryRoomCapacity!==0)throw Error('infill falsely registered');addedMap.set(r.district,(addedMap.get(r.district)??0)+1)}
 for(const r of candidateRoadBuildings.rows)candidateBy.set(r.district,(candidateBy.get(r.district)??0)+1);
 for(const r of geo.sites){let x=futureSite.get(r.district)??{sites:0,models:0};x.sites++;x.models+=r.physicalHousingModels;futureSite.set(r.district,x)}
 const records=[],scopeBy=new Map(scope.districts.map(d=>[d.district,d]));
 if(scopeBy.size!==scope.districts.length)throw Error('duplicate demand district');
 for(const [district,g] of geoBy){
  const d=scopeBy.get(district)??{district,people:0,households:0,bySize:{}},b=d.bySize;
  if(!sizes(b).every(n)||groups(b)!==d.households||weighted(b)!==d.people)throw Error('whole household size conservation');
  const m=marketBy.get(district)??{catalogue:0,occupied:0,birthBlocked:0,firmBlocked:0,offered:0},physical=knownMap.get(district)??{listed:0,physicalRooms:0,dwellingFloors:0,verifiedRoadDoors:0};
  if(m.catalogue!==physical.listed||!n(m.offered)||m.offered>m.catalogue||![m.occupied,m.birthBlocked,m.firmBlocked].every(x=>n(x)&&x<=m.catalogue)||m.catalogue>m.offered+m.occupied+m.birthBlocked+m.firmBlocked||m.offered+m.occupied>m.catalogue||m.offered+m.birthBlocked>m.catalogue||m.offered+m.firmBlocked>m.catalogue)throw Error('market/map catalogue mismatch or overlapping blocking causes');
  const urban=['urban-core','satellite'].includes(g.kind),town=g.kind==='town',s=largeBy.get(district);
  const low=urban?compactLowRise(b,5):town?compactLowRise(b,3):{buildings:d.households,requiredDwellingFloors:d.households*2,households:d.households,grossPeopleCapacity:d.households*4,landKm2:d.households*.00105};
  if(low.households!==d.households||low.grossPeopleCapacity<d.people)throw Error('low-rise population undersupply');
  const high=urban?dense(b,s?.gradeStoreys??6,!!s):null;
  const e=loads.get(district);if(!e||e.designPopulation<=0)throw Error('design ratio missing');
  const load={pupilSeats:ceil(d.people*e.designPupilDemand/e.designPopulation),clinicDailyVisits:ceil(d.people*e.designClinicDemand/e.designPopulation),dailyPersonTrips:ceil(d.people*e.designPassengerTrips/e.designPopulation)};
  records.push({district,settlementKind:g.kind,people:d.people,households:d.households,householdsBySize:b,historicalEligiblePeople:d.eligible??null,
   existing:{formalMarketListings:m.catalogue,marketOffersForEligibleUnhousedPlayer:m.offered,marketOccupied:m.occupied,marketBirthBlocked:m.birthBlocked,physicalModelRooms:physical.physicalRooms,physicalDwellingFloors:physical.dwellingFloors,formalListedDoorsWithWalkToRoad:physical.verifiedRoadDoors,mapOnlyExistingResidentialBuildings:addedMap.get(district)??0,mapOnlyRoadPreservedCandidateBuildings:candidateBy.get(district)??0,availableToThisPopulation:null},
   grossIndependentUnitDemand:d.households,formalGapIfEveryOfferWereLawfullyAssignedToScope:Math.max(0,d.households-m.offered),
   legalActualDeficit:null,lowRise:low,mediumHighRise:high,actualSiteSearch:{smallNeighborhoodSiteCandidates:futureSite.get(district)?.sites??0,smallHousingModelsIfConstructed:futureSite.get(district)?.models??0,largeSiteCandidate:!!s,largeSiteRoadConnection:s?!s.nationalConnectorPending:null,remainingUnverifiedLargeSites:high?Math.max(0,high.superblocks-(s?1:0)):null,roadPreservationRequired:true},designServiceLoad:load,formalHousingAssigned:0,actualServiceCapacity:null});
 }
 const stat={populationInScope:sum(records,r=>r.people),historicalHouseholds:sum(records,r=>r.households),knownFormalListings:sum(records,r=>r.existing.formalMarketListings),knownFormalOfferedListings:sum(records,r=>r.existing.marketOffersForEligibleUnhousedPlayer),formalMarketDistricts:records.filter(r=>r.existing.formalMarketListings).length,
  existingPhysicalModelRooms:sum(records,r=>r.existing.physicalModelRooms),existingMapOnlyBuildings:sum(records,r=>r.existing.mapOnlyExistingResidentialBuildings),candidateMapOnlyBuildings:sum(records,r=>r.existing.mapOnlyRoadPreservedCandidateBuildings),
  minimumIndependentNewUnitsIfAllFormalOffersLawfullyAssigned:sum(records,r=>r.formalGapIfEveryOfferWereLawfullyAssignedToScope),grossIndependentUnitDemand:sum(records,r=>r.grossIndependentUnitDemand),actualLegalDeficit:null,
  lowRiseBuildings:sum(records,r=>r.lowRise.buildings),lowRiseLandKm2:Number(sum(records,r=>r.lowRise.landKm2).toFixed(3)),urbanHighRiseTowers:sum(records,r=>r.mediumHighRise?.towers??0),urbanLargeSuperblocks:sum(records,r=>r.mediumHighRise?.superblocks??0),
  townRuralLowRiseBuildings:sum(records,r=>r.mediumHighRise?0:r.lowRise.buildings),mixedDensityLandKm2:Number(sum(records,r=>r.mediumHighRise?r.mediumHighRise.landKm2:r.lowRise.landKm2).toFixed(3)),
  verifiedLargeSiteCandidates:records.filter(r=>r.actualSiteSearch.largeSiteCandidate).length,verifiedLargeSitesWithExistingSurveyedRoad:records.filter(r=>r.actualSiteSearch.largeSiteRoadConnection===true).length,
  unverifiedRemainingLargeSites:sum(records,r=>r.actualSiteSearch.remainingUnverifiedLargeSites??0),verifiedSmallNeighborhoodCandidates:sum(records,r=>r.actualSiteSearch.smallNeighborhoodSiteCandidates),
  schoolSeatsDesignDemand:sum(records,r=>r.designServiceLoad.pupilSeats),clinicVisitsDesignDemand:sum(records,r=>r.designServiceLoad.clinicDailyVisits),dailyTripsDesignDemand:sum(records,r=>r.designServiceLoad.dailyPersonTrips),formalHousingRightsAssigned:0,formalWrites:0};
 if(stat.populationInScope!==scope.people||stat.historicalHouseholds!==scope.households||stat.knownFormalListings!==mapStock.stat.formalMarketCatalogue||stat.existingPhysicalModelRooms!==mapStock.stat.physicalModelRoomCapacity)throw Error('national conservation');
 return {scope:scope.scope,sourceHash:scope.sourceHash,selectionHash:scope.selectionHash,formalStockVersion:formalStock.version,stat,records,scopeNote:'Gross hypothetical whole-household dwelling needs, not current occupancy or confirmed shortage. Existing catalogue rooms beyond one official listing per building are not treated as tradeable stock. Even hypothetical deduction of 1889 public offers is not authorized transfer. New building models, land and service estimates require actual construction/rights review.'};
}
export function planBothHousingScopes(a,inputs){return {historical:planHousingScope(fromHistorical(a,'historical-eligible-households'),inputs),admitted600k:planHousingScope(fromHistorical(a,'admitted-600k-all-households'),inputs)}}
