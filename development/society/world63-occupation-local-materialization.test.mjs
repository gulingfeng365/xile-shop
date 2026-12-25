import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {wards} from '../../site/city2d-atlas.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {address} from '../../site/city2d-jobs.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {byCity} from '../../site/city2d-employment.js';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {openIsolatedOccupationEconomy,occupationEconomyScope} from './world63-occupation-economy.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {careerPilotScope,readCareerPilotEvidence,prepareSyntheticCareerPilot,pilotEconomyPlan,evaluatePilotHire,pilotHireCommand} from './world63-career-pilot.mjs';
import {localMaterializationScope,buildExistingLocalParticipants,buildExistingLocalAttach,projectExistingLocalDuty} from './world63-occupation-local-materialization.mjs';
const city=0,sector=5,epoch='localpilot:case-01',districtId=byCity[city][0].id,worldVersion=25,approvalId='local-qa';
const epochId='national-initial-world.formal.v2',markets=byCity[city].filter(r=>r.id===districtId),plan=occupationCapacityPlan();
function mapLocals(n){
 const found=[];
 for(const ward of wards.filter(x=>x.city===city)){
  for(let slot=0;slot<160;slot++){
   const localId='local-'+ward.i+'-'+ward.j+'-'+slot,p=identity(localId);
   if(!p||p.student)continue;
   const q=readLocalResidentEvidence({city,localId});
   if(q.ok){found.push(q);if(found.length===n)return found}
  }
 }
 throw Error('not enough actual permanent residential map identities');
}
async function fixture(){
 const db=new DatabaseSync(':memory:'),ledger=new DatabaseSync(':memory:'),proofs=new Map();
 db.exec("CREATE TABLE society_world(singleton,version,body);CREATE TABLE society_receipts(request_id,actor,delta,command,version,world_ms);INSERT INTO society_receipts VALUES('national-initial-world.formal.v2','',0,'initial-national-world',2,5000)");
 const saved={format:2,labour:{[markets[8].key]:[0,-3]},seeking:{[districtId]:3}};
 db.prepare('INSERT INTO society_world VALUES(1,24,?)').run(JSON.stringify(saved));const adapter={prepare(sql){return {bind(...args){return {all:async()=>({results:db.prepare(sql).all(...args)})}}}}};
 const evidence=await readCareerPilotEvidence(adapter,{epochId,expectedVersion:24,city,districtId,firmIds:[]});
 assert.ok(evidence.ok,evidence.reason);
 const cohort={id:'pilot:'+approvalId,count:2,status:'unemployed',job:null,age:31,education:3,experience:10,minWage:10,certificates:[],preferences:Array(12).fill(0)};
 const pilot=prepareSyntheticCareerPilot(evidence,{scope:careerPilotScope,formal:false,id:approvalId,nonPlayerSynthetic:true,
   epochId,worldVersion:24,city,districtId,count:2,workingAge:18,retirementAge:65,cohort});
 assert.ok(pilot.ok,pilot.reason);
 const local=mapLocals(2),grants=local.map((p,i)=>({localId:p.localId,proofId:'civil-'+i,approved:true,syntheticOnly:true,approvalId}));
 const civil=new Map(local.map((p,i)=>[grants[i].proofId,{
   scope:localMaterializationScope,source:'independent-synthetic-local-civil-register',formal:false,synthetic:true,approved:true,
   proofId:grants[i].proofId,localId:p.localId,epoch,worldVersion,city,districtId,homePlotId:p.home.plotId,status:'unemployed',
   generation:1,revision:1,age:cohort.age,education:cohort.education,experience:cohort.experience,minWage:cohort.minWage,certificates:[]}]));
 const options={authorization:localMaterializationScope,epoch,worldVersion,approvals:grants,readCivil:id=>civil.get(id)};
 const roster=buildExistingLocalParticipants(pilot,options);assert.ok(roster.ok,roster.reason);
 const employee='pilot:'+approvalId+':school';
 const employer={scope:occupationEconomyScope,formal:false,existing:true,id:employee,city,districtId,sector,revision:1,capacity:2,
   open:true,hiring:true,funding:{kind:'operating',isolated:true,sourceRef:'fund:school',amount:200},
   roles:[{key:'base:0',capacity:2,verifiedIncumbents:0,wagePerShift:30,currency:'联邦币'}]};
 const e=openIsolatedOccupationEconomy(ledger,{requestedScope:occupationEconomyScope,epoch,plan:pilotEconomyPlan(plan,pilot),
   seed:{scope:occupationEconomyScope,formal:false,epoch,groups:[pilot.group],employers:[employer],members:roster.members,wallets:roster.wallets},
   readAuthority:id=>proofs.get(id)});
 const views=[{id:employee,city,districtId,sector,capacity:2,open:true,syntheticOnly:true,
   roles:[{roleKey:'base:0',policy:{minAge:18,minEducation:2,minExperience:1,rank:1,openings:2,capacity:2,certificates:[]}}]}];
 const authorize=(c,kind,extra={})=>{const {requestId,authorityId,...intent}=c;proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch,
 kind,approved:true,intent,...extra})};
 return {db,ledger,saved,pilot,local,grants,civil,options,roster,e,views,employee,authorize,close(){ledger.close();db.close()}};
}
test('adopt actual local permanent map identities, reject civic IDs/visitors, forged civil-home proof and duplicates',async()=>{
 const f=await fixture();try{
  assert.equal(f.roster.addedResidents,0);assert.equal(f.roster.addedFixedCivicSlots,0);
  const [p,q]=f.roster.participants;assert.ok(p.id.startsWith('local-'));assert.notEqual(p.index,q.index);
  assert.equal(p.mapIdentity.name,identity(p.id).name);assert.equal(q.mapIdentity.name,identity(q.id).name);
  assert.equal(p.home.plotId,f.local[0].home.plotId);
  for(const id of ['civic-5','walk-0','local-99999-99999-999'])assert.equal(buildExistingLocalParticipants(f.pilot,{...f.options,approvals:[{...f.grants[0],localId:id}]}).ok,false);
  assert.equal(buildExistingLocalParticipants(f.pilot,{...f.options,approvals:[f.grants[0],f.grants[0]]}).ok,false);
  const proof=f.civil.get(f.grants[0].proofId);proof.homePlotId='invented-house';assert.equal(buildExistingLocalParticipants(f.pilot,f.options).reason,'civil-or-qualification-proof-mismatch');
  proof.homePlotId=f.local[0].home.plotId;proof.age=15;assert.equal(buildExistingLocalParticipants(f.pilot,f.options).reason,'civil-or-qualification-proof-mismatch');
 }finally{f.close()}
});
test('actual economy quote, population hire and attach map-known subjects; authoritative attendance remains separate',async()=>{
 const f=await fixture();try{
  const d=evaluatePilotHire(f.e,f.pilot,f.views,{epoch});assert.ok(d.ok,d.reason);assert.equal(d.receipt.count,2);
  const hire=pilotHireCommand(f.pilot,d,{principal:'qa',requestId:'hire',authorityId:'hire-proof'});
  f.authorize(hire,'transition',{eligibilityVerified:true,qualificationVerified:true,materializedInSource:0});
  assert.ok(f.e.transition(hire).ok);
  for(const [i,p] of f.roster.participants.entries()){
   const approval={scope:localMaterializationScope,syntheticOnly:true,approved:true,cid:p.cid,generation:p.generation,identityRevision:p.revision,
     localId:p.id,employerId:f.employee,roleKey:'base:0'};
   const opts={localId:p.id,assignmentId:'assign-'+i,principal:'qa',requestId:'attach-'+i,authorityId:'bind-proof-'+i,approval};
   assert.equal(buildExistingLocalAttach(f.e,f.pilot,f.roster,d,{...opts,approval:{...approval,generation:2}}),null);
   const bind=buildExistingLocalAttach(f.e,f.pilot,f.roster,d,opts);assert.ok(bind);
   assert.equal(f.e.attach(bind).reason,'authority-mismatch');f.authorize(bind,'attach',{qualificationVerified:true,assignmentAuthorized:true});
   assert.ok(f.e.attach(bind).ok);assert.ok(f.e.attach(bind).replayed);
  }
  const g=f.e.population(city,districtId);assert.equal(g.counts.unemployed,1);assert.equal(g.population,f.pilot.group.population);
  const q=f.e.quote(f.employee,'base:0');assert.equal(q.plannedPlacements,2);assert.equal(q.namedRehearsalAssignments,2);assert.equal(q.vacancies,0);
  assert.equal(f.e.funding(f.employee).wagesPaid,0);
  assert.equal(f.db.prepare('select body from society_world').get().body,JSON.stringify(f.saved));
  const map=expand(region(simulate(city)),city,()=>{}), p=f.roster.participants[0],site={city,sector,plotId:address(city,sector).id,floor:1};
  const args={localId:p.id,assignmentId:'assign-0',worldMs:p.mapRoutineProof.sampleWorldMs,worldVersion:g.revision,site,
    shifts:[{startMinute:480,durationMinutes:480}],shiftGroup:0};
  let r=projectExistingLocalDuty(map,f.e,f.roster,args);assert.equal(r.code,'presence-unverified');assert.equal(r.dispatchEligible,false);
  r=projectExistingLocalDuty(map,f.e,f.roster,{...args,readPresence:()=>({source:'map-routine',sampleWorldMs:args.worldMs})});
  assert.equal(r.code,'presence-unverified');
  // Exercise the authoritative-reader interface only in an isolated scene harness.
  // Use the actual packaged map's resting location, not a teleport/guessed point.
  const l=locate(map,identity(p.id),args.worldMs,[],{},false);assert.equal(l.room,p.home.room);
  r=projectExistingLocalDuty(map,f.e,f.roster,{...args,readPresence:(subject,ctx)=>({...subject,epochId:ctx.epochId,worldVersion:ctx.expectedVersion,
    source:'authoritative-scene',sampleWorldMs:ctx.worldMs,sceneRevision:1,room:l.room,city:l.city,position:[l.x,l.y]})});
  assert.ok(r.ok,r.code??r.reason);assert.equal(r.state,'at-home');assert.equal(r.confirmedOnDuty,false);assert.equal(r.formalPresence,false);
  assert.equal(f.e.wallet('wallet:'+p.cid),0);
 }finally{f.close()}
});
