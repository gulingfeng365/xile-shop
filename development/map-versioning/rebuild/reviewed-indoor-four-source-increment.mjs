// Independent incremental original-lot ledger for four newly reviewed and
// source-merged internal proposals. Keep #2540's 2,448 rows immutable.
// No runtime owner, map mutation, formal identity/capacity or rights.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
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
const prefix='development/map-versioning/rebuild/evidence/';
const accepted={
 vocational:{pr:2531,head:'6c7b25ea98749df96d84135958ea28bb20d955ac',merge:'546921d5018337294ff25f2fb3d9993e5f39dbf9',path:prefix+'vocational-native-programme-fit-v1.json',rawSHA:'88ddcee4ae458947050562c09f9351fed3264579f86f36fe53eeb39e87796425',count:315,type:'vocational-school'},
 clinic:{pr:2536,head:'913ab8f540a290c50b99526e82ca8ef0eec24864',merge:'411fd5202a9958c49d64eebdc5e8e5c2bec2a1e0',path:prefix+'clinic-treatment-native-marker-v1.json.gzip.b64',asciiSHA:'6c6c54ad86c555d4aa67c2fad9830b8e5f9e9a6864b447ddec2d8151f9beede6',gzipSHA:'4a324293974d8b01edd7eaad60fd69e26840e6975315955352ae5471f149c343',rawSHA:'6963b5926bc25f48ba7c735e5459a22937f4ba5fb1e8748bd5cf94c81a96809e',count:9377,type:'clinic'},
 market:{pr:2537,head:'0fcaddeb2cc7ee69b40b8511f67a694b8ad40ab2',merge:'8e67b35449aa12d1519b05cb7fd50f3620293104',path:prefix+'produce-market-native-support-room-v1.json',rawSHA:'7303e9bc9ac818993aac01bf226ec6ae7cadf80db768ce6c365cdd394e113b64',count:118,type:'produce-market-agricultural-service'},
 finance:{pr:2539,head:'2d42f1810806ca44e9750cb8c6ece188723173a7',merge:'688aacab9b9252b06b75df039d77b18ec40c3313',path:prefix+'finance-native-customer-space-v1.json',rawSHA:'8606ca206e0112452507e527e2bbfe6878a0a545f9ae9099ed8a1728ba69a99a',count:83,type:'finance-service'}
};
const unchangedPrior={pr:2540,head:'5ff8bcf8353ced5cebd1a260d4e6ad08288d0b2b',sourceMerge:'d0384730a25a68ea9caf4d09a9e054f79b2e9a22',rawSHA:'47939643414beca3e76fda43a7a2ca5c11167f4dbf8f5432f11808f8b266abd0',count:2448,types:['supermarket','food-retail-production'],notRewritten:true};
const held={pr:2533,head:'69c5f8cb60aa2d93c8902c4506a11f331c77ed8a',sourceMerge:'ff18d84e961bee4bca5c01d2c1efcd5c1074fcfd',reason:'not-same-original-storey-structure',bound:false};
const numeric=['grossM2','usableM2','freeM2','walkableM2'];
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8;
const both=(s,p,ps)=>Array.isArray(ps)&&ps.length>=2&&ps.every((v,i)=>floorClear(s,p,v,ps[i-1]??v,8))&&[...ps].reverse().every((v,i,a)=>floorClear(s,p,v,a[i-1]??v,8));
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
function parseInput(raw,key,pin){
 const a=accepted[key];if(a.gzipSHA){ck(sha(raw)===a.asciiSHA,'wrong source base64 bytes '+key);const gzip=Buffer.from(String(raw).trim(),'base64');ck(sha(gzip)===a.gzipSHA,'wrong source gzip '+key);raw=gunzipSync(gzip);}
 ck(sha(raw)===a.rawSHA,'wrong exact reviewed source '+key);
 const p=JSON.parse(raw);ck(eq(p.pin,pin)&&p.sourceBuildings===a.count&&p.sourceOnly===true&&p.signedMapChanged===false&&p.mayActivate===false&&p.authorizesWrite===false,'wrong source cohort');
 return p.candidates.map(r=>({key:r.sourceProfileSHA,count:r.originalBuildingCount,candidate:r.candidate,source:a,kind:key}));
}
function profile(row){
 const c=row.candidate,s=c.originalSpec??c.spec,source=row.source;
 ck(hash(s)===row.key&&s.type===source.type&&c.sourceOnly===true&&c.mayActivate===false&&c.authorizesWrite===false,'not exact source profile');
 const levels=row.kind==='vocational'?c.levels:[{...c,level:1}],originalMetrics=Object.fromEntries(numeric.map(k=>[k,s[k]])),candidateMetrics={...originalMetrics},floors=[];
 for(const l of levels){
  const old=serviceFloor(s,l.level),p=l.candidateFloor;ck(hash(old)===l.originalFloorSHA&&hash(p)===l.candidateFloorSHA,'floor proof changed');
  ck(eq(old.entry,p.entry)&&eq(old.core,p.core)&&eq(old.corridor,p.corridor),'old floor entry/core changed');
  ck(new Set(p.rooms.map(r=>r.id)).size===p.rooms.length,'duplicate new drawing room');
  for(const r of old.rooms){const q=p.rooms.find(x=>x.id===r.id);ck(q&&eq({...q,rect:r.rect},r),'old room identity or capability altered');}
  const addedRooms=p.rooms.filter(r=>!old.rooms.some(q=>q.id===r.id));ck(addedRooms.every(r=>r.id.startsWith('unassigned-')&&(r.formalRoomId??null)===null&&(r.capacity??null)===null),'formal room invented');
  const expectedExtraRooms=['market','finance'].includes(row.kind)?1:0;ck(addedRooms.length===expectedExtraRooms,'wrong new room count');
  ck(old.fixtures.every((f,i)=>p.fixtures[i]&&eq({...p.fixtures[i],rect:f.rect},f)),'old fixture identity changed');
  const moves=old.fixtures.flatMap((f,i)=>eq(f.rect,p.fixtures[i].rect)?[]:[i]),added=p.fixtures.slice(old.fixtures.length);
  const expectedNew=row.kind==='vocational'?(l.level===1?2:4):row.kind==='finance'?2:1,expectedType=row.kind==='vocational'?(l.level===1?'equipment':'workstation'):row.kind==='clinic'?'exam-couch':row.kind==='market'?'workstation':'bench';
  ck(moves.length===(row.kind==='vocational'?0:1)&&added.length===expectedNew&&added.every(f=>f.kind===expectedType&&(f.formalId??null)===null),'wrong proposed fixture markers');
  const plate=[0,0,s.frontage,s.depth];ck(p.rooms.every(r=>inside(r.rect,plate))&&p.fixtures.every(f=>inside(f.rect,plate)&&(!f.room||inside(f.rect,p.rooms.find(r=>r.id===f.room).rect)))&&p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&p.fixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))),'wrong local candidate geometry');
  let oldPaths=[],newPaths=[];
  for(const r of l.roomPaths??[]){if(r.oldClear!==null)oldPaths.push(r.points);newPaths.push(r.points);}
  for(const r of l.markerPaths??[])newPaths.push(r.points);
  for(const r of l.existingApproaches??[]){ck(!r.previousAccessNotProved&&r.path,'missing old fixture approach');oldPaths.push(r.path);newPaths.push(r.path);}
  for(const r of l.approach??l.approaches??[]){if(r.before)oldPaths.push(r.before);if(r.after)newPaths.push(r.after);}
  for(const r of l.shelves??[]){ck(r.previousApproaches.length>0&&r.candidateApproaches.length>0,'missing shelf access');oldPaths.push(...r.previousApproaches);newPaths.push(...r.candidateApproaches);}
  if(l.originalCorePath){oldPaths.push(l.originalCorePath);newPaths.push(l.originalCorePath);}
  if(l.officePath)newPaths.push(l.officePath);
  ck(oldPaths.length>0&&newPaths.length>0&&oldPaths.every(ps=>both(s,old,ps))&&newPaths.every(ps=>both(s,p,ps)),'recorded native route changed');
  const b=measureFloor(s,old),a=measureFloor(s,p),prior=l.measuredBefore,after=l.measuredAfter;
  for(const k of numeric){ck(close(b[k],prior[k])&&close(a[k],after[k]),'wrong exact measured area '+k);candidateMetrics[k]+=a[k]-b[k];}
  ck(close(b.grossM2,a.grossM2),'changed floor gross');
  floors.push({level:l.level,originalFloorSHA:hash(old),candidateFloorSHA:hash(p),oldRooms:old.rooms.map(r=>[r.id,r.door,r.point]),unassignedRooms:addedRooms.map(r=>({key:r.id,rect:r.rect,door:r.door,point:r.point,formalId:null})),entry:old.entry,core:old.core,oldPathCount:oldPaths.length,newPathCount:newPaths.length,movedOldFixtureIndices:moves,newLocalMarkerCount:added.length,candidateFloor:p,oldMeasured:b,candidateMeasured:a});
 }
 ck(new Set(floors.map(f=>f.level)).size===floors.length&&close(candidateMetrics.grossM2,originalMetrics.grossM2),'bad floor list or whole gross');
 return {profileSHA:row.key,type:source.type,pr:source.pr,sourceMerge:source.merge,sourceEvidenceSHA:source.rawSHA,expectedLots:row.count,originalSpec:s,originalMetrics,candidateMetrics,oldCapacity:s.capacity,unchangedOriginalCapacity:s.capacity,changedFloors:floors,mayActivate:false};
}
// Compact but lossless equality witness of actual original lot context;
// projections are derived from the unchanged local floor frame and compared
// as exact SHA; new polygons are retained only for actual added drawing rooms.
function frame(lot,p){
 const s=p.originalSpec,rect=lot.rect,threshold=fromFloor(lot,[s.frontage/2,s.depth]),outside=fromFloor(lot,[s.frontage/2,s.depth+metre]),size=['N','S'].includes(lot.facing)?[s.frontage,s.depth]:[s.depth,s.frontage];
 ck(eq(threshold,lot.threshold)&&eq(outside,lot.point)&&eq(toFloor(lot,threshold),[s.frontage/2,s.depth])&&eq(rect.slice(2),size),'wrong native lot frame');
 const projections=p.changedFloors.map(f=>({level:f.level,entry:fromFloor(lot,f.entry),core:f.core?fromFloor(lot,f.core):null,oldRooms:f.oldRooms.map(([id,door,point])=>[id,fromFloor(lot,door),fromFloor(lot,point)]),unassigned:f.unassignedRooms.map(r=>{const[x,y,w,h]=r.rect;return [r.key,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>fromFloor(lot,q)),fromFloor(lot,r.door),fromFloor(lot,r.point),null];})}));
 const context={rect:lot.rect,parcel:lot.parcel,point:lot.point,threshold:lot.threshold,facing:lot.facing,sidewalk:lot.sidewalk,corner:lot.corner,approach:lot.approach,bays:lot.bays};
 return {contextSHA:hash(context),parkingSHA:hash(lot.bays),projectionSHA:hash(projections),unassigned:projections.flatMap(f=>f.unassigned.map(r=>[f.level,...r]))};
}
export function extendReviewedIndoorOriginalBindings({parentRoot,priorLedgerBytes,inputs}){
 ck(national&&metre===24,'national static source required');
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong native source '+path);
 ck(sha(priorLedgerBytes)===unchangedPrior.rawSHA,'unverified prior 2448 ledger');const prior=JSON.parse(priorLedgerBytes),p=readArtifact(parentRoot);
 ck(eq(prior.originalPin,p.pin)&&p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&prior.originalLotCount===2448&&prior.mayActivate===false,'wrong prior signed scope');
 const priorIDs=new Set(prior.districts.flatMap(d=>d.rows.map(r=>d.district+'/'+r.id)));ck(priorIDs.size===2448,'duplicate prior lot');
 ck(inputs&&Object.keys(inputs).length===4&&Object.keys(accepted).every(k=>Object.hasOwn(inputs,k)),'reviewed inputs only');
 const profiles=Object.keys(accepted).flatMap(k=>parseInput(inputs[k],k,p.pin)).map(profile),index=new Map(profiles.map((q,i)=>[q.profileSHA,{q,i}]));
 ck(profiles.length===34&&index.size===34&&profiles.reduce((n,q)=>n+q.expectedLots,0)===9893,'wrong exact additional profiles');
 const eligible=new Set(profiles.map(q=>q.type)),ids=new Set(),counts=new Map(),districts=[];
 for(const d of p.manifest.districts){const x=p.district(d.id),rows=[];
  for(const place of x.places)for(const block of place.blocks){
   if(![...block[5],...block[6]].some(v=>eligible.has(x.specs[v<0?x.legacy[-v-1]?.[1]:v]?.type)))continue;
   for(const lot of readBlock(x,place,block).lots)if(eligible.has(lot.spec.type)){
    const f=index.get(hash(lot.spec));ck(f&&eq(f.q.originalSpec,lot.spec),'unreviewed native profile');
    const id=d.id+'/'+lot.id;ck(!ids.has(id)&&!priorIDs.has(id),'duplicate existing/new lot');ids.add(id);
    const q=frame(lot,f.q);counts.set(f.q.profileSHA,(counts.get(f.q.profileSHA)??0)+1);
    rows.push([lot.id,place.id,block.slice(0,5),f.i,lot.facing,lot.rect,lot.point,lot.threshold,q.contextSHA,q.parkingSHA,q.projectionSHA,q.unassigned]);
   }
  }districts.push({district:d.id,sourceDigest:d.digest,rows});
 }
 ck(ids.size===9893&&districts.length===296&&profiles.every(q=>counts.get(q.profileSHA)===q.expectedLots),'additional original signed lots differ');
 const aggregate={};for(const k of numeric)aggregate[k]={original:profiles.reduce((n,q)=>n+q.expectedLots*q.originalMetrics[k],0),candidate:profiles.reduce((n,q)=>n+q.expectedLots*q.candidateMetrics[k],0)};
 return {scope:'independent-four-reviewed-source-indoor-binding-increment-only',sourceOnly:true,signedMapChanged:false,mayActivate:false,formalWriteAuthorized:false,actualRuntimeBinding:null,actualChildMigration:null,actualOfficialAcceptance:null,originalPin:p.pin,sourcePins:pins,unchangedPrior,accepted,held,profileCount:profiles.length,additionalLots:ids.size,combinedOriginalLots:priorIDs.size+ids.size,aggregateCandidateMetrics:aggregate,profiles,lotRowFields:['id','place','rawBlock','profileIndex','facing','rect','door','threshold','contextSHA','parkingSHA','allChangedFloorProjectionSHA','unassignedRoomWorldProposal'],districts};
}
