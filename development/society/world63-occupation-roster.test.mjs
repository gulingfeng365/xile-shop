import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {occupationScope as scope,occupationCapacityPlan,populationGroup,movePopulationGroup,occupationRole,isolatedOccupationRoster} from './world63-occupation-roster.mjs';
import {identity} from '../../site/city2d-routine.js';import {wards} from '../../site/city2d-atlas.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const all=occupationCapacityPlan(),city=0,districtId=all.cities[0].occupations[0].districts[0].id;
const extra=[{sector:9,key:'extra:cleaner',title:'保洁员',duty:'公共区域清洁',proposed:true}];
const shifts=[{startMinute:0,durationMinutes:480},{startMinute:480,durationMinutes:480},{startMinute:960,durationMinutes:480}];
const evidence={scope,kind:'cohort-transition',approved:true,eligibilityVerified:true,qualificationVerified:true,employerVerified:true,city,districtId,sector:4,wagePerShift:20,currency:'联邦币',openings:20};
function adults(n){
 const w=wards.find(q=>q.city===city),ids=[];
 for(let i=0;i<200&&ids.length<n;i++){const id='local-'+w.i+'-'+w.j+'-'+i,p=identity(id);if(p&&!p.student)ids.push(id)}
 assert.equal(ids.length,n);return ids;
}
test('actual national occupation model covers 63 cities, 296 districts and all 12 industries without double counting population',()=>{
 assert.equal(all.cities.length,63);assert.equal(all.cities.flatMap(c=>c.occupations).length,756);
 assert.equal(all.cities.flatMap(c=>c.occupations.flatMap(s=>s.districts)).length,3552);
 assert.equal(all.totalPopulation,25000000);assert.equal(all.modeledJobs,12678963);assert.equal(all.modeledWorkers,11791445);
 assert.equal(all.newRosterRecords,0);assert.equal(all.reservedExistingFixedSlots,3780);
 assert.equal(all.target,11791445);assert.equal(all.formal,false);
 for(const c of all.cities)for(const s of c.occupations)for(const d of s.districts)assert.ok(d.target<=d.modeledWorkers&&d.target<=d.modeledJobs);
 assert.equal(occupationRole({sector:4},'base:0').title,'医生');assert.equal(occupationRole({sector:5},'base:0').title,'教师');assert.equal(occupationRole({sector:8},'base:0').title,'公交司机');
 assert.equal(occupationRole({sector:9,form:'物业公司'},'base:1').title,'设施管理员');
 assert.equal(occupationRole({sector:9},'extra:cleaner',[]),null);
 assert.equal(occupationRole({sector:9},'extra:cleaner',extra).title,'保洁员');
});
test('POP counts conserve population and treat the unclassified residual honestly; transitions need real qualifications, wages and vacancies',()=>{
 const raw=populationGroup(all,city,districtId);
 assert.equal(raw.counts.minor,0);assert.equal(raw.counts.unemployed,0);assert.ok(raw.counts.unclassified>0,'unclassified not a fabricated unemployment count');
 assert.equal(Object.values(raw.counts).reduce((a,b)=>a+b,0),raw.population);
 assert.equal(populationGroup(all,city,districtId,{minor:1,retired:0,unemployed:0,otherInactive:0,unclassified:0}),null);
 const split={minor:1000,retired:500,unemployed:100,otherInactive:0,unclassified:raw.counts.unclassified-1600};
 const q=populationGroup(all,city,districtId,split),request={from:'unemployed',to:'employed:4',count:10,expectedRevision:0};
 const next=movePopulationGroup(q,request,evidence,0);assert.ok(next);
 assert.equal(next.counts.unemployed,90);assert.equal(next.counts['employed:4'],q.counts['employed:4']+10);assert.equal(next.population,q.population);
 assert.equal(Object.values(next.counts).reduce((a,b)=>a+b,0),q.population);
 for(const bad of [{...evidence,qualificationVerified:false},{...evidence,employerVerified:false},{...evidence,wagePerShift:-1},{...evidence,openings:1},{...evidence,districtId:'fake'},{...evidence,currency:'券'}])assert.equal(movePopulationGroup(q,request,bad,0),null);
 assert.equal(movePopulationGroup(q,{...request,from:'minor'},evidence,0),null);
 assert.equal(movePopulationGroup(q,{...request,from:'unclassified'},evidence,0),null);
 assert.equal(movePopulationGroup(q,{...request,count:101},evidence,0),null);
 assert.equal(movePopulationGroup(q,{...request,expectedRevision:1},evidence,0),null);
 const retired=movePopulationGroup(next,{from:'employed:4',to:'retired',count:1,expectedRevision:1},{...evidence,reason:'retirement'},0);
 assert.equal(retired.counts.retired,501);assert.equal(Object.values(retired.counts).reduce((a,b)=>a+b,0),q.population);
});
test('shared actual-ID roster protects cross-occupation exclusivity, employer roles, group representation, shifts, and stale release',()=>{
 const ids=adults(7),roles=['base:0','base:0','base:0','base:0','base:0','extra:cleaner'],sector=[4,4,4,5,8,9];
 const employers=new Map();
 for(const k of [4,5,8,9]){
  const role=k===9?'extra:cleaner':'base:0';
  employers.set('fixture-'+k,{scope,kind:'employer',existing:true,id:'fixture-'+k,open:true,city,districtId,sector:k,revision:1,capacity:k===4?3:k===5?2:1,availableVacancies:k===4?3:k===5?2:1,approvedRoles:[role],wageOffers:{[role]:20},currency:'联邦币',
   shifts:k===4?shifts:[{startMinute:480,durationMinutes:480}]});
 }
 const person=(id,k,role,rev=1)=>({scope,kind:'npc',existing:true,id,city,districtId,sector:k,roleKey:role,employerId:'fixture-'+k,generation:1,revision:rev,employerRevision:1,approved:true,assignment:'occupation',group:'employed',workingEligible:true,qualificationVerified:true});
 const auth=new Map(ids.slice(0,6).map((id,i)=>[id,person(id,sector[i],roles[i])]));
 const root=mkdtempSync(join(tmpdir(),'occupation-core-')),path=join(root,'isolated.sqlite'),a=new DatabaseSync(path),b=new DatabaseSync(path);
 let cohort=populationGroup(all,city,districtId);
 try{
  const opts={requestedScope:scope,readIdentity:id=>auth.get(id),readEmployer:id=>employers.get(id),additionalRoles:extra,plan:all,readPopulationGroup:()=>cohort};
  const mixed=new DatabaseSync(':memory:');mixed.exec('CREATE TABLE players(id TEXT)');assert.throws(()=>isolatedOccupationRoster(mixed,opts),/dedicated/);mixed.close();
  const legacy=new DatabaseSync(':memory:');legacy.exec('CREATE TABLE isolated_police_roster(id TEXT)');assert.throws(()=>isolatedOccupationRoster(legacy,opts),/legacy/);legacy.close();
  const x=isolatedOccupationRoster(a,opts),y=isolatedOccupationRoster(b,opts);
  assert.equal(x.population(city,districtId).registered['employed:4'],0);
  for(let i=0;i<6;i++){const row=x.enroll(auth.get(ids[i]));assert.equal(row.id,ids[i]);assert.equal(row.role.isolatedAuthorizedWage,20);if(i<3)assert.equal(row.shiftGroup,i);}
  assert.equal(y.enroll(auth.get(ids[0])),null);
  auth.set(ids[6],{...person(ids[6],4,'base:0'),qualificationVerified:false});assert.equal(y.enroll(auth.get(ids[6])),null);
  auth.set(ids[6],person(ids[6],4,'base:0'));assert.equal(y.enroll(auth.get(ids[6])),null,'actual employer capacity');
  assert.equal(y.enroll({...auth.get(ids[5]),districtId:'other'}),null);
  for(const t of [0,8*3600000,16*3600000]){
   const rows=y.district({city,districtId,sector:4,worldMs:t});assert.equal(rows.length,3);assert.equal(rows.filter(q=>q.shift.onDuty).length,1);
   assert.ok(rows.every(q=>!q.formal&&!q.shift.formalPresence&&!q.shift.dispatchEligible));
  }
  assert.equal(y.district({city,districtId,worldMs:0,limit:2}).length,2);
  assert.equal(y.population(city,districtId).registered['employed:4'],3);
  const raw=cohort;cohort=populationGroup(all,city,districtId,{minor:0,retired:0,unemployed:10,otherInactive:0,unclassified:raw.counts.unclassified-10});
  const flow={from:'unemployed',to:'employed:5',count:1,expectedRevision:0},quote={...evidence,sector:5,employerId:'fixture-5',employerRevision:1,roleKey:'base:0',openings:1};
  assert.ok(y.transition(cohort,flow,quote),'verified actual employer and open vacancy');
  assert.equal(y.transition(cohort,flow,{...quote,openings:2}),null,'cannot exceed employer vacancy after named assignments');
  assert.equal(y.transition(cohort,flow,{...quote,employerId:'modeled-unbuilt-enterprise'}),null,'a modeled business is not an authoritative employer');
  assert.equal(y.transition(cohort,flow,{...quote,wagePerShift:999}),null,'cannot forge wage quote');
  assert.equal(y.population(city,districtId).unmaterialized['employed:4'],cohort.counts['employed:4']-3);
  assert.equal(y.transition(cohort,{from:'employed:4',to:'unemployed',count:cohort.counts['employed:4'],expectedRevision:0},evidence),null,'must not remove still registered identities from cohort');
  // Formal identity authority ceases to match; stale row must never project as working.
  auth.set(ids[0],person(ids[0],5,'base:0',2));
  assert.equal(y.enroll(auth.get(ids[0])),null,'cross-sector duplicate rejected');
  assert.equal(y.district({city,districtId,sector:4,worldMs:0}).find(q=>q.id===ids[0]).shift,null);
  auth.set(ids[0],{...person(ids[0],4,'base:0',2),assignmentEnded:true});
  assert.equal(y.endAssignment(ids[0]),true);assert.equal(y.endAssignment(ids[0]),false);
  auth.set(ids[0],{...person(ids[0],4,'base:0',2)});assert.equal(y.enroll(auth.get(ids[0])),null,'stale authorization cannot resurrect ended job');
  auth.set(ids[0],person(ids[0],4,'base:0',3));assert.ok(y.enroll(auth.get(ids[0])));
  employers.get('fixture-4').revision=2;
  assert.equal(y.district({city,districtId,sector:4,worldMs:0}).find(q=>q.id===ids[0]).shift,null,'changed employer invalidates projection');
 }finally{a.close();b.close();rmSync(root,{recursive:true,force:true})}
});
