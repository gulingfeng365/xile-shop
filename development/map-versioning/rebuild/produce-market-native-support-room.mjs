// Original agricultural market same-plate support room proposal. The #1449 D areas are game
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
const auth={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualConstructionApproval:null,actualEnterprise:null,actualInventory:null,actualOfficeRole:null,actualEmployment:null,actualMarketOperations:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const both=(spec,p,ps)=>ps.every((v,i)=>floorClear(spec,p,v,ps[i-1]??v,8))&&[...ps].reverse().every((v,i,a)=>floorClear(spec,p,v,a[i-1]??v,8));
function shelfApproach(spec,p,f){let [x,y,w,h]=f.rect;return [[x-9,y+h/2],[x+w+9,y+h/2]].map(t=>[[152,114],[152,202],[t[0],202],t]).filter(ps=>both(spec,p,ps));}
export function produceMarketSupportRoom(spec){
 ck(national&&metre===24&&spec?.type==='produce-market-agricultural-service'&&[2,3,16].includes(spec.levels)&&spec.programLevels===1&&spec.operatingCapacity===null&&eq(spec,designService(spec.type,{levels:spec.levels,programLevels:1})),'wrong original market profile');
 const old=serviceFloor(spec,1),p=structuredClone(old),stock=p.rooms.find(r=>r.id==='1-0-0');ck(stock?.kind==='stock'&&eq(stock.rect,[6,6,292,216]),'wrong source stock');
 stock.rect=[6,6,216,216];const newRoom={id:'unassigned-market-office',kind:'office',label:'农业服务办公室拟议',rect:[226,6,72,216],door:[262,224],point:[262,114]};p.rooms.push(newRoom);
 const wallIndex=p.walls.findIndex(w=>eq(w,[170,222,128,4]));ck(wallIndex>=0,'wrong source doorway wall');const newWalls=[[170,222,74,4],[280,222,18,4],[222,6,4,216]];p.walls.splice(wallIndex,1,...newWalls);
 const idx=p.fixtures.findIndex(f=>f.room===stock.id&&f.kind==='shelf'&&eq(f.rect,[256,26,20,160]));ck(idx>=0,'wrong old shelf');p.fixtures[idx].rect=[118,26,20,160];
 const officer={kind:'workstation',room:newRoom.id,rect:[236,20,35,19]};p.fixtures.push(officer);
 // The original actual upper floor office is the donor furniture size,
 // not an existing asset moved into the new candidate room.
 const donor=serviceFloor(spec,2).fixtures.find(f=>f.kind==='workstation');ck(donor&&eq(donor.rect.slice(2),officer.rect.slice(2)),'wrong donor office marker size');
 ck(old.rooms.every((r,i)=>i===0?eq({...p.rooms[i],rect:r.rect},r):eq(p.rooms[i],r))&&eq(old.entry,p.entry)&&eq(old.core,p.core)&&old.fixtures.every((f,i)=>i===idx?eq({...p.fixtures[i],rect:f.rect},f):eq(f,p.fixtures[i])),'original identities or fixtures changed');
 ck(p.fixtures.every(f=>!f.room||inside(f.rect,p.rooms.find(r=>r.id===f.room).rect))&&p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&p.fixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))),'candidate marker collision');
 const roomPaths=p.rooms.map(r=>{const ps=[p.entry,p.corridor,[r.door[0],p.corridor[1]],r.point];ck((r.id===newRoom.id||both(spec,old,ps))&&both(spec,p,ps),'market room approach blocked');return {room:r.id,points:ps,oldClear:r.id===newRoom.id?null:true,candidateClear:true,actualTraversal:null};});
 const core=[p.entry,p.corridor,p.core];ck(both(spec,old,core)&&both(spec,p,core),'original upper core blocked');
 const shelves=old.fixtures.map((f,i)=>({f,i})).filter(({f})=>f.room===stock.id).map(({f,i})=>{const before=shelfApproach(spec,old,f),after=shelfApproach(spec,p,p.fixtures[i]);ck(before.length>0&&after.length>0,'old stock shelf approach lost');return {index:i,oldRect:f.rect,candidateRect:p.fixtures[i].rect,previousApproaches:before,candidateApproaches:after,actualAssetMoved:false};});
 const officePath=[newRoom.point,[262,50]];ck(both(spec,p,officePath),'office marker approach blocked');
 const refs=Object.fromEntries(specializedProgrammes[spec.type][0].spaces.map(r=>[r.use,r.areaM2]));ck(refs['produce-storage']===55&&refs['agricultural-service-office']===25&&area(stock.rect)>=55&&area(newRoom.rect)>=25,'original D planning example not met');
 const before=measureFloor(spec,old),after=measureFloor(spec,p);ck(before.grossM2===after.grossM2&&Math.abs(before.usableM2-after.usableM2-1.5)<1e-9,'old plate or wall cost differs');
 return {originalSpec:spec,originalFloorSHA:hash(old),candidateFloorSHA:hash(p),candidateFloor:p,oldRoomIds:old.rooms.map(r=>r.id),newFormalRoomIds:null,newFormalDoorIds:null,officeUnassignedKey:newRoom.id,newDoorDrawing:newRoom.door,existingStockDoor:stock.door,existingStockAreaM2:area(old.rooms[0].rect),candidateStockAreaM2:area(stock.rect),candidateOfficeM2:area(newRoom.rect),originalDReferenceM2:{stock:55,office:25,basis:'game-planning-examples-not-legal-standards'},roomPaths,originalCorePath:core,shelves,newOfficeMarker:officer,officePath,measuredBefore:before,measuredAfter:after,oldDesignStalls:spec.capacity.amount,newDesignStalls:spec.capacity.amount,addedFormalWorkstations:0,actualUpperFloorsChanged:false,...auth};
}
export function reviewProduceMarketSupportRooms({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original native source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong original #2502 report');
 const p=readArtifact(parentRoot),old=JSON.parse(raw);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,p.pin)&&old.counts['produce-market-agricultural-service']===118&&old.mayActivate===false,'wrong original cohort');
 const candidates=old.profiles.filter(r=>r.profile.type==='produce-market-agricultural-service').map(r=>{const spec=designService(r.profile.type,{levels:r.profile.levels,programLevels:r.profile.programLevels});ck(hash(spec)===r.key,'wrong native profile');return {sourceProfileSHA:r.key,originalBuildingCount:r.count,candidate:produceMarketSupportRoom(spec)}});
 ck(candidates.length===3&&candidates.reduce((n,r)=>n+r.originalBuildingCount,0)===118&&candidates.every(x=>x.candidate.oldDesignStalls===24),'wrong original market cohort');
 return {scope:'original-produce-market-118-same-plate-office-support-room',pin:p.pin,pins,priorNationalReportSHA256:sha(raw),sourceBuildings:118,originalDesignStalls:118*24,addedFormalWorkstations:0,candidates,...auth};
}
