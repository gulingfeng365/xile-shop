import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {wards} from '../../site/city2d-atlas.js';
import {identity} from '../../site/city2d-routine.js';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
const scope={pilotId:'coordinator-qa',epoch:'synthetic.coordinator.v1',mode:'isolated-nonplayer-v1'};
const city=0,plan=occupationCapacityPlan(),districtId=plan.cities[0].occupations[0].districts[0].id;
const schema1=readFileSync(new URL('./world63-occupation-pilot-identity-d1.sql',import.meta.url),'utf8');
const schema2=readFileSync(new URL('./world63-occupation-economy-pilot.sql',import.meta.url),'utf8');
// D1 emulation uses real SQLite statements and all-or-nothing batches, not simulated return values.
function sqliteD1(sql){
 const bound=(query,args)=>{
   const stmt=sql.prepare(query);
   const params=/\?\d/.test(query)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
   return {async first(){return stmt.get(...params)??null},async all(){return {success:true,results:stmt.all(...params)}},
     async run(){return {success:true,meta:{changes:Number(stmt.run(...params).changes)}}}};
 };
 return {prepare(query){return {bind(...args){return bound(query,args)}}},async batch(stmts){
   sql.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}
   catch(e){sql.exec('ROLLBACK');throw e}
 }};
}
function residents(n){
 const rows=[];
 for(const w of wards.filter(w=>w.city===city))for(let i=0;i<120;i++){
   const localId='local-'+w.i+'-'+w.j+'-'+i,p=identity(localId);
   if(!p||p.student)continue;
   const r=readLocalResidentEvidence({city,localId});if(r.ok){rows.push(r);if(rows.length===n)return rows}
 }
 throw Error('existing local map residents unavailable');
}
async function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());const db=sqliteD1(sql),princip='pilot-authority';
 sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode='isolated-nonplayer-v1'));");
 sql.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);sql.exec(schema1);sql.exec(schema2);
 const local=residents(2),identities=[];
 for(let i=0;i<local.length;i++){
   const m=local[i],proof={source:'synthetic-independent-civil-register',localId:m.localId,proofId:'civil.'+i,proofRevision:1,
     actorIndex:5000+i,generation:1,city,districtId,homePlotId:m.home.plotId,age:30,education:4,experience:6,minWage:10,
     certificates:[],preferences:Array(12).fill(0),employmentStatus:'unemployed'};
   const seeded=await registerApprovedPilotLocalProof(db,scope,proof,approvedPilotIdentityBootstrap);assert.ok(seeded.ok,seeded.code);
   const active=await activatePilotLocalIdentity(db,{...scope,localId:m.localId,proofId:proof.proofId,proofRevision:1,expectedRevision:0,requestId:'activate.'+i});
   assert.ok(active.ok,active.code);identities.push(active.record);
 }
 const g=populationGroup(plan,city,districtId);g.counts.unclassified-=2;g.counts.unemployed=2;
 const employer={scope:occupationEconomyScope,formal:false,existing:true,id:'pilot:qa:school',city,districtId,sector:5,
   revision:1,capacity:1,open:true,hiring:true,funding:{kind:'operating',isolated:true,sourceRef:'school-fund',amount:100},
   roles:[{key:'base:0',capacity:1,verifiedIncumbents:0,wagePerShift:30,currency:'联邦币'}]};
 const base={requestedScope:occupationEconomyScope,...scope,plan};
 const ready=await initializeD1OccupationPilot(db,{...base,seed:{scope:occupationEconomyScope,formal:false,epoch:scope.epoch,groups:[g],employers:[employer],
   wallets:identities.map((p,i)=>({scope:occupationEconomyScope,formal:false,id:'wallet.'+i,balance:0})),
   members:identities.map((p,i)=>({scope:occupationEconomyScope,formal:false,localId:p.localId,cid:p.cid,generation:p.generation,
      identityRevision:p.identityRevision,wallet:'wallet.'+i}))}});
 assert.ok(ready.ok,ready.reason);
 const proofs=new Map(),economy=createD1OccupationEconomy(db,{...base,serverPrincipal:princip,readAuthority:(id,kind,intent)=>proofs.get(id)});
 const manifest={approvalId:'qa',principal:princip,workingAge:18,retirementAge:65,syntheticOnly:true,employers:[{id:employer.id,
   city,districtId,sector:5,capacity:1,open:true,syntheticOnly:true,roles:[{roleKey:'base:0',
       policy:{minAge:18,minEducation:2,minExperience:2,rank:1,openings:1,capacity:1,certificates:[]}}]}]};
 const coordinator=createPilotOccupationCoordinator({openEconomy:async()=>economy,readPilotIdentity:readPilotLocalIdentity,readApprovedConfig:()=>manifest,
   authorizeTransition:async(db,s,{command})=>{
     const {authorityId,requestId,...intent}=command;
     proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch:scope.epoch,kind:'transition',approved:true,intent,
       eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});return true;
   }});
 return {sql,db,economy,coordinator,identities,proofs,base,manifest};
}
test('real portable identity + D1 ledger: named hiring atomically binds existing local map ID; replay and another seeker cannot take the same seat',async t=>{
 const f=await fixture(t),[a,b]=f.identities,ui=await f.coordinator.careerOptions(f.db,scope,a.localId);
 assert.equal(ui.state,'eligible-offer');assert.equal(ui.offer.wagePerShift,30);assert.ok(!JSON.stringify(ui).includes(a.cid));
 const cmd={requestId:'seek-a',selection:a.localId};
 const hired=await f.coordinator.seekWork(f.db,scope,cmd);assert.ok(hired.ok,hired.reason);assert.equal(hired.state,'employed-in-pilot');
 assert.equal(hired.moneyMoved,0);assert.equal((await f.coordinator.seekWork(f.db,scope,cmd)).replay,true);
 assert.equal((await f.coordinator.seekWork(f.db,scope,{requestId:'seek-a',selection:b.localId})).reason,'request-conflict');
 assert.equal((await f.coordinator.seekWork(f.db,scope,{requestId:'seek-another',selection:a.localId})).reason,'already-employed-in-pilot');
 const other=await f.coordinator.careerOptions(f.db,scope,b.localId);assert.equal(other.state,'no-eligible-offer');
 assert.equal((await f.coordinator.seekWork(f.db,scope,{requestId:'seek-b',selection:b.localId})).ok,false);
 const current=await f.economy.readAssignmentForPilot(hired.assignmentId);assert.equal(current.cid,a.cid);assert.equal(current.roleKey,'base:0');
 const fresh=await f.coordinator.careerOptions(f.db,scope,a.localId);assert.equal(fresh.state,'employed-in-pilot');
 assert.equal(fresh.jobLabel,'教师');assert.equal(fresh.wageOffer,30);assert.equal(fresh.currency,'联邦币');
 const final=await f.economy.readTrial();assert.equal(final.placements,1);assert.equal(final.assigned,1);assert.equal(final.wagesPaid,0);
 const g=(await f.economy.careerSnapshot()).population(city,districtId);assert.equal(g.counts.unemployed,1);assert.equal(g.population,populationGroup(plan,city,districtId).population);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,1);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,2);
});
test('identity changed after trusted plan: atomic guarded D1 insert refuses both population transition and named attachment',async t=>{
 const f=await fixture(t),[a]=f.identities;
 const race=createPilotOccupationCoordinator({openEconomy:async()=>f.economy,readPilotIdentity:readPilotLocalIdentity,
 readApprovedConfig:()=>f.manifest,authorizeTransition:async(db,s,{command})=>{
  const {authorityId,requestId,...intent}=command;f.proofs.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch:scope.epoch,
   kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
  // Deliberate isolated concurrency injection, never a production operation.
  f.sql.prepare('UPDATE pop_pilot_identity_records SET active=0 WHERE local_id=?').run(a.localId);return true;
 }});
 const r=await race.seekWork(f.db,scope,{requestId:'stale-person',selection:a.localId});
 assert.equal(r.ok,false);assert.equal(r.reason,'stale-identity-authority');
 const s=await f.economy.readTrial();assert.equal(s.assigned,0);assert.equal(s.placements,0);assert.equal(s.populationRevision,0);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,0);
});
