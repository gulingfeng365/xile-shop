// Public candidate exterior aggregate for F/A. Read verified private archive
// internally and project only public original building ID/door/rectangle,
// counts and review-only outer envelope. Never disclose room or owner data.
import {createHash} from 'node:crypto';
import {readDistrictCandidateArchive} from './xl-map-02-c-candidate-archive.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function readPublicResidentialCandidateEnvelopes(archive,publicDirectory,records,districtId,expectedDistrictDigest){
 const receipt=readDistrictCandidateArchive(archive,districtId,expectedDistrictDigest),data=receipt?.data;if(!data)return null;
 const source=records.filter(x=>x.district===districtId),byReview=new Map(source.map(x=>[x.review.door,x.review])),groups=new Map(data.buildings.map(x=>[x.door,x])),rows=[];
 if(byReview.size!==source.length||groups.size!==data.buildings.length)return null;
 for(const r of publicDirectory.rows.filter(x=>x.district===districtId)){
  const review=byReview.get(r.id),g=groups.get(r.id);if(!review||g&&(!eq(g.sourceRect,r.footprintRectWorld)||!eq(g.originalDoorPoint,r.sourceEntrance)))return null;
  rows.push({id:r.id,district:districtId,kind:r.kind,sourceRect:r.footprintRectWorld.slice(),sourceEntrance:r.sourceEntrance.slice(),sourceFacing:r.sourceFacing,sourceFloorCount:review.floors.length,
   candidateRect:g?.candidateRect?.slice()??null,candidateFloorCount:g?.floors?.length??0,observedConflictFloors:g?g.floors.filter(f=>f.observedGeometricConflict).length:null,
   candidateGeometryStatus:g?'review-only-candidate-envelope':'no-verified-candidate-envelope',actualAvailable:null,mayActivate:false});
 }
 if(rows.length!==byReview.size||groups.size!==rows.filter(r=>r.candidateRect).length)return null;
 rows.sort((a,b)=>a.id.localeCompare(b.id));const result={scope:'public-residential-candidate-envelope-summary-v1',district:districtId,sourcePins:archive.manifest.sourcePins,archiveDigest:archive.manifest.digest,districtDigest:expectedDistrictDigest,rows,actualAvailable:null,mayActivate:false};
 return {...result,projectionDigest:hash(result)};
}
