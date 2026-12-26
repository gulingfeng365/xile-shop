// Real XL-GEO + G09 map + existing private employment owners. No accounts.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {academicFixture} from './xl32-g08-academic-fixture.mjs';
import {campusMap,courseFor,students,preparePreschoolMap} from './xl32-g08-academic-campus-fixture.mjs';
import {serviceCoverage} from '../development/society/world63-academic-service-coverage.mjs';
import {planServiceRound} from '../development/society/world63-academic-service-capacity.mjs';
import {readTeamCapacity} from '../development/society/world63-academic-service-capacity-d1.mjs';
import {campusVenue} from '../development/society/world63-academic-service-campus-places.mjs';
import {academicScope,academicSite,academicDistrict,faculty,planAcademicUnit} from '../development/society/world63-academic-service-plan.mjs';
import {academicOperator,initializeAcademicService} from '../development/society/world63-academic-service-bootstrap.mjs';
import {occupationCapacityPlan,populationGroup,occupationScope} from '../development/society/world63-occupation-roster.mjs';
import {districtSites,developmentEntrance,develop,settleSites} from '../site/city2d-development.js';

const workplaces=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
const planURL=new URL(process.env.XILE_HEALTH_PLAN??'../development/society/world63-health-service-plan.mjs',import.meta.url);
const health=await import(planURL);
const {healthOperator,initializeHealthService}=await import(new URL('world63-health-service-bootstrap.mjs',planURL));
const {healthFixture}=await import(new URL('../../tools/xl32-g08-health-fixture.mjs',planURL));
assert.equal(process.env.CITY_NATIONAL,'1');
const cities=new URL('../design/world/cities/',import.meta.url);
const files=readdirSync(cities).filter(s=>s.endsWith('.json')).map(s=>JSON.parse(readFileSync(new URL(s,cities),'utf8')));
const coverage=serviceCoverage(files);
const pass=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
const empty=()=>({others:[],reservations:[]});

test('63 cities, 296 distinct districts, no materialization, no duplicate shared facilities',()=>{
 assert.equal(coverage.cities.length,63);assert.equal(coverage.districts.length,296);
 assert.equal(coverage.sceneEntities,0);assert.equal(coverage.registered,null);
 assert.deepEqual(coverage.totals,{population:25000000,pupilDemand:4008673,clinicDemand:309140,
  schoolSeats:4302700,clinicVisitsDay:544380,sharedSchools:668,sharedClinics:4,school:4394,college:98,
  vocational:315,research:65,hospital:237,clinic:9069,healthVacancies:68206,educationVacancies:79010});
 assert.equal(coverage.area(2,academicDistrict).educationVacancies,158);
 assert.equal(coverage.area(1,academicDistrict),null);
 assert.equal(coverage.area(1,health.healthDistrict).clinicDemand,3384);
 assert.throws(()=>serviceCoverage([...files.slice(1),files[1]]));
 const changed=files.slice(),d=structuredClone(files[0]);changed[0]=d;
 d.city.schoolSeats+=850;d.districts[0].schoolSeats+=850;
 assert.throws(()=>serviceCoverage(changed));
});

for(const medical of [false,true])test((medical?'hospital':'university')+' budget and POP qualifications use the actual D1 snapshots',async t=>{
 const f=medical?healthFixture(t):academicFixture(t);
 const {plotId}=medical?health.healthSite:academicSite;
 const scope=medical?health.healthScope:academicScope;
 const seed=medical?await initializeHealthService(f.db,healthOperator):await initializeAcademicService(f.db,academicOperator);
 pass(seed);
 const map=campusMap(),approvedRoles=medical?health.healthTeam.map(p=>p.roleKey):faculty.map(p=>p.key);
 const config={approved:true,jurisdictionApproved:true,syntheticOnly:true,formal:false,currency:'联邦币',approvedRoles,
  shiftBudget:seed.isolatedBudget,catchment:'fixture-registration',demand:60,visitCapacity:60,entryQualified:true,
  rooms:{[plotId+':1']:empty(),[plotId+':2']:empty()}};
 const inspect=(extra={})=>readTeamCapacity({scope,db:f.db,map,workplaces,health,coverage,
  readApproval:h=>({...h,...config,...extra})});
 const snapshot=()=>f.sql.prepare('SELECT revision,body FROM pop_pilot_economy_head').get();
 const prior=snapshot(),plan=pass(await inspect());
 assert.equal(plan.proposedPosts,approvedRoles.length,JSON.stringify(plan));
 assert.equal(plan.projectedCost,medical?178:58);assert.equal(plan.trialAssignments,0);
 const [u]=plan.units;
 assert.deepEqual(u.missing,[]);
 assert.equal(medical?u.plannedVisits:u.plannedSeats,1);
 if(!medical)assert.equal(u.plannedPlacements,1);
 assert.deepEqual([plan.hires,plan.paid,plan.services,plan.admitted,plan.licensesIssued,plan.registered],[0,0,0,0,0,null]);
 assert.equal(JSON.stringify(plan).includes('local-'),false);
 assert.equal((await inspect({worldVersion:4})).ok,false);
 assert.equal((await inspect({shiftBudget:seed.isolatedBudget+1})).ok,false);
 assert.equal((await inspect({approved:false})).ok,false);
 assert.equal((await inspect({jurisdictionApproved:false})).ok,false);
 assert.equal((await inspect({approvedRoles:[...approvedRoles,'extra:unknown']})).ok,false);
 assert.equal(pass(await inspect({shiftBudget:0})).proposedPosts,0);
 const missing=pass(await inspect({approvedRoles:approvedRoles.filter(k=>k!=='base:0')})).units[0];
 assert.equal(medical?missing.plannedVisits:missing.plannedSeats,0);
 const rooms=structuredClone(config.rooms),room=plotId+(medical?':1':':2');
 rooms[room].others=[{room,position:[420,250]}];
 const occupied=pass(await inspect({rooms})).units[0];
 assert.equal(occupied.posts.find(p=>p.roleKey==='base:0').blocked,'unavailable-station');
 assert.equal(medical?occupied.plannedVisits:occupied.plannedSeats,0);
 rooms[room].others=[];rooms[room].reservations=[room+'/'+(medical?'waiting':'student')];
 const crowded=pass(await inspect({rooms})).units[0];
 assert.equal(medical?crowded.plannedVisits:crowded.plannedSeats,0);
 f.sql.exec('SAVEPOINT supply;'+(medical?'UPDATE pop_pilot_health_visit SET nursing_kits=0':'UPDATE pop_pilot_academic_course SET notebooks=0'));
 const supply=pass(await inspect()).units[0];
 assert.equal(medical?supply.plannedVisits:supply.plannedSeats,0);
 f.sql.exec('ROLLBACK TO supply; RELEASE supply');
 f.open();
 assert.deepEqual(pass(await inspect()),plan);assert.deepEqual(snapshot(),prior);
 if(medical){
  const r=pass(await f.owner().view());assert.equal(r.next.action,'seek-work');
  pass(await f.owner().act(f.cmd(r.next)));
  const after=pass(await inspect());assert.equal(after.trialAssignments,1);assert.equal(after.proposedPosts,10);
  assert.equal(after.paid,0);
 }
 f.sql.exec('CREATE TABLE formal_player_sentinel(id INTEGER)');
 assert.equal((await inspect()).ok,false);
});

const roster=occupationCapacityPlan();
const city=2,sector=5,districtId=academicDistrict;
const scope={pilotId:'trial-capacity',epoch:'synthetic.capacity.v1',mode:'isolated-nonplayer-v1'};
const head={epochId:scope.epoch,worldVersion:3,sceneRevision:2,worldMs:1_800_000_000_000,paused:false};

// Explicit unmaterialized test cohort. The D1 tests above exercise real
// quotes. Here alter one limit at a time without changing any ledger.
function isolated(map,unit,policies,rooms){
 const g=populationGroup(roster,city,districtId);
 g.counts.unemployed=3;g.counts.minor=6;g.counts.unclassified-=9;g.pinned={...g.counts,unemployed:0};
 const seekers=policies.map((r,i)=>({id:'cohort-'+i,count:1,revision:1,city,districtId,age:30,
  qualificationVerified:true,education:20,experience:10,minWage:2,certificates:r.policy.certificates,
  status:'unemployed',job:null,preferences:Array(12).fill(0)}));
 const approval={epochId:head.epochId,worldVersion:head.worldVersion,sceneRevision:head.sceneRevision,sampleWorldMs:head.worldMs,
  pilotId:scope.pilotId,approved:true,syntheticOnly:true,formal:false,workingAge:18,retirementAge:65,city,districtId,
  currency:'联邦币',shiftBudget:100,groupRevision:g.revision,economyRevision:4,seekers,units:[unit],rooms};
 const snapshot={formal:false,revision:4,population:(i,d)=>i===city&&d===districtId?g:null,
  quote:(employerId,key)=>{
   const r=policies.find(p=>p.key===key),u=approval.units.find(x=>x.employerId===employerId);
   if(!r||!u)return null;
   return {formal:false,employerRevision:1,vacancies:1,verifiedIncumbents:0,plannedPlacements:0,
    affordableShifts:Math.floor(100/r.wage),evidence:{scope:occupationScope,kind:'cohort-transition',
     employerVerified:true,city,districtId,sector:u.sector,roleKey:r.key,wagePerShift:r.wage,currency:r.currency,
     openings:1,employerId,employerRevision:1}};
  }};
 return {approval,g,run:()=>planServiceRound({scope,head,snapshot,map,workplaces,health,coverage,approval})};
}
const org={approved:true,jurisdictionApproved:true,city,districtId,capacity:2,revision:1,
 employerId:'pilot:trial-capacity:campus',catchment:'approved-cohort-first',shiftBudget:100};
const post=(site,roleKey,supportApproved=false)=>({approved:true,roleKey,plotId:site.room.split(':')[0],
 floor:Number(site.room.split(':')[1]),stationId:site.id,supportApproved});
function schoolTrial(map,row){
 const course=courseFor(row),site=campusVenue(map,workplaces,course);
 const office=workplaces.workplaceSpace(map,academicSite.plotId,1);
 const registrar=office.stations.find(s=>s.key==='counter');
 const posts=[post(site.staff,site.roleKey),post(registrar,'base:3',true)];
 const unit={...course,...org,sector,notebooks:1,seats:850,placements:1,
  intake:[{id:'approved-pupils',age:row[2],guardianApproved:true,count:6,entryQualified:true}],posts};
 const policies=planAcademicUnit({kind:course.kind,population:50461,pupilDemand:8121,eligibleLearners:6,studentSeats:1,
  trainingSeats:0,staffStations:2,shiftBudget:100,districtVacancies:158,approvedRoles:posts.map(p=>p.roleKey)})
  .posts.filter(p=>posts.some(b=>b.roleKey===p.key));
 return isolated(map,unit,policies,{[site.room]:empty(),[registrar.room]:empty()});
}

test('one physical primary pupil and teacher, shared registry, disjoint cohort and real career thresholds',()=>{
 const map=campusMap();
 const trial=()=>schoolTrial(map,students[1]);
 const first=trial(),plan=pass(first.run()),[primary]=plan.units;
 assert.equal(primary.plannedSeats,1,JSON.stringify(plan));
 assert.equal(primary.eligibleLearners,6);assert.equal(primary.uncovered,5);
 assert.equal(plan.projectedCost,30);assert.equal(plan.proposedPosts,2);
 const serialized=JSON.stringify(first.approval);
 assert.deepEqual(pass(first.run()),plan);
 assert.equal(JSON.stringify(first.approval),serialized);
 for(const patch of [{age:17},{age:65},{education:8},{certificates:[]},{minWage:1000},{experience:0}]){
  const f=trial();
  Object.assign(f.approval.seekers[0],patch);
  const row=pass(f.run()).units[0];
  assert.equal(row.posts[0].blocked,'no-qualified-candidate',JSON.stringify(patch));assert.equal(row.plannedSeats,0);
 }
 for(const patch of [{entryQualified:false},{age:5},{guardianApproved:false}]){
  const f=trial();Object.assign(f.approval.units[0].intake[0],patch);
  assert.equal(pass(f.run()).units[0].plannedSeats,0);
 }
 const stale=trial();stale.g.revision++;
 assert.equal(stale.run().ok,false);
 const full=trial();full.g.jobs[5]=full.g.counts['employed:5'];
 assert.equal(pass(full.run()).proposedPosts,0);
 const one=trial();one.approval.shiftBudget=16;
 assert.equal(pass(one.run()).projectedCost,16);assert.equal(pass(one.run()).units[0].plannedSeats,0);
 const unlicensed=trial();unlicensed.approval.units[0].posts[1].supportApproved=false;
 assert.equal(pass(unlicensed.run()).units[0].plannedSeats,0);
 const duplicate=trial(),copy=structuredClone(duplicate.approval.units[0]);
 copy.employerId+='-branch';copy.catchment+='-other';duplicate.approval.units.push(copy);
 assert.equal(duplicate.run().ok,false);
 copy.intake[0].id='distinct-pupils';copy.intake[0].count=1;
 assert.equal(duplicate.run().ok,false);
 duplicate.approval.units[0].intake[0].count=5;
 const conflict=pass(duplicate.run());assert.equal(conflict.proposedPosts,2);
 assert.equal(conflict.units[1].visitorSpaceAvailable,false);assert.equal(conflict.units[1].plannedSeats,0);
 const merged=trial(),[generalist,registrar]=merged.approval.seekers;
 generalist.certificates=[...generalist.certificates,...registrar.certificates];
 merged.approval.seekers=[generalist];
 assert.equal(pass(merged.run()).proposedPosts,1);
 merged.approval.seekers.push({...generalist,id:'other-applicant',certificates:[generalist.certificates[0]]});
 assert.equal(pass(merged.run()).proposedPosts,2);
});

test('community classroom cannot double its instructor station to satisfy a required preschool aide',()=>{
 const map=campusMap();preparePreschoolMap(map);
 const f=schoolTrial(map,students[0]),plan=pass(f.run());
 assert.equal(plan.units[0].plannedSeats,0);assert.ok(plan.units[0].missing.includes('extra:assistant-teacher'));
});

test('completed community clinic shares one reception position, cannot bill as a staffed hospital',()=>{
 const map=campusMap(),plot=districtSites.find(q=>q.city===city&&q.phase==='vacant');
 const model={now:head.worldMs,firms:[{city,sector:9,open:true,stock:3,cash:0,name:'合成演练营造社'}]};
 const [fee]=develop(model,{id:plot.id,kind:2},developmentEntrance(plot.id),(ok,r)=>assert.ok(ok,r));
 assert.equal(fee,-420);map.syncSites(model.development);
 assert.equal(workplaces.workplaceSpace(map,plot.id,1),null);
 assert.ok(settleSites(model,model.now+1800000));map.syncSites(model.development);
 // This standalone clinic faces the carriageway. After the neighbouring
 // derelict lot is legitimately redeveloped the actual approach changes.
 assert.equal(workplaces.workplaceSpace(map,plot.id,1),null);
 const neighbour=districtSites.find(q=>q.key===plot.key&&q.phase==='derelict');
 model.now+=1800000;
 for(const [kind,price,duration] of [[-1,60,600000],[3,320,1800000]]){
  const [cash]=develop(model,{id:neighbour.id,kind},developmentEntrance(neighbour.id),(ok,r)=>assert.ok(ok,r));
  assert.equal(cash,-price);model.now+=duration;
  assert.ok(settleSites(model,model.now));map.syncSites(model.development);
 }
 assert.equal(model.firms[0].cash,800);
 const clinic=workplaces.workplaceSpace(map,plot.id,1);
 const reception=clinic.stations.find(s=>s.key==='reception');
 const keys=['extra:medical-receptionist','extra:family-doctor'];
 const policies=health.healthPolicies().filter(r=>keys.includes(r.key));
 const unit={...org,sector:4,kind:'clinic',plotId:plot.id,demand:200,visitCapacity:200,
  supplies:{forms:9,nursingKits:2,labPacks:2,stock:2},roleDemand:Object.fromEntries(keys.map(k=>[k,60])),
  posts:keys.map(key=>post(reception,key))};
 const f=isolated(map,unit,policies,{[clinic.room]:empty()});
 const round=pass(f.run()),[u]=round.units;
 assert.equal(u.policyCeiling,60);assert.equal(u.proposedPosts,1);assert.equal(u.plannedReception,9);
 assert.equal(u.posts[1].blocked,'unavailable-station');assert.equal(u.plannedVisits,0);assert.equal(round.paid,0);
 const second=structuredClone(unit);second.employerId+='-2';f.approval.units.push(second);
 assert.equal(f.run().ok,false);second.catchment+='-2';second.demand=500;
 assert.equal(f.run().ok,false); // 200 + 500 exceeds the district's 659.
 second.demand=100;
 assert.equal(pass(f.run()).proposedPosts,1);
});
