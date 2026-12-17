import test from 'node:test';
import assert from 'node:assert/strict';
import * as space from '../../world/space.mjs';
import {surveyRuralProduce} from './rural-produce-survey.mjs';
const check=(worldMs=0,paused=false)=>({eventId:'rural-check',clock:{worldMs,paused,rate:paused?0:50,revision:1}});
const village='YD-QL-04/village/0003';
test('candidate crop and annual climate join the actual village and source route',()=>{
 const p=surveyRuralProduce(village,check());
 assert.equal(p.status,'candidate');
 assert.equal(p.productionApproved,false);
 assert.equal(p.district,'YD-QL-04-D01');
 assert.equal(p.ecology.crop,'油菜');
 assert.deepEqual(p.annualClimate,{meanC:11.25,rainMm:831,scope:'district-annual-average'});
 assert.equal(p.sourceRevision,space.metadata.sourceRevision);
 assert.deepEqual(p.firstHandoff,{
  routeId:'F/'+village, destinationSettlementId:'YD-QL-04/town/0003',
  destinationDistrictId:space.getSettlementSpace('YD-QL-04/town/0003',check()).districtId,
  mode:'乡村道路',distanceKm:5.948955,scope:'candidate-geographic-link'
 });
 for(const key of ['shipment','operatingWeather'])assert.equal(p[key],null);
 assert.equal(p.parcelSuitability,'unknown');
});
test('ferry handoff never silently becomes a road or a scheduled shipment',()=>{
 const p=surveyRuralProduce('YD-YJ-05/village/0036',check());
 assert.equal(p.firstHandoff.mode,'渡轮');
 assert.equal(p.firstHandoff.distanceKm,30.119508);
 assert.equal(p.shipment,null);
});
test('nonrural or invalid coordinates are not fabricated, repeated reads leave clock untouched',()=>{
 assert.equal(surveyRuralProduce('missing',check()).reason,'not-a-rural-settlement');
 assert.equal(surveyRuralProduce('YD-XL-XLC/main/0001',check()).firstHandoff,null);
 assert.throws(()=>surveyRuralProduce(village),/eventId/);
 const clock=check(50000,true);
 const first=surveyRuralProduce(village,clock);
 assert.deepEqual(surveyRuralProduce(village,clock),first);
 assert.equal(first.worldMs,50000);
 assert.equal(clock.clock.worldMs,50000);
 assert.equal(first.operatingWeather,null);
});
