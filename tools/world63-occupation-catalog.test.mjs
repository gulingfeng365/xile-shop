import test from 'node:test';
import assert from 'node:assert/strict';
import {industries} from '../site/city2d-jobs.js';
import {additionalOccupationCatalog as catalog,roleCatalogForSector} from '../site/city2d-occupation-catalog.js';
import {occupationChoices,normalizeOccupationReadout,occupationReadoutSchema} from '../site/city2d-occupation-panel.js';
import {occupationCapacityPlan,populationGroup,occupationScope,occupationRole} from '../development/society/world63-occupation-roster.mjs';
import {careerScope,planCareerTransition} from '../development/society/world63-career-mobility.mjs';
test('12 industries have 60 base roles and 144 additional stable, distinct candidate occupations',()=>{
 assert.equal(industries.length,12);assert.equal(industries.reduce((n,i)=>n+i.jobs.length,0),60);
 assert.equal(catalog.length,144);assert.equal(new Set(catalog.map(r=>r.key)).size,144);
 assert.equal(new Set(catalog.map(r=>r.sector+':'+r.title)).size,144);
 for(let s=0;s<12;s++){
  assert.equal(roleCatalogForSector(s).length,12);
  for(const r of roleCatalogForSector(s)){
   assert.equal(occupationRole({sector:s},r.key,catalog).title,r.title);
   assert.equal(occupationRole({sector:(s+1)%12},r.key,catalog),null);
   assert.equal(occupationRole({sector:s},r.key,[]),null);
  }
 }
});
test('discoverability and verified directory remain separate without invented headcounts',()=>{
 const all=occupationChoices(industries,null);assert.equal(all.filter(x=>!x.occupation).length,12);
 assert.equal(all.filter(x=>x.planned).length,144);
 for(const title of ['保洁员','焊工','网约车司机','儿科医生','幼儿教师','厨师','法庭翻译员','农技员','酒店前台']){
  const r=all.find(x=>x.occupation===title);assert.equal(r.planned,true);assert.equal(r.modelWorkers,undefined);
 }
 const readout=normalizeOccupationReadout({schema:occupationReadoutSchema,city:0,scope:'official',verified:true,revision:7,source:'fixture',asOfWorldMs:4,rows:[{sector:9,occupation:'保洁员',rosterCount:0}]},{city:0});
 const row=occupationChoices(industries,readout,'保洁员')[0];assert.equal(row.planned,undefined);assert.equal(readout.rows.get('[9,"保洁员"]').rosterCount,0);
});
test('same existing career engine admits extra jobs only with employer-approved roles and qualifications',()=>{
 const model=occupationCapacityPlan(),d=model.cities[0].occupations[0].districts[0];
 const g=populationGroup(model,0,d.id);g.counts.unclassified-=1;g.counts.unemployed=1;g.pinned={...g.counts,unemployed:0};
 const role='extra:cleaner',c={id:'synthetic-candidate',revision:1,city:0,districtId:d.id,count:1,status:'unemployed',job:null,age:30,education:10,experience:2,minWage:12,certificates:[],preferences:Array(12).fill(0)};
 const x={scope:careerScope,formal:false,epoch:'synthetic.catalog.1',revision:0,workingAge:18,retirementAge:65,groups:[g],cohorts:[c],roleCatalog:catalog,employers:[]};
 const cmd={epoch:x.epoch,expectedRevision:0,cohortId:c.id,cohortRevision:1,action:'seek'};
 assert.equal(planCareerTransition(x,cmd).reason,'no-eligible-improving-vacancy');
 const e={id:'synthetic-cleaning',scope:occupationScope,kind:'employer',existing:true,open:true,city:0,districtId:d.id,sector:9,revision:1,currency:'联邦币',capacity:1,availableVacancies:1,approvedRoles:[role],wageOffers:{[role]:18},careerRoles:{[role]:{minAge:18,minEducation:8,minExperience:0,rank:1,openings:1,capacity:1,certificates:[]}}};
 x.employers.push(e);
 const accepted=planCareerTransition(x,cmd);assert.ok(accepted.ok,accepted.reason);assert.equal(accepted.receipt.roleKey,role);assert.equal(accepted.receipt.paid,0);assert.equal(accepted.next.groups[0].counts.unemployed,0);
 assert.equal(accepted.next.groups[0].population,g.population);
 x.roleCatalog=[];assert.equal(planCareerTransition(x,cmd).reason,'invalid-authority-snapshot');
});
