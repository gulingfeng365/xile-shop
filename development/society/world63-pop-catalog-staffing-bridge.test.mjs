import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {create} from './model.mjs';
import {rosterEntry} from './workforce.mjs';
import {address,resident,baseFirms,industries} from '../../site/city2d-jobs.js';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy,namedMarketLifecycleScope} from './world63-occupation-market-economy-d1.mjs';
import {occupationEconomyScope as scope,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {staffingScope,classifyCatalogFirm,compileCatalogStaffing,previewCatalogApplication} from './world63-pop-catalog-staffing-bridge.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const pilotId='staffing-test',epoch='synthetic.pop.staffing-test',city=0,revision=7,principal='test-only-authority',plan=occupationCapacityPlan();
const districtId=plan.cities[0].occupations[0].districts.find(d=>plan.cities[0].occupations.every(s=>{
 const r=s.districts.find(x=>x.id===d.id);return r.modeledJobs-r.modeledWorkers>16})).id;
const sql=readFileSync(new URL('./world63-occupation-economy-pilot.sql',import.meta.url),'utf8');
const tag={scope,formal:false};
function company(i,s=i){return {city,sector:s,name:address(0,s).name,open:true,sealed:0,hiring:true,staff:[],
 crew:Array.from({length:5},(_,r)=>({...resident(i,r),index:i*5+r}))}}
const world=create(0);
const firms=world.firms.slice(0,12).map((f,i)=>({...f,crew:Array.from({length:5},(_,slot)=>rosterEntry(world,i,slot)),staff:f.staff.map(id=>world.people[id].role)}));
function book(s){
 const roles=roleCatalogForSector(s);
 return {scope:staffingScope,formal:false,syntheticOnly:true,pilotId,epoch,city,districtId,revision,sector:s,firmIndex:s,firmName:firms[s].name,form:null,
 institution:s<3?'public':'enterprise',additionalPosts:roles.length,funding:{sourceRef:'allocation:'+s,kind:s<3?'appropriation':'operating',
 isolated:true,approved:true,currency:'联邦币',amount:10000,retained:100},shifts:[{startMinute:420,durationMinutes:240},{startMinute:840,durationMinutes:240}],
 posts:roles.map((r,i)=>({roleKey:r.key,capacity:1,incumbents:0,incumbentsConfirmed:true,wagePerShift:11+i,
  requirements:{minAge:18,minEducation:4,minExperience:1,rank:i,certificates:[r.key]}}))};
}
function compile(books,fs=firms){return compileCatalogStaffing({pilotId,epoch,city,districtId,revision,workingAge:18,retirementAge:67,firms:fs,books})}
function makeD1(sqlite){
 const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async first(){return sqlite.prepare(q).get(...args)??null},async all(){return {results:sqlite.prepare(q).all(...args)}},
  apply:()=>({success:true,meta:{changes:sqlite.prepare(q).run(...args).changes}})});
 return {prepare:stmt,async batch(stmts){sqlite.exec('BEGIN IMMEDIATE');try{const result=stmts.map(s=>s.apply());sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
async function setup(t,b){
 const compiled=compile([b]);assert.equal(compiled.ok,true,compiled.reason);
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());const db=makeD1(sqlite);
 sqlite.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY, epoch TEXT, mode TEXT)');
 sqlite.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,popPilotMode);sqlite.exec(sql);
 // Civil identity is explicitly synthetic; no official accounts are opened.
 sqlite.exec('CREATE TABLE fixtures(local_id TEXT PRIMARY KEY,cid TEXT UNIQUE,generation INT,revision INT,city INT,district_id TEXT,pilot_id TEXT,epoch TEXT,active INT,formal INT);CREATE VIEW pop_pilot_identity_employable AS SELECT * FROM fixtures WHERE active=1 AND formal=0');
 const g=populationGroup(plan,city,districtId);g.counts.unclassified-=18;g.counts.unemployed=18;g.pinned=Object.fromEntries(Object.keys(g.counts).map(k=>[k,0]));
 const members=Array.from({length:16},(_,i)=>({...tag,localId:'local-fixture-'+i,cid:'npc-pilot:staff-'+i,generation:2,identityRevision:1,wallet:'wallet:'+i}));
 for(const m of members)sqlite.prepare('INSERT INTO fixtures VALUES(?,?,?,?,?,?,?,?,1,0)').run(m.localId,m.cid,2,1,city,districtId,pilotId,epoch);
 const seed={...tag,epoch,groups:[g],employers:compiled.employers,members,wallets:members.map(m=>({...tag,id:m.wallet,balance:0}))};
 const auth=new Map(),opts={pilotId,epoch,plan,requestedScope:scope,namedMarketMode:namedMarketLifecycleScope,serverPrincipal:principal,readAuthority:k=>auth.get(k)};
 const init=await initializeD1OccupationPilot(db,{...opts,seed,additionalRoles:compiled.additionalRoles});assert.ok(init.ok,init.reason);
 const economy=createD1OccupationEconomy(db,opts);
 const preview=(i,certificate,key,patch={})=>previewCatalogApplication(economy,compiled,{...members[i],scope:'world63-pop-pilot-local-identity-d1-v1',synthetic:true,ok:true,
 civilVerifiedForPilot:true,employmentStatus:'unemployed',epoch,city,districtId,age:28,education:10,experience:20,minWage:1,certificates:[certificate],preferences:Array(12).fill(0),...patch},
 {principal,requestId:'request:'+key,authorityId:'proof:'+key,nextAssignmentId:'placement:'+key});
 function permit(res){assert.ok(res.ok,res.reason);const {kind,command}=res.transaction,{requestId,authorityId,...intent}=command;
  auth.set(authorityId,{...tag,epoch,id:authorityId,kind,approved:true,intent,reason:'hire',eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0,
  workerChoiceVerified:true,currentMarketPlanVerified:true});return command}
 return {preview,permit,economy,members};
}
test('204 sector-scoped roles reuse 60 canonical seats including legacy crew with no CID; partial roster is unknown, not free',()=>{
 const rows=firms.map((f,i)=>classifyCatalogFirm(f,i));assert.equal(rows.flatMap(r=>r.entries).length,204);
 const existing=rows.flatMap(r=>r.entries.flatMap(e=>e.existingCrew));assert.equal(new Set(existing).size,60);
 const ext=company(baseFirms,9);ext.form='物业公司';const view=classifyCatalogFirm(ext,baseFirms);assert.equal(view.entries[0].title,'物业专员');assert.equal(view.entries[0].existingCrew[0],resident(baseFirms,0).id);
 const garden=company(baseFirms,10);garden.form='果园';
 assert.equal(classifyCatalogFirm(garden,baseFirms).entries.find(r=>r.key==='extra:orchard-worker').canonicalKey,'base:0');
 assert.equal(classifyCatalogFirm({...firms[0],crew:undefined},0).rosterKnown,false);
 assert.equal(compile([book(0)], [{...firms[0],crew:undefined}]).ok,false);
 const b=book(0);b.posts=[{...b.posts[0],roleKey:'base:0',incumbents:0,capacity:1}];assert.equal(compile([b]).ok,false);
 b.posts[0].incumbents=1;b.posts[0].requirements.minExperience=100;b.additionalPosts=0;assert.ok(compile([b]).ok);
});
test('wrong unit / sector, duplicate budget, closed employers and naked directory rows grant no jobs',()=>{
 assert.equal(compile([]).ok,false);
 for(const mutate of [b=>b.city++,b=>b.sector++,b=>b.revision++,b=>b.additionalPosts--,b=>b.funding.approved=false,b=>b.posts[0].roleKey='extra:dentist',b=>b.posts[0].incumbentsConfirmed=false,b=>b.shifts=[]]){
  const b=book(0);mutate(b);assert.equal(compile([b]).ok,false)}
 const [a,b]=[book(0),book(1)];b.funding.sourceRef=a.funding.sourceRef;assert.equal(compile([a,b]).ok,false);
 assert.equal(compile([a],[{...firms[0],hiring:false}]).ok,false);
});
for(let s=0;s<12;s++)test('native SQLite / existing D1 pipeline: all 12 additional occupations, '+industries[s].name,async t=>{
 const b=book(s),x=await setup(t,b);
 for(const [i,p] of b.posts.entries()){
  const bad=await x.preview(i,'missing','bad'+i);assert.equal(bad.ok,false);
  const res=await x.preview(i,p.roleKey,'hire'+i),cmd=x.permit(res);assert.equal(cmd.target.roleKey,p.roleKey);
  const accepted=await x.economy.applyNamedMarketHire(cmd);assert.ok(accepted.ok,accepted.reason);
  const replay=await x.economy.applyNamedMarketHire(cmd);assert.equal(replay.replayed,true);
  const a=await x.economy.readAssignmentForSubject(x.members[i]);assert.equal(a.wagePerShift,p.wagePerShift);assert.equal(a.roleKey,p.roleKey);assert.equal(a.generation,2);
  assert.equal(a.shifts.length,2);assert.equal(a.shifts[a.shiftGroup].durationMinutes,240);
 }const v=await x.economy.readTrial();assert.equal(v.assigned,12);assert.equal(v.placements,12);assert.equal(v.wagesPaid,0);
});
test('last funded seat: concurrent eligible applicants cannot both win; no credentials/salary on model only',async t=>{
 const b=book(9);b.posts=b.posts.slice(0,1);b.additionalPosts=1;const x=await setup(t,b),k=b.posts[0].roleKey;
 for(const patch of [{age:15},{education:0},{experience:0},{generation:1},{minWage:100},{certificates:[]}]){
  assert.equal((await x.preview(0,k,'wrong',patch)).ok,false)}
 const [p,q]=await Promise.all([x.preview(0,k,'a'),x.preview(1,k,'b')]);const results=await Promise.all([x.permit(p),x.permit(q)].map(command=>x.economy.applyNamedMarketHire(command)));
 assert.equal(results.filter(r=>r.ok).length,1);assert.equal((await x.economy.readTrial()).assigned,1);
 const broke=book(8);broke.funding.amount=broke.funding.retained;const z=await setup(t,broke);assert.equal((await z.preview(0,broke.posts[0].roleKey,'no-money')).ok,false);
});

test('all sixty base roles reuse reserved incumbents; only an additional funded slot can hire, stale policy revisions rejected',async t=>{
 for(let s=0;s<12;s++){
  const b=book(s);b.posts=industries[s].jobs.map((j,i)=>({roleKey:'base:'+i,incumbentsConfirmed:true,incumbents:1,capacity:2,wagePerShift:17,
   requirements:{minAge:18,minEducation:2,minExperience:j.requires,rank:i,certificates:['base:'+i]}}));
  b.additionalPosts=5;const x=await setup(t,b);
  for(let i=0;i<5;i++){
   const p=await x.preview(i,'base:'+i,'core'+i);const cmd=x.permit(p);
   assert.ok((await x.economy.applyNamedMarketHire(cmd)).ok);const q=await x.economy.quote(cmd.target.employerId,'base:'+i);
   assert.equal(q.verifiedIncumbents,1);assert.equal(q.vacancies,0);assert.equal(q.namedRehearsalAssignments,1);
  }
  const stale=compile([b]);stale.authoringRevision++;assert.equal((await previewCatalogApplication(x.economy,stale,null,{})).reason,'changed-employer-contract');
 }
});

