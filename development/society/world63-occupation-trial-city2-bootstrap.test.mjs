import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {approvedTrialCity2Bootstrap,prepareTrialCity2Bootstrap,readTrialCity2ApprovedConfig,bootstrapTrialCity2Identities} from './world63-occupation-trial-city2-bootstrap.mjs';
const sql=readFileSync(new URL('./world63-occupation-pilot-identity-d1.sql',import.meta.url),'utf8');
const scope={pilotId:'trial-city2',epoch:'synthetic.pop.city2.v1',mode:'isolated-nonplayer-v1'};
const actorIds=['local-8350-10885-0','local-8349-10886-0'];
function fixture(t,marker=scope){
 const d=new DatabaseSync(':memory:');t.after(()=>d.close());
 d.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode='isolated-nonplayer-v1'));
 CREATE TABLE formal_accounts(id TEXT PRIMARY KEY,balance INTEGER); INSERT INTO formal_accounts VALUES('canary-player',42);`);
 if(marker)d.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(marker.pilotId,marker.epoch,marker.mode);
 d.exec(sql);
 let blockSecond=false,calls=0;
 const db={prepare(s){calls++;const statement=d.prepare(s);return {bind(...params){
  const bound=Object.fromEntries(params.map((v,i)=>[String(i+1),v]));
  return {async all(){return {success:true,results:statement.all(bound)}},async run(){
   if(blockSecond&&/INSERT INTO pop_pilot_identity_proofs/.test(s)&&params.includes(actorIds[1]))throw Error('isolated second proof failure');
   const r=statement.run(bound);return {success:true,meta:{changes:Number(r.changes)}};
  }};}}; 
 },async batch(stmts){d.exec('BEGIN IMMEDIATE');try{const output=[];for(const s of stmts)output.push(await s.run());d.exec('COMMIT');return output}catch(e){d.exec('ROLLBACK');throw e}}};
 return {db,d,failSecond:v=>blockSecond=v,calls:()=>calls,count:table=>d.prepare('SELECT count(*) n FROM '+table).get().n};
}
test('fixed copied aggregate and real two map homes, real university door/desk and protected routes are reproducible',()=>{
 const m=prepareTrialCity2Bootstrap();assert.equal(m.ok,true,JSON.stringify(m));
 assert.deepEqual(m.scope,scope);assert.equal(m.formal,false);assert.equal(m.syntheticOnly,true);
 assert.equal(m.modelCopyDistrictId,'YD-XL-03-D04');assert.equal(m.physicalMapWorksite.candidateBoundary.districtId,'YD-XL-03-D01');
 assert.equal(m.physicalMapWorksite.candidateBoundary.status,'candidate');assert.equal(m.physicalMapWorksite.formalDistrictId,null);
 assert.equal(m.physicalMapWorksite.plotId,'district-2-5');assert.deepEqual(m.physicalMapWorksite.door,[7013838,7837560]);assert.equal(m.physicalMapWorksite.room,'district-2-5:1');
 assert.deepEqual(m.physicalMapWorksite.desk.position,[420,250]);
 assert.equal(m.source.worldVersion,3086);assert.equal(m.source.population,50461);assert.deepEqual(m.source.savedSimulation,{jobs:23210,employed:21588,seeking:4,unclassified:28869});
 assert.equal(m.source.verifiedNamedWorkers,null);assert.deepEqual(m.source.demographics,{minor:null,retired:null,otherInactive:null});
 const g=m.pilot.group;assert.equal(g.counts.unemployed,4);assert.equal(g.pinned.unemployed,2);
 assert.equal(Object.values(g.counts).reduce((a,b)=>a+b,0),g.population);
 assert.equal(g.counts['employed:5'],2105);assert.equal(g.jobs[5],2267);
 const base=occupationCapacityPlan();assert.equal(base.totalPopulation,25000000);
 assert.equal(base.cities[2].occupations[5].districts.find(d=>d.id===g.districtId).modeledWorkers,2109);
 assert.deepEqual(m.participants.map(p=>p.proof.localId),actorIds);
 assert.deepEqual(m.participants.map(p=>p.proof.actorIndex),[4000,4001]);
 for(const [i,p] of m.participants.entries()){
  const q=readLocalResidentEvidence({city:2,localId:actorIds[i]});assert.equal(q.ok,true);assert.equal(q.mapIdentity.student,false);
  assert.equal(p.name,q.mapIdentity.name);assert.equal(p.proof.homePlotId,q.home.plotId);
  assert.equal(p.proof.districtId,g.districtId);assert.equal(q.home.districtId,null);assert.equal(p.proof.originDistrictId,null);
  assert.equal(p.proof.source,'synthetic-independent-civil-register');assert.ok(p.proof.age>=22);
  assert.equal(Math.round(p.routeProof.distanceMetres),i?91:41);assert.equal(p.routeProof.edgeSweepUnits,2);
  assert.equal(p.routeProof.unmarkedRoadAllowed,false);assert.equal(p.routeProof.baseMapOnly,true);
 }
 assert.equal(m.addedPopulation,0);assert.equal(m.actualWorkers,0);assert.equal(m.actualWagesPaid,0);
});
test('approved config matches fixed invitation and policy; caller changes do not alter later config',()=>{
 const a=readTrialCity2ApprovedConfig(),b=readTrialCity2ApprovedConfig();
 assert.equal(a.approvalId,'trial-city2');assert.equal(a.principal,'pilot:trial-city2:owner');assert.equal(a.employers.length,1);
 assert.deepEqual(a.employers[0].roles[0].policy.certificates,['pilot-teacher']);assert.equal(a.employers[0].capacity,1);
 b.employers[0].roles[0].policy.minAge=1;assert.deepEqual(readTrialCity2ApprovedConfig(),a);
});
test('trusted bootstrap uses actual isolated D1-style identity CAS, exact members and zero-wallet seed, repeat is idempotent',async t=>{
 const f=fixture(t);
 assert.equal((await bootstrapTrialCity2Identities(f.db,null)).reason,'bootstrap-not-authorized');assert.equal(f.calls(),0);
 const r=await bootstrapTrialCity2Identities(f.db,approvedTrialCity2Bootstrap);
 assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.identityEnrollments,2);
 assert.equal(f.count('pop_pilot_identity_records'),2);assert.equal(f.count('pop_pilot_identity_receipts'),2);
 assert.equal(f.count('pop_pilot_identity_employable'),2);
 const s=r.economySeed;assert.equal(s.formal,false);assert.equal(s.epoch,scope.epoch);assert.equal(s.groups[0].counts.unemployed,4);
 assert.equal(s.employers.length,1);const e=s.employers[0];assert.equal(e.id,'pilot:trial-city2:university');
 assert.equal(e.districtId,r.modelCopyDistrictId);assert.equal(e.worksite.plotId,r.physicalMapWorksite.plotId);assert.equal(e.roles[0].key,'base:0');
 assert.equal(e.roles[0].requiredService,'lesson');assert.equal(e.roles[0].capacity,1);assert.equal(e.roles[0].wagePerShift,12);
 assert.equal(e.funding.isolated,true);assert.equal(e.funding.amount,100);assert.equal(e.funding.approved,true);
 assert.deepEqual(e.shifts,[{startMinute:480,durationMinutes:240}]);assert.deepEqual(s.wallets.map(w=>w.balance),[0,0]);
 for(const [i,member] of s.members.entries()){
  const q=await readPilotLocalIdentity(f.db,{...scope,localId:actorIds[i]});
  assert.equal(q.ok,true);assert.equal(q.cid,member.cid);assert.equal(q.identityRevision,member.identityRevision);assert.equal(q.generation,member.generation);
  assert.equal(q.actorIndex,4000+i);assert.equal(member.wallet,s.wallets[i].id);
  assert.equal(q.formal,false);assert.equal(q.assignmentVerified,false);
 }
 const again=await bootstrapTrialCity2Identities(f.db,approvedTrialCity2Bootstrap);
 assert.equal(again.ok,true);assert.deepEqual(again.economySeed,s);assert.equal(f.count('pop_pilot_identity_records'),2);
 assert.equal(f.count('pop_pilot_identity_receipts'),2);assert.equal(f.d.prepare('SELECT balance FROM formal_accounts').get().balance,42);
});
test('unmarked/wrong-epoch stores cannot bootstrap; partial isolated identity interruption safely resumes without duplicate records',async t=>{
 const bad=fixture(t,{...scope,epoch:'synthetic.wrong'});
 const blocked=await bootstrapTrialCity2Identities(bad.db,approvedTrialCity2Bootstrap);
 assert.equal(blocked.ok,false);assert.equal(blocked.completed,0);assert.equal(bad.count('pop_pilot_identity_records'),0);
 const f=fixture(t);f.failSecond(true);
 const partial=await bootstrapTrialCity2Identities(f.db,approvedTrialCity2Bootstrap);
 assert.equal(partial.ok,false);assert.equal(partial.completed,1);assert.equal(partial.economySeed,undefined);
 assert.equal(f.count('pop_pilot_identity_records'),1);f.failSecond(false);
 const resumed=await bootstrapTrialCity2Identities(f.db,approvedTrialCity2Bootstrap);
 assert.equal(resumed.ok,true);assert.equal(f.count('pop_pilot_identity_records'),2);assert.equal(f.count('pop_pilot_identity_receipts'),2);
});
