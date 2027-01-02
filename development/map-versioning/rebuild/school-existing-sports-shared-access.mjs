// Reuse only actual existing signed indoor sports facilities as possible
// school shared-use planning links. No land, capacity, access or timetable grant.
import {createHash} from 'node:crypto';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {routeMetres,verifyLot} from '../../../site/city2d-map-contract.js';
import {toFloor} from '../../../site/city2d-rebuild-block.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {retainedWorld,surveyTiles} from './settlement-audit.mjs';
const coverageSHA='e6c9ecdd3a0601177ed9c2a7b8ca063e539d469a4f150de83cdd8de370f4834f',coverageBlob='1b27fd82a43ca9b685acc7a82baaaaba8b33c7b0';
const noRights={actualSharedSchoolAccess:null,actualFacilityOpening:null,actualAdmissionCapacity:null,actualAvailableTrainingPlaces:null,actualBooking:null,actualStaffing:null,actualSchoolEntitlement:null,actualOutdoorFieldRights:null,actualLandRights:null,actualNewPlacement:null,formalWriteAuthorized:false,mayActivate:false};
const maxM=1200,maxAttempts=12,pathNodeLimit=2500,typedOutdoor=new Set(['sports-field','playing-field','outdoor-court','school-field','stadium-field']);
const point=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/24;
const within=(path,surface)=>path.every((b,i)=>{const a=path[Math.max(0,i-1)];return surface.contains([Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16]);});
function validatePath(route,a,b,surface){
 return route&&Array.isArray(route.points)&&route.points.length&&point(route.points[0],a)&&point(route.points.at(-1),b)&&
  Number.isFinite(route.distanceM)&&route.distanceM>=distance(a,b)-1e-6&&route.distanceM<=maxM&&Math.abs(route.distanceM-routeMetres(route.points))<=1e-6&&within(route.points,surface);
}
const deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);Object.freeze(o)}return o};
const specCache=new Map();
function inspectFacility(lot){
 verifyLot(lot);const {spec}=lot,key=digest(spec),localMarker=toFloor(lot,lot.point),localThreshold=toFloor(lot,lot.threshold);if(!point(localMarker,[spec.frontage/2,spec.depth+24])||!point(localThreshold,[spec.frontage/2,spec.depth]))throw Error('original sports threshold/marker mapping differs');let indoor=specCache.get(key);
 if(!indoor){
  const plan=serviceFloor(spec,1),gyms=plan.rooms.filter(r=>r.kind==='gym');
  const verified=gyms.map(r=>({roomId:r.id,areaM2:r.rect[2]*r.rect[3]/576,designTrainingPlaces:r.capacity??null,door:r.door,localAccessRoute:[plan.entry,plan.corridor,[r.door[0],plan.corridor[1]],r.door]}));
  const paths=verified.every(r=>r.localAccessRoute.every((b,i)=>floorClear(spec,plan,r.localAccessRoute[Math.max(0,i-1)],b)));
  const measuredPlaces=verified.reduce((n,r)=>n+(r.designTrainingPlaces??0),0);
  const state=verified.length&&verified.every(r=>r.areaM2>=288)&&paths&&spec.capacity?.unit==='training-places'&&spec.capacity.amount===measuredPlaces?'original-ground-gym-planar-access-verified':'original-sports-indoor-geometry-unresolved';
  indoor=deep({state,originalGroundMetrics:measureFloor(spec,plan),originalGroundEntry:plan.entry,originalGroundGymRooms:verified,originalDesignTrainingPlaces:spec.capacity?.unit==='training-places'?spec.capacity.amount:null,measuredGroundTrainingPlaces:measuredPlaces});specCache.set(key,indoor);
  if(specCache.size>64)specCache.delete(specCache.keys().next().value);
 }
 return {sourceId:lot.id,type:spec.type,use:spec.use,settlementId:lot.settlementId,originalDoor:[...lot.point],originalThreshold:[...lot.threshold],originalFootprint:[...lot.rect],originalLocalMarker:localMarker,originalLocalThreshold:localThreshold,originalLevels:spec.levels,originalSpecDigest:key,...indoor,...noRights};
}
export function openOriginalSchoolSportsReview(mapRoot,coverageText){
 if(typeof coverageText!=='string'||createHash('sha256').update(coverageText).digest('hex')!==coverageSHA||
  createHash('sha1').update('blob '+Buffer.byteLength(coverageText)+'\0').update(coverageText).digest('hex')!==coverageBlob)throw Error('exact original national school coverage required');
 const coverage=JSON.parse(coverageText),context=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(context.artifact.manifest.districts.map(r=>[r.id,r]));
 if(coverage.originalSchools!==5214||coverage.schoolNoComplete!==3009||coverage.districts.length!==296)throw Error('wrong original scope');
 const targets=coverage.districts.map(d=>({district:d.district,ids:[...d.priorityNoComplete,...d.fullyOccupiedWholeCampusNoComplete]})).filter(d=>d.ids.length),targetMap=new Map(targets.map(d=>[d.district,d.ids]));
 if(targets.length!==125||targets.reduce((n,d)=>n+d.ids.length,0)!==3009||new Set(targets.flatMap(d=>d.ids.map(x=>d.district+'/'+x))).size!==3009)throw Error('original identity set mismatch');
 const world=surveyTiles(retainedWorld(context.artifact));
 function district(districtId){
  const ids=targetMap.get(districtId),ref=refs.get(districtId);if(!ids||!ref)throw Error('not original unresolved school district');
  const {view,adminDigest,districtSurface}=context.districtFor(districtId),all=[],outdoor=[];let originalLots=0;
  for(const block of view.blocks())for(const lot of block.lots){originalLots++;
   if(lot.spec.kind==='service'&&lot.spec.type==='sports'&&lot.spec.use==='civic')all.push(inspectFacility(lot));
   if(typedOutdoor.has(lot.spec.type))outdoor.push({sourceId:lot.id,type:lot.spec.type,originalFootprint:lot.rect,originalDoor:lot.point,...noRights});
  }
  if(new Set(all.map(r=>r.sourceId)).size!==all.length)throw Error('duplicate original sports identity');
  const groups=new Map(),rows=[],ground=streetGround(view,world);
  for(const f of all){let a=groups.get(f.settlementId);if(!a)groups.set(f.settlementId,a=[]);a.push(f);}
  for(const id of ids){
   const school=view.locate(id),native=school&&schoolCampusCandidate(school);if(!native||school.district!==districtId||native.existingAcademicSeats!==850)throw Error('original school source mismatch '+id);
   const origin=school.point,local=(groups.get(school.settlementId)??[]).map(f=>({f,lowerBoundM:distance(origin,f.originalDoor)})).filter(q=>q.lowerBoundM<=maxM).sort((a,b)=>a.lowerBoundM-b.lowerBoundM||a.f.sourceId.localeCompare(b.f.sourceId));
   const eligible=local.filter(q=>q.f.state==='original-ground-gym-planar-access-verified'),trials=[];
   let selected=null;
   for(const {f,lowerBoundM} of eligible.slice(0,maxAttempts)){
    const forward=ground.walk(origin,f.originalDoor,{limit:pathNodeLimit});
    if(!validatePath(forward,origin,f.originalDoor,districtSurface)){trials.push({sourceId:f.sourceId,lowerBoundM,state:'forward-not-verified',observedDistanceM:forward?.distanceM??null});continue;}
    const reverse=ground.walk(f.originalDoor,origin,{limit:pathNodeLimit});
    if(!validatePath(reverse,f.originalDoor,origin,districtSurface)){trials.push({sourceId:f.sourceId,lowerBoundM,state:'reverse-not-verified',observedDistanceM:reverse?.distanceM??null});continue;}
    trials.push({sourceId:f.sourceId,lowerBoundM,state:'two-original-door-routes-verified'});
    selected={sourceId:f.sourceId,originalFacilityDoor:f.originalDoor,originalFacilityThreshold:f.originalThreshold,lowerBoundM,
      originalForwardM:forward.distanceM,originalReverseM:reverse.distanceM,originalForward:forward.points,originalReverse:reverse.points,
      sameOriginalSettlement:true,planningDistanceTier:Math.max(forward.distanceM,reverse.distanceM)<=800?'up-to-800m':'800-to-1200m',...noRights};break;
   }
   const state=selected?'one-same-settlement-existing-gym-original-walk-verified':local.length===0?'no-typed-same-settlement-gym-within-lower-bound':eligible.length===0?'typed-gym-indoor-geometry-not-verified':eligible.length>maxAttempts?'bounded-candidate-search-no-verified-route':'no-route-verified-within-bounded-original-graph';
   rows.push({sourceId:id,originalSchoolDoor:[...origin],originalSchoolThreshold:[...school.threshold],originalSchoolFootprint:[...school.rect],originalSchoolType:school.spec.type,
    originalAcademicSeats:native.existingAcademicSeats,settlementId:school.settlementId,lowerBoundTypedFacilities:local.length,eligibleIndoorFacilities:eligible.length,trials,
    state,selected,...noRights});
  }
  return deep({district:districtId,sourceDigest:ref.digest,adminDigest,originalLots,originalTypedSportsFacilities:all,actualTypedOutdoorLots:outdoor,rows,
   selectedSchoolCount:rows.filter(r=>r.selected).length,originalSchools:ids.length,maximumPlanningDistanceM:maxM,maximumAttemptsPerSchool:maxAttempts,originalGraphNodeLimit:pathNodeLimit,
   selectedIsFirstVerifiedNotOptimal:true,noRouteIsNotProofOfInaccessibility:true,noNewOutdoorFacilityInferred:true,...noRights});
 }
 return Object.freeze({pin:expectedSchoolSourcePin,coverageBlob,coverageSHA256:coverageSHA,districtIds:Object.freeze(targets.map(d=>d.district)),district});
}
