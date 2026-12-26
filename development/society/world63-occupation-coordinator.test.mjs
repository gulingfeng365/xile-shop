import test from 'node:test';
import assert from 'node:assert/strict';
import {wards} from '../../site/city2d-atlas.js';
import {identity} from '../../site/city2d-routine.js';
import {occupationCapacityPlan,populationGroup,occupationScope} from './world63-occupation-roster.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
const city=0,epoch='localpilot:coordinator',scope={pilotId:'pilot-qa',epoch,mode:'isolated-nonplayer-v1'};
const plan=occupationCapacityPlan(),districtId=plan.cities[0].occupations[0].districts[0].id;
function mapId(){
 for(const w of wards.filter(w=>w.city===city))for(let i=0;i<120;i++){
   const id='local-'+w.i+'-'+w.j+'-'+i,m=identity(id);
   if(m&&!m.student){const q=readLocalResidentEvidence({city,localId:id});if(q.ok)return q}
 }
 throw Error('real local resident fixture unavailable');
}
function fixture(){
 const map=mapId(),id=map.localId,cid='npc-pilot:fixture:'+id;
 const person={ok:true,synthetic:true,formal:false,principalKind:'npc',pilotId:scope.pilotId,epoch,localId:id,cid,
   generation:1,identityRevision:1,actorIndex:5000,city,districtId,homePlotId:map.home.plotId,age:30,education:3,
   experience:6,minWage:10,certificates:[],preferences:Array(12).fill(0),employmentStatus:'unemployed'};
 const group=populationGroup(plan,city,districtId);group.counts.unclassified-=2;group.counts.unemployed=2;
 const employer={id:'pilot:qa:school',city,districtId,sector:5,capacity:1,open:true,syntheticOnly:true,
   roles:[{roleKey:'base:0',policy:{minAge:18,minEducation:2,minExperience:2,rank:1,openings:1,capacity:1,certificates:[]}}]};
 let quote={formal:false,employerRevision:1,vacancies:1,verifiedIncumbents:0,plannedPlacements:0,affordableShifts:3,
   evidence:{scope:occupationScope,kind:'cohort-transition',employerId:employer.id,employerRevision:1,city,districtId,
     sector:5,roleKey:'base:0',wagePerShift:30,currency:'联邦币',openings:1,employerVerified:true}};
 let actionCalls=0,readCalls=0,last=null;
 // Boundary unit fixture only, not the real economy D1 adapter test.
 const economy={careerSnapshot:async()=>({revision:group.revision,population:()=>group,quote:()=>quote}),
   readActionReceipt:async()=>last,readAssignmentForPilot:async()=>null,
   applyTransition:async cmd=>{actionCalls++;return {ok:true,formal:false,assignmentId:cmd.named.assignmentId,populationRevision:group.revision+1,moneyMoved:0}}};
 const authorized=[];
 const c=createPilotOccupationCoordinator({openEconomy:async()=>economy,readPilotIdentity:async(db,q)=>{readCalls++;return q.localId===id?person:null},
 readApprovedConfig:async()=>({approvalId:'qa',principal:'pilot-owner',workingAge:18,retirementAge:65,syntheticOnly:true,employers:[employer]}),
 authorizeTransition:async(db,s,context)=>{authorized.push(context);return true}});
 return {id,person,c,cid,economy,group,authorized,map,actions:()=>actionCalls,reads:()=>readCalls,setReceipt:r=>last=r};
}
test('selection DTO is strict; no client qualification, employer or money inputs reach trusted services',async()=>{
 const f=fixture();for(const x of [{requestId:'r1',selection:'civic-7'}, {requestId:'r1',selection:f.id,wage:9999},
 {requestId:'r1',selection:f.id,expectedGroupRevision:123}])assert.equal((await f.c.seekWork(null,scope,x)).ok,false);
 assert.equal((await f.c.seekWork(null,{...scope,mode:'formal'},{requestId:'r1',selection:f.id})).ok,false);assert.equal(f.reads(),0);assert.equal(f.actions(),0);
});
test('existing map/civil qualification and server quote determine the command; raw proof is not returned',async()=>{
 const f=fixture(),options=await f.c.careerOptions(null,scope,f.id);assert.equal(options.state,'eligible-offer');
 assert.equal(options.offer.wagePerShift,30);assert.equal(options.name,f.map.mapIdentity.name);assert.ok(!JSON.stringify(options).includes(f.cid));
 f.person.homePlotId='fake';assert.equal((await f.c.seekWork(null,scope,{requestId:'r1',selection:f.id})).reason,'map-or-civil-evidence-mismatch');
 f.person.homePlotId=f.map.home.plotId;const r=await f.c.seekWork(null,scope,{requestId:'r1',selection:f.id});assert.equal(r.state,'employed-in-pilot');
 const cmd=f.authorized[0].command;assert.equal(cmd.named.cid,f.cid);assert.equal(cmd.named.expectedIdentityRevision,1);
 assert.equal(cmd.principal,'pilot-owner');assert.equal(cmd.target.employerId,'pilot:qa:school');assert.equal(cmd.count,1);
 assert.equal(cmd.from,'unemployed');assert.equal(cmd.to,'employed:5');assert.ok(!JSON.stringify(r).includes(f.cid));assert.equal(f.actions(),1);
});
test('replay uses actual receipt before checking changing identity and forbids request alias; partial placement cannot pretend employment',async()=>{
 const f=fixture();f.setReceipt({kind:'transition',intent:{named:{localId:f.id}},result:{ok:true,formal:false,assignmentId:'saved-assignment',populationRevision:1}});
 f.person.employmentStatus='employed';const r=await f.c.seekWork(null,scope,{requestId:'r1',selection:f.id});
 assert.equal(r.replay,true);assert.equal(r.assignmentId,'saved-assignment');assert.equal(f.reads(),0);assert.equal(f.actions(),0);
 f.setReceipt({kind:'transition',intent:{named:{localId:'local-1-1-1'}},result:{ok:true}});
 assert.equal((await f.c.seekWork(null,scope,{requestId:'r1',selection:f.id})).reason,'request-conflict');
 f.setReceipt(null);f.person.employmentStatus='unemployed';f.economy.applyTransition=async()=>({ok:true,formal:false,populationRevision:1});
 assert.equal((await f.c.seekWork(null,scope,{requestId:'r2',selection:f.id})).state,'placed-awaiting-identity-binding');
});

test('thrown DB errors and unexpected formal results fail closed without internal details',async()=>{
 const f=fixture();f.economy.applyTransition=async()=>{throw Error('secret SQL or backend detail')};
 assert.deepEqual(await f.c.seekWork(null,scope,{requestId:'r4',selection:f.id}),{ok:false,formal:false,reason:'pilot-store-unavailable'});
 f.economy.applyTransition=async()=>({ok:true,formal:true,assignmentId:'unexpected'});
 assert.equal((await f.c.seekWork(null,scope,{requestId:'r5',selection:f.id})).reason,'unexpected-ledger-result');
});
