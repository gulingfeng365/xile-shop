// Cross-owner integration on exact A's existing registry builder and original
// public C/D/B sources. Explicit isolated checkout URLs; no live registry.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildPublicSpaceReview,renderPublicSpaceReviewHTML} from './xl-map-02-f-public-space.mjs';
import {bindFSceneRegistry} from './xl-map-02-f-scene-registry.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','B_MODULE','A_REGISTRY_API','A_REGISTRY_BUILDER','A_DELTA_FIXTURE','C_DIRECTORY','C_NATIONAL_SOURCE','D_SURVEY','B_ACCESS','B_TRANSFER'];
const [a,aBoundary,aObjects,b,api,builder,fixture,C,cn,D,B,Bt]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
import {capitals} from '../../site/city2d-cities.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
test('actual public registry, F selected district source dependencies and revoked pin',()=>{
 const review=buildPublicSpaceReview({a,b,aBoundary,aObjects});
 const {manifest,map}=fixture;
 const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
 const design=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
 const samples=D.enumerateSurveySampleTiles(design).samples;
 const directory=C.publicResidentialBuildingDirectory(map,cn.collectResidentialSurveyRecords(map,regions,samples).records);
 const survey=D.surveyNonresidential(map,design),access=B.districtAccessInventory(map);
 const endpoints=[];for(const s of federalAvenueBus.stops){const e=Bt.readTransferEndpoints(map,s.city,federalAvenueBus.key,s.name,capitals[s.city]?.name);if(e)endpoints.push(e);}
 const sourceCommits=Object.fromEntries(['B','C','D'].map(o=>[o,process.env['XL_MAP_'+o+'_COMMIT']]));
 const {registry}=builder.buildNationalPublicRegistry({manifest,map,sourceCommits,residentialDirectory:directory,nonresidentialSurvey:survey,accessInventory:access,transferEndpoints:endpoints,
   verifyOwnerSource:({owner,source,sourceCommit})=>sourceCommit===sourceCommits[owner]&&(owner==='C'?source===directory:owner==='D'?source===survey:source===access||source===endpoints)});
 let active=registry;const binding=bindFSceneRegistry(review,{registry,registryApi:api,getCurrentRegistry:()=>active});
 const coverage={building:0,'public-entrance':0,'development-site':0,unknown:0};
 for(const r of review.rows){
  const result=binding.read(r.districtId);assert.equal(result.districtId,r.districtId);
  assert.equal(result.activationEligible,false);assert.equal(result.formalRights,null);assert.equal(result.maintenanceOwner,null);
  for(const record of result.records){
   if(record.status==='source-record'){
    coverage[record.kind]++;const source=registry.readObject({...result.pin,id:record.id,kind:record.kind});
    assert.deepEqual(source.districtIds,[r.districtId]);assert.equal(source.recordDigest,record.recordDigest);
   }else{coverage.unknown++;assert.equal(record.recordDigest,null);}
  }
  assert.ok(result.dependency);assert.equal(api.validatePublicRegistryDependencies(registry,result.dependency).valid,true);
 }
 assert.ok(coverage.building>0);assert.ok(coverage['public-entrance']>0);assert.equal(coverage['development-site'],4);
 const plan=renderPublicSpaceReviewHTML(review,{sceneRegistry:binding});assert.ok(plan.includes(registry.pin().registryDigest));assert.equal((plan.match(/data-open-node=/g)||[]).length,11);assert.ok(plan.includes('@media print'));assert.ok(plan.includes('维护者'));
 active=null;assert.throws(()=>binding.read(review.rows[0].districtId),/stale scene registry pin/);
 console.log(JSON.stringify({sourceCommits,coverage,registryPin:registry.pin(),districts:review.rows.length,formalActivation:false}));
});
