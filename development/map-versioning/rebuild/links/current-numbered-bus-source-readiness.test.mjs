import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';
import {reviewCurrentNumberedSurvey,reviewCurrentBusMount} from './current-numbered-bus-source-readiness.mjs';
test('current exact source survey is never formal route readiness',{skip:!process.env.XL_CURRENT_BUS_SURVEY},()=>{
 const s=readFileSync(process.env.XL_CURRENT_BUS_SURVEY,'utf8'),r=reviewCurrentNumberedSurvey(s);
 assert.equal(r.sourceSurveyRows,1813);assert.equal(r.cities,63);assert.equal(r.minHorizontalSpanM,13300);assert.equal(r.maxHorizontalSpanM,18620);
 assert.equal(r.perCity.reduce((n,c)=>n+c.horizontalSpanInTarget,0),1813);
 assert.equal(r.actualNumberedRoutes12To20KmVerified,0);assert.equal(r.actualFormalRouteCoverageCities,0);assert.equal(r.actualRouteEligibilityUnknownCities,63);
 for(const k of ['actualRouteDistanceVerified','actualStationChainVerified','actualVehicleAndDoorVerified','formalOperatingTransit','maySign','mayDeploy'])assert.equal(r[k],false);
 assert.throws(()=>reviewCurrentNumberedSurvey(s+' '));
});
test('wrong or missing original source is rejected without guessing',()=>{
 assert.throws(()=>reviewCurrentNumberedSurvey('export const survey={}'));
 assert.throws(()=>reviewCurrentBusMount({entry:'',runtime:''}));
});
