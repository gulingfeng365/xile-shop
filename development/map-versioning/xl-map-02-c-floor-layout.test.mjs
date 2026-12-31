import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {planVerifiedResidentialFloor,surveyFloorLayouts,renderResidentialFloorSvg} from './xl-map-02-c-floor-layout.mjs';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
test('all existing source candidates classified, exact geometry alternatives carry polygon accounting and no rights',async()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 let D;try{D=await import('./xl-map-02-d-survey.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-d-survey.mjs'))throw e;}
 const tiles=D?D.enumerateSurveySampleTiles(designRows).samples:wards.flatMap((w,i)=>[w,apartment(i)]);
 const {records}=collectResidentialSurveyRecords(map,regions,tiles);
 const report=surveyFloorLayouts(map,regions,records);
 assert.equal(report.districts.length,296);assert.equal(report.unmatched.length,0);assert.equal(report.mayActivate,false);
 assert.equal(report.districts.reduce((n,d)=>n+d.buildings,0),records.length);
 if(D)assert.equal(report.districts.filter(d=>d.buildings>0).length,296);
 const counts={};let horizontalVerified=0,exactAddressMapping=0,verticalCoreCandidate=0,expansionCandidate=0,expansionWithCoreCandidate=0;
 for(const d of report.districts){assert.equal(Object.values(d.counts).reduce((a,b)=>a+b,0),d.floors);for(const [k,n] of Object.entries(d.counts))counts[k]=(counts[k]??0)+n;horizontalVerified+=d.horizontalVerified;exactAddressMapping+=d.exactAddressMapping;verticalCoreCandidate+=d.verticalCoreCandidate;expansionCandidate+=d.expansionCandidate;expansionWithCoreCandidate+=d.expansionWithCoreCandidate;}
 assert.ok(horizontalVerified>0);assert.ok(counts['rural-original-layout-preserved']>0);
 const urban=Object.values(report.samples).find(p=>p.alternatives?.length);
 assert.ok(urban);assert.equal(urban.mayEnter,false);assert.equal(urban.rightsVerified,false);
 for(const a of urban.alternatives){
  assert.ok(Math.abs(a.partitionSumM2-a.sourceRectangleM2)<1e-7);
  assert.equal(a.verticalAccess.completeVerticalRouteVerified,false);
  assert.deepEqual([...a.representedRoomKeys,...a.unrepresentedRoomKeys].sort(),urban.oldKeys.slice().sort());
  assert.ok(a.parts.every(p=>p.geometry.type==='Polygon'&&p.geometry.coordinates[0].length===5));
 }
 const row=records.find(r=>r.review.door===urban.door);
 const again=planVerifiedResidentialFloor(map,row.review,urban.floor);
 assert.deepEqual(again,urban);
 const stale={...row.review,floors:row.review.floors.map(f=>f.floor===urban.floor?{...f,rectangleM2:f.rectangleM2+1}:f)};
 assert.equal(planVerifiedResidentialFloor(map,stale,urban.floor).status,'stale-map-review');
 const svg=renderResidentialFloorSvg(urban);
 assert.ok(expansionCandidate>0);assert.ok(urban.expansion);
 assert.deepEqual(urban.expansion.representedRoomKeys,urban.oldKeys);
 assert.equal(urban.expansion.physicalMapVerified,false);assert.equal(urban.expansion.mayActivate,false);
 assert.ok(urban.expansion.requiredRectangleIncreaseM2>0);
 assert.equal(urban.expansion.actualExterior,null);assert.equal(urban.expansion.landAndRoadReviewRequired,true);
 assert.match(renderResidentialFloorSvg(urban,'expansion'),/<polygon/);
 assert.ok(urban.expansion.core?.geometry);
 assert.equal(urban.expansion.verticalAccess.completeVerticalRouteVerified,false);
 assert.match(svg,/geometry preview only/);assert.match(svg,/<polygon/);assert.match(svg,/role="img"/);
 const rural=report.samples['rural-original-layout-preserved'];
 assert.equal(rural.kind,'rural-original');assert.ok(rural.stops.every(s=>s.walkable));
 assert.match(renderResidentialFloorSvg(rural),/<polygon/);
 if(process.env.XL_MAP_C_SVG_PATH)writeFileSync(process.env.XL_MAP_C_SVG_PATH,renderResidentialFloorSvg(urban,'expansion'));
 console.log(JSON.stringify({sampledTiles:tiles.length,buildings:records.length,coveredDistricts:report.districts.filter(d=>d.buildings>0).length,counts,horizontalVerified,exactAddressMapping,verticalCoreCandidate,expansionCandidate,expansionWithCoreCandidate,svgBytes:svg.length,actualAvailable:null}));
});
