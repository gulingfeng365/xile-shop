import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {cleaningPilotBootstrap,approvedProposedCleanerRole,initializePrivateCleaningPilot,createPrivateCleaningOwner} from './world63-occupation-cleaning-pilot.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as ecoScope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
const city=1,districtId='YD-XL-02-D01',localId='local-10635-10690-0',pilotId='trial-cleaning-city1',epoch='synthetic.pop.cleaning.city1.v1',scope={pilotId,epoch,mode:'isolated-nonplayer-v1'},employerId='pilot:trial-cleaning-city1:property',roleKey='extra:cleaner',worldMs=Date.UTC(2026,11,25,1),plan=occupationCapacityPlan();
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
 for(const file of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-cleaning-pilot.sql'])sqlite.exec(readFileSync(new URL('./'+file,import.meta.url),'utf8'));
 sqlite.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(epoch,'private-pop-duty-d1-v1',1,1,early?Date.UTC(2026,11,24,23,30):worldMs,0);
 const home=readLocalResidentEvidence({city,localId});assert.ok(home.ok,home.code);
 const p={source:'synthetic-independent-civil-register',localId,proofId:'pilot.proof.1',proofRevision:1,actorIndex:4000,generation:2,city,districtId,homePlotId:home.home.plotId,originDistrictId:null,age:31,education:16,experience:5,minWage:12,certificates:['岗位清洁培训'],preferences:['education'],employmentStatus:'unemployed'};
 p.preferences=[0,0,0,0,0,0,0,0,0,10,0,0];const proof=await registerApprovedPilotLocalProof(db,scope,p,approvedPilotIdentityBootstrap);assert.ok(proof.ok,JSON.stringify(proof));
 const enrolled=await activatePilotLocalIdentity(db,{...scope,localId,proofId:p.proofId,proofRevision:1,expectedRevision:0,requestId:'activate-scene-person'});assert.ok(enrolled.ok,JSON.stringify(enrolled));
 const who=await readPilotLocalIdentity(db,{...scope,localId});assert.ok(who.ok);
 const base=populationGroup(plan,city,districtId);assert.ok(base);
 const g=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:2,otherInactive:0,unclassified:base.counts.unclassified-2});
 g.pinned={...g.counts,unemployed:0};
 const opts={requestedScope:ecoScope,pilotId,epoch,plan,additionalRoles:[approvedProposedCleanerRole],serverPrincipal:'test-pilot-authority'},proofs=new Map(),tag={scope:ecoScope,formal:false};
 const wallet='pilot-wallet:'+localId,worksite={city,sector:9,plotId:'district-1-9',floor:1};
 const seed={...tag,epoch,groups:[g],employers:[{...tag,id:employerId,city,districtId,sector:9,revision:1,capacity:1,open:true,hiring:true,institution:'public',existing:true,worksite,desk:{source:'mapped-default-service-point',room:worksite.plotId+':1',position:[420,250]},shifts:[{startMinute:480,durationMinutes:480}],shiftMs:28800000,funding:{kind:'appropriation',sourceRef:'test-cleaning-operations',amount:150,isolated:true,approved:true},roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:12,currency}]}],wallets:[{...tag,id:wallet,balance:0}],members:[{...tag,localId,cid:who.cid,generation:who.generation,identityRevision:who.revision,wallet}]};
 const initialized=await initializeD1OccupationPilot(db,{...opts,seed});assert.ok(initialized.ok,initialized.reason);
 const economy=createD1OccupationEconomy(db,{...opts,readAuthority:async k=>proofs.get(k)});
 const intent={principal:opts.serverPrincipal,city,districtId,expectedGroupRevision:0,from:'unemployed',to:'employed:9',count:1,source:null,target:{employerId,roleKey,expectedRevision:1},
 named:{localId,cid:who.cid,generation:who.generation,expectedIdentityRevision:who.revision,assignmentId:'assign:1'}};
 proofs.set('permit:hire',{id:'permit:hire',scope:ecoScope,epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
 const hired=await economy.applyTransition({...intent,authorityId:'permit:hire',requestId:'action:hire'});assert.ok(hired.ok,hired.reason);
 const assignment=await economy.readAssignmentForSubject({localId,cid:who.cid,generation:who.generation,identityRevision:who.revision});
 assert.ok(assignment,JSON.stringify(assignment));assert.equal(assignment.site.plotId,'district-1-9');
 const a=createPilotSceneOwner(db,scope,{economyOptions:{additionalRoles:[approvedProposedCleanerRole]}});return {a,db,sqlite,hooks,who,economy,home};
}
const n=(f,table)=>f.sqlite.prepare('SELECT count(*) n FROM '+table).get().n;



const approval=()=>({formal:false,source:'approved-synthetic-cleaning-work-order',workOrder:'cleaning-floor-1',proofId:'approved-cleaning-unit',employerId,city,room:'district-1-9:1',patch:[300,420],disposal:[205,245],dirt:60,clothCharges:3,bags:1});
const req=requestId=>({selection:localId,requestId});
test('actual candidate cleaner appointment, verified workplace arrival, physically clean approved patch and deliver waste once',async t=>{
 const f=await fixture(t),cl=createPrivateCleaningOwner(f.db,scope);
 assert.equal((await initializePrivateCleaningPilot(f.db,scope,approval(),null)).ok,false);
 assert.equal(n(f,'pop_pilot_cleaning_job'),0);
 assert.equal((await initializePrivateCleaningPilot(f.db,scope,{...approval(),patch:[0,0]},cleaningPilotBootstrap)).ok,false);
 assert.ok((await initializePrivateCleaningPilot(f.db,scope,approval(),cleaningPilotBootstrap)).ok);
 assert.equal((await initializePrivateCleaningPilot(f.db,scope,approval(),cleaningPilotBootstrap)).replayed,true);
 assert.equal((await cl.start(req('no-worker'))).ok,false);
 let v=(await f.a.startCommute(req('home'))).scene;assert.ok(v);
 for(let i=0;i<100&&v.phase!=='arrived';i++){const next=await f.a.advanceCommute(req('commute:'+i));assert.ok(next.ok,next.code);v=next.scene}
 assert.equal(v.phase,'arrived');assert.equal(v.room,'district-1-9:1');assert.equal((await cl.start(req('no-check'))).ok,false);
 assert.ok((await f.a.checkIn(req('actual-job-check'))).ok);
 assert.equal((await cl.clean(req('too-soon'))).ok,false);
 let r=await cl.start(req('start'));assert.ok(r.ok,r.code);assert.equal(r.worker.phase,'cleaning-transit');
 for(let i=0;i<20&&r.worker.phase!=='cleaning-ready';i++){r=await createPrivateCleaningOwner(f.db,scope).advance(req('walk:'+i));assert.ok(r.ok,r.code);}
 assert.equal(r.worker.phase,'cleaning-ready');assert.deepEqual([r.worker.x,r.worker.y],[300,420]);assert.equal(r.job.dirt,60);
 for(let i=0;i<3;i++){r=await cl.clean(req('clean:'+i));assert.ok(r.ok,r.code);assert.equal(r.job.dirt,[35,10,0][i]);assert.equal(r.job.clothCharges,2-i);}
 assert.equal(r.worker.phase,'patch-clean');assert.equal(r.job.wasteHeld,60);assert.equal(r.job.completed,false);assert.equal(n(f,'pop_pilot_duty_receipt'),1);
 assert.equal((await cl.clean(req('over-clean'))).ok,false);
 assert.equal((await cl.dispose(req('too-early-dispose'))).ok,false);
 const replay=await cl.clean(req('clean:2'));assert.equal(replay.replayed,true);assert.equal(replay.job.wasteHeld,60);
 r=await cl.startDisposal(req('return'));assert.ok(r.ok,r.code);
 for(let i=0;i<20&&r.worker.phase!=='disposal-ready';i++){r=await cl.advanceDisposal(req('return-walk:'+i));assert.ok(r.ok,r.code);}
 assert.equal(r.worker.phase,'disposal-ready');assert.deepEqual([r.worker.x,r.worker.y],[205,245]);
 r=await cl.dispose(req('dispose'));assert.ok(r.ok,r.code);assert.deepEqual([r.job.dirt,r.job.clothCharges,r.job.bags,r.job.wasteHeld,r.job.wasteCollected],[0,0,0,0,60]);assert.equal(r.job.completed,true);
 assert.equal(r.job.collectionPointKind,'approved-synthetic-point-near-mapped-counter');assert.equal(r.service.label,'清洁及废弃物交接');assert.equal(r.service.payable,false);
 assert.equal((await cl.dispose(req('dispose'))).replayed,true);assert.equal((await cl.dispose(req('dispose-again'))).ok,false);
 const current=await cl.view(localId);assert.ok(current.ok,current.code);assert.equal(current.job.completed,true);assert.equal(current.service.label,'清洁及废弃物交接');
 assert.equal(n(f,'pop_pilot_duty_receipt'),2);const event=f.sqlite.prepare("SELECT * FROM pop_pilot_duty_receipt WHERE kind='service'").get();assert.equal(event.cid,f.who.cid);assert.equal(event.reference_key,'cleaning:cleaning-floor-1');
 f.sqlite.exec("UPDATE pop_pilot_duty_receipt SET employer_rev=employer_rev+1 WHERE kind='service'");assert.equal((await cl.view(localId)).ok,false);
 assert.equal((await f.economy.readTrial()).wagesPaid,0);console.log('cleaner actual commute metres=',v.walkedMetres,'cleaning dirt60->0 cloth3->0, bag1->0, held0, delivered60');
});
test('mixed root schema and unauthorized work order or forged coordinates never mutate cleaning ledger',async t=>{
 const f=await fixture(t),cl=createPrivateCleaningOwner(f.db,scope);
 f.sqlite.exec('CREATE TABLE Sessions(id TEXT)');assert.equal((await initializePrivateCleaningPilot(f.db,scope,approval(),cleaningPilotBootstrap)).ok,false);
 assert.equal(n(f,'pop_pilot_cleaning_job'),0);f.sqlite.exec('DROP TABLE Sessions');
 assert.ok((await initializePrivateCleaningPilot(f.db,scope,approval(),cleaningPilotBootstrap)).ok);
 assert.equal((await cl.clean({...req('forged'),dirt:0,x:300,y:420})).ok,false);
 assert.equal(n(f,'pop_pilot_cleaning_actions'),0);assert.equal(n(f,'pop_pilot_duty_receipt'),0);
});