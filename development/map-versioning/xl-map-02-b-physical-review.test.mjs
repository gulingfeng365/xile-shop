import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {surveyAdministrativeRoads} from './xl-map-02-b-admin-road.mjs';
import {buildTransitDependencies} from './xl-map-02-b-transit-dependencies.mjs';
import {createPhysicalEnvelopeReviewer,summarizePhysicalDistrictReviews} from './xl-map-02-b-physical-review.mjs';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const path=(name,file)=>process.env[name]?pathToFileURL(process.env[name]+'/'+file):new URL('./'+file,import.meta.url);
const load=(n,f)=>import(path(n,f).href);
const has=(n,f)=>existsSync(path(n,f));
const A='XL_MAP_A_DIR',C='XL_MAP_C_DIR',D='XL_MAP_D_DIR';
test('physical review refuses missing real source and candidate-owner pins',()=>assert.throws(()=>createPhysicalEnvelopeReviewer({},{}),/pins required/));
test('actual C double bank and national D samples use A registry and original collision; no original object or path changes',{skip:!has(A,'xl-map-02-a-public-registry.mjs')||!has(C,'xl-map-02-c-double-bank.mjs')||!has(D,'xl-map-02-d-placement-contract.mjs')},async t=>{
 const [AM,AB,AR,AS,AF,CR,CB,CP,DS,DP,DC]=await Promise.all([load(A,'xl-map-02-a-manifest.mjs'),load(A,'xl-map-02-a-boundary.mjs'),load(A,'xl-map-02-a-public-registry.mjs'),load(A,'xl-map-02-a-registry-sources.mjs'),load(A,'xl-map-02-a-object-delta-fixture.mjs'),load(C,'xl-map-02-c-residential.mjs'),load(C,'xl-map-02-c-double-bank.mjs'),load(C,'xl-map-02-c-public-directory.mjs'),load(D,'xl-map-02-d-survey.mjs'),load(D,'xl-map-02-d-floorplan.mjs'),load(D,'xl-map-02-d-placement-contract.mjs')]);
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
 const reasons={};for(const r of results)reasons[r.reason]=(reasons[r.reason]??0)+1;
 t.diagnostic(JSON.stringify({DdistrictsSampled:results.length,DunknownDistricts:296-results.length,reasons,school:school.id,unchanged:unchanged.id,staticRoadHits:results.filter(r=>r.physicalEvidence?.roadHits).length,vehicleLost:results.filter(r=>r.physicalEvidence?.vehicleLost).length,doorLoss:results.filter(r=>r.physicalEvidence?.doorEvidence.some(d=>d.originalPathBlocked)).length,roadAndHull:results.filter(r=>r.physicalEvidence?.roadHits&&r.physicalEvidence?.vehicleLost).length,roadHullDoorUnion:results.filter(r=>r.physicalEvidence?.roadHits||r.physicalEvidence?.vehicleLost||r.physicalEvidence?.doorEvidence.some(d=>d.originalPathBlocked)).length,sameTile:results.filter(r=>r.physicalEvidence?.sameTile).length,C:cResult.reason}));
});
