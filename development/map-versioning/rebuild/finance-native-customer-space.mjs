// Original finance service customer space drawing only; no financial operation. The #1449 D areas are game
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
const auth={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualConstructionApproval:null,actualPrivacyCompliance:null,actualBankingAuthority:null,actualEmployees:null,actualCustomers:null,actualAccountData:null,actualTransactions:null,actualAssets:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const both=(spec,p,ps)=>ps.every((v,i)=>floorClear(spec,p,v,ps[i-1]??v,8))&&[...ps].reverse().every((v,i,a)=>floorClear(spec,p,v,a[i-1]??v,8));
export function financeCustomerSupportRoom(spec){
 ck(national&&metre===24&&spec?.type==='finance-service'&&[2,3,4].includes(spec.levels)&&spec.programLevels===1&&spec.operatingCapacity===null&&eq(spec,designService(spec.type,{levels:spec.levels,programLevels:1})),'wrong original finance profile');
 const old=serviceFloor(spec,1),p=structuredClone(old),advice=p.rooms.find(r=>r.id==='1-0-0'),waiting=p.rooms.find(r=>r.id==='1-3-0');
 ck(advice?.kind==='advice'&&eq(advice.rect,[6,6,244,144])&&waiting?.kind==='waiting'&&area(waiting.rect)===30,'wrong source advice or waiting');
 advice.rect=[6,6,140,144];const newRoom={id:'unassigned-bank-customer-area',kind:'waiting',label:'客户候区拟议',rect:[150,6,100,144],door:[200,152],point:[200,78]};p.rooms.push(newRoom);
 const wallIndex=p.walls.findIndex(w=>eq(w,[146,150,104,4]));ck(wallIndex>=0,'wrong original doorway wall');p.walls.splice(wallIndex,1,[146,150,36,4],[218,150,32,4],[146,6,4,144]);
 const idx=p.fixtures.findIndex(f=>f.room===advice.id&&f.kind==='counter'&&eq(f.rect,[186,62,23,17]));ck(idx>=0,'wrong original consultation marker');p.fixtures[idx].rect=[85,20,23,17];
 const donor=old.fixtures.find(f=>f.room===waiting.id&&f.kind==='bench');ck(donor&&eq(donor.rect.slice(2),[26,15]),'wrong native bench geometry');
 const benches=[[153,45,26,15],[221,45,26,15]].map(rect=>({kind:'bench',room:newRoom.id,rect}));p.fixtures.push(...benches);
 ck(old.rooms.every((r,i)=>i===0?eq({...p.rooms[i],rect:r.rect},r):eq(p.rooms[i],r))&&eq(old.entry,p.entry)&&eq(old.core,p.core)&&old.fixtures.every((f,i)=>i===idx?eq({...p.fixtures[i],rect:f.rect},f):eq(f,p.fixtures[i])),'old room, door or marker identity changed');
 ck(p.fixtures.every(f=>!f.room||inside(f.rect,p.rooms.find(r=>r.id===f.room).rect))&&p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&p.fixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))),'candidate drawing collision');
 const roomPaths=p.rooms.map(r=>{const ps=[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.point];ck((r.id===newRoom.id||both(spec,old,ps))&&both(spec,p,ps),'old or candidate customer room blocked');return {room:r.id,points:ps,oldClear:r.id===newRoom.id?null:true,candidateClear:true,actualTraversal:null};});
 const core=[p.entry,p.corridor,p.core];ck(both(spec,old,core)&&both(spec,p,core),'old core blocked');
 const approaches=[
  {name:'old-advice-counter-0',before:[[128,78],[79,70]],after:[[128,78],[79,70]]},
  {name:'old-advice-counter-1',before:[[128,78],[177,70]],after:[[128,78],[128,28],[117,28]]},
  {name:'candidate-bench-0',before:null,after:[[200,78],[200,52],[188,52]]},
  {name:'candidate-bench-1',before:null,after:[[200,78],[200,52],[212,52]]}
 ].map(x=>{ck((!x.before||both(spec,old,x.before))&&both(spec,p,x.after),'customer marker approach blocked');return {...x,clear:true,actualUse:null};});
 const refs=Object.fromEntries(specializedProgrammes[spec.type][0].spaces.map(r=>[r.use,r.areaM2]));ck(refs['public-customer-area']===55&&refs['private-advice']===20&&area(advice.rect)>=20&&area(newRoom.rect)+area(waiting.rect)===55,'original D example differs');
 const before=measureFloor(spec,old),after=measureFloor(spec,p);ck(before.grossM2===after.grossM2&&Math.abs(before.usableM2-after.usableM2-1)<1e-9,'ground plate or wall area differs');
 return {originalSpec:spec,originalFloorSHA:hash(old),candidateFloorSHA:hash(p),candidateFloor:p,oldRoomIds:old.rooms.map(r=>r.id),newFormalRoomIds:null,newFormalDoorIds:null,oldAdviceAreaM2:61,candidateAdviceAreaM2:35,existingWaitingAreaM2:30,candidateExtraWaitingAreaM2:25,combinedTwoWaitingRoomsM2:55,one55M2RoomCreated:false,originalDReferenceM2:{privateAdvice:20,publicCustomerArea:55,basis:'game-planning-examples-not-legal-standards'},roomPaths,originalCorePath:core,approaches,movedDrawingFixture:{index:idx,oldRect:old.fixtures[idx].rect,candidateRect:p.fixtures[idx].rect,actualAssetMoved:false},newDrawingMarkers:benches,measuredBefore:before,measuredAfter:after,oldDesignServiceCounters:spec.capacity.amount,newDesignServiceCounters:spec.capacity.amount,addedFormalCustomerCapacity:0,actualUpperFloorsChanged:false,...auth};
}
export function reviewFinanceCustomerSupportRooms({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original native source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong original #2502 report');
 const p=readArtifact(parentRoot),old=JSON.parse(raw);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,p.pin)&&old.counts['finance-service']===83&&old.mayActivate===false,'wrong original cohort');
 const candidates=old.profiles.filter(r=>r.profile.type==='finance-service').map(r=>{const spec=designService(r.profile.type,{levels:r.profile.levels,programLevels:r.profile.programLevels});ck(hash(spec)===r.key,'wrong native profile');return {sourceProfileSHA:r.key,originalBuildingCount:r.count,candidate:financeCustomerSupportRoom(spec)}});
 ck(candidates.length===3&&candidates.reduce((n,r)=>n+r.originalBuildingCount,0)===83&&candidates.every(x=>x.candidate.oldDesignServiceCounters===4),'wrong original finance cohort');
 return {scope:'original-finance-service-83-same-plate-two-customer-waiting-spaces',pin:p.pin,pins,priorNationalReportSHA256:sha(raw),sourceBuildings:83,originalDesignServiceCounters:83*4,addedFormalCustomerCapacity:0,candidates,...auth};
}
