// Read-only review dependencies; never allocate land, shift a door, or approve
// a build. Empty appearance cannot stand in for rights, transport or flood proof.
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {originY,width} from '../../site/city2d-region.js';
import {metre} from '../../site/city2d-grid.js';
import {assessProgramme} from './xl-map-02-d-programme.mjs';
const adjacent=[[0,0],[-1,0],[1,0],[0,-1],[0,1]];
const finitePositive=n=>Number.isFinite(n)&&n>0;
const classify=lot=>{
 if(lot.site)return 'registered-project-or-construction';
 if(lot.use)return 'existing-use-preserve';
 if(lot.terrain==='waterfront'||lot.terrain==='wetland')return 'water-or-wetland-excluded';
 if(!finitePositive(lot.w)||!finitePositive(lot.footprint))return 'geometry-unknown';
 return 'visually-unbuilt-rights-and-access-unknown';
};
export function createExpansionReview(map,survey){
 if(survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts.length!==296)throw Error('wrong-survey-scope');
 const cache=new Map();
 function readTile(i,j){
  const key=i+','+j;
  if(cache.has(key))return cache.get(key);
  const tile=map.at(i*width+300,originY(j)+200);
  const lots=(tile?.lots??[]).filter(l=>typeof l.plotId==='string').map(l=>({
   id:l.plotId,districtId:districtAtKm(project(tile.x+l.u,tile.y+l.v-(l.footprint??0)/2)),
   tileKey:tile.key,class:tile.lake||tile.water||tile.network?.tunnel||tile.network?.closed?'scene-constraint-review':classify(l),
   footprintM2:finitePositive(l.w)&&finitePositive(l.footprint)?l.w*l.footprint/metre**2:null,
   rightsVerified:false,constructionEligible:false
  }));
  cache.set(key,lots);return lots;
 }
 return survey.districts.map(d=>{
  const reviews=[];
  for(const building of d.buildings){
   const p=assessProgramme(building);
   if(!p?.candidateGroundEnvelopeInsufficient)continue;
   const parcels=new Map();
   for(const [dx,dy] of adjacent)for(const l of readTile(building.i+dx,building.j+dy)){
    if(l.id===building.id)continue;
    if(!parcels.has(l.id))parcels.set(l.id,l);
   }
   const all=[...parcels.values()];
   const target=readTile(building.i,building.j).find(l=>l.id===building.id);
   if(!target||target.districtId!==d.district)throw Error('original target changed: '+building.id);
   const dependencyDistrictIds=[...new Set([d.district,...all.map(l=>l.districtId).filter(Boolean)])].sort();
   const visibleUnbuilt=all.filter(l=>l.class==='visually-unbuilt-rights-and-access-unknown');
   const nearbyVisuallyUnbuiltTemplateFootprintM2=visibleUnbuilt.reduce((n,l)=>n+l.footprintM2,0);
   reviews.push({id:building.id,originalDoorId:building.doorMapped?building.id:null,
    districtId:d.district,sourceTileKey:building.tileKey,programme:p.programme,
    requiredAdditionalEnvelopeM2:p.scenarioFootprintShortfallM2,
    nearbyVisuallyUnbuiltTemplateFootprintM2,nearbyUnbuiltShortfallComparison:nearbyVisuallyUnbuiltTemplateFootprintM2<p.scenarioFootprintShortfallM2,
    inspectedParcelCount:all.length,dependencyDistrictIds,nearbyUnbuilt:visibleUnbuilt,
    existingUseCount:all.filter(l=>l.class==='existing-use-preserve').length,
    status:'review-only-unverified-rights-and-physical-continuity',
    requiredEvidence:['original-map-version-and-shard-proof','legal-rights-and-occupancy','contiguous-developable-geometry','traffic-and-door-access','floor-and-functional-capacity'],
    constructionCandidate:null,actualOperatingCapacity:null});
  }
  return {districtId:d.district,cityId:d.city,reviews,reviewCount:reviews.length,
    constructionEligibleCount:0,crossDistrictReviewCount:reviews.filter(r=>r.dependencyDistrictIds.length>1).length,
    nearbyUnbuiltShortfallCount:reviews.filter(r=>r.nearbyUnbuiltShortfallComparison).length};
 });
}
