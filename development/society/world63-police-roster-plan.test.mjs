import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {scope,policeCapacityPlan,isolatedPoliceRoster} from './world63-police-roster-plan.mjs';
import {occupationScope,isolatedOccupationRoster} from './world63-occupation-roster.mjs';
import {identity} from '../../site/city2d-routine.js';import {wards} from '../../site/city2d-atlas.js';
assert.equal(process.env.CITY_NATIONAL,'1');
test('actual 63 city 296 district population and public-safety employment capacity; no generated roster',()=>{
 const p=policeCapacityPlan();
 assert.equal(p.cities.length,63);assert.equal(p.cities.flatMap(c=>c.districts).length,296);assert.equal(p.totalPopulation,25000000);assert.equal(p.newRosterRecords,0);assert.equal(p.formal,false);
 for(const c of p.cities){assert.equal(c.reservedExistingFixed,5);assert.equal(c.maximumAdditional,c.target-5);for(const d of c.districts){assert.ok(d.target<=d.modeledPublicSafetyJobs&&d.target<=d.modeledPublicSafetyWorkers);}}
 const total=c=>p.cities.reduce((a,b)=>a+b[c],0);assert.equal(total('modeledPublicSafetyJobs'),216539);assert.equal(total('modeledPublicSafetyWorkers'),201378);
 assert.ok(p.cities[0].target>p.cities[1].target);assert.ok(policeCapacityPlan({per100k:100}).target<p.target);
 console.log('isolated target',p.target,'existing-fixed reserve',total('reservedExistingFixed'),'additional capacity',total('maximumAdditional'));
});
test('real existing identity enrollment requires matching explicit authority, avoids duplicates and shows only scheduled shifts',()=>{
 const plan=policeCapacityPlan(),city=0,districtId=plan.cities[0].districts[0].id,ward=wards.find(w=>w.city===city);
 const ids=[];for(let i=0;i<120&&ids.length<4;i++){const id='local-'+ward.i+'-'+ward.j+'-'+i,p=identity(id);if(p&&!p.student)ids.push(id)}assert.equal(ids.length,4);
 const approvals=new Map(ids.map(id=>[id,{scope,kind:'npc',id,existing:true,city,districtId,approved:true,assignment:'police',group:'employed',workingEligible:true,qualificationVerified:true,roleKey:'base:0',employerId:'fixed-police-fixture',generation:1,revision:7,employerRevision:1}]));
 const readIdentity=id=>approvals.get(id),readEmployer=id=>id==='fixed-police-fixture'?{scope,kind:'employer',id,city,districtId,sector:1,existing:true,open:true,capacity:3,availableVacancies:3,revision:1,approvedRoles:['base:0'],wageOffers:{'base:0':12},currency:'联邦币',shifts:[0,480,960].map(startMinute=>({startMinute,durationMinutes:480}))}:null,dir=mkdtempSync(join(tmpdir(),'isolated-police-roster-')),path=join(dir,'data.sqlite'),a=new DatabaseSync(path),b=new DatabaseSync(path);
 try{
  const mixed=new DatabaseSync(':memory:');mixed.exec('CREATE TABLE people(id TEXT)');assert.throws(()=>isolatedPoliceRoster(mixed,{requestedScope:scope,readIdentity,readEmployer,plan}),/dedicated/);mixed.close();
  assert.throws(()=>isolatedPoliceRoster(a,{requestedScope:'official',readIdentity,readEmployer,plan}),/isolated/);
  const opts={requestedScope:scope,readIdentity,readEmployer,plan},x=isolatedPoliceRoster(a,opts),y=isolatedPoliceRoster(b,opts);
  assert.equal(x.district(districtId,0).length,0,'planning is not enrollment');
  for(let k=0;k<3;k++){const q=x.enroll(approvals.get(ids[k]));assert.equal(q.id,ids[k]);assert.equal(q.shiftGroup,k);}
  assert.equal(y.enroll(approvals.get(ids[0])),null);assert.equal(y.enroll({...approvals.get(ids[0]),districtId:plan.cities[0].districts[1].id}),null);
  assert.equal(y.enroll({...approvals.get(ids[3]),revision:8}),null);
  assert.equal(y.enroll({id:'civic-6',city,districtId,generation:1,revision:7}),null,'fixed role not double counted');
  assert.equal(y.enroll({id:'local-99999-99999-0',city,districtId,generation:1,revision:7}),null);
  for(const t of [0,8*3600000,16*3600000]){
   const rows=y.district(districtId,t);assert.equal(rows.length,3);assert.equal(rows.filter(q=>q.shift?.onDuty).length,1);
   assert.ok(rows.every(q=>!q.formal&&!q.shift.formalPresence&&!q.shift.dispatchEligible));
  }
  assert.equal(y.district(districtId,0,{limit:2}).length,2);
  assert.deepEqual(a.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(q=>q.name),['isolated_occupation_roster'],'police is using common table');
  approvals.set(ids[0],{...approvals.get(ids[0]),revision:8});
  assert.equal(x.district(districtId,0).find(q=>q.id===ids[0]).shift,null,'outdated identity held, no active claim');
 }finally{a.close();b.close();rmSync(dir,{force:true,recursive:true})}
});
