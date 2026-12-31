import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {surveyAdditionalUrbanResidential} from './xl-map-02-c-survey-adapter.mjs';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
const map=()=>expand(region(simulate(0)),0,()=>{});
test('adapter uses actual named-adjacent tiles and excludes the prior 1890-address catalogue',()=>{
 const samples=wards.flatMap((w,i)=>[w,apartment(i)]),r=surveyAdditionalUrbanResidential(map(),regions,samples);
 assert.equal(r.districts.length,296);assert.equal(r.namedCatalogueExcluded,1890);
 assert.ok(r.mappedBuildings>0);assert.ok(r.skipped.named>0);
 assert.equal(new Set(r.records.map(x=>x.review.door)).size,r.records.length);
 const named=new Set(wards.map((_,i)=>apartment(i).id));for(const {review} of r.records){assert.ok(!named.has(review.door));assert.equal(review.registered,null);assert.equal(review.usableAreaM2,null);}
 console.log({adapterTiles:r.sampledTiles,additional:r.mappedBuildings,unmatched:r.unmatched.length,namedExcluded:r.skipped.named});
});
test('shared D sample collection, when composed, surveys all nationwide tiles without duplicate named doors',async t=>{
 let D;try{D=await import('./xl-map-02-d-survey.mjs')}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&String(e.message).includes('xl-map-02-d-survey.mjs'))return t.skip('D independent branch not composed');throw e;}
 assert.equal(typeof D.enumerateSurveySampleTiles,'function');
 const {samples}=D.enumerateSurveySampleTiles(designRows);
 const r=surveyAdditionalUrbanResidential(map(),regions,samples);
 assert.equal(r.sampledTiles,7445);assert.equal(r.districts.length,296);assert.ok(r.mappedBuildings>0);
 assert.equal(r.records.length,r.mappedBuildings);
 assert.equal(r.districts.reduce((a,d)=>a+d.mappedBuildings,0)+r.unmatched.length,r.mappedBuildings);
 console.log({sharedTiles:r.sampledTiles,additional:r.mappedBuildings,unmatched:r.unmatched.length,districtsWithMapped:r.districts.filter(d=>d.mappedBuildings>0).length,skipped:r.skipped});
});
