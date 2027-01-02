// Original clinic treatment room physical fixture drawing only. The #1449 D areas are game
// planning examples, not legal standards. Do not change any formal room,
// door, fixture ID, enterprise, inventory, player, map or actual capacity.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {national,metre} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {designService} from './services.mjs';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const pins={
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',
 'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed',
 'site/city2d-rebuild-physics.js':'da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744',
 'development/map-versioning/rebuild/services.mjs':'28e462c5083ba250aec043a458f8f233e0bed12d48d3bc45da8324cd3af825d1',
 'development/map-versioning/xl-map-02-d-specialized-programmes.mjs':'c69eca66d2ba0544a4f04db08f58cb00c5f25f91b37f364d0f32074ea03dca25',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
const auth={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualHealthcareOperation:null,actualEquipmentAssets:null,actualTreatmentCapacity:null,actualClinicalCompliance:null,actualPatientRecords:null,actualRights:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const both=(spec,p,ps)=>ps.every((v,i)=>floorClear(spec,p,v,ps[i-1]??v,8))&&[...ps].reverse().every((v,i,a)=>floorClear(spec,p,v,a[i-1]??v,8));
export function clinicTreatmentMarkerCandidate(spec){
 ck(national&&metre===24&&spec?.type==='clinic'&&spec.programLevels===1&&spec.operatingCapacity===null&&Number.isSafeInteger(spec.levels)&&spec.levels>=1&&eq(spec,designService('clinic',{levels:spec.levels,programLevels:1})),'wrong original clinic profile');
 const old=serviceFloor(spec,1),p=structuredClone(old),room=p.rooms.find(r=>r.kind==='treatment');ck(room?.id==='1-3-1'&&eq(room.rect,[406,170,96,96]),'wrong original treatment room');
 const idx=p.fixtures.findIndex(f=>f.room===room.id&&f.kind==='counter'&&eq(f.rect,[410,217,23,17]));ck(idx>=0,'wrong original treatment counter');
 const consult=old.fixtures.find(f=>f.room==='1-0-0'&&f.kind==='exam-couch');ck(consult&&eq(consult.rect.slice(2),[22,52]),'original couch dimensions differ');
 p.fixtures[idx].rect=[410,243,23,17];
 const couch={kind:'exam-couch',room:room.id,rect:[410,174,...consult.rect.slice(2)]};p.fixtures.push(couch);
 ck(eq(old.rooms,p.rooms)&&eq(old.walls,p.walls)&&eq(old.entry,p.entry)&&eq(old.core,p.core)&&old.fixtures.every((f,i)=>i===idx?eq({...p.fixtures[i],rect:f.rect},f):eq(f,p.fixtures[i])),'original fixture identity, room, door or wall changed');
 ck(p.fixtures.every(f=>!f.room||inside(f.rect,p.rooms.find(r=>r.id===f.room).rect))&&p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&p.fixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))),'candidate fixture collision');
 const roomPaths=p.rooms.map(r=>{const ps=[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.point];ck(both(spec,old,ps)&&both(spec,p,ps),'original clinic room blocked');return {room:r.id,points:ps,oldAndNewClear:true,actualTraversal:null};});
 if(p.core){const ps=[p.entry,p.corridor,p.core];ck(both(spec,old,ps)&&both(spec,p,ps),'old core blocked');roomPaths.push({room:'core',points:ps,oldAndNewClear:true,actualTraversal:null});}
 const approach=[
  {name:'old-left-counter',before:[room.point,[442,225]],after:[room.point,[454,251],[442,251]]},
  {name:'old-right-counter',before:[room.point,[466,225]],after:[room.point,[466,225]]},
  {name:'new-couch',before:null,after:[room.point,[454,200],[441,200]]}
 ].map(x=>{ck((!x.before||both(spec,old,x.before))&&both(spec,p,x.after),'treatment drawing marker access lost '+x.name);return {...x,clear:true,actualUse:null};});
 const before=measureFloor(spec,old),after=measureFloor(spec,p);ck(before.grossM2===after.grossM2&&before.usableM2===after.usableM2,'floor area changed');
 return {originalSpec:spec,originalFloorSHA:hash(old),candidateFloorSHA:hash(p),candidateFloor:p,oldRoomIds:old.rooms.map(r=>r.id),newFormalRoomIds:null,originalTreatmentAreaM2:area(room.rect),originalTreatmentCounterCount:2,candidateTreatmentCounterCount:2,movedDrawingFixture:{index:idx,originalRect:old.fixtures[idx].rect,candidateRect:p.fixtures[idx].rect,actualAssetMoved:false},newDrawingMarker:couch,roomPaths,approach,measuredBefore:before,measuredAfter:after,originalDesignVisitsPerDay:spec.capacity.amount,newDesignVisitsPerDay:spec.capacity.amount,actualUpperFloorsChanged:false,...auth};
}
export function reviewClinicTreatmentMarkers({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original native source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong original #2502 report');
 const p=readArtifact(parentRoot),old=JSON.parse(raw);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,p.pin)&&old.counts.clinic===9377&&old.mayActivate===false,'wrong original cohort');
 const candidates=old.profiles.filter(r=>r.profile.type==='clinic').map(r=>{const spec=designService(r.profile.type,{levels:r.profile.levels,programLevels:r.profile.programLevels});ck(hash(spec)===r.key,'wrong native profile');return {sourceProfileSHA:r.key,originalBuildingCount:r.count,candidate:clinicTreatmentMarkerCandidate(spec)}});
 ck(candidates.reduce((n,r)=>n+r.originalBuildingCount,0)===9377&&candidates.every(x=>x.candidate.originalDesignVisitsPerDay===60),'wrong original clinic cohort');
 return {scope:'original-clinic-9377-existing-treatment-room-native-fixture-drawing',pin:p.pin,pins,priorNationalReportSHA256:sha(raw),sourceBuildings:9377,originalDesignVisitsPerDay:9377*60,addedFormalTreatmentCapacity:0,candidates,...auth};
}
