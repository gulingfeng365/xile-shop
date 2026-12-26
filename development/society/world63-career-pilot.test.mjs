import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {byCity} from '../../site/city2d-employment.js';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {openIsolatedOccupationEconomy,occupationEconomyScope} from './world63-occupation-economy.mjs';
import {careerPilotScope,readCareerPilotEvidence,prepareSyntheticCareerPilot,pilotEconomyPlan,evaluatePilotHire,pilotHireCommand,resumePilotRemainder,pilotNamedAttachCommand} from './world63-career-pilot.mjs';
import {createSyntheticNpcIdentityPilot} from './world63-occupation-identity-pilot.mjs';
const epochId='national-initial-world.formal.v2',expectedVersion=24,city=0;
const districtId=byCity[city][0].id;
const sectors=byCity[city].filter(r=>r.id===districtId),seedPlan=occupationCapacityPlan();
const req={epochId,expectedVersion,city,districtId,firmIds:[800]};
function authorityFixture(){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE society_world(singleton,version,body);CREATE TABLE society_receipts(request_id,actor,delta,command,version,world_ms);CREATE TABLE society_entities(kind,entity_id,revision,body,PRIMARY KEY(kind,entity_id));INSERT INTO society_receipts VALUES('national-initial-world.formal.v2','',0,'initial-national-world',2,5000)");
 const body={format:2,labour:{[sectors[8].key]:[1,-3]},seeking:{[districtId]:3}};
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(expectedVersion,JSON.stringify(body));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms','800',13,JSON.stringify({city,sector:8,open:true,sealed:false}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('npcs','4000',17,'{}');
 const adapter={prepare(sql){return {bind(...args){return {all:async()=>({results:db.prepare(sql).all(...args)})}}}}};
 return {db,adapter};
}
const facts=async()=>{const f=authorityFixture();const evidence=await readCareerPilotEvidence(f.adapter,req);assert.ok(evidence.ok,evidence.reason);return {...f,evidence}};
const approval={scope:careerPilotScope,formal:false,id:'career-qa',nonPlayerSynthetic:true,epochId,worldVersion:expectedVersion,
 city,districtId,count:2,workingAge:18,retirementAge:65,cohort:{id:'pilot:career-qa',count:2,status:'unemployed',job:null,
 age:28,education:3,experience:8,minWage:20,certificates:[],preferences:Array(12).fill(0)}};
const epoch='career-qa-epoch';
function employer(id,sector,wage,balance){
 return {scope:occupationEconomyScope,formal:false,existing:true,id:'pilot:career-qa:'+id,city,districtId,sector,
 revision:1,capacity:2,open:true,hiring:true,funding:{kind:'operating',isolated:true,sourceRef:'fund:'+id,amount:balance},
 roles:[{key:'base:0',capacity:2,verifiedIncumbents:0,wagePerShift:wage,currency:'联邦币'}]};
}
const employers=[employer('factory',7,30,100),employer('school',5,55,0)];
const configs=employers.map(e=>({id:e.id,city:e.city,districtId:e.districtId,sector:e.sector,capacity:e.capacity,
 open:e.open,syntheticOnly:true,roles:[{roleKey:'base:0',policy:{minAge:18,minEducation:1,minExperience:1,
 rank:1,openings:2,capacity:2,certificates:[]}}]}));
test('real SQL saved flow + extended employer roster read; missing NPC records do not mean vacancies',async()=>{
 const {db,evidence,adapter}=await facts();
 try{
  assert.equal(evidence.rosters[0].verifiedStored,1);assert.equal(evidence.rosters[0].missing,4);assert.equal(evidence.rosters[0].vacancies,null);
  assert.equal(evidence.source.savedSimulation.seeking,3);assert.equal(evidence.source.baseline.employed-evidence.source.savedSimulation.employed,3);
  assert.ok(evidence.source.savedSimulation.jobs>evidence.source.baseline.jobs);
  assert.equal(evidence.formalGate.mayApply,false);assert.equal(evidence.source.completePinnedCounts,false);
  assert.equal(prepareSyntheticCareerPilot(evidence,{...approval,nonPlayerSynthetic:false}).ok,false);
  assert.equal(prepareSyntheticCareerPilot(evidence,{...approval,count:4}).ok,false);
  db.exec('UPDATE society_world SET version=25');assert.equal((await readCareerPilotEvidence(adapter,req)).reason,'stale-world');
 }finally{db.close()}
});
test('dynamic district → actual budget/role quotes → career choice → atomic population transition; old world unchanged',async()=>{
 const {db,evidence}=await facts(),ledger=new DatabaseSync(':memory:'),proofs=new Map();
 try{
  const saved=db.prepare('select body from society_world').get().body;
  const pilot=prepareSyntheticCareerPilot(evidence,approval);assert.ok(pilot.ok,pilot.reason);
  assert.equal(pilot.group.pinned.unemployed,1);assert.equal(pilot.group.counts.unemployed,3);
  const plan=pilotEconomyPlan(seedPlan,pilot);assert.ok(plan);
  assert.notEqual(plan.cities[0].occupations[8].districts.find(d=>d.id===districtId).modeledJobs,
    seedPlan.cities[0].occupations[8].districts.find(d=>d.id===districtId).modeledJobs);
  const e=openIsolatedOccupationEconomy(ledger,{requestedScope:occupationEconomyScope,epoch,plan,
    seed:{scope:occupationEconomyScope,formal:false,epoch,groups:[pilot.group],employers},readAuthority:id=>proofs.get(id)});
  const decision=evaluatePilotHire(e,pilot,configs,{epoch});assert.ok(decision.ok,decision.reason);
  assert.equal(decision.receipt.employerId,employers[0].id);assert.equal(decision.receipt.count,2); // unbudgeted high wage excluded
  const command=pilotHireCommand(pilot,decision,{principal:'qa',requestId:'hire-1',authorityId:'approved-hire-1'});
  assert.ok(command);assert.equal(e.transition(command).reason,'authority-mismatch');
  const {requestId,authorityId,...intent}=command;
  proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch,kind:'transition',approved:true,intent,
    eligibilityVerified:true,qualificationVerified:true,materializedInSource:0});
  assert.equal(e.transition({...command,count:3}).reason,'authority-mismatch');
  const receipt=e.transition(command);assert.ok(receipt.ok,receipt.reason);assert.equal(receipt.moneyMoved,0);
  assert.equal(receipt.populationRevision,1);assert.equal(e.transition(command).replayed,true);
  assert.equal(e.population(city,districtId).counts.unemployed,1);assert.deepEqual(e.population(city,districtId).counts,decision.next.groups[0].counts);
  assert.equal(e.quote(employers[0].id,'base:0').vacancies,0);assert.equal(e.funding(employers[0].id).balance,100);
  assert.equal(evaluatePilotHire(e,pilot,configs,{epoch}).reason,'stale-pilot-group');
  assert.equal(db.prepare('select body from society_world').get().body,saved);
  assert.equal(db.prepare('select count(*) n from society_entities').get().n,2);
 }finally{ledger.close();db.close()}
});

test('two distinct employers fill a split synthetic cohort using the current shared revision and no duplicate hiring',async()=>{
 const {db,evidence}=await facts(),ledger=new DatabaseSync(':memory:'),proofs=new Map();
 try{
  let pilot=prepareSyntheticCareerPilot(evidence,approval),plan=pilotEconomyPlan(seedPlan,pilot);
  const limited=structuredClone(employers);limited[0].capacity=1;limited[0].roles[0].capacity=1;
  limited[1].funding.amount=100;limited[1].roles[0].wagePerShift=25;
  const view=structuredClone(configs);view[0].capacity=1;view[0].roles[0].policy.capacity=1;view[0].roles[0].policy.openings=1;
  const e=openIsolatedOccupationEconomy(ledger,{requestedScope:occupationEconomyScope,epoch,plan,
  seed:{scope:occupationEconomyScope,formal:false,epoch,groups:[pilot.group],employers:limited},readAuthority:id=>proofs.get(id)});
  const apply=(pilot,decision,id)=>{
    const c=pilotHireCommand(pilot,decision,{principal:'qa',requestId:id,authorityId:'proof:'+id});assert.ok(c);
    const {requestId,authorityId,...intent}=c;proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch,kind:'transition',
    approved:true,intent,eligibilityVerified:true,qualificationVerified:true,materializedInSource:0});
    return e.transition(c);
  };
  const first=evaluatePilotHire(e,pilot,view,{epoch});assert.equal(first.receipt.count,1);
  assert.equal(first.receipt.employerId,limited[0].id);
  const result=apply(pilot,first,'first');
  assert.equal(resumePilotRemainder(e,pilot,first,{...result,moneyMoved:1}).ok,false);
  const second=resumePilotRemainder(e,pilot,first,result);assert.ok(second.ok,second.reason);
  assert.equal(second.cohort.count,1);assert.equal(second.group.revision,1);
  const decision=evaluatePilotHire(e,second,view,{epoch,revision:1});assert.ok(decision.ok,decision.reason);
  assert.equal(decision.receipt.employerId,limited[1].id);const final=apply(second,decision,'second');
  assert.equal(resumePilotRemainder(e,second,decision,final).done,true);assert.equal(e.population(city,districtId).counts.unemployed,1);
  assert.equal(resumePilotRemainder(e,pilot,first,result).reason,'ledger-proof-mismatch');
  assert.equal(e.funding(limited[0].id).wagesPaid,0);assert.equal(e.funding(limited[1].id).wagesPaid,0);
 }finally{ledger.close();db.close()}
});

test('a separately verified synthetic NPC attaches to the real placed seat without making extra population or wages',async()=>{
 const {db,evidence}=await facts(),ledger=new DatabaseSync(':memory:'),proofs=new Map(),civilEpoch='synthetic.career01',index=4005,fixtureFirmId=801;
 const civil=createSyntheticNpcIdentityPilot({authorization:'synthetic-npc-identity-only',epochId:civilEpoch,worldVersion:20});
 try{
  const common={epochId:civilEpoch,index,id:'civic-'+index,kind:'npc'};
  assert.ok(civil.enrollNpc({...common,source:'synthetic-fixture-npc',city,sector:7,firmId:fixtureFirmId,revision:7,workplaceDistrictId:districtId}).ok);
  assert.ok(civil.recordCivilEvidence({...common,source:'synthetic-independent-civil-register',proofId:'proof.worker',proofRevision:1,
    npcRevision:7,generation:1,homeDistrictId:districtId,homeCity:city,residenceSource:'synthetic-residence-register'}).ok);
  const active=civil.activate({authorization:'synthetic-npc-identity-only',epochId:civilEpoch,index,proofId:'proof.worker',
    proofRevision:1,requestId:'civil-worker',expectedVersion:20,expectedNpcRevision:7});assert.ok(active.ok,active.code);
  const p=active.record,pilot=prepareSyntheticCareerPilot(evidence,approval),plan=pilotEconomyPlan(seedPlan,pilot);
  const e=openIsolatedOccupationEconomy(ledger,{requestedScope:occupationEconomyScope,epoch,plan,
    seed:{scope:occupationEconomyScope,formal:false,epoch,groups:[pilot.group],employers,
      wallets:[{scope:occupationEconomyScope,formal:false,id:'test-worker-wallet',balance:0}],
      members:[{scope:occupationEconomyScope,formal:false,cid:p.cid,generation:p.generation,wallet:'test-worker-wallet'}]},
    readAuthority:id=>proofs.get(id)});
  const decision=evaluatePilotHire(e,pilot,configs,{epoch});assert.ok(decision.ok,decision.reason);
  const hire=pilotHireCommand(pilot,decision,{principal:'qa',requestId:'hire',authorityId:'hire-proof'});
  const authorize=(c,kind,extra={})=>{const {requestId,authorityId,...intent}=c;proofs.set(authorityId,{id:authorityId,
     scope:occupationEconomyScope,epoch,kind,approved:true,intent,...extra});};
  authorize(hire,'transition',{eligibilityVerified:true,qualificationVerified:true,materializedInSource:0});
  assert.ok(e.transition(hire).ok);const pre=e.population(city,districtId);
  const mapping={approved:true,syntheticOnly:true,approvalId:pilot.approvalId,index,epochId:civilEpoch,worldVersion:active.worldVersion,
    cid:p.cid,generation:p.generation,identityRevision:p.revision,fixtureFirmId,sector:7,employerId:decision.receipt.employerId,roleKey:'base:0'};
  const opts={mapping,principal:'qa',requestId:'attach',authorityId:'attach-proof',assignmentId:'pilot-assignment'};
  assert.equal(pilotNamedAttachCommand(e,civil,pilot,decision,{...opts,mapping:{...mapping,generation:2}}),null);
  const c=pilotNamedAttachCommand(e,civil,pilot,decision,opts);assert.ok(c);assert.equal(e.attach(c).reason,'authority-mismatch');
  authorize(c,'attach',{qualificationVerified:true,assignmentAuthorized:true});
  const placed=e.attach(c);assert.ok(placed.ok,placed.reason);assert.equal(placed.moneyMoved,0);
  assert.equal(e.attach(c).replayed,true);assert.deepEqual(pre.counts,e.population(city,districtId).counts);
  assert.equal(e.quote(mapping.employerId,mapping.roleKey).plannedPlacements,2);
  assert.equal(e.quote(mapping.employerId,mapping.roleKey).namedRehearsalAssignments,1);
  assert.equal(e.wallet('test-worker-wallet'),0);assert.equal(civil.read(index).assignmentVerified,false);
 }finally{ledger.close();civil.close();db.close()}
});
