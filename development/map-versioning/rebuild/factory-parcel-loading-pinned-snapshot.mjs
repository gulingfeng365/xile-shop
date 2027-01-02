// Read-only status intersection of the already verified original parcel pads.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readArtifact} from './artifact.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(b,m)=>{if(!b)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pins=Object.freeze({"summary":"32493c8669ea34dc93c64f2b48a4707056ac143a630a2073240b6653f158c37f","historicalIntersection":"2a3c6424e7e4a213f0360691fba8f40261cbdbc4de020407001a26276677c4e2","ownerManifest":"af560ca8c8883a7b8d0d7038bc4e79fdc8413f488576a5b3c2f46155788d3c40","school304":"0047f5571607521686420411f4ead5a84f2672941021eb2b12d616e8fa0131c7","factoryV4":"b649d1e24ece72f54396da14a344bced029099dd2736c5444eb9cbd2af658460","factoryV5":"ccb4cea7a89f849ed5e3e0dcd49fc17bff5180f9ca33e774b829cbb391eeec0a","legacyAudit":"ae5a9ae97c904017c54174be0fa6228e23a965c32bd24863a6edc9a991078c57","legacyContinuation":"4ae179ad51d468373eb05fac47c6aa0397e9a521e9cfe937e9c8d0696a98a679","sharedOwners":"e6e2204f59d30800b93e56d34ce7ecf631dd78d986e06ae55ca21ae199328ff4","sharedRepair":"4c3a87d510b2a724a8df4cdf1a997313a180bfeef4e8f8481ac0182fa958b826","sharedCurrent":"fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291"});
const projectionSHA='99a48d99ddeb166476d11d5e80b6cb54d0d356de1e01bb04e337ec7608cec941';
const sourcePin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const originalIndexSHA='f1edbbc2620d50f9e1b82d22cbb2ce57880dc2822c11f3183c65a525dc65321c';
const originalFactoryFullSHA='b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396';
const originalSharedFullSHA='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5';
const originalPartialFullSHA='71a2bbf30fcbb3786f6db7c7f19d12e9cfffd04a0586c9d08ba792061d0a06fa';
const bytes=x=>Buffer.from(JSON.stringify(x)+'\n'),exact=(b,h,label)=>{check(b instanceof Uint8Array&&sha(b)===h,'wrong exact '+label+' bytes');return JSON.parse(b)};
const k=(d,id)=>d+'|'+id,gk=(d,q)=>k(d,JSON.stringify(q));
const authority={sourceOnly:true,mayActivate:false,formalWriteAuthorized:false,actualLandRights:null,actualOperatingCapacity:null,actualLoadingRight:null,actualRoadAccess:null,actualServiceDoor:null,actualVehicleAccess:null};
function addUnique(map,key,value,label){check(!map.has(key),'duplicate '+label+' '+key);map.set(key,value);}
export function projectOriginalFactoryOwnerIndex({parentRoot,manifestBytes,partitionBytes}){
 const manifest=exact(manifestBytes,pins.ownerManifest,'owner manifest'),parent=readArtifact(parentRoot,sourcePin);
 check(same(manifest.sourcePin,parent.pin)&&manifest.indexFullSHA===originalIndexSHA&&manifest.districts.length===296&&manifest.partitions.length===12,'wrong original index manifest');
 const districts=[],rawRows=[],allOriginal=new Set(),allAssigned=new Set(),states=new Set();
 for(const part of manifest.partitions){
  check(!states.has(part.state),'duplicate state index');states.add(part.state);
  const pack=exact(partitionBytes[part.state],part.rawSHA,'owner partition '+part.state);
  const raw=gunzipSync(Buffer.from(pack.gzip,'base64')),index=JSON.parse(raw);
  check(pack.state===part.state&&pack.sha===part.decodedSHA&&sha(raw)===part.decodedSHA&&index.length===part.districts,'wrong decoded owner state');
  for(const d of index){
   const md=manifest.districts.find(x=>x.district===d.district),sd=parent.manifest.districts.find(x=>x.id===d.district),s=parent.district(d.district),factory=new Map();
   check(md&&sd&&d.district.split('-')[1]===part.state&&d.sourceDigest===sd.digest&&sha(JSON.stringify(d))===md.sha256&&d.dedicated.length===md.dedicated&&d.shared.length===md.shared,'original district source index differs');
   for(const p of s.places)for(const r of p.blocks){
    if(![...r[5],...r[6]].some(c=>s.specs[c>=0?c:s.legacy[-c-1]?.[1]]?.type==='manufacturing-workshop'))continue;
    for(const l of readBlock(s,p,r).lots.filter(x=>x.spec.type==='manufacturing-workshop')){
     check(!allOriginal.has(l.id),'duplicate original national factory ID');allOriginal.add(l.id);factory.set(l.id,{settlement:p.id,serial:r[7],q:r.slice(0,4),door:l.point});
    }
   }
   function verify(v,settlement,requireGrid){const f=factory.get(v.factoryId),key=k(d.district,v.factoryId);check(f&&f.settlement===settlement&&f.serial===v.originalSerial&&same(f.door,v.originalDoor)&&(!requireGrid||same(f.q,v.originalQ))&&!allAssigned.has(v.factoryId),'wrong or duplicate original factory owner '+key);allAssigned.add(v.factoryId);}
   for(const v of d.dedicated)verify(v,v.settlementId,true);
   for(const g of d.shared){check(g.members.length>=1&&g.members.length<=4,'invalid original group size');for(const v of g.members)verify(v,g.settlementId,false);}
   rawRows.push(d);districts.push({district:d.district,sourceDigest:d.sourceDigest,rowSHA:sha(JSON.stringify(d)),original:[...factory.keys()],dedicated:d.dedicated.map(x=>({id:x.factoryId,q:x.q})),shared:d.shared.map(x=>({q:x.q,members:x.members.map(y=>y.factoryId)}))});
  }
 }
 check(districts.length===296&&new Set(districts.map(d=>d.district)).size===296&&allOriginal.size===14596&&allAssigned.size===9711,'original national factory identity index coverage differs');
 const ordered=manifest.districts.map(d=>rawRows.find(x=>x.district===d.district));check(sha(JSON.stringify(ordered))===originalIndexSHA,'complete original owner source differs');
 const result=bytes({scope:'actual original national factory owner identity projection; no authority',sourceIndexManifestSHA:pins.ownerManifest,sourceIndexFullSHA:originalIndexSHA,districts});check(sha(result)===projectionSHA,'verified identity projection differs');return result;
}
function verifyActualLegacySource({parentRoot,auditBytes,continuationBytes}){
 const audit=exact(auditBytes,pins.legacyAudit,'legacy audit'),cont=exact(continuationBytes,pins.legacyContinuation,'legacy continuation'),parent=readArtifact(parentRoot,sourcePin),seen=new Set();
 check(audit.actualChanged===0&&audit.keyCollision===31&&cont.originalActualMoved===0&&cont.originalLegacySerialCollisions===31&&cont.results.length===31&&audit.rows.length===31&&same(cont.sourcePin,parent.pin),'wrong legacy source count');
 for(const v of cont.results){const s=parent.district(v.district),p=s.places.find(x=>x.id===v.settlementId),r=p?.blocks.find(r=>same(r,v.originalBlock)),l=r&&readBlock(s,p,r).lots.find(x=>x.id===v.factoryId),a=audit.rows.find(x=>x.district===v.district&&x.id===v.factoryId);
  check(a&&a.actualOriginalRawStillPresent===true&&a.serial===r?.[7]&&same(a.q,r.slice(0,4))&&l?.spec.type==='manufacturing-workshop'&&same(l.point,v.originalDoor)&&same(l.spec.capacity,v.originalCapacity)&&same(l.bays,v.originalBays)&&!seen.has(v.factoryId)&&sha(JSON.stringify(r))===v.originalBlockSHA,'legacy original block identity differs');seen.add(v.factoryId);}
 return seen.size;
}
function qset(map){const out=new Set();for(const [d,q] of map)for(const row of q){const key=gk(d,row);check(!out.has(key),'duplicate reservation geometry '+key);out.add(key);}return out;}
function equalSet(a,b){return a.size===b.size&&[...a].every(k=>b.has(k));}
function unpack(value){return JSON.parse(gunzipSync(Buffer.from(value,'base64')));}
function compareDedicated(ded,compressed,count,label){const actual=qset(unpack(compressed)),expected=new Set([...ded.values()].map(v=>gk(v.d,v.q)));check(expected.size===ded.size&&ded.size===count&&equalSet(actual,expected),label+' candidate q/identity projection differs');}
function groupMembers(g){const ids=g.members.map(v=>typeof v==='string'?v:v.factoryId);check(ids.length>=1&&ids.length<=4&&new Set(ids).size===ids.length,'invalid member identities');return ids;}
function stateCounts(rows){const out={dedicated:0,sharedPlanar:0,sharedRailPending:0,noCurrentCandidate:0};for(const v of rows)out[v.state]++;return out;}
/** Exact compact projection is produced from the 12 original raw state owner partitions and the actual signed original map above. */
export function classifyPartialLoadingPinnedSnapshot({projectionBytes,reports}){
 const projection=exact(projectionBytes,projectionSHA,'original identity projection'),r=Object.fromEntries(Object.entries(pins).filter(([k])=>k!=='ownerManifest').map(([k,h])=>[k,exact(reports[k],h,k)]));
 check(projection.sourceIndexManifestSHA===pins.ownerManifest&&projection.sourceIndexFullSHA===originalIndexSHA&&projection.districts.length===296&&r.summary.fullSHA===originalPartialFullSHA&&r.historicalIntersection.priorFullSHA===originalFactoryFullSHA&&r.historicalIntersection.sharedFullSHA===originalSharedFullSHA,'wrong prior historical source');
 const current=r.factoryV5,v4=r.factoryV4,school=r.school304,legacy=r.legacyContinuation,audit=r.legacyAudit,rail=r.sharedRepair,owner=r.sharedOwners,sr=r.sharedCurrent;
 check(current.priorFactoryV4RawSHA===pins.factoryV4&&current.legacyCorrectionRawSHA===pins.legacyContinuation&&v4.school304CorrectionRawSHA===pins.school304&&v4.priorFactoryV3RawSHA==='6e74b12b92d3e1b8831a9baedd73206adf7ed4c462b0b4ec58e455fe0eea46ca'&&current.fullSourceTargets===14596&&current.currentDedicated===7149&&current.originalJoint===0&&current.mayActivate===false,'wrong factory V4/V5 source chain');
 check(same(school.sourcePin,sourcePin)&&same(legacy.sourcePin,sourcePin)&&same(rail.sourcePin,sourcePin)&&sr.railRepairRawSHA===pins.sharedRepair&&sr.originalSharedFullSHA===originalSharedFullSHA&&sr.candidateGroups===1480&&sr.pendingGroups===57&&sr.mayActivate===false,'wrong shared source chain');
 const originals=new Map(),ded=new Map(),groups=new Map(),oldMembers=new Set();
 for(const d of projection.districts){for(const id of d.original){addUnique(originals,id,{d:d.district},'original factory ID');}
  for(const v of d.dedicated){const id=v.id;check(originals.get(id)?.d===d.district&&!oldMembers.has(id),'wrong dedicated source owner');oldMembers.add(id);addUnique(ded,id,{d:d.district,q:v.q},'dedicated owner');}
  for(const v of d.shared){const members=groupMembers(v);for(const id of members){check(originals.get(id)?.d===d.district&&!oldMembers.has(id),'wrong shared source owner');oldMembers.add(id);}
   addUnique(groups,gk(d.district,v.q),{d:d.district,q:v.q,members},'shared geometry');
  }
 }
 check(originals.size===14596&&ded.size===7119&&groups.size===1537&&oldMembers.size===9711,'old candidate identity count differs');
 const oldDed=new Set(ded.keys()),oldShared=new Set([...groups.values()].flatMap(g=>g.members)),oldStatus=new Map();
 for(const [id,o] of originals)oldStatus.set(id,oldDed.has(id)?'dedicated':oldShared.has(id)?'shared':'unresolved');
 const sc=school.districts.flatMap(d=>d.corrections.filter(x=>x.kind==='factory').map(x=>({d:d.district,...x}))),scSeen=new Set();let withdrawn=0;
 for(const x of sc){const id=x.old.factoryId,b=ded.get(id);check(b&&b.d===x.d&&same(b.q,x.old.annex.q)&&x.next.factoryId===id&&same(x.old.originalQ,x.next.originalQ)&&!scSeen.has(id),'wrong school304 owner correction');scSeen.add(id);if(x.next.annex)ded.set(id,{d:x.d,q:x.next.annex.q});else{ded.delete(id);withdrawn++;}}
 check(sc.length===3&&withdrawn===1&&sc.some(x=>x.old.factoryId==='district-49-7'&&!x.next.annex),'wrong school304 candidate withdrawal');
 compareDedicated(ded,v4.compressedReservations,7118,'factory V4');
 const legacySeen=new Set();for(const v of legacy.results){const a=audit.rows.find(x=>x.district===v.district&&x.id===v.factoryId),id=v.factoryId;check(a?.actualOriginalRawStillPresent===true&&a.serial===v.originalBlock[7]&&same(a.q,v.originalBlock.slice(0,4))&&originals.get(id)?.d===v.district&&!oldMembers.has(id)&&!ded.has(id)&&v.candidate?.q&&v.mayActivate===false,'wrong old legacy correction identity');addUnique(ded,id,{d:v.district,q:v.candidate.q},'legacy dedicated');check(!legacySeen.has(id),'duplicate legacy correction');legacySeen.add(id);}
 check(legacySeen.size===31&&legacy.results.length===31&&audit.rows.length===31,'wrong 31 legacy source corrections');compareDedicated(ded,current.compressedReservations,7149,'factory V5');
 const contacts=new Map();for(const x of owner){const id=gk(x.d,x.q),g=groups.get(id);check(g&&same(g.members,groupMembers(x))&&x.mayActivate===false&&x.actualThreeDimensionalCollision===null,'wrong rail-contact original owner');addUnique(contacts,id,x,'rail contact');}
 check(contacts.size===77&&[...contacts.values()].reduce((n,x)=>n+x.members.length,0)===149,'wrong prior shared contact identity scope');
 const replaced=new Map(),pending=new Map();
 for(const x of rail.innerReplacements){const old=x.old,g=groups.get(gk(x.district,old.q)),key=gk(x.district,old.q);check(g&&contacts.get(key)?.inner&&same(g.members,groupMembers(old)),'wrong old inner rail group');
  if(x.newCandidate){check(same(g.members,groupMembers(x.newCandidate))&&x.newCandidate.mayActivate===false,'wrong replacement member identity');addUnique(replaced,key,{...g,q:x.newCandidate.q},'shared replacement');}
  else addUnique(pending,key,g,'shared pending');
 }
 for(const x of rail.outerOnlyPending){const key=gk(x.d,x.q),g=groups.get(key);check(g&&contacts.has(key)&&!contacts.get(key).inner&&same(g.members,groupMembers(x)),'wrong original outer-only group');addUnique(pending,key,g,'shared pending');}
 check(replaced.size===20&&pending.size===57&&[...contacts.keys()].every(k=>replaced.has(k)!==pending.has(k)),'shared repair partition mismatch');
 const now=[...groups].filter(([k])=>!contacts.has(k)).map(([,g])=>g).concat([...replaced.values()]),nowQ=new Set(now.map(g=>gk(g.d,g.q))),protectedQ=new Set([...groups.values(),...replaced.values()].map(g=>gk(g.d,g.q)));
 check(nowQ.size===1480&&protectedQ.size===1557&&equalSet(nowQ,qset(unpack(sr.currentPlanarCandidateReservations)))&&equalSet(protectedQ,qset(unpack(sr.compressedReservations)))&&equalSet(new Set(pending.keys()),new Set(sr.pendingQ.map(x=>gk(x.district,x.q)))),'shared V2 reservation partition differs');
 const final=new Map();for(const [id,v] of ded)addUnique(final,id,{d:v.d,state:'dedicated'},'current factory state');
 for(const g of now)for(const id of g.members)addUnique(final,id,{d:g.d,state:'sharedPlanar'},'current factory state');
 for(const g of pending.values())for(const id of g.members)addUnique(final,id,{d:g.d,state:'sharedRailPending'},'current factory state');
 for(const [id,v] of originals)if(!final.has(id))final.set(id,{d:v.d,state:'noCurrentCandidate'});
 check(final.size===originals.size&&[...final].every(([id,v])=>originals.get(id)?.d===v.d),'unmatched or duplicate original factory status');
 const nationwide=stateCounts(final.values());check(same(nationwide,{dedicated:7149,sharedPlanar:2467,sharedRailPending:125,noCurrentCandidate:4855}),'nationwide status count differs');
 const byDistrict=[],padIds=new Set(),historical={dedicated:0,shared:0,unresolved:0},historicalUnresolved=new Set(),partialRows=[];
 for(const d of r.summary.districts){const pd=projection.districts.find(x=>x.district===d.district);check(pd&&d.sourceDigest===pd.sourceDigest&&d.count===pd.original.length&&d.loading12m===d.partial.length&&d.loading8m===d.loading12m&&d.turn16m===0,'original parcel evidence changed');
  const rows=[];for(const v of d.partial){const s=final.get(v.factoryId),old=oldStatus.get(v.factoryId);check(s?.d===d.district&&old&&!padIds.has(v.factoryId),'wrong duplicate parcel identity');padIds.add(v.factoryId);historical[old]++;if(old==='unresolved')historicalUnresolved.add(k(d.district,v.factoryId));const row={id:v.factoryId,state:s.state};rows.push(row);partialRows.push(row);}
  if(rows.length)byDistrict.push({district:d.district,rows});
 }
 const historicalSource=new Set(Object.entries(r.historicalIntersection.byDistrict).flatMap(([d,a])=>a.map(v=>k(d,v.id))));
 check(r.summary.districts.length===296&&new Set(r.summary.districts.map(d=>d.district)).size===296&&r.historicalIntersection.all===14596&&padIds.size===1385&&same(historical,r.historicalIntersection.stats)&&equalSet(historicalUnresolved,historicalSource),'original partial geometry/historical status differs');
 const partial=stateCounts(partialRows);check(same(partial,{dedicated:1015,sharedPlanar:186,sharedRailPending:8,noCurrentCandidate:176}),'current parcel status differs');
 return {scope:'pinned candidate snapshot only; original parcel pad is not full turning or logistics approval',sourcePin,sourcePins:pins,identityProjectionSHA:projectionSHA,originalSourceTotal:14596,originalPartial12m:1385,originalPartial8m:1385,originalTurn16m:0,historicalPartialByStatus:historical,nationwide,partialByStatus:partial,noCurrentCandidateWithoutPartialPad:nationwide.noCurrentCandidate-partial.noCurrentCandidate,sourceStates:{factory:'V5 candidate #2484 a290615dd31131e6b8ec9d1ce0d867326671987c; pinned source snapshot, not necessarily merged or independently accepted',shared:'V2 #2472 83732d22e79d1e58468ac5016ad479ce39f3a28c source planar review only; pending remains separate'},byDistrict,...authority};
}
export function reviewPartialLoadingPinnedSnapshot({parentRoot,manifestBytes,partitionBytes,reports}){
 const projectionBytes=projectOriginalFactoryOwnerIndex({parentRoot,manifestBytes,partitionBytes});
 check(verifyActualLegacySource({parentRoot,auditBytes:reports.legacyAudit,continuationBytes:reports.legacyContinuation})===31,'actual legacy verification differs');
 return classifyPartialLoadingPinnedSnapshot({projectionBytes,reports});
}
