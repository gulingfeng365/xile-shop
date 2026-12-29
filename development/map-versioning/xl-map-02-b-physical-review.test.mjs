import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {buildTransitDependencies} from './xl-map-02-b-transit-dependencies.mjs';
import {createPhysicalEnvelopeReviewer,summarizePhysicalDistrictReviews} from './xl-map-02-b-physical-review.mjs';
import {createCandidatePhysicalImpactPlanner} from './xl-map-02-b-physical-impact-plan.mjs';
import {createCrossDistrictGraph} from './xl-map-02-b-cross-graph.mjs';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const path=(name,file)=>process.env[name]?pathToFileURL(process.env[name]+'/'+file):new URL('./'+file,import.meta.url);
const load=(n,f)=>import(path(n,f).href);
const has=(n,f)=>existsSync(path(n,f));
const A='XL_MAP_A_DIR',C='XL_MAP_C_DIR',D='XL_MAP_D_DIR';
test('physical review refuses missing real source and candidate-owner pins',()=>assert.throws(()=>createPhysicalEnvelopeReviewer({},{}),/pins required/));
test('actual C double bank and national D samples use A registry and original collision; no original object or path changes',{skip:!has(A,'xl-map-02-a-public-registry.mjs')||!has(C,'xl-map-02-c-double-bank.mjs')||!has(D,'xl-map-02-d-placement-contract.mjs')},async t=>{
 const [AM,AB,AR,AS,AF,CR,CB,CP,DS,DP,DC,AD,AE]=await Promise.all([load(A,'xl-map-02-a-manifest.mjs'),load(A,'xl-map-02-a-boundary.mjs'),load(A,'xl-map-02-a-public-registry.mjs'),load(A,'xl-map-02-a-registry-sources.mjs'),load(A,'xl-map-02-a-object-delta-fixture.mjs'),load(C,'xl-map-02-c-residential.mjs'),load(C,'xl-map-02-c-double-bank.mjs'),load(C,'xl-map-02-c-public-directory.mjs'),load(D,'xl-map-02-d-survey.mjs'),load(D,'xl-map-02-d-floorplan.mjs'),load(D,'xl-map-02-d-placement-contract.mjs'),load(A,'xl-map-02-a-object-delta.mjs'),load(A,'xl-map-02-a-object-editor.mjs')]);
 const w=createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),locator=AB.createCandidateBoundaryLocator(manifest);
 const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
 const survey=DS.surveyNonresidential(w,read('../society/world63-pop-district-settlement-candidate.json'));
 const tile=w.at(2553425.5,8183856),id='road-947021813',c=CR.reviewResidentialLot(tile.lots.find(l=>l.plotId===id)),compare=CB.compareDoubleBankPlacement(w,c,1),candidate=compare.alternatives.find(a=>a.placement.candidateRect?.[2]===268)?.placement??compare.preferredForFurtherReview.placement;
 assert.deepEqual(candidate.originalDoorPoint,[2553425.5,8183856]);
 const cDirectory=CP.publicResidentialBuildingDirectory(w,[{district:'YD-SY-02-D01',review:c}]);assert.equal(cDirectory.rows.length,1);
 const sourceRevision=manifest.sourceRevision,cat=[AS.adaptResidentialPublicDirectory(cDirectory,{sourceRevision,sourceCommit:'07b85999d51ae3f498fbf6e51d827923d4c9d0fe'}),AS.adaptNonresidentialSurvey(survey,{sourceRevision,sourceCommit:'d99d4bcdbc29fa9af97efcc914a4a0e23dd8ad6b'})];
 const registry=AR.createPublicMapRegistry({manifest,catalogues:cat,verifyCatalogue:x=>cat.includes(x)}),registryPin=registry.pin();
 const roadEvidence=surveyAdministrativeRoads(w,manifest.seams),transit=buildTransitDependencies(w,{boundaries:read('../../design/world/administrative-boundaries.geojson'),seams:manifest.seams,index,roadEvidence});
 const candidates=[];
 function add(owner,districtId,id,tileKey,originalRect,originalMarker,candidateRect,candidateDigest){
  const building=registry.readObject({...registryPin,kind:'building',id}),entrance=registry.readObject({...registryPin,kind:'public-entrance',id});
  if(!building||!entrance)return null;
  const q={layer:'physical',owner,districtId,id,tileKey,originalRect,originalMarker,candidateRect,candidateDigest,sourceRevision,registryDigest:registryPin.registryDigest,shardDigest:index.shards.find(s=>s.districtId===districtId).digest,buildingRecordDigest:building.recordDigest,entranceRecordDigest:entrance.recordDigest};candidates.push(q);return q;
 }
 const cq=add('C-residential','YD-SY-02-D01',id,tile.key,candidate.sourceRect,candidate.originalDoorPoint,candidate.candidateRect,candidate.candidateFloorDigest);assert(cq);
 const districtCoverage=[];
 let unchanged=null,school=null;
 for(const d of survey.districts){
  // One original D sample per district, prioritising a school then known
  // unchanged fit. No D plan is placed or relabelled by this review.
  let sample=null,fallback=null;
  const records=[...d.buildings].sort((a,b)=>Number(b.use==='education')-Number(a.use==='education'));
  for(const r of records){
   const plan=DP.createFloorPlanCandidate(r);if(!plan||!r.originalDoorWorld)continue;
   const derived=plan.unplacedAlternative?DC.deriveExpansionPlacement(w,r,plan,{mapRevision:sourceRevision,rightsRevision:'unknown-no-owner-rights',roadRevision:sourceRevision}):null;
   const target=derived?.proposedRectWorld??(plan.existingEnvelopeGeometryFits?r.footprintRectWorld:null);if(!target)continue;
   const args=['D-nonresidential',d.district,r.id,r.tileKey,r.footprintRectWorld,r.originalDoorWorld,target,derived?.requestDigest??digest(plan.existingPlateFloorPlans)];
   const [x,y,ww,hh]=target,inside=[[x,y],[x+ww,y],[x,y+hh],[x+ww,y+hh]].every(p=>w.at(...p)?.key===r.tileKey);
   if(!inside){fallback??={args,school:plan.programme.includes('school')};continue;}
   sample=add(...args);if(!sample)continue;
   if(!derived)unchanged??=sample;if(plan.programme.includes('school'))school??=sample;break;
  }
  if(!sample&&fallback){sample=add(...fallback.args);if(fallback.school)school??=sample;}
  districtCoverage.push({districtId:d.district,id:sample?.id??null});
 }
 assert.equal(districtCoverage.length,296);assert(school);
 if(!unchanged){outer:for(const d of survey.districts)for(const r of d.buildings){const p=DP.createFloorPlanCandidate(r);if(!p?.existingEnvelopeGeometryFits||!r.originalDoorWorld)continue;unchanged=add('D-nonresidential',d.district,r.id,r.tileKey,r.footprintRectWorld,r.originalDoorWorld,r.footprintRectWorld,digest(p.existingPlateFloorPlans));if(unchanged)break outer;}}
 assert(unchanged);
 const pins=new Set(candidates.map(digest));
 const args={index,locator,registry,registryPin,transit,verifyCandidate:q=>pins.has(digest(q))};
 const reviewer=createPhysicalEnvelopeReviewer(w,args);
 const stale=structuredClone(transit);stale.lines.find(l=>l.pathDigest).pathDigest='stale';assert.throws(()=>createPhysicalEnvelopeReviewer(w,{...args,transit:stale}),/stale original source line pin/);
 assert.equal(createPhysicalEnvelopeReviewer(w,{...args,verifyCandidate:()=>{throw Error('offline owner')}}).review(cq).reason,'candidate-owner-pin-unverified');
 const before=JSON.stringify(tile.boxes),cResult=reviewer.review(cq);assert.equal(cResult.status,'blocked');assert.equal(cResult.reason,'cross-tile-owner-unknown');assert.equal(cResult.physicalEvidence.sameTile,false);assert.equal(JSON.stringify(w.at(...cq.originalMarker).boxes),before);
 const u=reviewer.review(unchanged);assert.equal(u.physicalEvidence.unchanged,true);assert.deepEqual(u.physicalEvidence.addedRectangles,[]);assert.equal(u.physicalEvidence.vehicleLost,0);assert(u.physicalEvidence.doorEvidence.every(d=>d.before===d.after&&!d.originalPathBlocked&&!d.newDoorObstruction));
 assert.equal(reviewer.review({...cq,layer:'visual'}).physicalEvidence,null);assert.equal(reviewer.review({...cq,shardDigest:'stale'}).physicalEvidence,null);assert.equal(reviewer.review({...cq,candidateRect:[...cq.candidateRect.slice(0,2),10,10]}).reason,'candidate-owner-pin-unverified');
 const sampleIds=new Set(districtCoverage.map(d=>d.id).filter(Boolean));
 const results=candidates.slice(1).filter(q=>sampleIds.has(q.id)).map(q=>reviewer.review(q));assert(results.every(r=>!r.activationEligible&&r.actualRights===null&&r.status==='blocked'));
 assert(results.some(r=>r.physicalEvidence?.roadHits||r.physicalEvidence?.vehicleLost||r.physicalEvidence?.neighbors.length||r.physicalEvidence?.doorEvidence.some(x=>x.originalPathBlocked)));
 assert(results.every(r=>!r.physicalEvidence||r.physicalEvidence.unknownLinePaths===6));
 const districtReport=summarizePhysicalDistrictReviews(index,[cResult,...results]);assert.equal(districtReport.length,296);assert(districtReport.every(r=>!r.fullDistrictPhysicalCoverage));
 assert.equal(transit.lines.length,199);assert.equal(new Set(districtCoverage.map(d=>d.districtId)).size,296);
 // Real A candidate editor base over the actual C/D owner source object.
 const contained=q=>locator.checkRectangle({rectangle:q.originalRect,declaredDistricts:[q.districtId]}).strictContainmentVerified&&locator.checkStopBox({entrance:q.originalMarker,stopBox:q.originalRect,declaredDistricts:[q.districtId]}).sampledGeometryVerified;
 const eligible=results.find(r=>r.physicalEvidence?.sameTile&&r.physicalEvidence?.vehicleLost&&r.physicalEvidence?.lineEvidence.length&&contained(candidates.find(q=>q.id===r.id)));
 assert(eligible);const impacted=candidates.find(q=>q.id===eligible.id);assert(contained(unchanged));
 const polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
 const record=(q,candidate=false)=>({id:q.id,layer:'physical',sourceId:q.id,districtIds:[q.districtId],dependencies:[{districtId:q.districtId,shardDigest:q.shardDigest}],geometry:{type:'owner-footprint-polygon',entrance:q.originalMarker,footprint:polygon(candidate?q.candidateRect:q.originalRect)},appearance:null,evidenceDigest:candidate?q.candidateDigest:q.buildingRecordDigest});
 const originals=[record(impacted),record(unchanged)],originalIds=new Map(originals.map(r=>[r.id,r]));
 let planner;const owner=(r,ctx)=>ctx.operation==='base'?digest(r)===digest(originalIds.get(r.id)):planner.verifyPhysicalEdit(r,ctx);
 const base=AD.createShadowObjectIndex({manifest,records:originals,verifyOwnerRecord:owner});
 const store=AD.createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner}),graph=createCrossDistrictGraph(roadEvidence,index);
 let currentBase=base.snapshotDigest,currentTransit=transit;
 planner=createCandidatePhysicalImpactPlanner({reviewer,index,transit,graph,registryPin,expectedBaseDigest:base.snapshotDigest,readCurrentPins:()=>({baseDigest:currentBase,index,transit:currentTransit,registryPin,graph}),readBaseObject:q=>store.readObject(q)});
 const req=q=>({expectedBaseDigest:base.snapshotDigest,requestId:'B-impact-'+q.id,declaredDistricts:[q.districtId],operations:[{operation:'replace-physical-geometry',id:q.id,expectedObjectDigest:base.objects.find(o=>o.id===q.id).objectDigest,record:record(q,true)}]});
 const plan=planner.inspect(impacted,req(impacted));assert.equal(plan.status,'blocked-candidate-impact-plan');assert(plan.review.lostHullCount>0);assert(plan.review.lostHullWitnesses.length>0);assert(plan.review.linePinsNeedingReview.length>0);assert.deepEqual(plan.formalRouteInvalidation,[]);assert.equal(plan.retainedOriginalLineIds.length,193);assert.deepEqual(planner.inspect(impacted,req(impacted)),plan);assert.equal(planner.stats().pendingPlans,1);assert.equal(planner.stats().physicalRecomputations,1);
 const unchangedPlan=planner.inspect(unchanged,req(unchanged));assert.equal(unchangedPlan.review.candidateGeometryChanged,false);assert.deepEqual(unchangedPlan.candidateLineCacheInvalidation,[]);assert.equal(planner.stats().pendingPlans,2);assert.equal(planner.stats().physicalRecomputations,2);
 const editor=AE.createShadowObjectEditor({store,readCurrentCandidateBase:()=>currentBase,authorize:(r)=>r.headers.get('authorization')==='Bearer isolated-B-preflight'});
 const failed=await editor(new Request('http://fixture/shadow-object/plan',{method:'POST',headers:{'authorization':'Bearer isolated-B-preflight','content-type':'application/json'},body:JSON.stringify(req(impacted))}));assert.notEqual(failed.status,200);assert.equal(store.stats().stages,0);
 const oldRead=await editor(new Request('http://fixture/shadow-object/object?'+new URLSearchParams({snapshotDigest:base.snapshotDigest,id:impacted.id}),{headers:{'authorization':'Bearer isolated-B-preflight'}}));assert.equal(oldRead.status,200);assert.deepEqual((await oldRead.json()).value,base.objects.find(r=>r.id===impacted.id));
 const bad=req(impacted);bad.operations[0].expectedObjectDigest='0'.repeat(64);assert.equal(planner.inspect(impacted,bad).reason,'original-A-object-pin-missing-or-stale');
 currentBase='0'.repeat(64);assert.equal(planner.read(plan.planDigest),null);assert.equal(planner.cancel(plan.planDigest).reason,'candidate-base-or-source-stale');currentBase=base.snapshotDigest;
 const lineChanged=structuredClone(transit);lineChanged.lines.find(l=>l.lineId===plan.candidateLineCacheInvalidation[0]).pathDigest='stale';currentTransit=lineChanged;assert.equal(planner.read(plan.planDigest),null);currentTransit=transit;
 const unrelated=structuredClone(transit),unrelatedLine=unrelated.lines.find(l=>l.pathDigest&&!plan.originalEvidence.linePins.some(pin=>pin.lineId===l.lineId));unrelatedLine.stationDigest='other-review';currentTransit=unrelated;assert.deepEqual(planner.inspect(impacted,req(impacted)),plan);assert.equal(planner.stats().physicalRecomputations,2);currentTransit=transit;
 const cancelled=planner.cancel(plan.planDigest);assert.equal(cancelled.status,'cancelled-candidate-only');assert.deepEqual(cancelled.originalEvidence,plan.originalEvidence);assert.deepEqual(cancelled.restoredCandidateReviewLineIds,plan.candidateLineCacheInvalidation);assert.equal(planner.read(plan.planDigest),null);assert.equal(planner.cancel(plan.planDigest).reason,'unknown-or-already-cancelled-plan');
 assert.deepEqual(planner.cancel(unchangedPlan.planDigest).restoredCandidateReviewLineIds,[]);assert.equal(planner.stats().pendingPlans,0);assert.deepEqual(planner.inspect(impacted,req(impacted)),plan);assert.equal(planner.stats().physicalRecomputations,3);planner.cancel(plan.planDigest);assert.equal(planner.stats().pendingPlans,0);assert.equal(store.stats().stages,0);assert.deepEqual(store.readSnapshot(base.snapshotDigest),base);assert.deepEqual(graph.summary(index),createCrossDistrictGraph(roadEvidence,index).summary(index));
 t.diagnostic(`A editor refused ${impacted.id} physical plan; ${plan.review.lostHullCount} lost sampled hull poses, ${plan.candidateLineCacheInvalidation.length} candidate review line pins; cancel restores exact original evidence, unchanged ${unchanged.id} invalidates 0 lines`);
 const reasons={};for(const r of results)reasons[r.reason]=(reasons[r.reason]??0)+1;
 t.diagnostic(JSON.stringify({DdistrictsSampled:results.length,DunknownDistricts:296-results.length,reasons,school:school.id,unchanged:unchanged.id,staticRoadHits:results.filter(r=>r.physicalEvidence?.roadHits).length,vehicleLost:results.filter(r=>r.physicalEvidence?.vehicleLost).length,doorLoss:results.filter(r=>r.physicalEvidence?.doorEvidence.some(d=>d.originalPathBlocked)).length,roadAndHull:results.filter(r=>r.physicalEvidence?.roadHits&&r.physicalEvidence?.vehicleLost).length,roadHullDoorUnion:results.filter(r=>r.physicalEvidence?.roadHits||r.physicalEvidence?.vehicleLost||r.physicalEvidence?.doorEvidence.some(d=>d.originalPathBlocked)).length,sameTile:results.filter(r=>r.physicalEvidence?.sameTile).length,C:cResult.reason}));
});
