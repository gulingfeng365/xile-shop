import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {clinicPilotBootstrap,initializePrivateClinicPilot,createPrivateClinicOwner} from './world63-occupation-clinic-pilot.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as ecoScope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
const city=1,districtId='YD-XL-02-D01',localId='local-10631-10691-0',pilotId='trial-clinic-city1',epoch='synthetic.pop.clinic.city1.v1',scope={pilotId,epoch,mode:'isolated-nonplayer-v1'},employerId='pilot:trial-clinic-city1:hospital',roleKey='base:0',worldMs=Date.UTC(2026,11,25,1),plan=occupationCapacityPlan();
function D1(sqlite,hooks){
 const stmt=(sql,args=[])=>{
  const params=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>({success:true,meta:{changes:sqlite.prepare(sql).run(...params).changes}});
  const all=()=>({success:true,results:sqlite.prepare(sql).all(...params)});
  const apply=()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run();
  return {bind:(...v)=>stmt(sql,v),first:async()=>{hooks.beforeFirst?.(sql);return sqlite.prepare(sql).get(...params)??null},all:async()=>all(),run:async()=>run(),apply};
 };
 return {prepare:sql=>stmt(sql),batch:async statements=>{sqlite.exec('BEGIN IMMEDIATE');try{const out=statements.map(s=>s.apply());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
async function fixture(t,{early=false}={}){
 const sqlite=new DatabaseSync(':memory:'),hooks={},db=D1(sqlite,hooks);t.after(()=>sqlite.close());sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);');
 sqlite.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,scope.mode);
 for(const file of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-clinic-pilot.sql'])sqlite.exec(readFileSync(new URL('./'+file,import.meta.url),'utf8'));
 sqlite.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(epoch,'private-pop-duty-d1-v1',1,1,early?Date.UTC(2026,11,24,23,30):worldMs,0);
 const home=readLocalResidentEvidence({city,localId});assert.ok(home.ok,home.code);
 const p={source:'synthetic-independent-civil-register',localId,proofId:'pilot.proof.1',proofRevision:1,actorIndex:4000,generation:2,city,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:31,education:16,experience:5,minWage:12,certificates:['医疗资格'],preferences:['education'],employmentStatus:'unemployed'};
 p.preferences=[0,0,0,0,10,0,0,0,0,0,0,0];const proof=await registerApprovedPilotLocalProof(db,scope,p,approvedPilotIdentityBootstrap);assert.ok(proof.ok,JSON.stringify(proof));
 const enrolled=await activatePilotLocalIdentity(db,{...scope,localId,proofId:p.proofId,proofRevision:1,expectedRevision:0,requestId:'activate-scene-person'});assert.ok(enrolled.ok,JSON.stringify(enrolled));
 const who=await readPilotLocalIdentity(db,{...scope,localId});assert.ok(who.ok);
 const base=populationGroup(plan,city,districtId);assert.ok(base);
 const g=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,unclassified:base.counts.unclassified-2});
 g.pinned={...g.counts,unemployed:0};
 const opts={requestedScope:ecoScope,pilotId,epoch,plan,serverPrincipal:'test-pilot-authority'},proofs=new Map(),tag={scope:ecoScope,formal:false};
 const wallet='pilot-wallet:'+localId,worksite={city,sector:4,plotId:'district-1-4',floor:1};
 const seed={...tag,epoch,groups:[g],employers:[{...tag,id:employerId,city,districtId,sector:4,revision:1,capacity:1,open:true,hiring:true,institution:'public',existing:true,worksite,desk:{source:'mapped-default-service-point',room:worksite.plotId+':1',position:[420,250]},shifts:[{startMinute:480,durationMinutes:480}],shiftMs:28800000,funding:{kind:'appropriation',sourceRef:'test-hospital-appropriation',amount:150,isolated:true,approved:true},roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:12,currency}]}],wallets:[{...tag,id:wallet,balance:0}],members:[{...tag,localId,cid:who.cid,generation:who.generation,identityRevision:who.revision,wallet}]};
 const initialized=await initializeD1OccupationPilot(db,{...opts,seed});assert.ok(initialized.ok,initialized.reason);
 const economy=createD1OccupationEconomy(db,{...opts,readAuthority:async k=>proofs.get(k)});
 const intent={principal:opts.serverPrincipal,city,districtId,expectedGroupRevision:0,from:'unemployed',to:'employed:4',count:1,source:null,target:{employerId,roleKey,expectedRevision:1},
 named:{localId,cid:who.cid,generation:who.generation,expectedIdentityRevision:who.revision,assignmentId:'assign:1'}};
 proofs.set('permit:hire',{id:'permit:hire',scope:ecoScope,epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
 const hired=await economy.applyTransition({...intent,authorityId:'permit:hire',requestId:'action:hire'});assert.ok(hired.ok,hired.reason);
 const assignment=await economy.readAssignmentForSubject({localId,cid:who.cid,generation:who.generation,identityRevision:who.revision});
 assert.ok(assignment,JSON.stringify(assignment));assert.equal(assignment.site.plotId,'district-1-4');
 const a=createPilotSceneOwner(db,scope);return {a,db,sqlite,hooks,who,economy,home};
}
const n=(f,table)=>f.sqlite.prepare('SELECT count(*) n FROM '+table).get().n;


const patientId='local-10631-10692-0';
const approval=()=>({formal:false,source:'approved-synthetic-patient-and-clinic-unit',patient:{localId:patientId,city,homePlotId:'road-890897197',proofId:'patient-approved',proofRevision:1,generation:1,health:50,energy:40,balance:100},unit:{city,employerId,proofId:'clinic-unit-approved',stock:2,cash:0}});
const req=requestId=>({selection:localId,requestId});
test('actual mapped doctor and patient, existing in-game clinic action, isolated real inventory/cash and physician service only',async t=>{
 const f=await fixture(t),owner=f.a,clinic=createPrivateClinicOwner(f.db,scope);
 assert.equal((await initializePrivateClinicPilot(f.db,scope,approval(),null)).ok,false);
 const wrong=approval();wrong.patient.localId=localId;wrong.patient.homePlotId=f.home.home.plotId;
 assert.equal((await initializePrivateClinicPilot(f.db,scope,wrong,clinicPilotBootstrap)).ok,false);
 assert.equal(n(f,'pop_pilot_clinic_unit'),0);assert.equal(n(f,'pop_pilot_clinic_patient'),0);
 assert.ok((await initializePrivateClinicPilot(f.db,scope,approval(),clinicPilotBootstrap)).ok);
 assert.equal((await initializePrivateClinicPilot(f.db,scope,approval(),clinicPilotBootstrap)).replayed,true);
 assert.equal((await clinic.performCare(req('no-doctor'))).ok,false);
 let v=(await owner.startCommute(req('doctor-home'))).scene;assert.ok(v);
 for(let i=0;i<100&&v.phase!=='arrived';i++){const a=await owner.advanceCommute(req('doctor-step:'+i));assert.ok(a.ok,a.code);v=a.scene;}
 assert.equal(v.phase,'arrived');assert.equal(v.room,'district-1-4:1');assert.equal((await clinic.startPatient(req('no-checkin'))).ok,false);
 assert.ok((await owner.checkIn(req('doctor-checkin'))).ok);
 let p=await clinic.startPatient(req('patient-start'));assert.ok(p.ok,p.code);assert.equal(p.patient.room,'road-890897197:1');
 assert.equal((await clinic.performCare(req('not-present'))).ok,false);
 for(let i=0;i<100&&p.patient.phase!=='arrived';i++){p=await createPrivateClinicOwner(f.db,scope).advancePatient(req('patient-step:'+i));assert.ok(p.ok,p.code);}
 assert.equal(p.patient.phase,'arrived');assert.equal((await clinic.view(localId)).careReady,true);assert.deepEqual([p.patient.x,p.patient.y],[420,290]);assert.equal(p.patient.room,'district-1-4:1');
 const first=await clinic.performCare(req('care-1'));assert.ok(first.ok,first.code);
 assert.deepEqual([first.patient.health,first.patient.energy,first.patient.balance,first.unit.stock,first.unit.cash],[85,80,88,1,12]);
 assert.equal(first.service.label,'接诊');assert.equal(first.service.paidWage,false);assert.equal(first.service.completedShift,false);
 const same=await clinic.performCare(req('care-1'));assert.equal(same.replayed,true);assert.equal(same.patient.balance,88);assert.equal(n(f,'pop_pilot_duty_receipt'),2);
 const second=await clinic.performCare(req('care-2'));assert.ok(second.ok,second.code);
 assert.deepEqual([second.patient.health,second.patient.energy,second.patient.balance,second.unit.stock,second.unit.cash],[100,100,76,0,24]);
 assert.equal((await clinic.performCare(req('care-3'))).ok,false);
 assert.equal(n(f,'pop_pilot_duty_receipt'),3);const service=f.sqlite.prepare("SELECT cid,reference_key FROM pop_pilot_duty_receipt WHERE kind='service'").all();
 assert.ok(service.every(x=>x.cid===f.who.cid&&x.reference_key.startsWith('clinic:')));
 const final=await clinic.view(localId);assert.equal(final.unit.cash,24);assert.equal(final.patient.balance,76);assert.equal(final.careReady,false);assert.equal(final.service.label,'接诊');
 f.sqlite.exec("UPDATE pop_pilot_duty_receipt SET proof_key='mismatched' WHERE reference_key='clinic:care-2'");assert.equal((await clinic.view(localId)).service,null);
 assert.equal((await f.economy.readTrial()).wagesPaid,0);
 console.log('doctor metres=',v.walkedMetres,'patient metres=',p.patient.walkedMetres,'care receipts=',service.length);
});
test('clinic bootstrap and actual care authority fail closed under mixed schema, forged positions and patient worker alias',async t=>{
 const f=await fixture(t),clinic=createPrivateClinicOwner(f.db,scope);
 f.sqlite.exec('CREATE TABLE Sessions(id TEXT)');
 assert.equal((await initializePrivateClinicPilot(f.db,scope,approval(),clinicPilotBootstrap)).ok,false);
 assert.equal(n(f,'pop_pilot_clinic_unit'),0);f.sqlite.exec('DROP TABLE Sessions');
 assert.ok((await initializePrivateClinicPilot(f.db,scope,approval(),clinicPilotBootstrap)).ok);
 assert.equal((await clinic.performCare({...req('forged'),patientHealth:30,x:420,y:290})).ok,false);
 assert.equal(n(f,'pop_pilot_clinic_actions'),0);assert.equal(n(f,'pop_pilot_duty_receipt'),0);
});