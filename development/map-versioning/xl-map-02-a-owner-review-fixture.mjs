// Opt-in shared test setup of original B/E read-only projections over
// explicit owner-supplied public aggregate C/D archives. Never feeds private
// housing records into A. Files are not checked into the candidate branch.
import fs from 'node:fs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createOwnerReviewSource} from './xl-map-02-a-owner-reviews.mjs';
export async function createActualOwnerReviewFixture({manifest,map,registry,fixture,authorize=()=>true}){
 const B=await import('./xl-map-02-b-transit-dependencies.mjs'),Br=await import('./xl-map-02-b-admin-road.mjs');
 const E=await import('./xl-map-02-e-planning-dashboard.mjs'),Es=await import('./xl-map-02-e-specialized-overlay.mjs');
 const {readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs');
 const {verifyCandidateCapacityExport}=await import('./xl-map-02-c-candidate-archive.mjs');
 const f=fixture,proofJson=fs.readFileSync(f.proof,'utf8'),proof=JSON.parse(proofJson),manifestJson=fs.readFileSync(f.dDir+'/manifest.json','utf8');
 const c=E.createResidentialDashboardSource({verifyCandidateCapacityExport});
 c.refresh(JSON.parse(fs.readFileSync(f.cExport,'utf8')),f.expectedC);
 const src=Es.createSpecializedObservationSource({manifestJson,manifestDigest:f.expectedD,
   summary:JSON.parse(fs.readFileSync(f.dDir+'/specialized-summary.json','utf8')),readArchive:q=>fs.readFileSync(f.dDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive});
 const r=Es.createSpecializedSpaceProjection({baseProofJson:proofJson,baseProofDigest:f.expectedBase,revision:proof.revision});
 const result=await r.refreshBound({source:src,expectedManifestDigest:f.expectedD});
 if(result.changed.length!==296||result.blocked.length)throw Error('Incomplete original aggregate fixture');
 const ePin={revision:proof.revision,mapManifestDigest:proof.mapManifestDigest,baseProofDigest:f.expectedBase,specializedManifestDigest:f.expectedD,residentialExportDigest:f.expectedC};
 if(ePin.mapManifestDigest!==manifest.manifestDigest)throw Error('Original aggregate fixture uses different map revision');
 const eHandler=E.createPlanningDashboardHandler({authorize:req=>authorize()&&req.headers.get('authorization')==='Bearer isolated-owner-fixture',
   readCurrentPin:()=>ePin,readDistrict:q=>r.readDistrict(q),readResidential:c.readResidential,readBoundDistrict:r.readBoundDistrict,readBoundResidential:c.readBoundResidential,verifyDistrictBinding:r.verifyBoundDistrict,verifyResidentialBinding:c.verifyBoundResidential});
 const mapReader=createMapManifestReader(manifest),index=mapReader.readMapManifest({world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),
   boundaries=JSON.parse(fs.readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url)));
 const transport=B.buildTransitDependencies(map,{boundaries,seams:manifest.seams,index,roadEvidence:Br.surveyAdministrativeRoads(map,manifest.seams)});
 const route=transport.lines.find(l=>l.physicalId==='T0149'&&l.districtIds.length);if(!route)throw Error('Original known route fixture absent');
 let eReads=0,bReads=0;
 const reviewSource=createOwnerReviewSource({getRegistry:()=>registry,readMapManifest:mapReader.readMapManifest,
   readTransport:()=>{bReads++;return transport},readCapacityPin:()=>ePin,
   readCapacity:({districtId,pin})=>{eReads++;return eHandler(new Request('http://127.0.0.1/candidate-planning-capacity?'+new URLSearchParams({districtId,...pin}),{headers:{authorization:'Bearer isolated-owner-fixture'}}))},verifyCapacityBinding:(e,{districtId,pin})=>{
    const a=r.readBoundDistrict(districtId,pin),b=c.readBoundResidential(districtId,pin);
    return !!a&&!!b&&JSON.stringify(a.sourceBinding)===JSON.stringify(e.sourceBindings?.baseAndSpecialized)&&
      JSON.stringify(b.sourceBinding)===JSON.stringify(e.sourceBindings?.residential)&&r.verifyBoundDistrict(a,{districtId,pin})&&c.verifyBoundResidential(b,{districtId,pin});
  },
  authorize});
 return {reviewSource,districtId:route.districtIds[0],stats:()=>({eReads,bReads,originalLines:transport.lines.length})};
}
