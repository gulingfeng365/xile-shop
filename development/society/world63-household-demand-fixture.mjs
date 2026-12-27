// Node-only synthetic test inputs. There is no DB path, session, environment
// binding or player import accepted by this fixture.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {processWorld} from './worker.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {create} from './model.mjs';
import {presence} from './presence.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {residence} from '../../site/city2d-residential-units.js';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {homeQuote} from './home-market.mjs';
import {developmentEntrance} from '../../site/city2d-development.js';
import {jobAt,address,shiftMs} from '../../site/city2d-jobs.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {occupationCapacityPlan,populationGroup,occupationScope} from './world63-occupation-roster.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle,planPopulationLifecycleTransition} from './world63-occupation-lifecycle.mjs';
import {careerScope} from './world63-career-mobility.mjs';
import {signedRoster} from './world63-household-demand-family.mjs';
import {householdDemandScope} from './world63-household-demand-plan.mjs';

const epoch='synthetic.household.trial.1';
const schedule={shifts:[{startMinute:540,durationMinutes:240}],group:0,calendar:{commuteMinutes:60}};
function lifecycle(world,members,employed,city,districtId,firm){
 const g=populationGroup(occupationCapacityPlan(),city,districtId),sector=firm%12;
 const statuses=['unemployed','minor','retired','unemployed'];
 const cohorts=members.map((m,i)=>({id:'group-'+i,count:1,revision:1,city,districtId,status:statuses[i],
   age:[33,16,68,22][i],education:i===1?9:12,experience:1,minWage:10,
   certificates:[],preferences:Array(12).fill(0),job:null}));
 // One existing occupation slot is opened for the actual job.started event.
 if(employed){g.counts['employed:'+sector]--;g.counts.unclassified++}
 g.pinned={...g.counts};
 for(const c of cohorts){g.counts[c.status]++;g.counts.unclassified--;g.pinned.unclassified--}
 const metadata=cohorts.map((c,i)=>({source:'approved-synthetic-cohort-membership',verified:true,
  cohortId:c.id,cohortRevision:1,count:1,membershipKey:'enrolled-'+i,membershipRevision:1,
  memberKeys:[members[i].actor],ageAnchor:c.age,anchorWorldMs:0,lastWorldMs:0,clockRevision:1,
  schooling:i===1?{state:'enrolled',schoolId:city*12+5,mode:'full-time',level:9}:null}));
 const employer={scope:occupationScope,kind:'employer',existing:true,open:true,id:'fixture-workplace',city,districtId,
  sector,revision:1,currency:'联邦币',capacity:1,availableVacancies:1,approvedRoles:['base:0'],
  wageOffers:{'base:0':jobAt(world.firms[firm],0).pay},firmId:firm,...schedule,
  careerRoles:{'base:0':{minAge:18,minEducation:10,minExperience:0,rank:1,capacity:1,openings:1,certificates:[]}}};
 const made=createPopulationLifecycle({scope:careerScope,epoch,revision:0,formal:false,workingAge:18,
  retirementAge:65,groups:[g],cohorts,employers:[employer]},metadata,approvedLifecycleEvidence);
 assert.ok(made.ok,made.reason);
 if(!employed)return made.state;
 const intent={epoch,eventId:'job',expectedRevision:0,cohortId:'group-0',cohortRevision:1,action:'hire'};
 const r=planPopulationLifecycleTransition(made.state,intent,{...intent,scope:'isolated-world63-lifecycle-evidence-v1',
  approved:true,synthetic:true,formal:false,complete:true,membershipVerified:true,sourceRef:'fixture.native.application',
  membershipKey:metadata[0].membershipKey,membershipRevision:1,count:1,worldMs:world.now,
  source:'verified-isolated-world-event-relay',events:world.worldEventRelay.events.filter(e=>e.kind==='job.started'),
  employer:{verified:true,id:employer.id,firmId:firm,role:0,roleKey:'base:0',revision:1}},approvedLifecycleEvidence);
 assert.ok(r.ok,r.reason);return r.next;
}
export function confirmMembers(h){
 const roster=signedRoster(h);
 for(const m of h.members)m.consent={roster,epoch,actor:m.actor,cid:m.cid,generation:m.generation,
  confirmed:true,allowDemand:true,shareIncome:true,allowOwnFood:m.actor===h.holder,
  protect:3,maxDailyFood:30,until:8*86400000};
}
export async function householdTrial({employed=true,deposit=66,market=false,campus=false,clinic=false,teaching=false}={}){
 if(teaching)assert.ok(campus&&employed&&!clinic&&!market);
 const unit=market?176:660,ward=clinic?53:75,registered=campus||clinic;
 const a=clinic?{...wards[ward],i:10631,j:10692}:campus?wards[ward]:apartment(unit);
 const city=a.city,firm=city*12+(clinic?4:teaching?5:6);
 const districtId=clinic?'YD-XL-02-D01':campus?'YD-XL-03-D04':market?'YD-XL-06-D01':'YD-JH-01-D01';
 const dir=mkdtempSync(join(tmpdir(),'xile-household-')),file=join(dir,'isolated.sqlite');
 const clock={protocol:dualPhaseV1,rate:1.5,paused:false,worldMs:0,motionMs:43200000,revision:1};
 const connect=()=>({...sandbox(file),SOCIETY_WORLD_EVENTS:'isolated',SOCIETY_HOME_MARKET:'isolated',
  WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_HOUSEHOLD_DEMAND:'isolated-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 let env;
 const close=()=>{env?.db.close();rmSync(dir,{recursive:true,force:true})};
 try{
  env=connect();
  const s=create(clock.worldMs),members=[];
  for(const [i,slot] of [1,clinic?2:campus?21:0,clinic?0:2,3].entries()){
   const {id:actor}=await guest(env.db,i?100:deposit),cid='synthetic.household.'+i;
   s.people[actor]={...newBlankPlayer(),cid,generation:1};
   members.push({actor,cid,generation:1,localId:'local-'+a.i+'-'+a.j+'-'+slot,membershipRevision:1,
    ...(i===1?{school:{schoolId:city*12+5,...schedule}}:{})});
  }
  const actor=members[0].actor;
  if(registered){
   // Existing academic/clinic sample and surveyed home. The fixture has an
   // address before world creation. No registration API is opened.
   const resident=readLocalResidentEvidence({city,localId:members[clinic?2:1].localId});
   assert.ok(resident.ok&&resident.mapIdentity.student===campus);
   assert.equal(resident.home.plotId,clinic?'road-890897197':'road-907218029');
   s.people[actor].birthHome={...residence(resident.home.plotId,1,1),ward,city};
   if(clinic)Object.assign(s.people[members[2].actor],{health:50,energy:40});
  }
  await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('',epoch,'synthetic-household-fixture',0,1,clock.worldMs),...writeState(env.XILE_DB,s,1)]);
  const read=()=>readState(env.XILE_DB);
  const run=(command,id=actor)=>processWorld(env,id,command);
  if(!registered)await run({type:'homeMarket',op:'rent',unit,revision:0,price:homeQuote(unit,new Map()).rent,request:'lease'});
  if((clinic||teaching)&&employed){
   await run({type:'exam',op:'begin',firm,role:0,request:'exam'});
   const answers=[jobAt(s.firms[firm],0).duty,'25%','1/4'];
   for(const [n,answer] of answers.entries()){
    const q=(await read()).state.people[actor].exam.question;
    await run({type:'exam',op:'answer',firm,role:0,ticket:q.ticket,answer:q.choices.indexOf(answer),request:'exam.'+n});
   }
   assert.equal((await read()).state.people[actor].certificates[firm+'-0'],true);
  }
  if(employed)await run({type:'apply',firm,role:0,request:'job'});
  const {state:world}=await read();
  const pop=lifecycle(world,members,employed,city,districtId,firm);
  for(const [i,m] of members.entries())m.membershipRevision=pop.metadata[i].membershipRevision;
  const h={id:'synthetic.home',revision:1,city,districtId,holder:actor,
   ...(registered?{ward,tenure:'registered'}:{unit}),
   home:(world.people[actor].lease??world.people[actor].birthHome).home,homeRevision:1,capacity:4,residenceVerified:true,members};
  confirmMembers(h);
  if(registered)h.occupancy={source:'approved-synthetic-occupancy',current:true,holder:actor,revision:1,
   home:h.home,roster:signedRoster(h),until:86400000};
  const proof={source:'approved-synthetic-household',scope:householdDemandScope,synthetic:true,formal:false,epoch,
   household:h,lifecycle:pop,lifecycleRevision:pop.revision,outlets:[{door:address(city,6).id,city,districtId}]};
  if(clinic){
   const patient=members[2];
   Object.assign(patient.consent,{allowOwnCare:true,maxDailyCare:12});
   proof.clinic={source:'approved-synthetic-clinic-visit',ticket:'qa.appointment',epoch,confirmed:true,city,
    districtId,firm,patient:patient.actor,patientCid:patient.cid,doctor:actor,doctorCid:members[0].cid,
    start:3600000,until:7200000,currency:'联邦币',price:12};
  }
  const readProof=({version,worldMs})=>structuredClone({...proof,version,worldMs});
  function elapse(ms){assert.ok(Number.isSafeInteger(ms/clock.rate));clock.worldMs+=ms;clock.motionMs+=ms/clock.rate}
  return {get env(){return env},actor,h,proof,readProof,firm,clock,elapse,read,run,
   reopen(){env.db.close();env=connect()},close};
 }catch(error){close();throw error}
}

// Run the existing application, attendance, production, payroll and bank
// logic. Test time advances only through the sandbox's existing clock input.
export async function nativeShift(t,owner,afterDuty=()=>{}){
 const v=await owner.view(),j=v.journey;
 assert.equal(j?.phase,'at-work');
 assert.equal(j.room,address(t.h.city,t.firm%12).id+':1');
 assert.equal(j.x,420);assert.equal(j.y,250);
 const scheduled=v.roles[0].shiftStart;
 assert.ok(t.clock.worldMs<=scheduled);
 t.elapse(scheduled-t.clock.worldMs);
 async function step(type,index=0){
  await presence(t.env.XILE_DB,t.actor,{room:j.room,x:j.x,y:j.y},Date.now(),t.clock.worldMs);
  return t.run({type,request:'shift.'+type+'.'+index});
 }
 await step('start');
 const duty=await step('duty');
 assert.equal(duty.me.work.done,true);
 await afterDuty(duty);
 for(let i=0;i<shiftMs/600000;i++){t.elapse(600000);await step('pulse',i)}
 const paid=await step('pay');
 assert.equal(paid.me.work,null);
 await presence(t.env.XILE_DB,t.actor,{leave:true});
 return paid.account.deposit-duty.account.deposit;
}
export function demandRequest(v,operation,requestId=operation+'.'+v.version){
 return {operation,requestId,expectedVersion:v.version,expectedHouseholdRevision:v.householdRevision,
  expectedLifecycleRevision:v.lifecycleRevision};
}
export async function action(owner,operation,v){
 const reply=await owner.apply(demandRequest(v??await owner.view(),operation));
 assert.ok(reply.ok,operation+' '+reply.code);
 const next=await owner.view();assert.ok(next.ok,next.code);
 return next;
}
export async function travel(t,owner,operation){
 let v=await action(owner,operation);
 for(let i=0;['shopping','commuting','to-counter','returning'].includes(v.journey.phase);i++){
  assert.ok(i<24,'route blocked');
  t.elapse(v.journey.phase==='to-counter'?12000:192000);
  v=await action(owner,'walk',v);
 }
 return v;
}

// Use a real listed vacant parcel and the existing construction, supplier,
// carrier, merchant licence and enterprise approval commands. The merchant is
// a separate synthetic counterparty. Only the customer route is under test.
export async function stockFoodEnterprise(t){
 assert.equal(t.h.city,5);
 const {id:merchant}=await guest(t.env.db,600),id='road-1046367802';
 const outside=developmentEntrance(id),inside={room:id+':1',x:420,y:250};
 let seq=0;
 async function command(at,a){
  await presence(t.env.XILE_DB,merchant,at,Date.now(),t.clock.worldMs);
  const reply=await t.run({...a,id,request:'supply.'+(seq++)},merchant);
  await presence(t.env.XILE_DB,merchant,{leave:true});return reply;
 }
 const shop=(op,price)=>command(inside,{type:'enterprise',op,price});
 await command(outside,{type:'develop',kind:1});
 const site=(await t.read()).state.development[id];
 assert.equal(site.phase,'building');
 t.elapse(site.until-t.clock.worldMs);
 await shop('register');await shop('order');
 const store=async()=>(await t.read()).state.enterprises[id];
 const supply=await store();
 assert.equal(supply.stock,0);assert.equal(supply.cash,72);
 assert.ok(supply.delivery.due>t.clock.worldMs);
 t.elapse(Math.ceil((supply.delivery.due-t.clock.worldMs)/3)*3);
 await shop('open');
 const q=await store();assert.equal(q.stock,6);assert.equal(q.open,true);
 t.proof.outlets=[{door:id,city:t.h.city,districtId:t.h.districtId}];
 return {id,store,shop};
}
