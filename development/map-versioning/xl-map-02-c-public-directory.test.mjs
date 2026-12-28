import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {publicResidentialBuildingDirectory} from './xl-map-02-c-public-directory.mjs';
test('existing source public residential geometry directory omits private room and rights fields',()=>{
 const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
 const map=expand(region(simulate(0)),0,()=>{}),{records}=collectResidentialSurveyRecords(map,regions,wards.flatMap((w,i)=>[w,apartment(i)])),q=publicResidentialBuildingDirectory(map,records);
 assert.equal(q.rows.length,6638);assert.equal(q.unverified.length,0);
 const ids=new Set();for(const p of q.rows){
  assert.ok(!ids.has(p.id));ids.add(p.id);assert.equal(p.sourceEntrance.length,2);
  assert.deepEqual(Object.keys(p),['id','district','kind','sourceEntrance','sourceFacing','sourceTileKey','footprintRectWorld','footprint','sourceOnly','activationEligible']);
  assert.equal(p.activationEligible,false);
 }
 console.log({publicBuildingGeometry:q.rows.length,privateFields:0,unverified:0});
});
