// Test-only setup derived from #476 real SQLite owner fixture.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {cleaningPilotBootstrap,approvedProposedCleanerRole,initializePrivateCleaningPilot,createPrivateCleaningOwner} from '../development/society/world63-occupation-cleaning-pilot.mjs';
import {createPilotSceneOwner} from '../development/society/world63-occupation-pilot-scene.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from '../development/society/world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from '../development/society/world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from '../development/society/world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as ecoScope,occupationCurrency as currency} from '../development/society/world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from '../development/society/world63-occupation-roster.mjs';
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
 for(const file of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-cleaning-pilot.sql'])sqlite.exec(readFileSync(new URL('../development/society/'+file,import.meta.url),'utf8'));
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

export async function createCleaningBrowserFixture(){
 const disposers=[],f=await fixture({after:cb=>disposers.push(cb)}),owner=f.a;
 const cleaning=createPrivateCleaningOwner(f.db,scope);
 assert.ok((await initializePrivateCleaningPilot(f.db,scope,approval(),cleaningPilotBootstrap)).ok);
 let v=(await owner.startCommute(req('cleaner-home'))).scene;assert.ok(v);
 for(let i=0;i<100&&v.phase!=='arrived';i++){const a=await owner.advanceCommute(req('cleaner-step:'+i));assert.ok(a.ok,a.code);v=a.scene}
 assert.equal(v.phase,'arrived');assert.ok((await owner.checkIn(req('cleaner-checkin'))).ok);
 const formal=new DatabaseSync(':memory:');formal.exec('CREATE TABLE wallet_sentinel(amount INTEGER);INSERT INTO wallet_sentinel VALUES(9876)');
 const ops={'cleaning-start':cleaning.start,'cleaning-walk':cleaning.advance,'cleaning-clean':cleaning.clean,'cleaning-return':cleaning.startDisposal,'cleaning-return-walk':cleaning.advanceDisposal,'cleaning-dispose':cleaning.dispose};
 return {...f,cleaning,scope,localId,commuteMetres:v.walkedMetres,async view(){return cleaning.view(localId)},
  async perform(op,q){return ops[op](q)},
  formalSentinel(){return formal.prepare('SELECT amount FROM wallet_sentinel').get().amount},
  receipts(){return f.sqlite.prepare("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='service'").get().n},
  close(){for(const cb of disposers)cb();formal.close()}}
}
