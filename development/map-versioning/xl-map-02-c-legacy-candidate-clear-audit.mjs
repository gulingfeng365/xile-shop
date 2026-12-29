// Historical compact-layout candidate readback only. Never reclassifies
// an existing lawful address, lease, occupancy, or area as unauthorized.
import {createHash} from 'node:crypto';
import {readDistrictCandidateArchive} from './xl-map-02-c-candidate-archive.mjs';
import {newHousingClearPlanningPolicy as policy} from './xl-map-02-c-new-housing-clear-qualification.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keys=['referenceFloors','referenceRooms','referenceBeds','qualifiedRooms','shortfallRooms','unknownRooms','qualifiedReferenceBeds','shortfallReferenceBeds','unknownReferenceBeds','allRoomsQualifiedFloors','shortfallOrUnknownFloors','historicalObservedConflictFloors','qualifiedRoomsOnObservedConflictFloors'];
const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
const auth={candidateOnly:true,actualUsableM2:null,actualAvailable:null,actualOccupants:null,actualRights:null,formalWriteAuthorized:false,mayActivate:false};
const poly=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
function rectangle(g){
 const r=g?.coordinates?.[0];if(g?.type!=='Polygon'||g.coordinates.length!==1||r?.length!==5||!r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!eq(r[0],r[4]))return null;
 const xs=r.map(p=>p[0]),ys=r.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 return w>0&&h>0&&poly([x,y,w,h]).coordinates[0].slice(0,4).every(c=>r.slice(0,4).some(p=>eq(c,p)))&&r.slice(1).every((p,i)=>(p[0]===r[i][0])!==(p[1]===r[i][1]))?[x,y,w,h]:null;
}
function within(r,s){return r[0]>=s[0]&&r[1]>=s[1]&&r[0]+r[2]<=s[0]+s[2]&&r[1]+r[3]<=s[1]+s[3];}
function overlaps(a,b){return a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];}
export function auditLegacyCompactCandidateFloor(f,measurePolygon){
 if(typeof measurePolygon!=='function'||!Array.isArray(f?.oldKeys)||!f.oldKeys.length||new Set(f.oldKeys).size!==f.oldKeys.length||f.sourceCandidateBedPlaces!==f.oldKeys.length||f.mayActivate!==false||f.actualAvailable!==null||typeof f.observedGeometricConflict!=='boolean')throw Error('exact compact candidate floor mapping required');
 const parts=f.worldGeometry?.parts,outer=rectangle(f.worldGeometry?.outline),rooms=Array.isArray(parts)?parts.filter(p=>p.kind==='private-studio'):[];
 if(!eq(rooms.map(r=>r.homeId),f.oldKeys))throw Error('old room polygon mapping changed');
 const partRects=parts.map(p=>rectangle(p.geometry)),valid=outer&&partRects.every((r,i)=>r&&within(r,outer)&&!partRects.slice(0,i).some(p=>overlaps(p,r)))&&Math.abs(partRects.reduce((n,r)=>n+r[2]*r[3],0)-outer[2]*outer[3])<1e-5;
 // Candidate partitions are original historical source polygons. As in
 // the new studio qualification, reserve 8 world units along each edge.
 // This conservative planning allowance is not a measured legal net area.
 const m=policy.wallReserveWorld,area=r=>measurePolygon(poly(r),{unitsPerMetre:24});
 const classified=rooms.map(r=>{
  const q=rectangle(r.geometry);let clear=null,envelope=null;
  if(valid&&q){envelope=area(q);if(q[2]>2*m&&q[3]>2*m)clear=area([q[0]+m,q[1]+m,q[2]-2*m,q[3]-2*m]);if(!Number.isFinite(clear)||clear<=0||!Number.isFinite(envelope)||clear>envelope)clear=null;}
  return {envelopeM2:envelope,clearReferenceM2:clear,status:clear===null?'unknown':clear+1e-8>=policy.singleHouseholdMinimumClearM2?'qualified':'shortfall'};
 });
 const out=zero();out.referenceFloors=1;out.referenceRooms=rooms.length;out.referenceBeds=f.sourceCandidateBedPlaces;
 for(const r of classified){out[r.status+'Rooms']++;out[r.status+'ReferenceBeds']++;}
 out.allRoomsQualifiedFloors=Number(out.qualifiedRooms===rooms.length);out.shortfallOrUnknownFloors=1-out.allRoomsQualifiedFloors;out.historicalObservedConflictFloors=Number(f.observedGeometricConflict);out.qualifiedRoomsOnObservedConflictFloors=f.observedGeometricConflict?out.qualifiedRooms:0;
 return {counts:out,referenceAreaEvidence:classified,...auth};
}
const validCounts=r=>keys.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.referenceRooms===r.qualifiedRooms+r.shortfallRooms+r.unknownRooms&&r.referenceBeds===r.qualifiedReferenceBeds+r.shortfallReferenceBeds+r.unknownReferenceBeds&&r.referenceRooms===r.referenceBeds&&r.qualifiedRooms===r.qualifiedReferenceBeds&&r.shortfallRooms===r.shortfallReferenceBeds&&r.unknownRooms===r.unknownReferenceBeds&&r.referenceFloors===r.allRoomsQualifiedFloors+r.shortfallOrUnknownFloors&&r.historicalObservedConflictFloors<=r.referenceFloors&&r.qualifiedRoomsOnObservedConflictFloors<=r.qualifiedRooms;
export function auditLegacyCompactCandidateArchive(archive,{measurePolygon,expectedArchiveDigest}={}){
 if(!expectedArchiveDigest||archive?.manifest?.digest!==expectedArchiveDigest||archive.manifest.districts?.length!==296||typeof measurePolygon!=='function')throw Error('exact national compact candidate archive required');
 const seen=new Set(),rows=[];
 for(const pin of archive.manifest.districts){
  const d=readDistrictCandidateArchive(archive,pin.district,pin.digest);if(!d||seen.has(pin.district))throw Error('district candidate archive mismatch');seen.add(pin.district);
  const counts=zero();for(const b of d.data.buildings)if(b.status==='consistent-envelope-and-core-reservation-only')for(const f of b.floors){const a=auditLegacyCompactCandidateFloor(f,measurePolygon);for(const k of keys)counts[k]+=a.counts[k];}
  if(!validCounts(counts)||counts.referenceFloors!==d.data.reviewOnlyCandidateFloors||counts.referenceRooms!==d.data.candidateOldAddressCount||counts.referenceBeds!==d.data.candidateBedPlaces||counts.historicalObservedConflictFloors!==d.data.conflictFloors)throw Error('district aggregate mismatch');
  const value={districtId:pin.district,sourceDistrictDigest:pin.digest,counts};rows.push({...value,rowDigest:hash(value)});
 }
 const totals=zero();for(const r of rows)for(const k of keys)totals[k]+=r.counts[k];
 const body={scope:'historical-compact-candidate-clear-area-audit-v1',archiveDigest:expectedArchiveDigest,sourcePins:structuredClone(archive.manifest.sourcePins),planningPolicy:policy,rows,totals,...auth};
 return {...body,summaryDigest:hash(body)};
}
export function verifyLegacyCompactCandidateClearAudit(summary,expectedDigest,expectedArchiveDigest){
 if(summary?.summaryDigest!==expectedDigest||!/^[0-9a-f]{64}$/.test(expectedDigest??'')||summary.archiveDigest!==expectedArchiveDigest||summary.scope!=='historical-compact-candidate-clear-area-audit-v1'||!eq(summary.planningPolicy,policy)||summary.rows?.length!==296||Object.keys(auth).some(k=>summary[k]!==auth[k]))return false;
 const {summaryDigest,...body}=summary;if(hash(body)!==summaryDigest||!eq(Object.keys(body),['scope','archiveDigest','sourcePins','planningPolicy','rows','totals',...Object.keys(auth)]))return false;
 const totals=zero(),seen=new Set();for(const r of summary.rows){if(!r||!eq(Object.keys(r),['districtId','sourceDistrictDigest','counts','rowDigest'])||typeof r.districtId!=='string'||seen.has(r.districtId)||!/^[0-9a-f]{64}$/.test(r.sourceDistrictDigest??'')||!validCounts(r.counts)||!eq(Object.keys(r.counts),keys))return false;seen.add(r.districtId);const {rowDigest,...v}=r;if(hash(v)!==rowDigest)return false;for(const k of keys)totals[k]+=r.counts[k];}
 return eq(totals,summary.totals);
}
