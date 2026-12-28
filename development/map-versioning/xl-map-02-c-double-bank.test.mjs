import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {surveyCompactDoubleBank} from './xl-map-02-c-double-bank.mjs';
import {renderResidentialFloorSvg} from './xl-map-02-c-floor-layout.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const regions=read('regions.json'),designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
test('actual source double bank optimizes two orientations, keeps room keys and compares ground conflicts',async()=>{
 const map=expand(region(simulate(0)),0,()=>{});let D,A,AM,B;
 try{D=await import('./xl-map-02-d-survey.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-d-survey.mjs'))throw e;}
 try{A=await import('./xl-map-02-a-boundary.mjs');AM=await import('./xl-map-02-a-manifest.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-a-'))throw e;}
 try{B=await import('./xl-map-02-b-access.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-b-access.mjs'))throw e;}
 const tiles=D?D.enumerateSurveySampleTiles(designRows).samples:wards.flatMap((w,i)=>[w,apartment(i)]);
 const {records}=collectResidentialSurveyRecords(map,regions,tiles);
 const options={};if(B)options.localDoorAccess=B.localDoorAccess;
 if(A&&AM){options.boundaryLocator=A.createCandidateBoundaryLocator(AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'}));}
 const result=surveyCompactDoubleBank(map,regions,records,options);assert.equal(result.districts.length,296);
 if(D)assert.equal(result.districts.filter(d=>d.buildings>0).length,296);
 const total={};for(const d of result.districts)for(const [k,v] of Object.entries(d))if(typeof v==='number')total[k]=(total[k]??0)+v;
 assert.ok(total.compared>0);assert.equal(total.compared,total.actualRightsUnknown);assert.equal(total.compared,total.smaller+total.larger+total.same);
 assert.equal(total.compared,total.doubleObservedConflict+total.reviewOnlyNoObservedConflict);assert.equal(result.noObservedConflictWitnesses.length,Math.min(32,total.reviewOnlyNoObservedConflict));assert.ok(result.noObservedConflictWitnesses.every(w=>w.actualLandRights===null&&!w.mayActivate));
 assert.ok(total.sourceFloorRectangleReductionM2>0);
 const c=result.witness;assert.ok(c.alternatives.length>=2);assert.ok(c.alternatives.some(a=>a.plan.strategy==='compact-source-fixtures'));
 for(const {plan,placement} of c.alternatives){
  assert.equal(plan.bankSourceValidated,true);assert.equal(plan.commonHallConnected,true);
  assert.equal(plan.parts.filter(p=>p.kind==='hall').length,1);assert.equal(plan.parts.filter(p=>p.kind==='private-studio').length,4);
  assert.deepEqual(plan.representedRoomKeys,c.original.oldKeys);
  assert.ok(plan.core);assert.equal(plan.mayActivate,false);
  for(const [w,h] of plan.candidateTemplateDimensions){assert.ok(w>=94&&h>=120&&w*h>=20*576);}
  for(const b of plan.overlays.filter(p=>p.kind==='bed'))assert.deepEqual(b.rect.slice(2).sort((a,b)=>a-b),[52,68]);
  for(const b of plan.overlays.filter(p=>p.kind==='private-sanitary-zone'))assert.deepEqual(b.rect.slice(2).sort((a,b)=>a-b),[36,44]);
  assert.ok(Math.abs(plan.sourceRectangleM2-plan.partitionSumM2)<1e-7);
  assert.deepEqual(placement.originalDoorPoint,c.single.originalDoorPoint);assert.equal(placement.originalDoorId,c.single.originalDoorId);
  assert.equal(placement.physicalMapVerified,undefined);assert.equal(placement.actualLandRights,null);
  if(options.boundaryLocator)assert.ok(placement.administrativeBoundary);if(B)assert.equal(placement.originalRoadEdge.id,placement.originalDoorId);
 }
 const svg=renderResidentialFloorSvg({...c.original,expansion:c.preferredForFurtherReview.plan},'expansion');
 assert.match(svg,/stairs|elevator/);assert.match(svg,/101/);assert.match(svg,/104/);
 if(process.env.XL_MAP_C_DOUBLE_SVG_PATH)writeFileSync(process.env.XL_MAP_C_DOUBLE_SVG_PATH,svg);
 console.log(JSON.stringify({source:D?'shared-national':'independent-atlas',A:!!options.boundaryLocator,B:!!B,...total,districtsWithRecords:result.districts.filter(d=>d.buildings>0).length,sourceRights:null,noObservedConflictWitnesses:result.noObservedConflictWitnesses}));
});
