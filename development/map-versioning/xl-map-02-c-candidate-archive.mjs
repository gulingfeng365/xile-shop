// Per-district source-only candidate archive, not a registry or build queue.
// A common rectangle and vertical-core reservation across candidate floors
// is necessary but cannot certify a structural stair, fire or ownership.
import {createHash} from 'node:crypto';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const order=(a,b)=>a<b?-1:a>b?1:0;
const rectOf=g=>{const r=g?.coordinates?.[0];if(g?.type!=='Polygon'||g.coordinates.length!==1||r?.length!==5||!r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!equal(r[0],r[4]))return null;
 const xs=r.map(p=>p[0]),ys=r.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const corners=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 return w>0&&h>0&&corners.every(c=>r.slice(0,4).some(p=>equal(c,p)))&&r.slice(1).every((p,i)=>(p[0]===r[i][0])!==(p[1]===r[i][1]))?[x,y,w,h]:null;};
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const join=(a,b)=>{const x=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),y=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);return x>=32&&(a[1]+a[3]===b[1]||b[1]+b[3]===a[1])||y>=32&&(a[0]+a[2]===b[0]||b[0]+b[2]===a[0])};
const sameKeys=(a,b)=>a.length===b.length&&a.every((k,i)=>k===b[i]);
function floorOption(review,floor,a){
 const p=a?.placement,v=a?.plan,source=review.floors.find(f=>f.floor===floor);
 if(!source||!p||!v?.mappingComplete||!v.commonHallConnected||!v.bankSourceValidated||!v.core||!p.floorWorld||
    p.door!==review.door||p.floor!==floor||!sameKeys(v.representedRoomKeys,source.legacyRoomKeys)||!sameKeys(p.oldKeys,source.legacyRoomKeys)||p.mayActivate!==false||v.mayActivate!==false)return null;
 const wall=rectOf(p.floorWorld.outline),corePart=p.floorWorld.parts.find(s=>s.kind==='candidate-vertical-core'),hallPart=p.floorWorld.parts.find(s=>s.kind==='hall'),core=rectOf(corePart?.geometry),hall=rectOf(hallPart?.geometry);
 if(!wall||!core||!hall||!inside(core,wall)||!join(core,hall))return null;
 // Every supplied polygon partitions the floor once. The hall, doors and
 // core reserve cannot overlap private areas; overlays/furniture aren't
 // counted twice. No claim of fire or actual stair from this partition.
 const rectangles=p.floorWorld.parts.map(s=>rectOf(s.geometry));
 if(rectangles.some((r,i)=>!r||!inside(r,wall)||rectangles.slice(0,i).some(q=>overlap(q,r))))return null;
 if(Math.abs(rectangles.reduce((n,r)=>n+r[2]*r[3],0)-wall[2]*wall[3])>1e-5)return null;
 const keyList=p.floorWorld.parts.filter(s=>s.kind==='private-studio').map(s=>s.homeId);
 if(!sameKeys(keyList,source.legacyRoomKeys))return null;
 const key=hash([p.originalDoorId,p.originalDoorPoint,p.facing,p.candidateRect,p.floorWorld.outline,corePart.geometry,v.verticalAccess.sourceKind,v.strategy,v.rotate]);
 return {key,plan:v,placement:p,coreWorld:corePart.geometry,hallWorld:hallPart.geometry};
}
export function groupCompactBuildingCandidates(review,comparisons){
 if(!review||!Array.isArray(comparisons))throw Error('invalid building candidate group');
 const floorMaps=new Map(),seen=new Set();
 for(const c of comparisons){
  if(!c||c.door!==review.door||seen.has(c.floor))throw Error('duplicate or mismatched candidate floor');
  seen.add(c.floor);const options=new Map();
  for(const a of c.alternatives??[]){const q=floorOption(review,c.floor,a);if(q){if(options.has(q.key))throw Error('duplicate candidate variant');options.set(q.key,q);}}
  floorMaps.set(c.floor,options);
 }
 const unresolved=review.floors.filter(f=>!floorMaps.has(f.floor)).map(f=>f.floor);
 const base={door:review.door,originalLegacyRoomKeys:review.legacyRoomKeys.slice(),sourceDwellingFloors:review.floors.map(f=>f.floor),unreviewedDwellingFloors:unresolved,
  wholeBuildingCoverage:false,actualLandRights:null,actualAvailable:null,structuralVerified:false,fireEgressVerified:false,verticalRouteVerified:false,mayActivate:false};
 if(!floorMaps.size)return {...base,status:'no-candidate-floor',floors:[]};
 const ordered=[...floorMaps].sort((a,b)=>a[0]-b[0]),common=[...ordered[0][1].keys()].filter(k=>ordered.every(([,m])=>m.has(k)));
 if(!common.length)return {...base,status:'no-common-envelope-or-core',floors:[]};
 function score(key){
  const options=ordered.map(([,m])=>m.get(key)),p=options[0].placement;
  return [options.filter(a=>a.placement.geometryConflicts).length,options.reduce((n,a)=>n+a.placement.roadSamples,0),p.candidateRect[2]*p.candidateRect[3]];
 }
 common.sort((a,b)=>{const x=score(a),y=score(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return order(a,b);});
 const chosen=common[0],first=ordered[0][1].get(chosen),p0=first.placement,allRooms=new Set();
 const floors=ordered.map(([floor,m])=>{
  const {placement:p,plan:v,coreWorld,hallWorld}=m.get(chosen);
  for(const id of p.oldKeys){if(allRooms.has(id))throw Error('duplicate old room between candidate floors');allRooms.add(id);}
  return {floor,oldKeys:p.oldKeys,candidateFloorDigest:p.candidateFloorDigest,worldGeometry:p.floorWorld,coreWorld,hallWorld,
   commonHallConnected:v.commonHallConnected,coreNonOverlapVerified:true,sourceCandidateBedPlaces:v.mappedSleepingPlaces,
   geometryStatus:p.geometryStatus,observedGeometricConflict:p.geometryConflicts,withinOriginalTileEnvelope:p.withinOriginalTileEnvelope,
   administrativeBoundary:p.administrativeBoundary,originalRoadEdge:p.originalRoadEdge,originalDoorAccessVerified:p.originalDoorAccessVerified,
   ownerReviewStatus:p.geometryConflicts?'blocked-observed-original-map-conflict':'blocked-owner-rights-and-complete-road-frame-required',
   actualAvailable:null,mayActivate:false};
 });
 return {...base,status:'consistent-envelope-and-core-reservation-only',commonVariantDigest:chosen,commonOrientation:first.plan.rotate?'rotated':'unrotated',strategy:first.plan.strategy,
  sourceRect:p0.sourceRect,candidateRect:p0.candidateRect,facing:p0.facing,originalDoorId:p0.originalDoorId,originalDoorPoint:p0.originalDoorPoint,commonCoreWorld:first.coreWorld,
  candidateBedPlaces:floors.reduce((n,f)=>n+f.sourceCandidateBedPlaces,0),candidateOldAddressCount:allRooms.size,
  allDwellingFloorsCandidate:unresolved.length===0,floors};
}
export function createResidentialCandidateArchive(map,regions,records,{sourcePins,...options}={}){
 if(!sourcePins||typeof sourcePins.mapRevision!=='string'||!sourcePins.mapRevision||!Array.isArray(records))throw Error('source revision pin required');
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,city:r.cityId,state:r.stateId,sourceBuildings:0,reviewOnlyCandidateFloors:0,candidateOldAddressCount:0,candidateBedPlaces:0,
  conflictFloors:0,zeroObservedConflictFloors:0,consistentBuildings:0,inconsistentBuildings:0,actualAvailable:null,buildings:[]}]));
 const seen=new Set();
 for(const {district,review} of records){
  if(seen.has(review.door))throw Error('duplicate source building');seen.add(review.door);
  const row=districts.get(district);if(!row)throw Error('unmatched source district');row.sourceBuildings++;
  const comparisons=[];
  for(const f of planResidentialRetrofit(review,options).floors){if(f.status!=='area-budget-fits-needs-layout-and-access')continue;const c=compareDoubleBankPlacement(map,review,f.floor,options);if(c)comparisons.push(c);}
  if(!comparisons.length)continue;
  const g=groupCompactBuildingCandidates(review,comparisons);row.buildings.push(g);
  if(g.status!=='consistent-envelope-and-core-reservation-only'){row.inconsistentBuildings++;continue;}
  row.consistentBuildings++;row.reviewOnlyCandidateFloors+=g.floors.length;row.candidateBedPlaces+=g.candidateBedPlaces;row.candidateOldAddressCount+=g.candidateOldAddressCount;
  row.conflictFloors+=g.floors.filter(f=>f.observedGeometricConflict).length;row.zeroObservedConflictFloors+=g.floors.filter(f=>!f.observedGeometricConflict).length;
 }
 const list=[...districts.values()].sort((a,b)=>order(a.district,b.district)).map(d=>{
  d.buildings.sort((a,b)=>order(a.door,b.door));return {district:d.district,digest:hash(d),data:d};
 });
 const manifest={schema:'xl-map-02-c-candidate-archive-v1',sourcePins:{...sourcePins},districts:list.map(d=>({district:d.district,digest:d.digest})),actualAvailable:null,constructionEligible:false,mayActivate:false};
 return {manifest:{...manifest,digest:hash(manifest)},districts:list};
}
function checkedDistrictEntry(archive,districtId,expectedDigest){
 const entry=archive?.districts?.find(d=>d.district===districtId),pin=archive?.manifest?.districts?.find(d=>d.district===districtId);
 if(!entry||!pin||entry.digest!==expectedDigest||pin.digest!==expectedDigest||hash(entry.data)!==entry.digest)return null;
 const {digest,...core}=archive.manifest;if(hash(core)!==digest)return null;
 return entry;
}
export function readDistrictCandidateArchive(archive,districtId,expectedDigest){
 const entry=checkedDistrictEntry(archive,districtId,expectedDigest);if(!entry)return null;
 return {schema:archive.manifest.schema,sourcePins:{...archive.manifest.sourcePins},districtId,digest:entry.digest,data:structuredClone(entry.data),actualAvailable:null,mayActivate:false};
}
// Validate the complete pinned scope but clone only the requested building,
// not every private candidate room in the district archive.
export function readBuildingCandidateArchive(archive,districtId,expectedDigest,door){
 const entry=checkedDistrictEntry(archive,districtId,expectedDigest),building=entry?.data.buildings.find(b=>b.door===door);
 return building?{districtId,digest:entry.digest,archiveDigest:archive.manifest.digest,sourceRevision:archive.manifest.sourcePins.mapRevision,group:structuredClone(building),mayActivate:false}:null;
}
// E consumes only immutable summary rows. It never treats candidate bed
// quantities, old room numbers or zero-observed-conflict as actual supply.
export function candidateCapacityRows(archive){
 const fields=['district','city','state','reviewOnlyCandidateFloors','candidateOldAddressCount','candidateBedPlaces','conflictFloors','zeroObservedConflictFloors','consistentBuildings','inconsistentBuildings','actualAvailable'];
 return archive.districts.map(({data})=>Object.fromEntries(fields.map(k=>[k,data[k]])));
}

// A cross-team read handoff contains the pinned manifest plus only the
// verified per-district candidate summary, never private room keys or
// full geometry. The summary digest is a projection-integrity check, not
// an owner signature proving the underlying district is official.
export function createCandidateCapacityExport(archive){
 const rows=[];
 for(const districtPin of archive.manifest.districts){
  const entry=readDistrictCandidateArchive(archive,districtPin.district,districtPin.digest);
  if(!entry)throw Error('candidate district digest mismatch: '+districtPin.district);
  const [summary]=candidateCapacityRows({districts:[{data:entry.data}]});
  const own={district:districtPin.district,districtDigest:districtPin.digest,summary};
  rows.push({...own,summaryDigest:hash(own)});
 }
 const body={schema:'xl-map-02-c-capacity-export-v1',scope:'candidate-only-source-digest-verified-readback',archiveManifest:structuredClone(archive.manifest),rows,actualAvailable:null,mayActivate:false};
 return {...body,exportDigest:hash(body)};
}
export function verifyCandidateCapacityExport(exported){
 if(exported?.schema!=='xl-map-02-c-capacity-export-v1'||exported.scope!=='candidate-only-source-digest-verified-readback'||exported.actualAvailable!==null||exported.mayActivate!==false||!Array.isArray(exported.rows))return false;
 const {exportDigest,...core}=exported;if(hash(core)!==exportDigest)return false;
 const manifest=exported.archiveManifest;if(!manifest||!Array.isArray(manifest.districts)||manifest.districts.length!==296||exported.rows.length!==manifest.districts.length)return false;
 const {digest,...pins}=manifest;if(hash(pins)!==digest)return false;
 const seen=new Set(),allowed=['district','city','state','reviewOnlyCandidateFloors','candidateOldAddressCount','candidateBedPlaces','conflictFloors','zeroObservedConflictFloors','consistentBuildings','inconsistentBuildings','actualAvailable'];
 for(let i=0;i<exported.rows.length;i++){
  const x=exported.rows[i],p=manifest.districts[i];if(!x||!p||x.district!==p.district||x.districtDigest!==p.digest||seen.has(x.district)||x.summary?.district!==x.district||x.summary.actualAvailable!==null||Object.keys(x.summary).sort().join('|')!==allowed.slice().sort().join('|'))return false;
  seen.add(x.district);const {summaryDigest,...parts}=x;if(hash(parts)!==summaryDigest)return false;
  const row=x.summary,counts=allowed.slice(3,-1);
  if(counts.some(k=>!Number.isSafeInteger(row[k])||row[k]<0)||row.reviewOnlyCandidateFloors!==row.conflictFloors+row.zeroObservedConflictFloors)return false;
 }
 return true;
}
