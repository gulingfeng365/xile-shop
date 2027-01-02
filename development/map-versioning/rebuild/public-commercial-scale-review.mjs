// Static original signed public/commercial facilities; no map or game mutation.
// The #1449 D room schedule is usually a game planning example, not statutory
// minimum area, and typed public reception is not a police/court headquarters.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {metre,national,blockKey} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {fromFloor,overlaps,parkingDepth,verge} from '../../../site/city2d-rebuild-block.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {address} from '../../../site/city2d-jobs.js';
import {readArtifact,hash} from './artifact.mjs';
import {programmes} from '../xl-map-02-d-programme.mjs';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
import {fireAreaReference} from '../xl-map-02-d-fire-area-reference.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const ck=(v,m)=>{if(!v)throw Error(m)};
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const close=(a,b)=>Math.abs(a-b)<1e-5;
const sum=(rows,f)=>rows.reduce((n,x)=>n+f(x),0);
const area=r=>r[2]*r[3]/metre**2;
const sourcePins=Object.freeze({
 'development/map-versioning/xl-map-02-d-programme.mjs':'f4bc84e5a6fc0a33589f8771fe47b21876dd3b60a455b2afb5eadd9be14847ee',
 'development/map-versioning/xl-map-02-d-specialized-programmes.mjs':'c69eca66d2ba0544a4f04db08f58cb00c5f25f91b37f364d0f32074ea03dca25',
 'development/map-versioning/xl-map-02-d-other-facility-references.mjs':'422a5cc97ea7861fee36a80b0fc90d1c24193e163f32ed98c7be97554b6c8694',
 'development/map-versioning/xl-map-02-d-fire-area-reference.mjs':'114dfb9521d4572fdc648000cea0d4a35287d560e3b8d22f77897e39f91e6b9b',
 'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',
 'site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942',
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed',
 'site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98',
 'site/city2d-map-contract.js':'b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe',
 'site/city2d-jobs.js':'c5f938428e55eae71823fd3ebf9421aad6f792684da49555fff121f9766aae15',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
});
const oldCovered=new Set(['hospital-outpatient-and-ward','multi-tenant-shopping-centre','school','primary-school','lower-secondary-school','upper-secondary-school','airport','terminal','bus-terminal','freight-logistics-terminal','manufacturing-workshop']);
const authority={actualOperatingCapacity:null,actualLandRights:null,actualLegalCompliance:null,actualVehicleAccess:null,mayActivate:false,authorizesWrite:false};
const schedule=type=>specializedProgrammes[type]??programmes[type]??null;
// Only direct room meaning, no guessing that a waiting room is a checkout,
// a generic records room is a legal hearing, or a vehicle marker is a truck.
const direct={
 clinic:{'consulting-examination':['consult',2],'waiting':['waiting',1],'clean-utility':['clean',1],'dirty-utility':['soiled',1]},
 shop:{sales:['sales'],stock:['stock'],counter:['till']},
 office:{workstations:['office'],meeting:['meeting'],reception:['reception']},
 civic:{'public-desk':['counter'],waiting:['waiting'],records:['records']},
 'municipal-service':{'public-service-windows':['counter'],'visitor-waiting':['waiting'],records:['records']},
 'community-police-service':{'public-waiting':['waiting'],'private-interview':['interview'],'community-administration':['office']},
 'judicial-public-service':{'public-hearing':['hearing'],records:['records']},
 'finance-service':{'service-desks':['counter'],'private-advice':['advice'],records:['records']},
 'food-retail-production':{'retail-counter':['till'],'food-preparation':['bakery'],stock:['stock'],'staff-sanitary':['sanitary']},
 supermarket:{sales:['sales'],checkout:['checkout'],'ambient-stock':['stock'],'cold-stock':['cold'],receiving:['receiving']},
 'fire-rescue-public-service':{'vehicle-garage-reserve':['garage'],'general-equipment-storage':['storage']},
 'construction-service':{'design-workroom':['design'],'material-and-sample-storage':['materials']},
 'produce-market-agricultural-service':{'produce-hall':['produce'],'produce-storage':['stock'],'wash-and-preparation':['wash']},
 'media-cultural-service':{'editorial-office':['office'],'recording-or-production-studio':['studio'],archive:['archive']},
 'vocational-school':{'technical-teaching-workshop':['training'],'general-classroom':['classroom']},
 university:{'teaching-seminar':['seminar'],library:['library']},
 'masters-institute':{'graduate-seminar':['seminar'],'research-resource':['library']},
 'doctoral-research-institute':{'research-seminar':['seminar']},
 kindergarten:{'early-years-teaching-and-resources':['playroom'],'child-sanitary':['sanitary']},
};
function scheduleEvidence(spec,floors){
 const p=schedule(spec.type);
 if(!p)return {kind:'no-exact-D-room-schedule-bound',schedule:null,actualRoomProgrammeCompleteness:null};
 const rows=[];
 for(const f of p){
  const native=floors[f.level-1],matched=new Map();
  for(const s of f.spaces){
   const key=direct[spec.type]?.[s.use];
   if(!key||!native){rows.push({level:f.level,use:s.use,basis:s.basis,reference:s.reference??null,targetM2:s.areaM2,sourceRoomIds:[],sourceM2:null,status:'unverified-room-correspondence'});continue}
   const all=native.rooms.filter(r=>r.kind===key[0]);
   // Multiple same rooms have separate reference rows. Exact distinct room
   // mapped; other direct classes compare the sum of all native matching rooms.
   let rooms=all;
   if(key[1]>1){const at=matched.get(key[0])??0;rooms=all.slice(at,at+1);matched.set(key[0],at+1)}
   const measured=sum(rooms,r=>area(r.rect));
   rows.push({level:f.level,use:s.use,basis:s.basis,reference:s.reference??null,targetM2:s.areaM2,sourceRoomIds:rooms.map(r=>r.id),sourceM2:rooms.length?measured:null,status:rooms.length?(measured+1e-6>=s.areaM2?'meets-reference-area-only':'below-reference-area-only'):'no-dedicated-native-room'});
  }
 }
 const largest=Math.max(...p.map(f=>f.grossM2));
 return {kind:'original-D-reference-schedule-not-regulatory',maxFloorM2:largest,grossM2:sum(p,f=>f.grossM2),existingPlateM2:spec.frontage*spec.depth/metre**2,existingPlateBelowSchedule:spec.frontage*spec.depth/metre**2+1e-6<largest,rows,actualRoomProgrammeCompleteness:null};
}
function profileEvidence(spec){
 const floors=[];
 let capacity=0,usable=0,gross=0;
 for(let k=1;k<=spec.levels;k++){
  const f=serviceFloor(spec,k),m=measureFloor(spec,f);floors.push(f);capacity+=sum(f.rooms,r=>r.capacity??0);usable+=m.usableM2;gross+=m.grossM2;
 }
 ck(capacity===spec.capacity.amount&&close(usable,spec.usableM2)&&close(gross,spec.grossM2)&&spec.operatingCapacity===null,'signed service metrics or capacity disagree');
 const f=floors[0],rooms=f.rooms.map(r=>({id:r.id,kind:r.kind,rect:r.rect,m2:area(r.rect),capacity:r.capacity??null}));
 const refs=scheduleEvidence(spec,floors),retail=spec.type==='shop'||spec.type==='supermarket';
 const sales=sum(rooms.filter(r=>r.kind==='sales'),r=>r.m2),retailRef=retail?{salesRoomM2:sales,referenceM2PerPerson:fireAreaReference().ordinaryShopSalesM2PerPerson,areaFactorOnlyPersons:sales/fireAreaReference().ordinaryShopSalesM2PerPerson,actualLegalOccupancy:null,actualEgressCapacity:null}:null;
 return {type:spec.type,levels:spec.levels,programLevels:spec.programLevels,frontage:spec.frontage,depth:spec.depth,capacity:spec.capacity,workstations:spec.workstations??null,grossM2:spec.grossM2,usableM2:spec.usableM2,freeM2:spec.freeM2,walkableM2:spec.walkableM2,firstFloorRooms:rooms,reference:refs,retailReference:retailRef,actualOperatingCapacity:null};
}
function projectRect(lot,r){
 const pts=[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0],r[1]+r[3]],[r[0]+r[2],r[1]+r[3]]].map(p=>fromFloor(lot,p));
 const x=Math.min(...pts.map(p=>p[0])),y=Math.min(...pts.map(p=>p[1]));
 return [x,y,Math.max(...pts.map(p=>p[0]))-x,Math.max(...pts.map(p=>p[1]))-y];
}
// Actual room fixtures are six 54x150 native vehicle reservations. The
// existing exterior public door is 48u. A source-only aperture alternative
// preserves room and fixture identities, existing footprint and door,
// and uses native parkingDepth (60u) as its local lane width screen. Nearby
// overlapping apertures merge as one shared opening, not two clearance lanes.
export function fireGarageApertureCandidate(lot,block){
 ck(lot.spec.type==='fire-rescue-public-service','wrong facility');
 const s=lot.spec,f=serviceFloor(s,1),garages=f.rooms.filter(r=>r.kind==='garage'),bays=f.fixtures.filter(r=>r.kind==='vehicle-bay'),wallY=s.depth-6;
 ck(garages.length===2&&bays.length===6&&s.capacity.amount===6&&bays.every(q=>q.rect[2]===54&&q.rect[3]===150),'native garage shape differs');
 const exterior=f.walls.filter(r=>r[1]===wallY&&r[3]===6),front=s.frontage/2;
 ck(exact(exterior,[[0,wallY,front-metre,6],[front+metre,wallY,front-metre,6]]),'original public wall/door differs');
 const apertures=[],lanes=[];
 for(const g of garages){
  const [x,y,w,h]=g.rect,opening=[];
  ck(y+h===wallY,'garage not adjacent to exterior');
  for(const [i,b] of bays.filter(q=>q.room===g.id).entries()){
   const bx=b.rect[0],bw=b.rect[2],p=Math.max(x,Math.min(x+w-parkingDepth,bx-(parkingDepth-bw)/2));
   ck(p<=bx&&p+parkingDepth>=bx+bw,'cannot contain native bay');
   opening.push([p,p+parkingDepth]);
   const rect=projectRect(lot,[p,s.depth,parkingDepth,verge]); // extend to old road edge/line, then identify protected source obstructions
   const obstructions=[];
   for(const other of block.lots){
    for(const [j,r] of other.bays.entries())if(overlaps(rect,r))obstructions.push({type:'existing-numbered-parking',lotId:other.id,ordinal:j+1,bayId:bayId(other.id,j+1)});
    if(other.id!==lot.id&&overlaps(rect,other.rect))obstructions.push({type:'existing-building',lotId:other.id});
    if(overlaps(rect,other.approach))obstructions.push({type:'original-door-approach',lotId:other.id});
   }
   for(const st of block.stations??[])if(overlaps(rect,st.rect))obstructions.push({type:'signed-station',id:st.id});
   lanes.push({roomId:g.id,roomFixtureIndex:i,fixtureRect:b.rect,localAperture:[p,wallY,parkingDepth,6],worldFrontageScreen:rect,originalProtectedObstructions:obstructions,intersectsOriginalFootway:block.walks.some(r=>overlaps(rect,r)),intersectsOriginalRoad:block.roads.some(r=>overlaps(rect,r)),actualSweptVehiclePath:null});
  }
  opening.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const [a,b]of opening){const q=merged.at(-1);if(q&&a<=q[1])q[1]=Math.max(q[1],b);else merged.push([a,b])}
  for(const [a,b]of merged)apertures.push([a,wallY,b-a,6]);
 }
 const candidateWalls=[];
 for(const r of f.walls){
  if(!exterior.includes(r)){candidateWalls.push(r);continue}
  const x=r[0],end=x+r[2];let at=x;
  for(const a of apertures.filter(a=>a[0]>=x&&a[0]+a[2]<=end)){
   if(a[0]>at)candidateWalls.push([at,wallY,a[0]-at,6]);at=a[0]+a[2];
  }
  if(at<end)candidateWalls.push([at,wallY,end-at,6]);
 }
 ck(apertures.every(a=>exterior.some(r=>a[0]>=r[0]&&a[0]+a[2]<=r[0]+r[2]))&&apertures.every(a=>!overlaps(a,[front-metre,wallY,2*metre,6])),'candidate would alter original door');
 const before=measureFloor(s,f),after=measureFloor(s,{...f,walls:candidateWalls});
 ck(before.grossM2===after.grossM2&&before.usableM2===after.usableM2&&after.freeM2>=before.freeM2,'candidate room/area loss');
 return {id:lot.id,district:lot.district,settlement:lot.settlementId,originalDoor:lot.point,originalThreshold:lot.threshold,originalFootprint:lot.rect,originalParcel:lot.parcel,originalParking:lot.bays.map((rect,j)=>({id:bayId(lot.id,j+1),rect})),originalGarageRooms:garages.map(r=>r.id),originalPublicDoorWidthM:2,originalVehicleBayWidthM:54/metre,originalVehicleBayLengthM:150/metre,originalDirectGarageExteriorOpenings:0,originalGarageAreaM2:sum(garages,r=>area(r.rect)),localApertures:apertures,candidateExteriorWalls:candidateWalls.filter(r=>r[1]===wallY),originalRoomAndFixtureDigest:hash([f.rooms,f.fixtures]),candidateRoomAndFixtureDigest:hash([f.rooms,f.fixtures]),measuredBefore:before,measuredCandidate:after,lanes,allStraightScreensUnobstructed:lanes.every(l=>!l.originalProtectedObstructions.length),needsStructuralOpeningAndRoadOwner:true,newFormalDoorIds:null,designVehicleBaysUnchanged:6,sourceOnly:true,signedMapChanged:false,...authority};
}
export function reviewOriginalPublicCommercialScale(parentRoot){
 ck(national&&metre===24,'national static source required');
 for(const [path,h] of Object.entries(sourcePins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong native/D source '+path);
 const a=readArtifact(parentRoot);
 ck(a.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','wrong current original signed map');
 const profiles=new Map(),types=new Map(),districts=[],fire=[],otherBindings=[];
 const oldLodgingIds=new Set(Array.from({length:6},(_,k)=>{const {i,j}=address(2,k*2);return 'road-'+(blockKey(i,j)*4+3)}));
 for(const d of a.manifest.districts){
  const x=a.district(d.id),counts=new Map(),fireRows=[];
  const countsBySpec=new Map();
  for(const p of x.places)for(const b of p.blocks){
   let hasFire=false,hasOriginalOther=false;
   for(const c of [...b[5],...b[6]]){
    const i=c<0?x.legacy[-c-1]?.[1]:c,s=x.specs[i];ck(s,'invalid signed source spec');
    if(s.kind!=='service'||oldCovered.has(s.type))continue;
    countsBySpec.set(i,(countsBySpec.get(i)??0)+1);
    if(s.type==='fire-rescue-public-service')hasFire=true;
    if(c<0&&(x.legacy[-c-1][0]==='plot-ginkgo-006'||oldLodgingIds.has(x.legacy[-c-1][0])))hasOriginalOther=true;
   }
   if(hasFire||hasOriginalOther){const block=readBlock(x,p,b);for(const lot of block.lots){
    if(lot.spec.type==='fire-rescue-public-service'){const q=fireGarageApertureCandidate(lot,block);fire.push(q);fireRows.push(q.id)}
    if(lot.id==='plot-ginkgo-006'||oldLodgingIds.has(lot.id)){
     const postal=lot.id==='plot-ginkgo-006';ck(lot.spec.type===(postal?'postal-service':'lodging'),'original D labelled facility native type changed');
     // Original D other-facility schedules are private constants in the
     // exact pinned source, calculated here verbatim as area examples;
     // source labels do not verify that lodging or postal business operates.
     const exampleFloorM2=postal?[24+32+30+50+28+12+60+20,40+22+24+35+12]:[25+24+30+24+16+12+52+18,18+18+23+23+12+45+14];
     const plate=lot.spec.frontage*lot.spec.depth/metre**2;
     otherBindings.push({id:lot.id,district:lot.district,type:lot.spec.type,door:lot.point,rect:lot.rect,levels:lot.spec.levels,plateM2:plate,exampleFloorM2,belowExampleEnvelope:plate<Math.max(...exampleFloorM2),sourceKind:postal?'original authored postal plot':'original city2 authored lodging-labelled frontage',actualOperatingCapacity:null,actualRoomProgrammeCompleteness:null});
    }
   }}
  }
  for(const [i,count]of countsBySpec){
   const s=x.specs[i],key=hash(s);let p=profiles.get(key);
   if(!p){p={key,count:0,profile:profileEvidence(s)};profiles.set(key,p)}
   p.count+=count;
   const t=types.get(s.type)??{type:s.type,buildings:0,footprintM2:0,grossM2:0,usableM2:0,designCapacity:0,capacityUnit:s.capacity.unit,minLevels:s.levels,maxLevels:s.levels,levels:{},belowSchedulePlate:0,belowRoomReference:0,missingDedicatedRoom:0,unverifiedRoomCorrespondence:0};
   ck(t.capacityUnit===s.capacity.unit,'capacity unit mismatch');
   t.buildings+=count;t.footprintM2+=count*s.frontage*s.depth/metre**2;t.grossM2+=count*s.grossM2;t.usableM2+=count*s.usableM2;t.designCapacity+=count*s.capacity.amount;t.minLevels=Math.min(t.minLevels,s.levels);t.maxLevels=Math.max(t.maxLevels,s.levels);t.levels[s.levels]=(t.levels[s.levels]??0)+count;
   const q=p.profile.reference;
   if(q.existingPlateBelowSchedule)t.belowSchedulePlate+=count;
   if(q.rows?.some(r=>r.status==='below-reference-area-only'))t.belowRoomReference+=count;
   if(q.rows?.some(r=>r.status==='no-dedicated-native-room'))t.missingDedicatedRoom+=count;
   if(q.kind==='no-exact-D-room-schedule-bound'||q.rows?.some(r=>r.status==='unverified-room-correspondence'))t.unverifiedRoomCorrespondence+=count;
   counts.set(s.type,(counts.get(s.type)??0)+count);types.set(s.type,t);
  }
  districts.push({id:d.id,sourceDigest:d.digest,counts:Object.fromEntries(counts),fireIds:fireRows});
 }
 ck(districts.length===296&&fire.length===63&&new Set(fire.map(r=>r.id)).size===63&&otherBindings.length===7&&new Set(otherBindings.map(r=>r.id)).size===7,'national facility counts differ');
 const sorted=[...types.values()].sort((a,b)=>a.type.localeCompare(b.type)),distinct=[...profiles.values()].sort((a,b)=>a.key.localeCompare(b.key));
 const groups=Object.fromEntries(sorted.map(x=>[x.type,x.buildings]));
 return {sourceOnly:true,scope:'original-signed-remaining-public-commercial-type-and-native-room-review',pin:a.pin,sourcePins,excludedAlreadyAssigned:[...oldCovered],districts,types:sorted,profiles:distinct,exactDPostalAndLodgingBindings:otherBindings,counts:groups,total:sum(sorted,x=>x.buildings),fireSummary:{stations:fire.length,designBays:6*fire.length,originalDirectGarageOpenings:0,newLocalApertureCandidates:sum(fire,f=>f.localApertures.length),straightLanesBlockedByOriginalProtectedGeometry:sum(fire,f=>f.lanes.filter(l=>l.originalProtectedObstructions.length).length),allStraightScreensUnobstructed:fire.filter(f=>f.allStraightScreensUnobstructed).length,physicalVehicleAccessProved:0},fire,signedMapChanged:false,...authority};
}
if(import.meta.main)console.log(JSON.stringify(reviewOriginalPublicCommercialScale(process.argv[2])));
