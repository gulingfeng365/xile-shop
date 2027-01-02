// Original vocational-school teaching equipment geometry only. The #1449 D areas are game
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
const auth={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualConstructionApproval:null,actualEducationalProgramme:null,actualEquipmentAssets:null,actualTrainingCapacity:null,actualEnrolment:null,actualOperation:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const clear=(spec,plan,ps)=>ps.every((p,i)=>floorClear(spec,plan,p,ps[i-1]??p,8)),both=(spec,plan,ps)=>clear(spec,plan,ps)&&clear(spec,plan,[...ps].reverse());
function oldApproachPaths(f,r){const [x,y,w,h]=f.rect,cx=r.point[0],lower=r.rect[1]+r.rect[3]-13,upper=r.rect[1]+40;
 return [[x-9,y+h/2],[x+w+9,y+h/2],[x+w/2,y-9],[x+w/2,y+h+9]].flatMap(t=>[[r.point,[cx,t[1]],t],[r.point,[cx,lower],[t[0],lower],t],[r.point,[cx,upper],[t[0],upper],t]]);
}
export function vocationalNativeProgrammeCandidate(spec){
 ck(national&&metre===24&&spec?.type==='vocational-school'&&spec.levels===3&&spec.programLevels===3&&spec.operatingCapacity===null&&eq(spec,designService(spec.type,{levels:3,programLevels:3})),'wrong original vocational profile');
 const configs=[{level:1,id:'1-0-0',kind:'training',rect:[6,6,388,192],fixtureKind:'equipment',rects:[[126,70,56,38],[218,70,56,38]],use:'technical-teaching-workshop',approachY:r=>r[1]+50,scope:'generic light-workshop plan markers; not machinery or operating qualified training'},
 {level:2,id:'2-2-0',kind:'lab',rect:[6,266,388,192],fixtureKind:'workstation',rects:[[130,306,35,19],[235,306,35,19],[130,417,35,19],[235,417,35,19]],use:'digital-learning',approachY:r=>r[1]+30,scope:'generic digital bench markers in shared existing lab; no new dedicated room or equipment assets'}];
 const refsByLevel=specializedProgrammes['vocational-school'], results=[];
 for(const cfg of configs){
  const old=serviceFloor(spec,cfg.level),room=old.rooms.find(r=>r.id===cfg.id);ck(room?.kind===cfg.kind&&eq(room.rect,cfg.rect),'wrong original teaching room');
  const p=structuredClone(old),newFixtures=cfg.rects.map(rect=>({kind:cfg.fixtureKind,room:room.id,rect}));
  ck(newFixtures.every(f=>inside(f.rect,room.rect)), 'new marker beyond room');
  p.fixtures.push(...newFixtures);
  ck(p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&newFixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))), 'candidate fixture collision');
  ck(eq(old.rooms,p.rooms)&&eq(old.walls,p.walls)&&eq(old.entry,p.entry)&&eq(old.core,p.core)&&eq(old.fixtures,p.fixtures.slice(0,old.fixtures.length)),'original signed room, fixture or floor geometry changed');
  const start=cfg.level===1?old.entry:old.core;
  const roomPaths=old.rooms.map(r=>{const ps=[start,old.corridor,[r.door[0],old.corridor[1]],r.point];ck(both(spec,old,ps)&&both(spec,p,ps),'room access lost '+r.id);return {room:r.id,points:ps,originalClear:true,candidateClear:true,actualTraversal:null};});
  const markerPaths=newFixtures.map(f=>{const [x,y,w]=f.rect,yy=cfg.approachY(f.rect),ps=[room.point,[room.point[0],yy],[x+w/2,yy]];ck(both(spec,p,ps),'marker approach blocked');return {kind:f.kind,rect:f.rect,points:ps,clear:true,actualUse:null};});
  const existingApproaches=old.fixtures.filter(f=>f.room===room.id).map(f=>{const prior=oldApproachPaths(f,room).filter(ps=>both(spec,old,ps));const current=prior.filter(ps=>both(spec,p,ps));ck(prior.length===0||current.length>0,'existing reachable fixture lost access');return {kind:f.kind,rect:f.rect,previousPaths:prior.length,preservedPaths:current.length,path:current[0]??null,previousAccessNotProved:prior.length===0};});
  const b=measureFloor(spec,old),a=measureFloor(spec,p);ck(b.grossM2===a.grossM2&&b.usableM2===a.usableM2,'room or floor area changed');
  const originalRef=refsByLevel.find(d=>d.level===cfg.level)||refsByLevel[cfg.level-1];const D=originalRef.spaces.find(r=>r.use===cfg.use);ck(D&&area(room.rect)>=D.areaM2,'native floor below original D planning example');
  results.push({level:cfg.level,roomId:room.id,originalRoomKind:room.kind,originalRoomAreaM2:area(room.rect),candidateUse:cfg.use,referenceAreaM2:D.areaM2,referenceBasis:'original-D-planning-example-not-legal-standard',candidateDesignMarkers:newFixtures,markerScope:cfg.scope,originalFloorSHA:hash(old),candidateFloorSHA:hash(p),candidateFloor:p,measuredBefore:b,measuredAfter:a,roomPaths,markerPaths,existingApproaches,oldDesignStationsRetained:old.rooms.reduce((n,r)=>n+(r.capacity??0),0),additionalDesignStations:0,actualPurposeExclusivity:null});
 }
 const upper=serviceFloor(spec,3);
 return {spec,oldUpperFloorSHA:hash(upper),candidateUpperFloorSHA:hash(upper),levels:results,oldStationCapacity:spec.capacity.amount,newDesignStationCapacity:spec.capacity.amount,mayChangeFormalRoomUse:false,actualFormalRoomIdsAdded:null,...auth};
}
export function reviewVocationalNativeProgramme({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original native source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong original #2502 report');
 const p=readArtifact(parentRoot),old=JSON.parse(raw);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,p.pin)&&old.counts['vocational-school']===315&&old.mayActivate===false,'wrong original cohort');
 const candidates=old.profiles.filter(r=>r.profile.type==='vocational-school').map(r=>{const spec=designService(r.profile.type,{levels:r.profile.levels,programLevels:r.profile.programLevels});ck(hash(spec)===r.key,'wrong native profile');return {sourceProfileSHA:r.key,originalBuildingCount:r.count,candidate:vocationalNativeProgrammeCandidate(spec)}});
 ck(candidates.length===1&&candidates[0].originalBuildingCount===315,'wrong original vocational cohort');
 return {scope:'original-vocational-315-source-native-programme-fit',pin:p.pin,pins,priorNationalReportSHA256:sha(raw),sourceBuildings:315,designTrainingStations:315*120,candidates,...auth};
}
