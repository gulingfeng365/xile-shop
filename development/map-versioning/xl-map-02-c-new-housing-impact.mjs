// Separate new-housing scenario projection for E. Only independently
// reverified candidate placement reviews, never unplaced templates or old
// retrofit inventory, are included. No official housing availability/entry.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const auth={candidateOnly:true,formalWriteAuthorized:false,actualAvailable:null,actualOccupants:null,actualNewAddresses:null,actualOwnership:null};
const rectOverlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
function verified(p,r){if(!p?.proposalDigest||!r?.reviewDigest||r.proposalDigest!==p.proposalDigest||!['candidate-placement-reviewed-only','candidate-community-placement-reviewed-only'].includes(r.status)||!r.placement||r.mayActivate!==false||r.formalWriteAuthorized!==false)return false;const {proposalDigest,...v}=p,{reviewDigest,...w}=r;return hash(v)===proposalDigest&&hash(w)===reviewDigest;}
const modelKeys=['modelPopulation','modelHousingUnits','modelHousingResidentCapacity','modelEmploymentDistrictShortfall','modelPupilDemand','modelClinicDailyDemand'];
export async function createNewHousingImpactExport(regions,entries,{scenarioId,scenarioMode,sourcePins,verifyReview,readDistrictContext}={}){
 if(typeof scenarioId!=='string'||!scenarioId||!['isolated-synthetic-owner-approval','current-authoritative-candidate-review'].includes(scenarioMode)||!Array.isArray(entries)||typeof sourcePins?.mapRevision!=='string'||typeof verifyReview!=='function')throw Error('candidate scenario scope required');
 const districts=regions.filter(r=>r.tier==='district'),rows=new Map(districts.map(d=>[d.id,{districtId:d.id,cityId:d.cityId,stateId:d.stateId,reviewedCandidatePlacements:0,candidateBuildings:0,candidateNewUnitIds:0,candidateResidentialUnits:0,candidateBeds:0,candidateGrossM2:0,reviewEvidenceDigests:[],context:null,...auth}]));
 const sites=new Set(),objects=new Set(),rects=[];
 for(const {proposal:p,review:r} of entries){
  if(!verified(p,r)||p.sourcePin?.sourceRevision!==sourcePins.mapRevision||sites.has(p.sourceSiteId)||!rows.has(p.districtId)||await verifyReview({proposal:p,review:r,scenarioMode,sourcePins})!==true)throw Error('candidate scenario review missing, stale, duplicate or unverified');
  sites.add(p.sourceSiteId);const row=rows.get(p.districtId),q=r.placement;
  const community=r.status==='candidate-community-placement-reviewed-only',buildings=community?q.siteGeometry.buildings:[{candidateBuildingId:q.candidateBuildingId,candidateUnits:q.candidateUnits,footprintRect:q.candidateFootprintRect}],siteRect=community?q.siteGeometry.siteRect:q.approvedParcelRect;
  if(rects.some(x=>rectOverlap(x,siteRect)))throw Error('candidate scenario overlapping approved parcels');rects.push(siteRect);
  if(community){if(objects.has(q.candidateCommunityId))throw Error('candidate community repeated');objects.add(q.candidateCommunityId);}
  for(const b of buildings){if(objects.has(b.candidateBuildingId))throw Error('candidate building repeated');objects.add(b.candidateBuildingId);
   for(const u of b.candidateUnits){if(objects.has(u.candidateUnitId))throw Error('candidate unit repeated');objects.add(u.candidateUnitId);row.candidateNewUnitIds++;}
  }
  row.reviewedCandidatePlacements++;row.candidateBuildings+=buildings.length;
  row.candidateResidentialUnits+=p.candidateHouseholds??p.design.candidateHouseholds;row.candidateBeds+=p.candidateBedPlaces??p.design.candidateBedPlaces;row.candidateGrossM2+=p.candidateBuildingGrossM2??p.design.grossM2;row.reviewEvidenceDigests.push(r.reviewDigest);
 }
 const projected=[];
 for(const d of districts){const row=rows.get(d.id);
  if(typeof readDistrictContext==='function'){const x=await readDistrictContext(d.id);if(x?.base?.modelDigest===sourcePins.EModelDigest&&typeof x.base.digest==='string'&&x.formalActualCapacity===null){
   row.context={scope:'E-model-context-only',modelDigest:x.base.modelDigest,districtDigest:x.base.digest,metrics:Object.fromEntries(modelKeys.map(k=>[k,Number.isFinite(x.base.metrics?.[k])?x.base.metrics[k]:null])),actualCapacity:null};
  }}
  row.reviewEvidenceDigests.sort();const summaryDigest=hash(row);projected.push({districtId:d.id,summaryDigest,summary:row});
 }
 const data={scope:'new-residential-candidate-impact-export-v1',scenarioId,scenarioMode,sourcePins,reviewEvidenceScope:'separate-new-candidate-only',rows:projected,...auth};
 return {...data,exportDigest:hash(data)};
}
export function verifyNewHousingImpactExport(exported){
 if(!exported?.exportDigest||exported.scope!=='new-residential-candidate-impact-export-v1'||exported.actualAvailable!==null||exported.actualNewAddresses!==null||exported.formalWriteAuthorized!==false||!Array.isArray(exported.rows)||new Set(exported.rows.map(r=>r.districtId)).size!==exported.rows.length)return false;
 const {exportDigest,...v}=exported;return hash(v)===exportDigest&&exported.rows.every(r=>r.summary?.districtId===r.districtId&&hash(r.summary)===r.summaryDigest&&r.summary.actualAvailable===null&&r.summary.actualNewAddresses===null&&r.summary.formalWriteAuthorized===false);
}
