// Existing bakery room redistribution only. The #1449 D areas are game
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
const auth={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualConstructionApproval:null,actualSanitaryCompliance:null,actualFoodProductionEquipment:null,actualFoodProduction:null,actualStorageCapacity:null,actualOperatingCapacity:null,actualTransactions:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
function route(spec,plan,points){if(!points.every((p,i)=>floorClear(spec,plan,p,points[i-1]??p,8)))return null;return {points,distanceM:points.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-points[i][0],q[1]-points[i][1])/metre,0),reverseClear:points.slice().reverse().every((p,i,a)=>floorClear(spec,plan,p,a[i-1]??p,8)),actualTraversal:null};}
export function bakerySamePlateRefit(spec){
 ck(national&&metre===24&&spec?.type==='food-retail-production'&&[2,3].includes(spec.levels)&&spec.programLevels===1&&spec.operatingCapacity===null&&eq(spec,designService(spec.type,{levels:spec.levels,programLevels:spec.programLevels})),'wrong original bakery shape');
 const old=serviceFloor(spec,1),rooms=structuredClone(old.rooms),walls=structuredClone(old.walls),fixtures=structuredClone(old.fixtures),stock=rooms.find(r=>r.id==='1-1-0'),san=rooms.find(r=>r.id==='1-1-1'),till=rooms.find(r=>r.id==='1-3-0'),seat=rooms.find(r=>r.id==='1-3-1');
 ck(stock?.kind==='stock'&&san?.kind==='sanitary'&&till?.kind==='till'&&seat?.kind==='seating'&&eq(stock.rect,[282,6,84,144])&&eq(san.rect,[370,6,84,144])&&eq(till.rect,[282,218,84,144])&&eq(seat.rect,[370,218,84,144]),'wrong source bakery rooms');
 // Existing door points/opening widths are the limiting geometry: move
 // each divider 24 units, not further across the original right doorway.
 const dividers=[[366,6,4,144],[366,218,4,144]].map(x=>walls.findIndex(w=>eq(x,w)));ck(dividers.every(x=>x>=0),'missing original dividers');
 walls[dividers[0]]=[390,6,4,144];walls[dividers[1]]=[390,218,4,144];
 stock.rect=[282,6,108,144];san.rect=[394,6,60,144];till.rect=[282,218,108,144];seat.rect=[394,218,60,144];
 // Preserve fixture index, kind, room and measured dimensions; move one
 // existing washbasin and two left-hand benches only, within original room.
 const moves=[];
 for(const [i,f]of fixtures.entries()){
  let dest=null;
  if(f.room===san.id&&eq(f.rect,[372,63,22,15]))dest=[430,94,22,15];
  if(f.room===seat.id&&eq(f.rect,[370,258,26,15]))dest=[428,230,26,15];
  if(f.room===seat.id&&eq(f.rect,[370,322,26,15]))dest=[428,294,26,15];
  if(dest){moves.push({fixtureIndex:i,room:f.room,kind:f.kind,oldRect:f.rect,newRect:dest,actualAssetMoved:false});f.rect=dest;}
 }
 ck(moves.length===3,'original furniture arrangement differs');
 ck(fixtures.every((f,i)=>eq({...f,rect:old.fixtures[i].rect},old.fixtures[i])),'fixture identity or size changed');
 ck(fixtures.every(f=>!f.room||inside(f.rect,rooms.find(r=>r.id===f.room).rect))&&fixtures.every((f,i)=>fixtures.slice(i+1).every(g=>!overlaps(f.rect,g.rect))),'candidate fixture collision');
 const candidate={...old,rooms,walls,fixtures};
 ck(old.rooms.every(r=>rooms.some(q=>q.id===r.id&&q.kind===r.kind&&eq(q.door,r.door)&&eq(q.point,r.point)&&(q.capacity??null)===(r.capacity??null)))&&eq(old.entry,candidate.entry)&&eq(old.core,candidate.core),'original room or door identity changed');
 const oldRoomPaths={},newRoomPaths={};
 for(const r of old.rooms){const points=[old.entry,[230,184],[r.door[0],184],r.point];oldRoomPaths[r.id]=route(spec,old,points);newRoomPaths[r.id]=route(spec,candidate,points);}
 const upperPath=[old.entry,[230,184],old.core];
 oldRoomPaths.core=route(spec,old,upperPath);newRoomPaths.core=route(spec,candidate,upperPath);
 ck(Object.values(oldRoomPaths).every(x=>x?.reverseClear)&&Object.values(newRoomPaths).every(x=>x?.reverseClear),'original or candidate bakery access blocked');
 const before=measureFloor(spec,old),after=measureFloor(spec,candidate);
 ck(before.grossM2===after.grossM2&&before.usableM2===after.usableM2,'gross or net room aggregate changed');
 const D=Object.fromEntries(specializedProgrammes['food-retail-production'][0].spaces.map(r=>[r.use,r.areaM2])),map={'retail-counter':'till','customer-area':'sales','food-preparation':'bakery',stock:'stock','staff-sanitary':'sanitary'};
 const refs=Object.entries(map).map(([k,v])=>({purpose:k,originalRoomKind:v,referenceM2:D[k],basis:'original-D-game-planning-assumption-not-legal-standard',beforeM2:area(old.rooms.find(r=>r.kind===v).rect),candidateM2:area(rooms.find(r=>r.kind===v).rect),remainingReferenceShortfallM2:Math.max(0,D[k]-area(rooms.find(r=>r.kind===v).rect))}));
 return {spec,oldFloorDigest:hash(old),candidateFloorDigest:hash(candidate),candidateFloor:candidate,oldRoomPaths,newRoomPaths,moves,oldRoomIds:old.rooms.map(r=>r.id),newFormalRoomIds:null,measuredBefore:before,measuredCandidate:after,reference:refs,designVisitorPlaces:spec.capacity.amount,oldSeatingM2:21,newSeatingM2:15,existingBenchCount:4,candidateBenchCount:4,actualUpperFloorsChanged:false,...auth};
}
export function reviewBakerySamePlateSource({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original native source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);
 ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong original #2502 report');
 const p=readArtifact(parentRoot),old=JSON.parse(raw);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,p.pin)&&old.counts['food-retail-production']===77&&old.mayActivate===false,'wrong original cohort');
 const candidates=old.profiles.filter(r=>r.profile.type==='food-retail-production').map(r=>{const spec=designService(r.profile.type,{levels:r.profile.levels,programLevels:r.profile.programLevels});ck(hash(spec)===r.key,'original signed bakery profile differs');return {sourceProfileSHA:r.key,originalBuildingCount:r.count,candidate:bakerySamePlateRefit(spec)}});
 ck(candidates.length===2&&candidates.reduce((n,r)=>n+r.originalBuildingCount,0)===77,'original bakery cohort differs');
 return {scope:'same-original-bakery-77-room-area-source-candidate',pin:p.pin,pins,priorNationalReportSHA256:sha(raw),sourceBuildings:77,designVisitorPlaces:77*8,candidates,...auth};
}
