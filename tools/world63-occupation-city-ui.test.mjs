import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeCityOccupationSummary} from '../site/city2d-occupation-panel.js';
import {patchOccupationCitySociety} from './world63-occupation-city-ui-patch.mjs';
const fixed=()=>({matchedEmployers:1,storedRecords:5,validRecords:5,civilFieldsPresent:0,missingRecords:0});
const empty=()=>({matchedEmployers:0,storedRecords:0,validRecords:0,civilFieldsPresent:0,missingRecords:0});
const fixture=()=>{
 const sectors=Array.from({length:12},(_,sector)=>({sector,baselineJobs:20,baselineEmployed:10,modelUnits:2,modelJobs:20,modelEmployed:9,
  roster:{fixed:fixed(),extended:sector===2?{...fixed(),storedRecords:3,validRecords:2,missingRecords:2}:empty(),verifiedNamedWorkers:null}}));
 return {ok:true,scope:'world63-city-pop-summary-v1',epochId:'national-initial-world.formal.v2',city:1,worldVersion:9,population:130,districtCount:3,
 baseline:{jobs:240,employed:120},savedSimulation:{jobs:240,employed:108,seeking:12,unclassified:10},registeredEmployment:null,
 demographics:{minor:null,retired:null,otherInactive:null},completePinnedCounts:false,formalPresence:false,sectors,
 roster:{geographicBasis:'registered-employer-city-not-residence',verifiedNamedWorkers:null,assignmentVerified:false,dispatchEligible:false,addedPopulation:0,
 fixed:{matchedEmployers:12,storedRecords:60,validRecords:60,civilFieldsPresent:0,missingRecords:0},
 extended:{matchedEmployers:1,storedRecords:3,validRecords:2,civilFieldsPresent:0,missingRecords:2},
 coverage:{complete:false,scope:'known-economic-roster-index-window-only',fixedExpectedEmployers:12,fixedUnavailableEmployers:0,extendedWindow:[756,818],extendedUnavailableFirmIdsInWindow:62}}}
};
test('preserve model seekers and unclassified independent from separate fixed/expanded roster',()=>{
 const x=normalizeCityOccupationSummary(fixture(),1);
 assert.equal(x.population,130);assert.equal(x.model.seeking,12);assert.equal(x.model.unclassified,10);
 assert.equal(x.roster.fixed.storedRecords,60);assert.equal(x.roster.extended.storedRecords,3);
 assert.equal(x.sectors.get(2).extended.validRecords,2);assert.equal(x.sectors.size,12);
});
test('reject wrong city, different epoch, malformed values, invented employment/presence, unsupported scope',()=>{
 for(const x of [null,{...fixture(),city:3},{...fixture(),worldVersion:'9'},{...fixture(),epochId:'wrong'},
 {...fixture(),registeredEmployment:0},{...fixture(),formalPresence:true},{...fixture(),completePinnedCounts:true},{...fixture(),scope:'fake'}])
 assert.equal(normalizeCityOccupationSummary(x,1),null);
});
test('reject broken conservation, duplicate sectors, false roster coverage and missing fields',()=>{
 for(const mutate of [
  x=>{x.savedSimulation.unclassified=0},x=>{x.savedSimulation.seeking=20},x=>{x.baseline.employed=130},
  x=>{x.sectors[2].sector=1},x=>{x.sectors[2].modelEmployed=12},
  x=>{x.roster.extended.storedRecords=7},x=>{x.roster.fixed.validRecords=61},
  x=>{x.roster.coverage.complete=true},x=>{x.roster.addedPopulation=63},x=>{delete x.sectors[3].roster.extended}
 ]){
  const x=fixture();mutate(x);assert.equal(normalizeCityOccupationSummary(x,1),null)
 }
});
test('explicit verified zeros are preserved, not unknown',()=>{
 const x=fixture();
 const q=x.sectors[2],e=q.roster.extended;
 e.storedRecords=0;e.validRecords=0;e.missingRecords=5;
 x.roster.extended={...e};
 const data=normalizeCityOccupationSummary(x,1);
 assert.equal(data.roster.extended.storedRecords,0);
});
if(process.env.XILE_PUBLIC_R467_SOCIETY)test('existing transformed owner asset exact edit preserves headers and old occupation feed',()=>{
 const old=readFileSync(process.env.XILE_PUBLIC_R467_SOCIETY,'utf8'),out=patchOccupationCitySociety(old);
 assert.deepEqual(out.match(/^const endpoint=.*$/gm),old.match(/^const endpoint=.*$/gm));
 assert.deepEqual(out.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')),old.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')));
 assert.match(out,/endpoint\+'\?feed=occupation-city&city='/);assert.match(out,/endpoint\+'\?feed=occupation&city='/);
 assert.match(out,/city2d-occupation-panel.js\?v=world63-pop-ui-v2/);
 assert.throws(()=>patchOccupationCitySociety(out),/anchor/);
});
