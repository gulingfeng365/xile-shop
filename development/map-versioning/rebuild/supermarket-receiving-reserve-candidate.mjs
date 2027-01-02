// Source-only supermarket refit; preserves original footprint, all five
// room IDs, original door points, fixture identity/rectangles and 56 design
// visitor places. New local receiving reserve is not an operating dock.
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
const nopr={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualLandRights:null,actualConstructionApproval:null,actualLoadingVehicleAccess:null,actualReceivingOperations:null,actualCustomerAccess:null,actualStorageCapacity:null,actualOperatingCapacity:null,actualTransactions:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
function route(spec,plan,points){
 for(const [i,p] of points.entries())if(!floorClear(spec,plan,p,points[i-1]??p,8))return null;
 return {points,distanceM:points.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-points[i][0],q[1]-points[i][1])/metre,0),reverseClear:points.slice().reverse().every((p,i,a)=>floorClear(spec,plan,p,a[i-1]??p,8)),actualTraversal:null};
}
export function supermarketReceivingReserveCandidate(spec){
 ck(national&&metre===24&&spec?.type==='supermarket'&&spec.levels===1&&spec.frontage===796&&spec.depth===476&&spec.capacity.amount===56&&spec.operatingCapacity===null&&eq(spec,designService('supermarket',{levels:1,programLevels:1})),'wrong original supermarket profile');
 const old=serviceFloor(spec,1),rooms=structuredClone(old.rooms),walls=structuredClone(old.walls),stock=rooms.find(r=>r.id==='1-0-0'),cold=rooms.find(r=>r.id==='1-0-1'),checkout=rooms.find(r=>r.id==='1-1-0');
 ck(stock.kind==='stock'&&cold.kind==='cold'&&checkout.kind==='checkout'&&eq(stock.rect,[6,6,168,192])&&eq(cold.rect,[178,6,168,192])&&eq(checkout.rect,[450,6,340,192])&&eq(old.entry,[398,452]),'original local room scope differs');
 // Preserve both original doors and room/fixture permanent local identity.
 // The ambient partition moves 1m right; existing cold fixture starts
 // exactly at the new internal boundary, not inside the wall.
 const divider=walls.findIndex(r=>eq(r,[174,6,4,192]));ck(divider>=0,'original divider absent');
 walls[divider]=[198,6,4,192];stock.rect=[6,6,192,192];cold.rect=[202,6,144,192];
 // Existing checkout has surplus area but the old examples cannot all fit
 // as separate rooms within current net area. Reserve a modest back room;
 // both original counters and checkout door stay at their actual positions.
 // This is a shared-access receiving/staging candidate, NOT a loading dock.
 checkout.rect=[450,82,340,116];
 const reserve={id:'unassigned-supermarket-receiving-local-candidate',kind:'receiving-reserve',label:'暂存接货候选',rect:[450,6,340,72],door:[620,80],point:[620,42],formalRoomId:null};
 rooms.push(reserve);walls.push([450,78,152,4],[638,78,152,4]);
 const candidate={...old,rooms,walls,fixtures:old.fixtures};
 ck(old.rooms.every(r=>{const q=rooms.find(v=>v.id===r.id);return q&&q.kind===r.kind&&eq(q.door,r.door)&&eq(q.point,r.point)&&(q.capacity??null)===(r.capacity??null)})&&eq(old.fixtures,candidate.fixtures)&&eq(old.entry,candidate.entry),'original coordinates or capacity changed');
 ck(candidate.fixtures.every(f=>inside(f.rect,rooms.find(r=>r.id===f.room).rect)),'original fixture outside proposed room');
 const paths={
  salesWest:[[398,452],[398,238],[176,238],[176,374]],
  salesEast:[[398,452],[398,238],[620,238],[620,374]],
  checkout:[[398,452],[398,238],[620,238],[620,102]],
  stock:[[398,452],[398,238],[90,238],[90,102]],
  cold:[[398,452],[398,238],[262,238],[262,102]],
 };
 const oldPaths=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,route(spec,old,v)])),newPaths=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,route(spec,candidate,v)]));
 ck(Object.values(oldPaths).every(x=>x?.reverseClear)&&Object.values(newPaths).every(x=>x?.reverseClear),'original customer/staff room route regression');
 const reservePaths={
  publicEntrySharedApproach:route(spec,candidate,[[398,452],[398,238],[620,238],[620,42]]),
  receivingToStock:route(spec,candidate,[[620,42],[620,238],[90,238],[90,102]]),
  receivingToCold:route(spec,candidate,[[620,42],[620,238],[262,238],[262,102]])
 };
 ck(Object.values(reservePaths).every(x=>x?.reverseClear),'candidate receiving staging path blocked');
 const before=measureFloor(spec,old),after=measureFloor(spec,candidate),rows=specializedProgrammes.supermarket[0].spaces,targets=Object.fromEntries(rows.map(r=>[r.use,r.areaM2]));
 const actualBefore={'ambient-stock':area(old.rooms[0].rect),'cold-stock':area(old.rooms[1].rect),checkout:area(old.rooms[2].rect),sales:area(old.rooms[3].rect)+area(old.rooms[4].rect),receiving:0};
 const actualCandidate={'ambient-stock':area(stock.rect),'cold-stock':area(cold.rect),checkout:area(checkout.rect),sales:actualBefore.sales,receiving:area(reserve.rect)};
 ck(before.grossM2===after.grossM2&&actualCandidate['ambient-stock']>actualBefore['ambient-stock']&&actualCandidate['cold-stock']>=targets['cold-stock']&&actualCandidate.checkout>=targets.checkout&&actualCandidate.sales>=targets.sales,'wrong measured candidate allocation');
 const reference=Object.keys(targets).map(k=>({purpose:k,referenceM2:targets[k],basis:'original-D-game-planning-assumption-not-legal-standard',originalM2:actualBefore[k],candidateM2:actualCandidate[k],remainingReferenceShortfallM2:Math.max(0,targets[k]-actualCandidate[k])}));
 return {originalSpec:spec,oldFloorDigest:hash(old),candidateFloor:candidate,candidateFloorDigest:hash(candidate),originalDoor:old.entry,originalRoomIds:old.rooms.map(r=>r.id),newFormalRoomIds:null,existingFixtureDigest:hash(old.fixtures),candidateFixtureDigest:hash(candidate.fixtures),measuredBefore:before,measuredCandidate:after,designVisitorPlaces:56,reference,oldPaths,newPaths,reservePaths,originalPublicCheckoutAccessShared:true,separateLoadingEntranceBuilt:false,actualCustomerLogisticsSeparationProved:false,...nopr};
}
export function reviewSupermarketReceivingSource({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong exact original source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);
 ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong #2502 original national report');
 const old=JSON.parse(raw),a=readArtifact(parentRoot);
 ck(a.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,a.pin)&&old.sourceOnly===true&&old.mayActivate===false,'wrong signed source');
 const profiles=old.profiles.filter(r=>r.profile.type==='supermarket'),spec=designService('supermarket',{levels:1,programLevels:1});
 ck(profiles.length===1&&profiles[0].count===2371&&profiles[0].key===hash(spec)&&old.counts.supermarket===2371,'original signed supermarkets not same exact profile');
 const candidate=supermarketReceivingReserveCandidate(spec);
 return {scope:'same-original-supermarket-floor-receiving-reserve-source-only',pin:a.pin,pins,priorNationalReportSHA256:sha(raw),sameOriginalProfileSHA256:profiles[0].key,sourceBuildings:2371,designVisitorPlacesPerBuilding:56,designVisitorPlacesTotal:2371*56,candidate,...nopr};
}
