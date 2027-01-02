// Static migration input for independently reviewed source-only internal
// room candidates. No native runtime owner, map signing, formal room IDs,
// formal position or asset writes. Exact immutable original signed map only.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {fromFloor,toFloor} from '../../../site/city2d-rebuild-block.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const pins={
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942',
 'site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98',
 'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',
 'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed',
 'site/city2d-rebuild-physics.js':'da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
const accepted=Object.freeze({
 supermarket:{pr:2521,head:'8a3dbd925f987b38537aef8ee97e5e57642740cf',sourceMerge:'4e978bf3f406aaed3e07357506f46e1ddc19dd33',path:'development/map-versioning/rebuild/evidence/supermarket-receiving-reserve-candidate-v1.json',rawSHA:'16365d5fb53e2ff0b6bbf850c1a0bcc2144cc8212fb09e402937cc98b54274d5',count:2371,type:'supermarket'},
 bakery:{pr:2524,head:'fc493928da8c64179cb4e515da7d006cdc54076e',sourceMerge:'9de8574619e6e8c1eee2b1fda4f608a34c30cbf3',path:'development/map-versioning/rebuild/evidence/bakery-same-plate-native-candidate-v1.json',rawSHA:'fa12d0e7e09e55aba27f76ba8c3cf261a2dd2eaef8cc4f939fc08991d205625a',count:77,type:'food-retail-production'}
});
// Review snapshot only. Explicit future reviewed-source revision required;
// never select any of these via a caller flag or an unreviewed proof.
const pending=[
 {pr:2531,type:'vocational-school',head:'6c7b25ea98749df96d84135958ea28bb20d955ac',reportedSourceCount:315},
 {pr:2536,type:'clinic',head:'913ab8f540a290c50b99526e82ca8ef0eec24864',reportedSourceCount:9377},
 {pr:2537,type:'produce-market-agricultural-service',head:'0fcaddeb2cc7ee69b40b8511f67a694b8ad40ab2',reportedSourceCount:118},
 {pr:2539,type:'finance-service',head:'2d42f1810806ca44e9750cb8c6ece188723173a7',reportedSourceCount:83},
 {pr:2533,type:'higher-education-support-envelope',head:'69c5f8cb60aa2d93c8902c4506a11f331c77ed8a',reportedSourceCount:707,reason:'not-same-original-storey-structure'}
].map(x=>({...x,status:'not-bound-by-this-reviewed-source-adapter',formalActivation:false}));
const negative={pr:2528,head:'941157d1769e6e5ab7369300be33e1eb6f465ee4',sourceMerge:'f6a274050a3fe254adb4f215dfbe0c7289112ca0',rawSHA:'97c581223c8e99ab4fabb02530d61be73737e81dc64194b67cd532cc39fe5e0d',scope:'bounded-three-residual-fire-negative-evidence',candidateSitesAdded:0,notInput:true};
function readAccepted(bytes,key,originalPin){
 const a=accepted[key];ck(a&&sha(bytes)===a.rawSHA,'not exact accepted raw evidence '+key);
 const p=JSON.parse(bytes);ck(eq(p.pin,originalPin)&&p.sourceBuildings===a.count&&p.sourceOnly===true&&p.signedMapChanged===false&&p.mayActivate===false&&p.authorizesWrite===false,'invalid prior source proof '+key);
 if(key==='supermarket')return [{candidate:p.candidate,key:p.sameOriginalProfileSHA256,count:p.sourceBuildings,source:a}];
 return p.candidates.map(x=>({candidate:x.candidate,key:x.sourceProfileSHA,count:x.originalBuildingCount,source:a}));
}
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8;
const both=(spec,p,ps)=>ps.every((v,i)=>floorClear(spec,p,v,ps[i-1]??v,8))&&[...ps].reverse().every((v,i,a)=>floorClear(spec,p,v,a[i-1]??v,8));
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
function profileBinding(row){
 const c=row.candidate,spec=c.originalSpec??c.spec,old=serviceFloor(spec,1),p=c.candidateFloor;
 ck(spec.type===row.source.type&&hash(spec)===row.key&&c.sourceOnly===true&&c.mayActivate===false&&c.authorizesWrite===false,'bad reviewed profile');
 ck(hash(old)===c.oldFloorDigest&&hash(p)===c.candidateFloorDigest,'floor proof changed');
 ck(eq(old.entry,p.entry)&&eq(old.core,p.core)&&eq(old.corridor,p.corridor),'old entry or core removed');
 const ids=new Set(p.rooms.map(r=>r.id));ck(ids.size===p.rooms.length,'duplicate candidate room key');
 for(const r of old.rooms){const q=p.rooms.find(t=>t.id===r.id);ck(q&&eq({...q,rect:r.rect},r),'old room identity, function, door, point or capacity altered');}
 const added=p.rooms.filter(r=>!old.rooms.some(q=>q.id===r.id));
 ck(c.newFormalRoomIds===null&&added.every(r=>r.id.startsWith('unassigned-')&&(r.formalRoomId??null)===null&&(r.capacity??null)===null),'new formal room or capacity invented');
 ck(old.fixtures.length===p.fixtures.length&&old.fixtures.every((f,i)=>eq({...p.fixtures[i],rect:f.rect},f)),'old fixture identity/size mismatch');
 const changes=old.fixtures.flatMap((f,i)=>eq(f.rect,p.fixtures[i].rect)?[]:[{index:i,room:f.room,oldRect:f.rect,candidateRect:p.fixtures[i].rect}]);
 ck(changes.length===(spec.type==='supermarket'?0:3),'unexpected candidate moved original fixture');
 const plate=[0,0,spec.frontage,spec.depth];ck(p.rooms.every(r=>inside(r.rect,plate))&&p.fixtures.every(f=>inside(f.rect,plate)&&(!f.room||inside(f.rect,p.rooms.find(r=>r.id===f.room).rect)))&&p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&p.fixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))),'candidate local geometry invalid');
 // Re-run the exact recorded native routes instead of inferring a door
 // opening from the room label. Added internal reserve reached via old checkout.
 const oldPaths=c.oldPaths??c.oldRoomPaths,newPaths=c.newPaths??c.newRoomPaths;
 const flatten=v=>Array.isArray(v)?v:Object.values(v??{});
 const paths=[...flatten(oldPaths).map(q=>({q,floor:old})),...flatten(newPaths).map(q=>({q,floor:p})),...flatten(c.reservePaths).map(q=>({q,floor:p}))];
 ck(paths.length>0,'missing original native route evidence');
 for(const {q,floor}of paths){const ps=q.points??q.path;ck(Array.isArray(ps)&&ps.length>=2&&both(spec,floor,ps),'recorded room path no longer clear');}
 const before=measureFloor(spec,old),after=measureFloor(spec,p);
 for(const k of ['grossM2','usableM2','freeM2','walkableM2'])ck(close(before[k],c.measuredBefore[k])&&close(after[k],c.measuredCandidate[k]),'native area differs '+k);
 const candidateMetrics={};for(const k of ['grossM2','usableM2','freeM2','walkableM2'])candidateMetrics[k]=spec[k]+after[k]-before[k];
 ck(close(candidateMetrics.grossM2,spec.grossM2),'old total gross altered');
 return {profileSHA:row.key,sourceType:spec.type,sourcePR:row.source.pr,sourceHead:row.source.head,sourceMerge:row.source.sourceMerge,sourceEvidenceSHA:row.source.rawSHA,expectedLots:row.count,originalSpec:spec,originalFloorSHA:hash(old),candidateFloorSHA:hash(p),originalMetrics:{grossM2:spec.grossM2,usableM2:spec.usableM2,freeM2:spec.freeM2,walkableM2:spec.walkableM2},candidateMetrics,oldRoomIds:old.rooms.map(r=>r.id),oldRoomLocalDoors:old.rooms.map(r=>[r.id,r.door,r.point]),newRoomLocalProposalKeys:added.map(r=>({key:r.id,rect:r.rect,door:r.door,point:r.point,formalId:null})),oldCapacity:spec.capacity,unchangedOriginalCapacity:spec.capacity,changedOriginalFixtureMarkers:changes,verifiedPaths:paths.length,entry:old.entry,candidateFloor:p,mayActivate:false};
}
function worldFrame(lot,p){
 const s=p.originalSpec,rect=lot.rect,oldThreshold=fromFloor(lot,[s.frontage/2,s.depth]),oldOutside=fromFloor(lot,[s.frontage/2,s.depth+metre]);
 ck(eq(oldThreshold,lot.threshold)&&eq(oldOutside,lot.point)&&eq(toFloor(lot,oldThreshold),[s.frontage/2,s.depth]),'actual lot frame/door differs '+lot.id);
 const expectedSize=['N','S'].includes(lot.facing)?[s.frontage,s.depth]:[s.depth,s.frontage];ck(eq(rect.slice(2),expectedSize),'actual original plate frame differs');
 const worldDoors=p.oldRoomLocalDoors.map(([id,door,point])=>[id,fromFloor(lot,door),fromFloor(lot,point)]);
 const worldProposal=p.newRoomLocalProposalKeys.map(r=>{let [x,y,w,h]=r.rect;return [r.key,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>fromFloor(lot,q)),fromFloor(lot,r.door),fromFloor(lot,r.point),null];});
 const context={rect:lot.rect,parcel:lot.parcel,point:lot.point,threshold:lot.threshold,facing:lot.facing,sidewalk:lot.sidewalk,corner:lot.corner,approach:lot.approach,bays:lot.bays};
 return {originalContextSHA:hash(context),existingWorldRoomDoorPointSHA:hash(worldDoors),candidateWorldRoomProposals:worldProposal,originalWorldEntry:fromFloor(lot,p.entry),originalParkingSHA:hash(lot.bays)};
}
export function buildReviewedIndoorBindingLedger({parentRoot,supermarketBytes,bakeryBytes}){
 ck(national&&metre===24,'national static source required');
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong native source '+path);
 const parent=readArtifact(parentRoot);ck(parent.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','wrong original signed map');
 const selected=[...readAccepted(supermarketBytes,'supermarket',parent.pin),...readAccepted(bakeryBytes,'bakery',parent.pin)].map(profileBinding);
 ck(selected.length===3&&new Set(selected.map(p=>p.profileSHA)).size===3&&selected.reduce((n,p)=>n+p.expectedLots,0)===2448,'wrong accepted source cohort');
 const profiles=new Map(selected.map((p,i)=>[p.profileSHA,{p,i}]));
 const eligible=new Set(selected.map(p=>p.sourceType)),counts=new Map(),ids=new Set(),districts=[];
 for(const d of parent.manifest.districts){
  const x=parent.district(d.id),rows=[];
  for(const place of x.places)for(const block of place.blocks){
   if(![...block[5],...block[6]].some(v=>eligible.has(x.specs[v<0?x.legacy[-v-1]?.[1]:v]?.type)))continue;
   for(const lot of readBlock(x,place,block).lots)if(eligible.has(lot.spec.type)){
    const profile=profiles.get(hash(lot.spec));ck(profile&&eq(profile.p.originalSpec,lot.spec),'unreviewed native profile '+lot.id);
    const id=d.id+'/'+lot.id;ck(!ids.has(id),'duplicate original binding '+id);ids.add(id);
    const frame=worldFrame(lot,profile.p);counts.set(profile.p.profileSHA,(counts.get(profile.p.profileSHA)??0)+1);
    rows.push({id:lot.id,place:place.id,rawBlock:block.slice(0,5),profileIndex:profile.i,originalFacing:lot.facing,originalRect:lot.rect,originalDoor:lot.point,originalThreshold:lot.threshold,...frame});
   }
  }
  districts.push({district:d.id,sourceDigest:d.digest,rows});
 }
 ck(districts.length===296&&ids.size===2448&&selected.every(p=>counts.get(p.profileSHA)===p.expectedLots),'actual original lot counts differ');
 const aggregate={};for(const k of ['grossM2','usableM2','freeM2','walkableM2'])aggregate[k]={original:selected.reduce((n,p)=>n+p.expectedLots*p.originalMetrics[k],0),candidate:selected.reduce((n,p)=>n+p.expectedLots*p.candidateMetrics[k],0)};
 return {scope:'independently-reviewed-source-inner-candidate-original-lot-binding-only',sourceOnly:true,mayActivate:false,signedMapChanged:false,formalRoomIdsAssigned:false,formalCapacityChanged:false,formalWriteAuthorized:false,originalPin:parent.pin,sourcePins:pins,accepted,pending,negativeNotInput:negative,profiles:selected,districts,originalLotCount:ids.size,aggregateCandidateMetrics:aggregate,actualReblockedChildProof:null,actualOfficialAcceptance:null,actualSiteOwnership:null,actualRuntimeBinding:null};
}
