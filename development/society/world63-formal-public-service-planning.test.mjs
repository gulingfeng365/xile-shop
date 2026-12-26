import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {schools} from '../../site/city2d-schools.js';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {formalPublicServicesAuthority as A,readFormalPublicServiceCity,prepareFormalPublicServiceDuty,projectPublicServiceAgeDemand,projectPublicServiceProcessedAgeEvidence} from './world63-formal-public-service-planning.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,scope={epochId,epochAt},api='/api/world/world63/society',base='https://fixture-public-service.invalid';
const empty=n=>({age0to5:0,age6to11:0,age12to14:0,age15to17:0,age18to22:0,age23to64:n,age65plus:0,unknown:0});
test('bounded 19M / 296 district age planning scale fixture; historical political count and denominator mismatch refused',()=>{
 const ds=populationIndexInfo().districts;assert.equal(ds.length,296);
 let prior=0,seen=0,count=0;const allocate=ds.map((d,i)=>{const next=Math.floor(19000000*(i+1)/ds.length),admitted=next-prior;prior=next;return {city:d.city,district:d.district,admitted}});
 for(let city=0;city<63;city++){
  const groups=allocate.filter(d=>d.city===city),q={...scope,city,worldVersion:7,authorityWorldMs:now},verifiedScope={manifestId:'fixture-approved-C38-current-head',districts:groups.map(({district,admitted})=>({district,admitted}))};
  const rows=groups.map(d=>{const n=d.admitted,k=Math.floor(n/5);return {district:d.district,admitted:n,age:{...empty(n-3*k),age6to11:k,age12to14:k,age15to17:k}}});
  const receipt={...q,manifestId:verifiedScope.manifestId,source:'formal-c38-current-birth-cohort',scope:'admitted-current-age-only',verified:true,committed:true,admitted:groups.reduce((x,d)=>x+d.admitted,0),districts:rows};
  const p=projectPublicServiceAgeDemand(q,verifiedScope,receipt,A);assert.ok(p);assert.equal(p.actualEmployment,null);assert.equal(p.actualEnrollments,null);assert.equal(p.actualAttendance,null);assert.equal(p.planningOnly,true);
  assert.equal(p.potentialEducation.primary+p.potentialEducation.lowerSecondary+p.potentialEducation.upperSecondary+p.potentialAdultResidents,p.admitted);
  assert.equal(projectPublicServiceAgeDemand(q,verifiedScope,{...receipt,source:'nationwide-referendum-only'},A),null);
  assert.equal(projectPublicServiceAgeDemand(q,verifiedScope,{...receipt,admitted:receipt.admitted+1},A),null);
  assert.equal(projectPublicServiceAgeDemand(q,verifiedScope,receipt,Symbol()),null);
  count+=p.admitted;seen+=rows.length;
 }
 assert.equal(seen,296);assert.equal(count,19000000); // synthetic numeric scale, not real admission
});
test('real signed formal city workload, actual mapped two public-service sectors and bounded physical shift; no simulated employees',async t=>{
 const env=sandbox(),raw=env.db,db=env.XILE_DB,resident=await guest(raw),clerk=await guest(raw);t.after(()=>raw.close());
 const state=create(now);state.people[resident.id]={...newBlankPlayer(),cid:'fixture-public-resident',generation:1};
 state.people[clerk.id]={...newBlankPlayer(),cid:'fixture-public-clerk',generation:1,firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}};state.firms[0].staff=[clerk.id];
 state.labour={};state.seeking={};
 raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,state,7));
 raw.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8'));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({});
 const ask=(path,token,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',Cookie:'__Host-xile_session='+token},...(body?{body:JSON.stringify(body)}:{})}),env);
 const ok=async(path,token,body)=>{const r=await ask(path,token,body),s=await r.text();assert.equal(r.status,200,s.slice(0,500));return JSON.parse(s)};
 const me=await ok(api,resident.token);assert.ok(me.visualReturnScope);
 await ok(api+'/presence',resident.token,{room:'district-0-0:1',x:420,y:250});
 await ok(api,resident.token,{type:'works',op:'municipal-submit',city:0,kind:'identity-copy',scope:me.visualReturnScope,request:'public-service-fixture-apply'});
 const primary=schools.find(x=>x.city===0&&x.stage===0);assert.ok(primary);
 await ok(api,resident.token,{type:'school',op:'enroll',person:'self',target:primary.index,request:'public-service-fixture-enroll-self'});
 await ok(api,resident.token,{type:'school',op:'enroll',person:'child',target:primary.index,request:'public-service-fixture-enroll-child'});
 const before={changes:raw.prepare('SELECT total_changes() n').get().n,balances:raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),events:raw.prepare('SELECT count(*) n FROM society_pop_events').get().n};
 const shiftStart=(()=>{const a=identity('civic-2');for(let t=now+600000;t<now+80000000;t+=60000){const p=routinePhase(a,t);if(![0,1].includes(p.index)&&p.remainingMs>600000)return t}throw Error('physical free window not found')})(),q={...scope,uid:resident.id,city:0,processedMs:now,worldVersion:raw.prepare('SELECT version FROM society_world').get().version,shiftStart,shiftEnd:shiftStart+300000};
 assert.equal((await readFormalPublicServiceCity(env,q,{},Symbol())).ok,false);
 const p=await readFormalPublicServiceCity(env,q,{},A);assert.equal(p.ok,true,JSON.stringify(p));
 assert.equal(p.population.nationwideFormalAdmittedRange,null);assert.equal(p.population.age,null);assert.equal(p.population.actualEmployment,null);assert.equal(p.municipal.actualPendingPlayerCaseRecords,1);
 const cityHall=p.municipal.facility;assert.equal(cityHall.verifiedBuiltFacility,true);assert.equal(cityHall.verifiedOpenFormalUnit,true);assert.equal(cityHall.verifiedExistingHumanRoster,true);assert.equal(cityHall.actualOnDuty,null);
 const occupied=cityHall.windows.find(x=>x.siteId.endsWith('/base-1'));assert.ok(occupied);assert.equal(occupied.physicalWindowAvailable,false);assert.ok(occupied.reservations.includes('human-role-reserved'));assert.equal(occupied.canAssign,false);
 const spare=cityHall.windows.find(x=>x.siteId.endsWith('/base-2'));assert.ok(spare);assert.equal(spare.physicalWindowAvailable,true);assert.equal(spare.actualVacancy,null);assert.equal(spare.canAssign,false);
 assert.equal(p.education.actualExistingSchoolingRecords.playerSelf,1);assert.equal(p.education.actualExistingSchoolingRecords.playerChild,1);
 const campuses=p.education.facilities.filter(x=>x.kind==='existing-school-catalogue-and-enrollment-site');assert.equal(campuses.length,18);assert.ok(campuses.some(x=>x.verifiedBuiltFacility));const enrolled=campuses.find(x=>x.school===primary.index);assert.equal(enrolled.currentSchoolingRecords.playerChild,1);assert.equal(enrolled.currentSchoolingRecords.playerSelf,1);assert.equal(enrolled.actualInstitutionCapacity,null);assert.equal(enrolled.employerId,null);assert.equal(enrolled.canAssign,false);
 const university=p.education.facilities.find(x=>x.kind==='education-fixed-university-unit');assert.ok(university.verifiedBuiltFacility);assert.ok(university.verifiedOpenFormalUnit);assert.ok(university.physicalStaffWorkstations>0);
 const go=await prepareFormalPublicServiceDuty(p,{...q,sector:0,ordinal:1,rangeApprovalId:'fixture-no-admission',postReceipt:'not-real',employerId:cityHall.employerId,siteId:spare.siteId,roleKey:'extra:archives-clerk',shiftStart,shiftEnd:q.shiftEnd}, {}, A);assert.equal(go.ok,false);assert.equal(go.writes,0);
 assert.equal((await readFormalPublicServiceCity(env,{...q,worldVersion:q.worldVersion-1},{},A)).ok,false);
 const after={changes:raw.prepare('SELECT total_changes() n').get().n,balances:raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),events:raw.prepare('SELECT count(*) n FROM society_pop_events').get().n};assert.deepEqual(after,before);
 t.diagnostic(JSON.stringify({actualMunicipalQueue:p.municipal.actualPendingPlayerCaseRecords,cityHallPhysicalStaff:cityHall.physicalStaffWorkstations,universityPhysicalStaff:university.physicalStaffWorkstations,verifiedMappedCampusCount:campuses.filter(x=>x.verifiedBuiltFacility).length,existingStudentRecords:p.education.actualExistingSchoolingRecords,actualOnDuty:null,allPlanningWrites:0}));
});

test('actual approved C38 processed-snapshot district age evidence stays explicitly non-live, stale snapshot rejected',()=>{
 const e=JSON.parse(readFileSync(new URL('./evidence/world63-c38-public-service-age-cohort-world3591.json',import.meta.url),'utf8'));
 assert.equal(e.verifiedAdmitted,600000);assert.equal(e.verifiedDistricts,296);assert.equal(e.potentialPrimary+e.potentialLowerSecondary+e.potentialUpperSecondary,83440);
 assert.equal(e.formalHeadRecheckAfter.worldVersion,e.worldVersion);assert.equal(e.formalHeadRecheckAfter.processedWorldMs,e.processedWorldMs);
 let count=0,school=0;
 for(let city=0;city<63;city++){
  const q={epochId:e.epochId,epochAt:e.epochAt,worldVersion:e.worldVersion,processedMs:e.processedWorldMs,city},
   scope={manifestId:e.manifestId,districts:e.districts.filter(d=>d.city===city).map(d=>({district:d.district,admitted:d.admitted}))};
  const p=projectPublicServiceProcessedAgeEvidence(q,scope,e,A);assert.ok(p);assert.equal(p.notLiveClockReceipt,true);assert.equal(p.actualEmployment,null);assert.equal(p.actualAttendance,null);
  assert.equal(projectPublicServiceAgeDemand({...q,authorityWorldMs:e.processedWorldMs},scope,e,A),null);
  assert.equal(projectPublicServiceProcessedAgeEvidence({...q,worldVersion:q.worldVersion+1},scope,e,A),null);
  count+=p.admitted;school+=p.potentialEducation.primary+p.potentialEducation.lowerSecondary+p.potentialEducation.upperSecondary;
 }
 assert.equal(count,600000);assert.equal(school,83440);
});
