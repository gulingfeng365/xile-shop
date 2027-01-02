// Cross-owner integration on exact A's existing registry builder and original
// public C/D/B sources. Explicit isolated checkout URLs; no live registry.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildPublicSpaceReview,renderPublicSpaceReviewHTML} from './xl-map-02-f-public-space.mjs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
import {bindFSceneRegistry} from './xl-map-02-f-scene-registry.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','B_MODULE','A_REGISTRY_API','A_REGISTRY_BUILDER','A_DELTA_FIXTURE','C_DIRECTORY','C_NATIONAL_SOURCE','D_SURVEY','B_ACCESS','B_TRANSFER'];
const [a,aBoundary,aObjects,b,api,builder,fixture,C,cn,D,B,Bt]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
import {capitals} from '../../site/city2d-cities.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
test('actual public registry, F selected district source dependencies and revoked pin',async()=>{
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
  for(const c of r.candidates)for(const alt of c.primaryClosure.alternatives){
   const record=result.records.find(x=>x.id===alt.serviceDoor.id&&x.kind==='public-entrance');
   assert.ok(record);if(record.status!=='source-record')assert.equal(record.recordDigest,null);
  }
  assert.ok(result.dependency);assert.equal(api.validatePublicRegistryDependencies(registry,result.dependency).valid,true);
 }
 assert.ok(coverage.building>0);assert.ok(coverage['public-entrance']>0);assert.equal(coverage['development-site'],4);
 const plan=renderPublicSpaceReviewHTML(review,{sceneRegistry:binding});assert.ok(plan.includes(registry.pin().registryDigest));assert.equal((plan.match(/data-open-node=/g)||[]).length,11);assert.ok(plan.includes('@media print'));assert.ok(plan.includes('维护者'));
 // Actual F selected-district HTTP uses the original A registry fence, including conditional reads.
 const delta=await import(process.env.XL_MAP_A_DELTA_MODULE),aEditor=await import(process.env.XL_MAP_A_EDITOR_MODULE);
 const auth={authorization:'Bearer local-registry-read-fixture'};
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,registry,registryApi:api,getCurrentRegistry:()=>active,
  authorize:(req)=>req.headers.get('authorization')===auth.authorization});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const state=await (await fetch(origin+'/f-draft/state',{headers:auth})).json(),d=state.districts[0];
  const url=origin+'/f-draft/geometry?'+new URLSearchParams({districtId:d.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:d.layerDigest});
  const res=await fetch(url,{headers:auth});assert.equal(res.status,200);
  const etag=res.headers.get('etag'),geometry=await res.json();assert.deepEqual(geometry.publicScene.registryEvidence,binding.read(d.districtId));
  assert.equal((await fetch(url,{headers:{...auth,'if-none-match':etag}})).status,304);
  active=null;assert.throws(()=>binding.read(review.rows[0].districtId),/stale scene registry pin/);
  const stale=await fetch(url,{headers:{...auth,'if-none-match':etag}});assert.equal(stale.status,409);assert.equal(stale.headers.get('etag'),null);
 }finally{await new Promise(r=>server.close(r));}
 console.log(JSON.stringify({sourceCommits,coverage,registryPin:registry.pin(),districts:review.rows.length,formalActivation:false}));
});
