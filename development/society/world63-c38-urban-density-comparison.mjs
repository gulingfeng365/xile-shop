// Compare proven compact low-rise plan against physically dimensioned
// medium/high-rise greenfield option, without calling any proposed site
// actual housing or replacing a single existing road.
const ceil=Math.ceil;
export function compareUrbanDensity(low,largeSiteProof,designLoads){
 if(low?.definition!=='first-600k-c38-district-housing-supply-plan-v1'||low.stats.people!==600000||low.stats.households!==317487||
  !Array.isArray(largeSiteProof?.sites)||!Array.isArray(designLoads)||designLoads.length!==296)throw Error('verified inputs required');
 const loads=new Map(designLoads.map(x=>[x.district,x])),sites=new Map(largeSiteProof.sites.map(s=>[s.district,s]));
 if(loads.size!==296||sites.size!==largeSiteProof.sites.length)throw Error('duplicate district');
 const districts=[];
 for(const d of low.districts){
  const e=loads.get(d.district);
  if(!e||!Number.isSafeInteger(e.designPopulation)||e.designPopulation<=0||![e.designPupilDemand,e.designClinicDemand,e.designPassengerTrips].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('missing public design service demand');
  const ratio={pupils:e.designPupilDemand/e.designPopulation,clinic:e.designClinicDemand/e.designPopulation,trips:e.designPassengerTrips/e.designPopulation};
  const demand={pupilSeats:ceil(d.people*ratio.pupils),clinicDailyVisits:ceil(d.people*ratio.clinic),dailyPersonTrips:ceil(d.people*ratio.trips)};
  let proposal=null;
  if(['urban-core','satellite'].includes(d.existingMapAnchor.kind)){
   const small=(d.bySize[1]||0)+(d.bySize[2]||0),family=(d.bySize[3]||0)+(d.bySize[4]||0);
   const mixedFloors=ceil(family/2),smallInMixed=Math.min(small,mixedFloors*2),compactFloors=ceil((small-smallInMixed)/6);
   const site=sites.get(d.district),storeys=site?.gradeStoreys??12,dwellingFloorsPerTower=storeys-2;
   if(![6,8,12].includes(storeys))throw Error('settlement grade unmatched');
   const towerCount=ceil((mixedFloors+compactFloors)/dwellingFloorsPerTower),superblocks=ceil(towerCount/4),capacity=(mixedFloors+compactFloors)*12;
   const plannedCompactUnits=mixedFloors*2+compactFloors*6,plannedFamilyUnits=mixedFloors*2;
   const plannedUnits=plannedCompactUnits+plannedFamilyUnits;
   if(plannedCompactUnits<small||plannedFamilyUnits<family||capacity<d.people||plannedUnits<d.households)throw Error('urban whole-household capacity');
   proposal={type:'grade-matched-22x18m-apartment',storeys,dwellingFloorsPerTower,gradeVerifiedSite:!!site,existingSmallParcelUsed:false,smallHouseholds:small,familyHouseholds:family,mixedFloors,compactFloors,
    reservedUnusedDwellingFloors:towerCount*dwellingFloorsPerTower-mixedFloors-compactFloors,proposedTowers:towerCount,proposedSuperblocks:superblocks,
    plannedCompactUnits,plannedFamilyUnits,plannedUnits,spareRoomsBeforeAllocation:plannedUnits-d.households,plannedPeopleCapacity:capacity,
    planningAreaKm2:superblocks*.0168,largeSiteCandidate:site?.proposalId??null,verifiedSiteCandidates:site?1:0,siteSurveyedNationalRoad:site?!site.nationalConnectorPending:null,siteNationalConnectorPending:site?site.nationalConnectorPending:null,
    remainingUnverifiedSuperblocks:Math.max(0,superblocks-(site?1:0)),registeredUnits:0,constructed:false,
    typicalFullSuperblockPlanningLoad:{residentCapacity:4*dwellingFloorsPerTower*12,pupilSeats:ceil(4*dwellingFloorsPerTower*12*ratio.pupils),clinicDailyVisits:ceil(4*dwellingFloorsPerTower*12*ratio.clinic),dailyPersonTrips:ceil(4*dwellingFloorsPerTower*12*ratio.trips)},
    requiresLocalRoadDesign:true,requiresLandAndParcelApproval:true};
  }
  districts.push({district:d.district,households:d.households,people:d.people,settlementKind:d.existingMapAnchor.kind,lowRiseBuildings:d.requiredPhysicalHousingBuildings,lowRiseAreaKm2:d.plannedResidentialAndRoadBlockLandKm2,
    highRiseAlternative:proposal,designLoad:demand,actualServiceSupply:null,actualTransportModeShare:null,officialHousingAllocation:false});
 }
 const allUrban=districts.filter(d=>d.highRiseAlternative),town=districts.filter(d=>!d.highRiseAlternative),sum=(l,f)=>l.reduce((n,x)=>n+f(x),0);
 const stats={people:sum(districts,d=>d.people),households:sum(districts,d=>d.households),urbanDistricts:allUrban.length,townAndRuralDistricts:town.length,
  urbanLowRiseBuildings:sum(allUrban,d=>d.lowRiseBuildings),urbanHighRiseTowers:sum(allUrban,d=>d.highRiseAlternative.proposedTowers),
  urbanLargeSuperblocks:sum(allUrban,d=>d.highRiseAlternative.proposedSuperblocks),verifiedUrbanSiteCandidates:sum(allUrban,d=>d.highRiseAlternative.verifiedSiteCandidates),
  unverifiedUrbanSuperblocks:sum(allUrban,d=>d.highRiseAlternative.remainingUnverifiedSuperblocks),urbanSitesWithSurveyedNationalRoad:allUrban.filter(d=>d.highRiseAlternative.siteSurveyedNationalRoad===true).length,urbanSitesAwaitingRegionalConnector:allUrban.filter(d=>d.highRiseAlternative.siteNationalConnectorPending===true).length,townRuralBuildingsRetained:sum(town,d=>d.lowRiseBuildings),
  baselineLowRiseAreaKm2:Number(sum(districts,d=>d.lowRiseAreaKm2).toFixed(3)),alternativeMixedAreaKm2:Number((sum(town,d=>d.lowRiseAreaKm2)+sum(allUrban,d=>d.highRiseAlternative.planningAreaKm2)).toFixed(3)),
  urbanPlannedUnits:sum(allUrban,d=>d.highRiseAlternative.plannedUnits),urbanSpareRooms:sum(allUrban,d=>d.highRiseAlternative.spareRoomsBeforeAllocation),
  designPupilSeats:sum(districts,d=>d.designLoad.pupilSeats),designClinicDailyVisits:sum(districts,d=>d.designLoad.clinicDailyVisits),designDailyPersonTrips:sum(districts,d=>d.designLoad.dailyPersonTrips),
  actualServiceCapacity:null,registeredHousingUnits:0,constructionExecuted:false,officialDataWrites:0};
 if(stats.people!==600000||stats.households!==317487||stats.urbanDistricts!==94||stats.townAndRuralDistricts!==202)throw Error('density plan conservation');
 return {definition:'c38-first600k-urban-vs-lowrise-density-comparison-v1',stats,districts,loadBasis:'public R530 design district service ratios applied to actual C38 aggregate people; no actual service staffing/capacity or transport mode mix inferred',privateUnitAdmission:false};
}
