import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditDistrictSchoolNeed,runDistrictSchoolAudit} from './xl32-school-district-audit.mjs';
const age={age0to5:0,age6to11:1,age12to14:1,age15to17:0,age18to22:0,age23to64:1,age65plus:1,unknown:1};
const pop=[['A',20]], archive={scope:'admitted-processed-world-age-planning-only',notLiveClockReceipt:true,notEmploymentQualification:true,productionWrites:0,addedPopulation:0,verifiedDistricts:1,verifiedAdmitted:5,age,districts:[{district:'A',admitted:5,age}]};
test('scope and older residents stay distinct from school-age groups and capacity',()=>{
 const r=auditDistrictSchoolNeed(pop,archive,[{id:'s1',stage:0,district:'A',verified:true},{id:'s2',stage:1,district:'A',verified:false}]);
 assert.equal(r.baselinePopulation,20);assert.equal(r.verifiedAdmitted,5);assert.equal(r.mapped,1);assert.equal(r.unmapped.length,1);assert.equal(r.districts[0].potentialOlderResidents,1);assert.deepEqual(r.districts[0].potentialSchoolAge,{primary:1,lowerSecondary:1,upperSecondary:0});assert.equal(r.actualCapacity,null);assert.deepEqual(r.districts[0].campusesByStage,[1,0,0,0,0,0]);
});
test('reject duplicate population or campuses, incomplete or mismatched historical evidence',()=>{
 const audit=(a=archive,p=pop,e=[])=>auditDistrictSchoolNeed(p,a,e);
 assert.throws(()=>audit(archive,[...pop,...pop]));assert.throws(()=>audit({...archive,verifiedAdmitted:6}));assert.throws(()=>audit({...archive,notLiveClockReceipt:false}));assert.throws(()=>audit({...archive,districts:[]}));assert.throws(()=>audit({...archive,districts:[{district:'A',admitted:20,age}]}));assert.throws(()=>audit(archive,pop,[{id:'s',stage:0},{id:'s',stage:0}]));
});
test('formal national map resolves actual school entrance, site and district independently',()=>{
 const r=runDistrictSchoolAudit();assert.equal(r.baselinePopulation,25000000);assert.equal(r.verifiedAdmitted,600000);assert.equal(r.districts.length,296);assert.equal(r.mapped+r.unmapped.length,1134);assert.equal(r.unmapped.length,0);assert.equal(r.districts.reduce((n,d)=>n+d.campusesByStage.reduce((x,y)=>x+y,0),0),1134);assert.equal(r.districts.reduce((n,d)=>n+d.potentialSchoolAge.primary,0),49759);assert.equal(r.districts.filter(d=>d.potentialSchoolAge.primary>0&&!d.campusesByStage[0]).length,233);
});
