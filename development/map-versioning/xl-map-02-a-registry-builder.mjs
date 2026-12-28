// Shared public source registry assembly. Consumers inject original owner
// public projections and exact commits; this does not generate buildings,
// infer missing entities, read residential private addresses or grant rights.
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {adaptResidentialPublicDirectory,adaptNonresidentialSurvey,adaptPublicAccessInventory,adaptSurveyedTransferEndpoints,
 readSourceRoadCatalogue,readSourceTransitMarkers,adaptDevelopmentObjects} from './xl-map-02-a-registry-sources.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {districtSites} from '../../site/city2d-development.js';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export function buildNationalPublicRegistry({manifest,map,sourceCommits,residentialDirectory,nonresidentialSurvey,accessInventory,transferEndpoints,verifyOwnerSource}={}){
 if(!manifest||!map||typeof verifyOwnerSource!=='function'||!['B','C','D'].every(k=>sha(sourceCommits?.[k])))throw Error('Explicit original owner commits and public source verifier required');
 const sourceRevision=manifest.sourceRevision;
 for(const [owner,source] of [['C',residentialDirectory],['D',nonresidentialSurvey],['B',accessInventory],['B',transferEndpoints]]){
   if(verifyOwnerSource({owner,source,sourceCommit:sourceCommits[owner],sourceRevision})!==true)throw Error('Unverified original owner projection');
 }
 const pin={world:manifest.world,revision:sourceRevision,manifestDigest:manifest.manifestDigest};
 const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const development=adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceRevision,sourceCommit:sourceRevision});
 const transit=readSourceTransitMarkers(map,{sourceRevision});
 const catalogues=[
  adaptResidentialPublicDirectory(residentialDirectory,{sourceRevision,sourceCommit:sourceCommits.C}),
  adaptNonresidentialSurvey(nonresidentialSurvey,{sourceRevision,sourceCommit:sourceCommits.D}),
  adaptPublicAccessInventory(accessInventory,{sourceRevision,sourceCommit:sourceCommits.B}),
  adaptSurveyedTransferEndpoints(transferEndpoints,{sourceRevision,sourceCommit:sourceCommits.B}),
  readSourceRoadCatalogue(manifest),transit.catalogue,development
 ];
 return {registry:createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)}),catalogues,transitCoverage:transit.coverage,activationEligible:false};
}
