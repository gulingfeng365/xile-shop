// Candidate planning accounting only. No current code/engineering standard,
// approved construction, operational parking, green space or legal housing.
import {createHash} from 'node:crypto';
import {metre} from '../../site/city2d-grid.js';
import {createNewHousingImpactExport} from './xl-map-02-c-new-housing-impact.mjs';
import {communityPlanningAssumptions} from './xl-map-02-c-new-community.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),area=r=>r[2]*r[3]/(metre*metre),ratio=(a,b)=>Number.isFinite(b)&&b>0?a/b:null;
const auth={candidateOnly:true,formalWriteAuthorized:false,mayActivate:false,actualLandM2:null,actualGrossM2:null,actualParkingSpaces:null,actualGreenM2:null,actualFireEgressVerified:null,actualAvailable:null};
export function measureCandidateCommunityPlanning(proposal,review=null){
 if(!proposal?.proposalDigest)return null;const {proposalDigest,...p}=proposal;if(hash(p)!==proposalDigest)return null;
 // Unplaced template gross floor area/households/beds are design values;
 // site area, density, FAR, greenery and parking cannot be inferred.
 const base={scope:'candidate-community-planning-metrics-v1',proposalDigest,status:'unplaced-design-only',candidateGrossM2:proposal.candidateBuildingGrossM2,designFootprintSumM2:proposal.buildings.reduce((n,b)=>n+area(b.design.footprint),0),candidateHouseholds:proposal.candidateHouseholds,candidateBeds:proposal.candidateBedPlaces,candidateSiteM2:null,candidateFootprintM2:null,candidateFAR:null,candidateBuildingDensity:null,candidateGreenM2:null,candidateGreenRatio:null,candidateYardM2:null,candidatePublicWalkM2:null,candidateEmergencyLaneM2:null,candidateParkingM2:null,candidateParkingSpaces:null,candidateParkingSpaceM2:null,candidateParkingAisleM2:null,candidateParkingUnallocatedM2:null,parcels:null,assumptions:communityPlanningAssumptions,...auth};
 if(!review)return {...base,metricsDigest:hash(base)};
 const {reviewDigest,...v}=review;
 if(review.status!=='candidate-community-placement-reviewed-only'||review.proposalDigest!==proposalDigest||!review.placement||hash(v)!==reviewDigest||review.formalWriteAuthorized!==false)return null;
 const q=review.placement,g=q.siteGeometry;
 if(!g||!Number.isFinite(q.siteM2)||q.siteM2<=0||hash(g)!==q.geometryDigest)return null;
 const total=kind=>g.commonAreas.filter(a=>a.kind===kind).reduce((n,a)=>n+area(a.rect),0),parking=g.commonAreas.filter(a=>a.kind==='parking');
 const green=total('green'),parkM2=total('parking'),spaces=parking.flatMap(a=>a.spaces??[]),spaceM2=spaces.reduce((n,s)=>n+area(s.rect),0),aisleM2=parking.reduce((n,a)=>n+area(a.aisleRect),0);
 const parcels=g.buildings.map(b=>({slot:b.slot,candidateParcelM2:b.parcelAreaM2,candidateFootprintM2:b.footprintM2,candidateGrossM2:b.candidateGrossM2,candidateFAR:ratio(b.candidateGrossM2,b.parcelAreaM2),candidateBuildingDensity:ratio(b.footprintM2,b.parcelAreaM2),candidateYardM2:b.yardCandidateM2,candidateUnallocatedM2:b.unallocatedParcelM2,candidateHouseholds:b.candidateHouseholds,candidateBeds:b.candidateBedPlaces,actualAvailable:null}));
 if(Math.abs(q.siteM2-q.footprintM2-q.yardCandidateM2-q.commonM2-q.unallocatedParcelM2)>1e-6||parkM2+1e-6<spaceM2+aisleM2||Math.abs(parcels.reduce((n,p)=>n+p.candidateGrossM2,0)-proposal.candidateBuildingGrossM2)>1e-6)return null;
 const value={...base,status:'reviewed-candidate-planning-only',reviewDigest,candidateSiteM2:q.siteM2,candidateFootprintM2:q.footprintM2,candidateFAR:ratio(proposal.candidateBuildingGrossM2,q.siteM2),candidateBuildingDensity:ratio(q.footprintM2,q.siteM2),candidateGreenM2:green,candidateGreenRatio:ratio(green,q.siteM2),candidateYardM2:q.yardCandidateM2,candidatePublicWalkM2:total('public-walk'),candidateEmergencyLaneM2:total('emergency-lane'),candidateParkingM2:parkM2,candidateParkingSpaces:spaces.length,candidateParkingSpaceM2:spaceM2,candidateParkingAisleM2:aisleM2,candidateParkingUnallocatedM2:parkM2-spaceM2-aisleM2,candidateCourtyardM2:total('courtyard'),candidateUnallocatedCommonM2:total('unallocated'),candidateUnallocatedParcelM2:q.unallocatedParcelM2,candidateCommonM2:q.commonM2,parcels,...auth};
 return {...value,metricsDigest:hash(value)};
}
export function verifyCandidateCommunityPlanning(metrics){
 if(!metrics?.metricsDigest||metrics.actualLandM2!==null||metrics.actualParkingSpaces!==null||metrics.actualGreenM2!==null||metrics.actualAvailable!==null||metrics.formalWriteAuthorized!==false)return false;
 const {metricsDigest,...v}=metrics;return hash(v)===metricsDigest;
}

// Supplemental E scenario layer; do not add to existing old-housing export.
// Reuse the candidate placement verifier/dedup checks before aggregating.
export async function createCommunityPlanningScenarioExport(regions,entries,options){
 if(entries.some(x=>x.review?.status!=='candidate-community-placement-reviewed-only'))throw Error('community-reviewed scenario input required');
 const impact=await createNewHousingImpactExport(regions,entries,options),metricsByDistrict=new Map;
 for(const {proposal,review} of entries){const m=measureCandidateCommunityPlanning(proposal,review);if(!m||!verifyCandidateCommunityPlanning(m))throw Error('candidate community planning metrics unverified');const rows=metricsByDistrict.get(proposal.districtId)??[];rows.push(m);metricsByDistrict.set(proposal.districtId,rows);}
 const rows=impact.rows.map(r=>{const m=metricsByDistrict.get(r.districtId)??[],sum=k=>m.length?m.reduce((n,x)=>n+x[k],0):null,site=sum('candidateSiteM2'),gross=sum('candidateGrossM2'),foot=sum('candidateFootprintM2'),green=sum('candidateGreenM2');
  const summary={districtId:r.districtId,reviewedCandidateCommunities:m.length,candidateSiteM2:site,candidateGrossM2:gross,candidateFootprintM2:foot,candidateFAR:ratio(gross,site),candidateBuildingDensity:ratio(foot,site),candidateGreenM2:green,candidateGreenRatio:ratio(green,site),candidateParkingSpaces:sum('candidateParkingSpaces'),candidatePublicWalkM2:sum('candidatePublicWalkM2'),candidateEmergencyLaneM2:sum('candidateEmergencyLaneM2'),candidateYardM2:sum('candidateYardM2'),candidateMetricDigests:m.map(x=>x.metricsDigest).sort(),actualAvailable:null,actualLandM2:null,actualParkingSpaces:null,actualGreenM2:null,formalWriteAuthorized:false};
  return {districtId:r.districtId,summary,summaryDigest:hash(summary)};
 });
 const data={scope:'new-candidate-community-planning-scenario-v1',scenarioId:impact.scenarioId,scenarioMode:impact.scenarioMode,sourcePins:impact.sourcePins,baseImpactDigest:impact.exportDigest,assumptions:communityPlanningAssumptions,rows,...auth};return {...data,exportDigest:hash(data)};
}
export function verifyCommunityPlanningScenarioExport(value){
 if(value?.scope!=='new-candidate-community-planning-scenario-v1'||value.actualAvailable!==null||value.formalWriteAuthorized!==false||!Array.isArray(value.rows)||new Set(value.rows.map(r=>r.districtId)).size!==value.rows.length)return false;
 const {exportDigest,...rest}=value;return hash(rest)===exportDigest&&value.rows.every(r=>r.summary.districtId===r.districtId&&hash(r.summary)===r.summaryDigest&&r.summary.actualAvailable===null&&r.summary.actualLandM2===null&&r.summary.actualParkingSpaces===null);
}
