import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyRoadShadowCandidates} from './xl-map-02-b-road-shadow.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {createCrossDistrictGraph} from './xl-map-02-b-cross-graph.mjs';
import {buildTransitDependencies,compareTransitDependencies} from './xl-map-02-b-transit-dependencies.mjs';
import {createRoadEditorBridge} from './xl-map-02-b-editor-bridge.mjs';
test('editor bridge fails closed without exact candidate digest and current source callback',()=>{
 assert.throws(()=>createRoadEditorBridge({},{}),/required/);
});
const supplied=process.env.XL_MAP_A_SEAM_MODULE?pathToFileURL(process.env.XL_MAP_A_SEAM_MODULE):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
test('actual B pin-gated preview through A editor plan/validate/stage/read/withdraw preserves physical topology and invalidates local review only',{skip:!existsSync(new URL('./xl-map-02-a-object-editor.mjs',supplied))&&!process.env.XL_MAP_A_SEAM_MODULE},async t=>{
 const A=await import(supplied.href),B=await import(new URL('./xl-map-02-a-boundary.mjs',supplied).href),F=await import(new URL('./xl-map-02-a-object-delta-fixture.mjs',supplied).href),D=await import(new URL('./xl-map-02-a-object-delta.mjs',supplied).href),E=await import(new URL('./xl-map-02-a-object-editor.mjs',supplied).href);
 const manifest=F.manifest,index=A.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),locator=B.createCandidateBoundaryLocator(manifest),w=createAccessMap();
 const boundaries=JSON.parse(readFileSync(new URL('../../design/world/administrative-boundaries.geojson',import.meta.url))),roadEvidence=surveyAdministrativeRoads(w,manifest.seams),graph=createCrossDistrictGraph(roadEvidence,index),summary=graph.summary(index);
 const args={boundaries,seams:manifest.seams,index,roadEvidence},transit=buildTransitDependencies(w,args),report=surveyRoadShadowCandidates(w);
 let pins={index,transit},permitted=true;
 const bridge=createRoadEditorBridge(w,{report,index,locator,transit,expectedBaseDigest:F.base.snapshotDigest,readCurrentPins:()=>pins});
 const request=bridge.pendingRequest('B-shadow-editor-add');
 assert(request);assert.equal(request.operations.length,5);
 const expected=new Set(request.operations.flatMap(o=>o.record.appearance.lineReviewPin.map(p=>p.lineId)));
 assert(expected.size>0);
 const owner=(record,ctx)=>bridge.verifyOwnerRecord(record,ctx)||F.owner(record,ctx);
 const store=D.createShadowObjectStore({manifest,baseSnapshot:F.base,verifyOwnerRecord:owner});
 const makeEditor=(st,base)=>E.createShadowObjectEditor({store:st,readCurrentCandidateBase:()=>base,authorize:(req,scope)=>permitted&&req.headers.get('authorization')==='Bearer isolated-B-preview'&&scope.scope==='candidate-object-overlay-only'});
 let editor=makeEditor(store,F.base.snapshotDigest);
 const post=(phase,body)=>editor(new Request('http://fixture/shadow-object/'+phase,{method:'POST',headers:{'authorization':'Bearer isolated-B-preview','content-type':'application/json'},body:JSON.stringify(body)}));
 const get=(phase,query)=>editor(new Request('http://fixture/shadow-object/'+phase+'?'+new URLSearchParams(query),{headers:{authorization:'Bearer isolated-B-preview'}}));
 const reader={object:q=>get('object',q),district:q=>get('district',q)};
 // Stale source-line pin invalidates before A plan/stage. No owner override.
 const changed=structuredClone(transit),first=request.operations[0].record.appearance.lineReviewPin[0];
 changed.lines.find(l=>l.lineId===first.lineId).pathDigest='stale';
 pins={index,transit:changed};
 assert.equal(bridge.pendingRequest('stale'),null);
 assert.notEqual((await post('plan',request)).status,200);assert.equal(store.stats().stages,0);
 pins={index,transit};
 const p=await post('plan',request);assert.equal(p.status,200);const plan=await p.json();
 const q={...request,expectedPlanId:plan.planId};
 const v=await post('validate',q);assert.equal(v.status,200);const validation=await v.json();
 const staged=await post('stage',{...q,expectedValidationDigest:validation.validationDigest});assert.equal(staged.status,200);const receipt=await staged.json();
 assert.equal(receipt.activationEligible,false);assert(receipt.changes.every(c=>!c.physicalChanged&&c.visualChanged));
 const delta=await bridge.compareCandidates(F.base.snapshotDigest,receipt.candidateSnapshotDigest,reader);
 assert.equal(delta.status,'candidate-visual-review-delta');assert.deepEqual(new Set(delta.affectedLineIds),expected);
 assert.equal(delta.unknownPathLineIds.length,6);assert.equal(delta.retainedLineIds.length,193-expected.size);assert.deepEqual(delta.physicalRouteInvalidation,[]);
 assert.equal(delta.physicalTopologyChanged,false);assert.equal(graph.summary(index).edgeCount,summary.edgeCount);
 for(const obj of F.base.objects)assert.deepEqual(store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:obj.id}),obj);
 // Exact rollback reference can be queried; nonexistent snapshot/denied
 // read cannot be mistaken for an absent preview.
 const rollback=await get('rollback-reference',{stageId:receipt.stageId});assert.equal(rollback.status,200);assert.equal((await rollback.json()).rollbackSnapshotDigest,F.base.snapshotDigest);
 assert.equal(await bridge.readCandidate('0'.repeat(64),reader),null);
 permitted=false;assert.equal(await bridge.readCandidate(receipt.candidateSnapshotDigest,reader),null);permitted=true;
 // Explicit local candidate withdrawal in a second A store, keeping its
 // previous candidate snapshot available. Formal objects/rights stay fixed.
 const after=store.readSnapshot(receipt.candidateSnapshotDigest),withdraw=D.createShadowObjectStore({manifest,baseSnapshot:after,verifyOwnerRecord:owner});
 editor=makeEditor(withdraw,after.snapshotDigest);
 const removed={requestId:'B-shadow-editor-withdraw',expectedBaseDigest:after.snapshotDigest,declaredDistricts:request.declaredDistricts,
  operations:request.operations.map(o=>({operation:'remove-visual',id:o.id,expectedObjectDigest:after.objects.find(r=>r.id===o.id).objectDigest,record:null}))};
 const rp=await post('plan',removed);assert.equal(rp.status,200);const removePlan=await rp.json(),rq={...removed,expectedPlanId:removePlan.planId};
 const rv=await post('validate',rq);assert.equal(rv.status,200);const removeValidation=await rv.json();
 const rs=await post('stage',{...rq,expectedValidationDigest:removeValidation.validationDigest});assert.equal(rs.status,200);const removedReceipt=await rs.json();
 const reverse=await bridge.compareCandidates(after.snapshotDigest,removedReceipt.candidateSnapshotDigest,reader);
 assert.deepEqual(new Set(reverse.affectedLineIds),expected);assert.equal(reverse.physicalTopologyChanged,false);assert.equal(reverse.recommendationEligible,false);
 assert.deepEqual(withdraw.readSnapshot(removedReceipt.candidateSnapshotDigest).objects,F.base.objects);
 assert.deepEqual(createCrossDistrictGraph(surveyAdministrativeRoads(w,manifest.seams),index).summary(index),summary,'all 405 boundary topology unchanged');
 const routeDelta=compareTransitDependencies(transit,buildTransitDependencies(w,args));
 assert.equal(routeDelta.changed.length,0);assert.equal(routeDelta.preserved.length,193);assert.equal(routeDelta.unknown.length,6);
 t.diagnostic(`5 previews added and withdrawn via actual A editor; ${expected.size} line review caches affected each time, ${193-expected.size} retained, 6 unknown, 405 edges and 252 physical objects unchanged`);
});
