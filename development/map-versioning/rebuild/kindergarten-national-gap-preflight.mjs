// Source-only city ledger: historical admitted anonymous age bins and actual
// original signed kindergarten/public geometry. No extrapolation to 25M,
// no ownership, vacancy, repurposing, admission or new land inferred.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
const ageBlob='28413f216b63c2451c0b4d44e1f5cadad888ea71',ageSHA='a5bab60587a74b8faf2fba93ea514e0b8c64641f29b52a11d9bb380170cecf8a',regionsBlob='55c96853a7944d40389a8454f7865b5970b4b9a4';
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=t=>{const b=Buffer.from(t,'utf8');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')},digest=x=>sha(Buffer.from(JSON.stringify(x)));
const ageKeys=['age0to5','age6to11','age12to14','age15to17','age18to22','age23to64','age65plus','unknown'];
const reviewTypes=new Set(['civic','culture','public-library']);
const excludedEducation=new Set(['school','primary-school','lower-secondary-school','upper-secondary-school','learning-centre']);
const counted=new Set(['kindergarten',...reviewTypes,...excludedEducation,'public-reception']);
const rights={actualCurrent25MAge0to5:null,actualAge0to2:null,actualAge3to5:null,actualChildcareDemand:null,actualEnrollment:null,actualOperatingChildcareCapacity:null,actualUnmetChildcareSlots:null,actualAvailableReusablePublicBuildings:null,actualCertifiedChildcarePlanningParcels:null,actualVacancy:null,actualUseConversionAuthority:null,actualLandRights:null,actualNewChildPlaces:0,formalWriteAuthorized:false,mayActivate:false};
const add=(o,k,n=1)=>o[k]=(o[k]??0)+n;
const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0);
const dref=specializedProgrammes.kindergarten.flatMap(f=>f.spaces),minimum=use=>dref.find(r=>r.use===use)?.areaM2;
const required=[['early-years-room-A',minimum('early-years-teaching-and-resources')],['early-years-room-B',minimum('early-years-teaching-and-resources')],['rest-and-care',minimum('rest-and-care')],['child-sanitary',minimum('child-sanitary')],['family-reception',minimum('family-reception')],['staff-and-preparation',minimum('staff-and-preparation')]].sort((a,b)=>b[1]-a[1]);
function matchAreas(rooms){const candidates=[...rooms].sort((a,b)=>a.areaM2-b.areaM2||a.roomId.localeCompare(b.roomId)),matches=[];
 for(const [use,minimumM2] of required){const i=candidates.findIndex(r=>r.areaM2>=minimumM2&&r.originalPlanarDoorRouteVerified);if(i<0)return null;const r=candidates.splice(i,1)[0];matches.push({reviewUse:use,minimumM2,originalRoomId:r.roomId,originalRoomKind:r.originalKind,originalAreaM2:r.areaM2,actualUseChange:null});}
 return matches;}
const specCache=new Map();
function inspectPublic(lot){
 verifyLot(lot);const spec=lot.spec,key=digest(spec);let x=specCache.get(key);
 if(!x){const p=serviceFloor(spec,1),metrics=measureFloor(spec,p),rooms=p.rooms.map(r=>{const q=[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.door];return {roomId:r.id,originalKind:r.kind,areaM2:r.rect[2]*r.rect[3]/576,originalDoor:r.door,originalPlanarDoorRouteVerified:q.every((b,i)=>floorClear(spec,p,q[Math.max(0,i-1)],b))};});
  const matches=matchAreas(rooms),frameCompatible=spec.frontage>=556&&spec.depth>=416,doorRoutesAll=rooms.every(r=>r.originalPlanarDoorRouteVerified);
  x={originalGroundMetrics:metrics,originalGroundRooms:rooms,originalNativeGroundFrameU:[spec.frontage,spec.depth],sameOrientationOriginalKindergartenEnvelopeFits:frameCompatible,originalAllGroundDoorRoutesVerified:doorRoutesAll,sixDistinctNativeRoomAreaMatchesWithoutRepartition:matches,areaOnlyReviewNotUseAuthority:true};
  specCache.set(key,x);if(specCache.size>128)specCache.delete(specCache.keys().next().value);
 }
 return {sourceId:lot.id,district:lot.district,settlementId:lot.settlementId,originalType:spec.type,originalUse:spec.use,originalDoor:[...lot.point],originalThreshold:[...lot.threshold],originalFootprint:[...lot.rect],originalLevels:spec.levels,originalSpecDigest:key,originalUseRetained:true,...x,actualVacancy:null,actualChildcareReuseAuthority:null,actualNewChildPlaces:0,mayActivate:false};
}
export function reviewNationalKindergartenPlanningGap(mapRoot,ageText,regionsText){
 if(blob(ageText)!==ageBlob||sha(Buffer.from(ageText))!==ageSHA||blob(regionsText)!==regionsBlob)throw Error('exact original anonymous age and region sources required');
 const cohort=JSON.parse(ageText),regions=JSON.parse(regionsText),ctx=openVerifiedSchoolBoundaryContext(mapRoot);
 assert.ok(cohort.source==='approved-C38-historical-birth-derived-age-at-processed-world-snapshot'&&cohort.scope==='admitted-processed-world-age-planning-only'&&cohort.notLiveClockReceipt===true&&cohort.verifiedAdmitted===600000&&cohort.verifiedDistricts===296&&cohort.districts.length===296&&cohort.worldVersion===3591&&cohort.processedWorldMs===1804657137952&&cohort.productionWrites===0&&cohort.addedPopulation===0&&cohort.actualEnrollments===null&&cohort.formalHeadRecheckAfter.generatedAdmitted===600000&&cohort.formalHeadRecheckAfter.worldVersion===3591);
 const districtAge=new Map(cohort.districts.map(r=>[r.district,r])),cityRegions=new Map(regions.filter(r=>r.tier==='city').map(r=>[r.id,r])),districtRegions=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,r]));
 assert.equal(districtAge.size,296);assert.equal(cityRegions.size,63);assert.equal(districtRegions.size,296);
 const cities=new Map(),numericCity=new Map(),districtRows=[],allAge=Object.fromEntries(ageKeys.map(k=>[k,0]));
 for(const ref of ctx.artifact.manifest.districts){
  const a=districtAge.get(ref.id),d=districtRegions.get(ref.id),c=cityRegions.get(ref.city),shard=ctx.artifact.district(ref.id);
  assert.ok(a&&d&&c&&d.parentId===c.id&&shard.city===c.id&&Number.isSafeInteger(a.city)&&ageKeys.every(k=>Number.isSafeInteger(a.age[k])&&a.age[k]>=0)&&ageKeys.reduce((n,k)=>n+a.age[k],0)===a.admitted);
  const previous=numericCity.get(a.city);assert.ok(previous===undefined||previous===c.id);numericCity.set(a.city,c.id);for(const k of ageKeys)allAge[k]+=a.age[k];
  let city=cities.get(c.id);if(!city){city={cityId:c.id,cityName:c.name,originalNumericCity:a.city,designPopulationReference:c.population,designPupilDemandReference:c.pupilDemand,historicalC38Admitted:0,historicalAgeBins:Object.fromEntries(ageKeys.map(k=>[k,0])),districts:[],actualOriginalKindergartenDesignSites:[],originalOtherEducationBuildingCounts:{},originalPublicFacilityCounts:{},existingPublicEnvelopeReviewOnly:[],sourcePhysicalDirectSixRoomAreaMatches:0,...rights};cities.set(c.id,city);}
  assert.equal(city.originalNumericCity,a.city);city.historicalC38Admitted+=a.admitted;for(const k of ageKeys)city.historicalAgeBins[k]+=a.age[k];
  const counts={},physical=[],kindergarten=[];
  const specOf=code=>shard.specs[code<0?shard.legacy[-code-1]?.[1]:code];
  for(const place of shard.places)for(const row of place.blocks){
   const codes=[...row[5],...row[6]],target=codes.filter(code=>{const s=specOf(code);return s?.kind==='service'&&counted.has(s.type)});
   for(const code of target)add(counts,specOf(code).type);
   if(!target.some(code=>specOf(code).type==='kindergarten'||reviewTypes.has(specOf(code).type)))continue;
   const block=readBlock(shard,place,row),lots=block.lots;
   for(const lot of lots){const t=lot.spec.type;
    if(lot.spec.kind==='service'&&t==='kindergarten'&&lot.spec.use==='education'){verifyLot(lot);assert.ok(lot.spec.capacity.unit==='child-places');kindergarten.push({sourceId:lot.id,district:lot.district,originalDoor:lot.point,originalThreshold:lot.threshold,originalFootprint:lot.rect,originalLevels:lot.spec.levels,originalDesignChildPlaces:lot.spec.capacity.amount,actualEnrollment:null,actualOperatingCapacity:null,actualLandRights:null,mayActivate:false});}
    else if(lot.spec.kind==='service'&&reviewTypes.has(t)&&lot.spec.use==='civic'){const p=inspectPublic(lot);if(p.sameOrientationOriginalKindergartenEnvelopeFits&&p.originalAllGroundDoorRoutesVerified)physical.push(p);}
   }
  }
  assert.equal(kindergarten.length,counts.kindergarten??0);
  for(const t of excludedEducation)add(city.originalOtherEducationBuildingCounts,t,counts[t]??0);
  for(const t of [...reviewTypes,'public-reception'])add(city.originalPublicFacilityCounts,t,counts[t]??0);
  city.actualOriginalKindergartenDesignSites.push(...kindergarten);city.existingPublicEnvelopeReviewOnly.push(...physical);
  city.sourcePhysicalDirectSixRoomAreaMatches+=physical.filter(x=>x.sixDistinctNativeRoomAreaMatchesWithoutRepartition).length;
  city.districts.push(ref.id);districtRows.push({district:ref.id,cityId:c.id,sourceDigest:ref.digest,adminDigest:ref.adminDigest,historicalC38Admitted:a.admitted,historicalAgeBins:a.age,originalBuildingTypeCounts:counts,kindergartenSourceCount:kindergarten.length,reviewEnvelopeCount:physical.length,actualChildcareDemand:null,actualLandRights:null});
 }
 assert.equal(cities.size,63);assert.equal(numericCity.size,63);assert.equal(districtRows.length,296);assert.equal(sum([...cities.values()],x=>x.historicalC38Admitted),600000);for(const k of ageKeys)assert.equal(allAge[k],cohort.age[k]);
 const rows=[...cities.values()].map(city=>({...city,historicalAge0to5:city.historicalAgeBins.age0to5,
  originalTypedKindergartenCount:city.actualOriginalKindergartenDesignSites.length,originalMappedDesignChildPlaces:sum(city.actualOriginalKindergartenDesignSites,r=>r.originalDesignChildPlaces),
  sourceKindergartenMissing:city.actualOriginalKindergartenDesignSites.length===0,sourceEnvelopeReviewOnlyCount:city.existingPublicEnvelopeReviewOnly.length,
  noExistingSchoolOrOtherEducationCountedAsChildcare:true,historicalAgeAndOriginalMapNotContemporaneousProof:true,publicEnvelopeReviewDoesNotEstablishVacancyOrReuse:true,certifiedChildcarePlanningLandEvidenceStatus:'not-present-in-consumed-exact-age-region-map-sources',notA25MAgeEstimate:true,notAdmissionOrDemand:true}));
 assert.equal(sum(rows,r=>r.originalTypedKindergartenCount),20);assert.equal(sum(rows,r=>r.originalMappedDesignChildPlaces),720);assert.equal(rows.filter(r=>r.sourceKindergartenMissing).length,62);
 return {scope:'actual-original-kindergarten-city-gap-historical-admitted-age-and-public-envelope-source-only-v1',pin:expectedSchoolSourcePin,
  ageSourceGitBlob:ageBlob,ageSourceRawSHA256:ageSHA,regionsSourceGitBlob:regionsBlob,history:{worldVersion:cohort.worldVersion,processedWorldMs:cohort.processedWorldMs,admitted:cohort.verifiedAdmitted,age0to5:cohort.age.age0to5,unknown:cohort.age.unknown,manifestId:cohort.manifestId,allocationHash:cohort.allocationHash,rangePlanHash:cohort.rangePlanHash,sourceCatalogSha256:cohort.sourceCatalogSha256,notLiveClockReceipt:true,actualEnrollments:null},
  actualCities:rows.length,actualDistricts:districtRows.length,originalCitiesWithoutTypedKindergarten:62,originalTypedKindergartenSites:20,originalMappedDesignChildPlaces:720,cityRows:rows,districtRows,...rights};
}

export function kindergartenGapCityCSV(report){
 if(report?.scope!=='actual-original-kindergarten-city-gap-historical-admitted-age-and-public-envelope-source-only-v1'||report.cityRows.length!==63||report.mayActivate!==false)throw Error('exact non-operative source ledger required');
 const headers=['cityId','cityName','historicalWorldVersion','historicalAdmitted','historicalAge0to5','originalTypedKindergartenSites','originalMappedDesignChildPlaces','originalCivicBuildings','originalCultureBuildings','originalPublicLibraryBuildings','originalPublicReceptionBuildings','physicalEnvelopeReviewOnly','directSixRoomAreaMatches','actualCurrent25MAge0to5','actualAge3to5','actualChildcareDemand','actualAvailableReusablePublicBuildings','actualCertifiedChildcarePlanningParcels'];
 const q=x=>'"'+String(x).replaceAll('"','""')+'"';
 const rows=report.cityRows.slice().sort((a,b)=>a.cityId.localeCompare(b.cityId)).map(x=>{
  if(x.actualCurrent25MAge0to5!==null||x.actualAge3to5!==null||x.actualChildcareDemand!==null||x.actualAvailableReusablePublicBuildings!==null||x.actualCertifiedChildcarePlanningParcels!==null)throw Error('unapproved source ledger field');
  return [x.cityId,x.cityName,report.history.worldVersion,x.historicalC38Admitted,x.historicalAge0to5,x.originalTypedKindergartenCount,x.originalMappedDesignChildPlaces,x.originalPublicFacilityCounts.civic,x.originalPublicFacilityCounts.culture,x.originalPublicFacilityCounts['public-library'],x.originalPublicFacilityCounts['public-reception'],x.sourceEnvelopeReviewOnlyCount,x.sourcePhysicalDirectSixRoomAreaMatches,'null','null','null','null','null'].map(q).join(',');
 });
 return headers.join(',')+'\n'+rows.join('\n')+'\n';
}
