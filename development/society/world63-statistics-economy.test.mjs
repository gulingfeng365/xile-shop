import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};

process.env.CITY_NATIONAL='1';
const {readStatisticsEconomy:read}=await import('./world63-statistics-economy.mjs');
const {readOfflineStatisticsEconomy:readOffline}=await import('./world63-statistics-economy-offline.mjs');
const {seedEconomyEntities}=await import('./world63-statistics-economy-fixture.mjs');
const {ledgerLimit,employmentSQL,onlineSQL:{seekingSQL,incomeSQL,boundedSeekingSQL,bankIncomeSQL}}=
 await import('./world63-statistics-economy-sql.mjs');
const {initialIncomeEncoded}=await import('./pop-formal-income-runtime.mjs');
const {emptyPnl,postPnl}=await import('./enterprise.mjs');
const {homeQuote}=await import('./home-market.mjs');
const {readState}=await import('./storage.mjs');
const {populationBaselineV1}=await import('./world63-pop-generated-baseline-v1.mjs');
const {resolveGeneratedPopulation}=await import('./world63-pop-generated-index.mjs');
const {byDoor}=await import('../../site/city2d-development.js');
const {mapCities}=await import('../../site/city2d-cities.js');
const {licences}=await import('../../site/city2d-enterprise.js');
const {formalPopDurableAuthority:pop,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 materializeFormalPopMember,appendFormalPopEvent}=await import('./world63-pop-formal-durable.mjs');
const {describeGeneratedAdmissionApproval,activateGeneratedAdmission,generatedAdmissionAuthority:admission}=await import('./world63-pop-formal-generated-admission.mjs');
const {issueFormalJobChoice,formalJobActorChoiceAuthority:choice}=await import('./world63-formal-job-choice-owner.mjs');
const {principalMigrationDDL,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt,formalNpcEconomyPrincipalAuthority:economy}=
 await import('./world63-formal-npc-economy-principal.mjs');

const day=86400000;
const epochId='national-initial-world.formal.v2',epochAt=1800000000000;
const worldMs=epochAt+10*day;
const base={epochId,epochAt,worldMs,worldVersion:7,tick:Math.floor(worldMs/14400000)};
const c38Summary={epochId,epochAt,population:25000000,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false,
 manifestId:'abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde',
 sourceCatalogManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 sourceIdentityRoot:'4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274',
 allocationHash:catalogue.planningAllocationHash};
const sources={c38Summary,incomeEncoded:initialIncomeEncoded};
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const sqlFile=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const bank='../../database/migrations/youdan-bank.sql';
const society='../../database/migrations/city2d-society.sql';
const sqlSources=['../../database/schema.sql',bank,society];
const populationSources=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql',
 'world63-pop-append-tranche-candidate.sql','world63-formal-job-choice-candidate.sql'];

// Thin synchronous D1 binding over real SQLite, including transactional
// batches. Named numbered parameters occur in upstream owner adapters.
function adapter(db){
 return {
  prepare(sql){
   const stmt=db.prepare(sql);
   let args=[];
   return {
    bind(...a){args=/\?\d/.test(sql)?[Object.fromEntries(a.map((v,i)=>[String(i+1),v]))]:a;return this},
    first:()=>stmt.get(...args)??null,all:()=>({success:true,results:stmt.all(...args)}),
    run:()=>({success:true,meta:stmt.run(...args)})
   }
  },
  batch(items){
   db.exec('BEGIN');
   try{
    const results=items.map(item=>item.all());
    db.exec('COMMIT');
    return results;
   }catch(e){db.exec('ROLLBACK');throw e}
  }
 };
}

function fixture(t,{population=false,seed=true,mapDDL=sql=>sql}={}){
 const sqlite=new DatabaseSync(':memory:');
 t.after(()=>sqlite.close());
 const db=adapter(sqlite),scope={...base};
 for(const path of sqlSources)sqlite.exec(sqlFile(path));
 const state={format:2,now:worldMs,tick:scope.tick,labour:{},seeking:{},districts:[]};
 sqlite.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 sqlite.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").run(epochId,epochAt);
 function save(){
  scope.tick=state.tick;
  scope.worldMs=state.now;
  sqlite.prepare('UPDATE society_world SET version=?,body=? WHERE singleton=1').run(scope.worldVersion,JSON.stringify(state));
 }
 save();
 if(seed)seedEconomyEntities(sqlite,scope);
 if(population){
  for(const file of [...populationSources,'world63-residential-unit-registration-candidate.sql'])sqlite.exec(mapDDL(sqlFile(file)));
  sqlite.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)')
   .run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
  for(const stmt of principalMigrationDDL)sqlite.exec(mapDDL(stmt));
 }
 return {sqlite,db,scope,state,save};
}

async function bothReaders({sqlite,db,scope}){
 sqlite.exec('PRAGMA query_only=ON');
 try{
  const online=await read(db,scope);
  assert.equal(online.ok,true,online.reason);
  sqlite.exec('BEGIN');
  assert.deepEqual(await readOffline(sqlite,scope),online);
  return online;
 }finally{
  if(sqlite.isTransaction)sqlite.exec('ROLLBACK');
  sqlite.exec('PRAGMA query_only=OFF');
 }
}

const oldHousing=sql=>sql.replaceAll('verified_sleeping_places','old_capacity');
test('older optional columns disable only the affected aggregates online and offline',async t=>{
 const before=await bothReaders(fixture(t,{population:true}));
 assert.deepEqual([before.housing.public.registered,before.income.recipients,before.employment.seeking],[0,0,0]);
 const partial=await bothReaders(fixture(t,{population:true,mapDDL:oldHousing}));
 assert.equal(partial.housing.public.registered,null);
 assert.equal(partial.housing.value,1888/1890);
 assert.equal(partial.vehicles.value,.5);
 assert.equal(partial.business.value,25);
 assert.deepEqual(partial.employment,before.employment);
 const older=await bothReaders(fixture(t,{population:true,mapDDL:sql=>
  oldHousing(sql).replace(/\bchoice\b/g,'old_choice').replace(/\bfirm_old\b/g,'prior_firm')}));
 assert.deepEqual([older.employment.employed,older.employment.seeking,older.income.recipients],[0,null,null]);
 assert.deepEqual(older.business,before.business);
 assert.deepEqual(older.vehicles,before.vehicles);
 assert.deepEqual(older.housing,partial.housing);
});

test('only a missing optional schema can trigger a retry and the mandatory cursor must still match',async t=>{
 const {db,sqlite,scope}=fixture(t,{population:true,mapDDL:oldHousing});
 let batches=0;
 const unavailable={...db,batch(){batches++;throw Error('storage unavailable')}};
 assert.equal((await read(unavailable,scope)).ok,false);
 assert.equal(batches,1);
 // As in D1, defer compilation until the batch runs. The world advances
 // after the failed batch. No successful aggregate may cross the cursor.
 let attempts=0;
 const deferred={
  prepare(sql){
   let args=[];
   return {bind(...values){args=values;return this},all(){return db.prepare(sql).bind(...args).all()}};
  },
  batch(items){
   attempts++;
   try{return db.batch(items)}
   catch(error){
    sqlite.exec('UPDATE society_world SET version=version+1');
    throw Error('D1_ERROR',{cause:error});
   }
  }
 };
 const stale=await read(deferred,scope);
 assert.equal(stale.ok,false);
 assert.match(stale.reason,/时点/);
 assert.equal(attempts,2);
});

test('one persisted head, player-only ownership, one unit per listing and no personal contents or writes',async t=>{
 const {db,sqlite,scope,state,save}=fixture(t);
 const changes=()=>sqlite.prepare('SELECT total_changes() n').get().n;
 const before=changes();
 sqlite.exec('PRAGMA query_only=ON');
 const x=await read(db,scope,sources);
 assert.equal(x.ok,true,x.reason);
 assert.deepEqual([x.worldMs,x.worldVersion,x.writes,changes()],[scope.worldMs,7,0,before]);
 assert.deepEqual([x.housing.owned,x.housing.rented,x.housing.value],[1,1,1888/1890]);
 assert.deepEqual([x.vehicles.owned,x.vehicles.rented,x.vehicles.value],[1,1,.5]);
 assert.deepEqual([x.business.value,x.business.profitCount,x.business.wages,x.business.costs],[25,1,10,15]);
 for(const value of [x.income.value,x.income.total,x.employment.value,x.employment.seeking,x.employment.nationalUnemploymentRate,
  x.vehicles.npcOwners,x.vehicles.npcOwnershipRate,x.housing.actualVacancyRate,x.housing.public.value])assert.equal(value,null);
 assert.doesNotMatch(JSON.stringify(x),/fixture|npc-economy:|de1a9753|road-|·0000|999999/);
 for(const stale of [{epochAt:epochAt+1},{worldMs:worldMs+1},{tick:scope.tick+1},{worldVersion:8},{epochId:'national-initial-world.formal.v1'}])
  assert.equal((await read(db,{...scope,...stale})).ok,false);
 sqlite.exec('PRAGMA query_only=OFF');
 state.tick+=42;
 state.now+=7*day;
 save();
 const expired=await read(db,scope);
 assert.deepEqual([expired.housing.rented,expired.housing.owned,expired.vehicles.owned,expired.vehicles.rented],[0,1,1,0]);
});

test('C38 initial income and conserved job model are independent of admissions, wages and active job applications',async t=>{
 const {db,scope,state,save}=fixture(t,{seed:false});
 const [district,,,[[key]]]=populationBaselineV1[0];
 state.labour[key]=[0,-3];
 state.seeking[district]=3;
 save();
 const x=await read(db,scope,sources);
 assert.equal(x.model.employment.value,3/11791445);
 assert.equal(x.model.employment.unclassified,13208555);
 assert.deepEqual([x.model.income.value,x.model.income.households],[528,13227834]);
 assert.equal(x.model.income.groups.reduce((n,row)=>n+row.count,0),25000000);
 assert.equal(x.income.groups,null);
 assert.equal(x.vehicles.value,null);
 assert.equal(x.business.value,null);
 assert.equal((await read(db,scope,{...sources,c38Summary:{...c38Summary,epochAt:123}})).model.income.value,null);
 assert.equal((await read(db,scope,{...sources,incomeEncoded:'z'+initialIncomeEncoded.slice(1)})).model.income.value,null);
 state.seeking[district]=4;
 save();
 assert.equal((await read(db,scope)).model.employment.value,null);
 delete state.seeking;
 save();
 assert.equal((await read(db,scope)).model.employment.value,null);
});

test('duplicate or invalid titles fail closed and a birth reservation cannot consume an existing unit twice',async t=>{
 const {db,sqlite,scope,state,save}=fixture(t);
 const readPlayer=n=>JSON.parse(sqlite.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get('fixture-economic-player-'+n).body);
 const writePlayer=(n,p)=>sqlite.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),'fixture-economic-player-'+n);
 const owner=readPlayer(0),renter=readPlayer(1);
 owner.birthHome={home:owner.homeTitle.home};
 const [,door]=catalogue.cities[0].listings[2];
 renter.birthHome={door:'road-'+door};
 writePlayer(0,owner);
 writePlayer(1,renter);
 assert.equal((await read(db,scope)).housing.birthReserved,1);
 state.districts=[{preowned:[owner.caravan]}];
 save();
 const duplicate=await read(db,scope);
 assert.deepEqual([duplicate.vehicles.unverified,duplicate.vehicles.owned],[1,0]);
 state.districts=[];
 save();
 renter.lease.unit=owner.homeTitle.unit;
 renter.caravan.plate=owner.caravan.plate;
 writePlayer(1,renter);
 const bad=await read(db,scope);
 assert.equal(bad.housing.value,null);
 assert.deepEqual([bad.vehicles.unverified,bad.vehicles.value],[2,null]);
});


test('registered and legacy enterprises, positive and negative net, no use of budgets or cash',async t=>{
 const {sqlite,db,state,scope,save}=fixture(t);
 const add=(key,pnl,fields={})=>sqlite.prepare("INSERT INTO society_entities VALUES('firms',?,7,?)")
  .run(String(key),JSON.stringify({name:'fixture',city:0,sector:6,pnl,cash:50000,...fields}));
 const books={pnl:emptyPnl()};
 postPnl(books,{revenue:11,wages:31,tick:scope.tick-1});
 postPnl(books,{costs:3,tick:scope.tick});
 books.pnl.migrated=true;
 add(6,books.pnl);
 add(7,{...books.pnl,netProfit:-2});
 add(8,emptyPnl());
 add(9,undefined);
 add(10,books.pnl,{publicOffice:true});
 add(11,{...books.pnl,periods:[]});
 const [door,parcel]=byDoor.entries().next().value;
 const licence=licences[1],number=[mapCities[parcel.city].id,licence.office,door].join('/');
 state.development={[door]:{kind:1,phase:'open'}};
 const enterprise={number,kind:1,baselinePrice:licence.price,pnl:emptyPnl()};
 postPnl(enterprise,{revenue:30,costs:15,wages:15,tick:scope.tick});
 state.enterprises={[door]:enterprise};
 save();
 const {business:b}=await read(db,scope);
 assert.deepEqual([b.value,b.profitCount,b.lossCount,b.evenCount,b.unverified,b.migrated],[2,1,1,1,4,1]);
 assert.equal(b.value,b.revenue-b.costs-b.wages);
 enterprise.number='unverified';
 save();
 assert.equal((await read(db,scope)).business.evenCount,0);
});

// Activate an isolated 600k range, then materialize only two real members
// through the existing proof and immutable event APIs.
async function peopleFixture(t){
 const f=fixture(t,{population:true});
 const {db,sqlite,scope}=f;
 const q={...scope,operatorUid:'fixture-economic-player-0',approvalId:'fixture-approved-range'};
 const d=await describeGeneratedAdmissionApproval(db,q,admission);
 assert.ok(d);
 sqlite.prepare('INSERT INTO society_pop_generated_approvals VALUES(?,?,?,?,?,?,?,?,0)')
  .run(epochId,epochAt,q.approvalId,q.operatorUid,q.worldVersion,d.planJson,d.planHash,hash('synthetic collision clearance'));
 const activated=await activateGeneratedAdmission(db,{...q,planHash:d.planHash},admission);
 assert.equal(activated.ok,true,activated.code);
 const [first]=JSON.parse(d.planJson).districts[0].ranges.find(([start,end])=>end>start);
 function recordProof(p){
  assert.ok(p);
  sqlite.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)')
   .run(epochId,epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);
 }
 async function member(ordinal){
  const cid=await generatedFormalCidProposal({...scope,ordinal});
  const populationReference=resolveGeneratedPopulation(ordinal,scope).populationReference;
  const person={epochId,epochAt,ordinal,cid,populationReference,generation:1};
  const request={...scope,...person,requestId:'register-'+ordinal,proofId:'proof-'+ordinal,
   sourceKind:'generated-npc',sourceKey:populationReference,sourceRevision:0};
  recordProof(await formalPopAdmissionProofDescriptor(request,pop));
  const admitted=await materializeFormalPopMember(db,request,pop);
  assert.equal(admitted.ok,true,admitted.code);
  let revision=1;
  async function event(type,data){
   const id='fixture-'+ordinal+'-'+revision;
   const row={...scope,...person,type,data,expectedRevision:revision,requestId:id,proofId:'proof-'+id};
   recordProof(await formalPopEventProofDescriptor(row,pop));
   const result=await appendFormalPopEvent(db,row,pop);
   assert.equal(result.ok,true,result.code);
   revision++;
   return row.proofId;
  }
  await event('life-state',{lifeState:'active',age:35});
  return {person,event};
 }
 const a=await member(first),b=await member(first+1);
 const firm={name:'fixture-payroll',city:0,sector:6,cash:200,staff:[],open:true,hiring:true};
 sqlite.prepare("INSERT INTO society_entities VALUES('firms','6',7,?)").run(JSON.stringify(firm));
 return {...f,a,b,member};
}

test('employment and applications exclude revoked identity evidence and conflicting live character IDs',async t=>{
 const f=await peopleFixture(t);
 const {a,b,scope,db,sqlite}=f;
 const roleKey='base:0',firmKey='6';
 await a.event('appointment',{assignmentId:'source-job',employerId:'formal-unit:'+hash([epochId,epochAt,firmKey]),roleKey,sector:6});
 const request={...scope,...b.person,firmKey,roleKey,roleIndex:0,postReceipt:null,requestId:'check-identity'};
 const input={choice:'apply',choiceReceipt:'check-choice',qualificationReceipt:null,worksiteReceipt:null,budgetReceipt:null};
 assert.equal((await issueFormalJobChoice(db,request,input,{},choice)).ok,true);
 async function check(employed,seeking){
  const x=await bothReaders(f);
  assert.deepEqual([x.employment.employed,x.employment.seeking],[employed,seeking]);
 }
 await check(1,1);
 // Simulate an incomplete historical export. Neither the current JSON nor
 // a real application/appointment may replace a consumed admission proof.
 sqlite.exec("UPDATE society_pop_authority_proofs SET consumed_request=NULL WHERE kind='admit'");
 await check(0,0);
 sqlite.exec(`UPDATE society_pop_authority_proofs AS p SET consumed_request='admit:'||(
  SELECT registration_request FROM society_pop_members m WHERE m.admission_proof=p.proof_id)
  WHERE p.kind='admit'`);
 await check(1,1);
 const conflict=sqlite.prepare('INSERT INTO society_entities VALUES(?,?,?,?)');
 conflict.run('npcs','1',scope.worldVersion,JSON.stringify({cid:a.person.cid}));
 await check(0,1);
 conflict.run('people','duplicate',scope.worldVersion,JSON.stringify({cid:b.person.cid}));
 await check(0,0);
});

test('a reused assignment cannot fall back to an earlier appointment after a leave or damaged evidence',async t=>{
 const f=await peopleFixture(t);
 const {a,sqlite}=f;
 const job={assignmentId:'returning-job',employerId:'formal-unit:'+hash([epochId,epochAt,'6']),roleKey:'base:0',sector:6};
 await a.event('appointment',job);
 await a.event('leave',{assignmentId:job.assignmentId});
 const proof=await a.event('appointment',job);
 await a.event('attendance',{assignmentId:job.assignmentId,siteId:'returning-site',duty:'off-duty'});
 const count=async()=> (await bothReaders(f)).employment.employed;
 assert.equal(await count(),1);
 const row=sqlite.prepare('SELECT request_id,next_state_json FROM society_pop_events WHERE proof_id=?').get(proof);
 const consume=sqlite.prepare('UPDATE society_pop_authority_proofs SET consumed_request=? WHERE proof_id=?');
 consume.run(null,proof);
 assert.equal(await count(),0);
 consume.run('event:'+row.request_id,proof);
 sqlite.prepare("UPDATE society_pop_events SET next_state_json=json_set(next_state_json,'$.occupation.roleKey','other') WHERE proof_id=?").run(proof);
 assert.equal(await count(),0);
 sqlite.prepare("UPDATE society_pop_events SET next_state_json=?,event_type='leave' WHERE proof_id=?").run(row.next_state_json,proof);
 assert.equal(await count(),0);
});

test('actual job choices, current appointment and banked wages are separately evidenced and deduplicated',async t=>{
 const {db,sqlite,scope,state,save,a,b}=await peopleFixture(t);
 const firmKey='6',roleKey='base:0';
 for(const [i,actor] of [a,b,b].entries()){
  const request={...scope,...actor.person,firmKey,roleKey,roleIndex:0,postReceipt:null,requestId:'request-'+i};
  const input={choice:'apply',choiceReceipt:'application-'+i,qualificationReceipt:null,worksiteReceipt:null,budgetReceipt:null};
  const outcome=await issueFormalJobChoice(db,request,input,{},choice);
  assert.equal(outcome.ok,true,outcome.code);
 }
 const before=await read(db,scope);
 assert.deepEqual([before.employment.employed,before.employment.seeking,before.income.recipients],[0,2,0]);
 const assignmentId='fixture-assignment',employerId='formal-unit:'+hash([epochId,epochAt,firmKey]);
 await a.event('appointment',{assignmentId,employerId,roleKey,sector:6});
 let attendanceReceipt=await a.event('attendance',{assignmentId,siteId:'fixture-site',duty:'off-duty'});
 const principal=await openFormalNpcPrincipal(db,a.person,economy);
 assert.equal(principal.ok,true,principal.code);
 let firmRevision=7;
 for(const [i,amount] of [11,13].entries()){
  const payload={...a.person,kind:'npc-wage',requestId:'fixture-wage-'+i};
  const proof={verified:true,principalKey:principal.principalKey,memberRevision:principal.memberRevision+i,proofId:'work-'+i,
   firmKey,firmRevision,amount,completedWork:true,assignmentId,attendanceReceipt,escrowReservedNotDebited:true};
  const paid=await commitFormalNpcEconomicReceipt(db,payload,{verifyOwner:async()=>proof},economy);
  assert.equal(paid.ok,true,paid.code);
  scope.worldVersion=firmRevision=paid.worldVersion;
  assert.equal((await commitFormalNpcEconomicReceipt(db,payload,{verifyOwner:async()=>proof},economy)).replayed,true);
  if(!i)attendanceReceipt=await a.event('attendance',{assignmentId,siteId:'fixture-site',duty:'off-duty'});
 }
 const x=await read(db,scope);
 assert.deepEqual([x.employment.employed,x.employment.seeking,x.employment.value],[1,1,.5]);
 assert.equal(x.employment.nationalUnemploymentRate,null);
 assert.deepEqual([x.income.total,x.income.value,x.income.recipients,x.income.payments],[24,24,1,2]);
 assert.deepEqual(x.income.groups.map(g=>g.count),[0,0,1,0,0,0]);
 assert.equal(sqlite.prepare('SELECT deposit FROM bank_accounts WHERE user_id IS NULL').get().deposit,24);
 assert.doesNotMatch(JSON.stringify(x),/fixture|npc-economy|npc-cid-/);
 // A real typed rent consumes one market unit. Its debit is not wages.
 attendanceReceipt=await a.event('attendance',{assignmentId,siteId:'fixture-site',duty:'off-duty'});
 const proof={verified:true,principalKey:principal.principalKey,memberRevision:principal.memberRevision+2,proofId:'work-2',
  firmKey,firmRevision,amount:80,completedWork:true,assignmentId,attendanceReceipt,escrowReservedNotDebited:true};
 const extra=await commitFormalNpcEconomicReceipt(db,{...a.person,kind:'npc-wage',requestId:'fixture-wage-2'},{verifyOwner:async()=>proof},economy);
 assert.equal(extra.ok,true,extra.code);
 scope.worldVersion=extra.worldVersion;
 sqlite.prepare("INSERT INTO society_entities VALUES('firms','9',?,?)").run(scope.worldVersion,JSON.stringify({cash:100,open:true}));
 const market=(await readState(db)).state;
 const rent={...proof,proofId:'lease-consent',firmKey:'9',firmRevision:scope.worldVersion,amount:homeQuote(2,new Map([[0,2]])).rent,
  actorRevision:3,worldState:market,unit:2,consent:true};
 const leased=await commitFormalNpcEconomicReceipt(db,{...a.person,kind:'npc-rent',requestId:'fixture-rent'},{verifyOwner:async()=>rent},economy);
 assert.equal(leased.ok,true,leased.code);
 scope.worldVersion=leased.worldVersion;
 const settled=await read(db,scope);
 assert.deepEqual([settled.income.total,settled.housing.rented,settled.housing.npcHousingIncluded],[104,2,true]);
 sqlite.exec('PRAGMA query_only=ON; BEGIN');
 assert.deepEqual(await readOffline(sqlite,scope),settled);
 sqlite.exec('COMMIT; PRAGMA query_only=OFF');
 await a.event('leave',{assignmentId});
 assert.equal((await read(db,scope)).employment.employed,0);
 state.now+=7*day+1;
 state.tick+=42;
 save();
 const aged=await read(db,scope);
 assert.deepEqual([aged.income.value,aged.income.recipients,aged.employment.seeking,aged.employment.value],[null,0,0,null]);
 assert.equal(aged.housing.rented,0);
});


test('independent public registry projection counts assigned homes, not members or physical presence',async t=>{
 const {sqlite,db,scope}=fixture(t);
 // Isolated historical read fixture, only the two original table definitions.
 const ddl=sqlFile('world63-residential-unit-registration-candidate.sql');
 for(const def of ddl.match(/CREATE TABLE [\s\S]*?;/g))sqlite.exec(def);
 const put=(table,values)=>sqlite.prepare('INSERT INTO '+table+' VALUES('+values.map(()=>'?').join(',')+')').run(...values);
 for(const n of [0,1]){
  const door='road-'+n;
  put('world63_residential_unit_registration_v1',[epochId,epochAt,door+'#201',door,2,'201',door+':2',n,1,2,0,'fixture-district',
   'fixture-batch',7,hash('map'),hash('room'+n),'fixture-authority','decision-'+n,'grant-'+n,1,3,2,'a'.repeat(128),hash(n)]);
 }
 put('world63_residential_family_assignment_v1',[epochId,epochAt,'fixture-assignment','road-0#201','fixture-household',2,
  '[{"ordinal":1},{"ordinal":2}]',hash('members'),'public-receipt','fixture-batch','fixture-authority','decision','grant',
  1,3,2,7,worldMs,'b'.repeat(128),hash('grant')]);
 const {housing}=await read(db,scope);
 assert.deepEqual([housing.public.registered,housing.public.assigned,housing.public.unassigned,housing.public.value],[2,1,1,.5]);
 assert.equal(housing.public.actualVacancyRate,null);
 assert.equal(housing.denominator,1890);
 sqlite.exec('PRAGMA query_only=ON; BEGIN');
 assert.deepEqual((await readOffline(sqlite,scope)).housing,housing);
 sqlite.exec('COMMIT');
});

test('large population has indexed point reads and over-limit ledgers do not return partial totals',async t=>{
 const {db,sqlite,scope}=fixture(t,{population:true});
 const coords=[epochId,epochAt,scope.worldVersion,scope.worldMs,scope.tick];
 for(const query of [employmentSQL,seekingSQL,boundedSeekingSQL,incomeSQL,bankIncomeSQL]){
  const plan=sqlite.prepare('EXPLAIN QUERY PLAN '+query).all(...coords).map(r=>r.detail).join('\n');
  if(query!==incomeSQL&&query!==bankIncomeSQL){
   assert.match(plan,/SEARCH m USING INDEX .*ordinal=\?/);
   assert.match(plan,/SEARCH old USING INDEX society_pop_source_cid_idx/);
   assert.match(plan,/SEARCH l USING COVERING INDEX .*cid=\?/);
   assert.match(plan,/SEARCH ad .*proof_id=\?/);
   assert.doesNotMatch(plan,/SCAN (?:old|l|m|ad)\b/);
  }
  else assert.match(plan,/SEARCH b USING INDEX bank_npc_principal_unique/);
  if(query===employmentSQL){
   assert.match(plan,/SEARCH later .*ordinal=\? AND revision>\?/);
   assert.match(plan,/RECURSIVE STEP[\s\S]+SEARCH e .*ordinal=\? AND revision=\?/);
   assert.doesNotMatch(plan,/SCAN (?:society_pop_events|e|later)\b/);
  }
  if(query===employmentSQL||query===boundedSeekingSQL){
   assert.match(plan,/SEARCH u .*epoch_id=\? AND epoch_at=\?/);
   assert.doesNotMatch(plan,/SCAN (?:society_pop_members|u)\b/);
  }
  if(query===bankIncomeSQL){
   assert.match(plan,/SEARCH r USING INDEX society_bank_history \(actor=\?\)/);
   assert.match(plan,/SEARCH a .*principal_key=\? AND request_id=\?/);
   assert.doesNotMatch(plan,/SCAN (?:r|p|a|society_receipts)\b/);
  }
 }
 sqlite.prepare('UPDATE society_pop_registry_meta SET event_count=?').run(ledgerLimit+1);
 const x=await read(db,scope);
 assert.equal(x.employment.value,null);
 assert.equal(x.employment.employed,null);
 assert.match(x.employment.reason,/上限/);
 assert.equal(x.vehicles.owned,1);
});

test('no identity index means unknown employment without a people table scan',async t=>{
 const f=fixture(t,{population:true,mapDDL:sql=>sql.replace(/CREATE INDEX IF NOT EXISTS society_pop_source_cid_idx [^;]*;/,'')});
 const x=await bothReaders(f);
 assert.deepEqual([x.employment.employed,x.employment.seeking,x.employment.value],[null,null,null]);
 assert.equal(x.business.value,25);
 assert.equal(x.vehicles.owned,1);
});


// Same JS API against actual workerd D1. As elsewhere in this tree,
// MINIFLARE_PACKAGE points to the installed Miniflare entry point.
if(process.env.MINIFLARE_PACKAGE)test('workerd D1 executes the full read-only aggregate batch',async t=>{
 const {Miniflare,convertV4MiniflareOptions=options=>options}=await import(process.env.MINIFLARE_PACKAGE);
 const server=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{DB:'statistics-economy-fixture'}}));
 t.after(()=>server.dispose());
 const d1=await server.getD1Database('DB');
 const {sqlite,db,scope}=await growthFixture(t);
 // Copy only the matching schema and isolated synthetic rows.
 const schema=sqlite.prepare("SELECT sql FROM sqlite_master WHERE type IN ('table','index') AND sql IS NOT NULL").all();
 for(const {sql} of schema)await d1.prepare(sql).run();
 for(const table of ['users','society_world','society_receipts','society_pop_registry_meta','society_entities',
  'society_pop_members','society_pop_authority_proofs','society_pop_events','world63_formal_job_choice_receipts',
  'society_npc_economic_principals','bank_accounts','society_npc_economic_authorizations']){
  const source=sqlite.prepare('SELECT * FROM '+table);
  const columns=source.columns().map((_,i)=>"json_extract(value,'$["+i+"]')");
  const copy=d1.prepare('INSERT INTO '+table+' SELECT '+columns.join(',')+' FROM json_each(?)');
  const chunk=[];
  for(const row of source.iterate()){
   chunk.push(Object.values(row));
   if(chunk.length===256)await copy.bind(JSON.stringify(chunk.splice(0))).run();
  }
  if(chunk.length)await copy.bind(JSON.stringify(chunk)).run();
 }
 const actual=await read(d1,scope,sources);
 assert.equal(actual.ok,true,actual.reason);
 assert.deepEqual(actual,await read(db,scope,sources));
 assert.deepEqual([actual.employment.employed,actual.employment.seeking,actual.income.total],[1,1,17]);
 await d1.prepare('UPDATE society_npc_economic_principals SET actor_revision=?').bind(ledgerLimit+1).run();
 assert.equal((await read(d1,scope,sources)).income.total,null);
 await d1.prepare('UPDATE society_npc_economic_principals SET actor_revision=2').run();
 await d1.prepare("DELETE FROM society_receipts WHERE request_id='paid'").run();
 assert.equal((await read(d1,scope,sources)).income.total,null);
});

test('offline reader requires the caller’s read-only transaction, rejects stale heads and leaves it open',async t=>{
 const {sqlite,scope,db}=fixture(t);
 const baseline=await read(db,scope,sources);
 assert.equal((await readOffline(sqlite,scope)).ok,false);
 sqlite.exec('BEGIN');
 assert.equal((await readOffline(sqlite,scope)).ok,false);
 sqlite.exec('COMMIT; PRAGMA query_only=ON');
 assert.equal((await readOffline(sqlite,scope)).ok,false);
 sqlite.exec('BEGIN');
 assert.equal((await readOffline(sqlite,{...scope,worldVersion:99})).ok,false);
 assert.deepEqual(await readOffline(sqlite,scope,sources),baseline);
 assert.equal(sqlite.isTransaction,true);
 sqlite.exec('COMMIT');
});

// Replay a sequence of identical active-life observations through the real
// event triggers. Each observation has its own request, revision and proof.
function manyObservations(sqlite,{ordinal}){
 const stored=sqlite.prepare(`SELECT e.payload_json,m.revision FROM society_pop_events e
 JOIN society_pop_members m USING(epoch_id,epoch_at,ordinal)
 WHERE e.ordinal=? AND e.event_type='life-state'`).get(ordinal);
 const payload=JSON.parse(stored.payload_json);
 const proof=sqlite.prepare(`INSERT INTO society_pop_authority_proofs
 SELECT epoch_id,epoch_at,?,'event',ordinal,cid,generation,revision,world_version,?,'formal-lifecycle',NULL
 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?`);
 const append=sqlite.prepare(`INSERT INTO society_pop_events
 SELECT epoch_id,epoch_at,ordinal,cid,generation,?,?,'life-state',world_version,last_world_ms,revision,revision+1,
 ?,?,state_hash,current_json,state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?`);
 for(let i=0;i<=ledgerLimit;i++){
  payload.requestId='observation-'+i;
  payload.proofId='life-'+i;
  payload.expectedRevision=stored.revision+i;
  const digest=hash(payload);
  proof.run(payload.proofId,digest,epochId,epochAt,ordinal);
  append.run(payload.requestId,payload.proofId,JSON.stringify(payload),digest,epochId,epochAt,ordinal);
 }
}

test('offline full totals after online cutoff, including one job history longer than a page and sparse distant ordinals',async t=>{
 const {db,sqlite,scope,a,b,member}=await peopleFixture(t);
 const last=sqlite.prepare('SELECT ranges_json FROM society_pop_generated_ranges ORDER BY ordinal_first DESC LIMIT 1').get();
 const c=await member(JSON.parse(last.ranges_json).at(-1)[1]);
 assert.ok(c.person.ordinal>24000000);
 for(const actor of [a,c])await actor.event('appointment',{assignmentId:'fixture-work-'+actor.person.ordinal,
  employerId:'formal-unit:'+hash([epochId,epochAt,'6']),sector:6,roleKey:'base:0'});
 const request={...scope,...b.person,firmKey:'6',roleKey:'base:0',roleIndex:0,postReceipt:null,requestId:'one-application'};
 const input={choice:'apply',choiceReceipt:'one-choice',qualificationReceipt:null,worksiteReceipt:null,budgetReceipt:null};
 assert.equal((await issueFormalJobChoice(db,request,input,{},choice)).ok,true);
 sqlite.exec('BEGIN');
 manyObservations(sqlite,a.person);
 // A long application history from one person must still count once.
 const insert=sqlite.prepare(`INSERT INTO world63_formal_job_choice_receipts
 SELECT epoch_id,epoch_at,?,ordinal,cid,generation,member_revision,admission_source,admission_approval,
 world_version,world_ms,firm_key,firm_revision,city,sector,role_index,role_key,employer_id,
 post_receipt,site_id,shift_start,shift_end,?,choice,outcome,wage_quote,observed_cash,qualification_receipt,worksite_receipt,budget_receipt,?
 FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=? AND request_id='one-application'`);
 for(let i=0;i<ledgerLimit;i++){
  const id='choice-'+i;
  insert.run(id,id,hash(id),epochId,epochAt);
 }
 sqlite.exec(`WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<${ledgerLimit})
 INSERT INTO users(id,username,password_salt,password_hash,created_at)
 SELECT 'observer-'||n,'observer-'||n,'fixture','fixture','2026-01-01' FROM ids;
 INSERT INTO society_entities SELECT 'people',id,7,json_object('cid','fixture-'||id,'generation',1)
 FROM users WHERE id LIKE 'observer-%'; COMMIT`);
 const limited=await read(db,scope);
 assert.equal(limited.ok,true,limited.reason);
 for(const panel of [limited.employment,limited.vehicles,limited.housing]){
  assert.equal(panel.value,null);
  assert.match(panel.reason,/上限/);
 }
 sqlite.exec('PRAGMA query_only=ON; BEGIN');
 const full=await readOffline(sqlite,scope);
 assert.equal(full.ok,true,full.reason);
 assert.deepEqual([full.employment.employed,full.employment.seeking,full.employment.value],[2,1,1/3]);
 assert.equal(full.housing.value,1888/1890);
 assert.equal(full.vehicles.denominator,ledgerLimit+2);
 assert.doesNotMatch(JSON.stringify(full),/fixture|observer|npc-cid|npc-economy:/);
 assert.equal(sqlite.isTransaction,true);
 sqlite.exec('COMMIT; PRAGMA query_only=OFF; UPDATE society_pop_registry_meta SET event_count=event_count+1; PRAGMA query_only=ON; BEGIN');
 const corrupt=await readOffline(sqlite,scope);
 assert.equal(corrupt.employment.employed,null);
 assert.equal(corrupt.employment.value,null);
 sqlite.exec('COMMIT');
});

test('bound SQLite clock numbers can be whole REALs, never fractional milliseconds or strings',async t=>{
 const {sqlite,scope,db}=fixture(t);
 const set=sqlite.prepare("UPDATE society_world SET body=json_set(body,'$.now',?,'$.tick',?)");
 set.run(scope.worldMs,scope.tick);
 assert.equal(sqlite.prepare("SELECT json_type(body,'$.now') t FROM society_world").get().t,'real');
 assert.equal((await read(db,scope)).business.value,25);
 for(const [ms,tick] of [[scope.worldMs+0.5,scope.tick],[String(scope.worldMs),scope.tick],
   [scope.worldMs,scope.tick+.5],[scope.worldMs,String(scope.tick)]]){
   set.run(ms,tick);
   assert.equal((await read(db,scope)).ok,false);
   assert.equal((await read(db,{...scope,tick,worldMs:ms})).ok,false);
 }
});

// Long histories, few current people. Carry forward immutable observations
// for the *unemployed* applicant. The worker's actual appointment is recent.
async function growthFixture(t){
 const f=await peopleFixture(t);
 const {sqlite,scope,db,a,b}=f;
 const job={assignmentId:'case-a',employerId:'formal-unit:'+hash([epochId,epochAt,'6']),roleKey:'base:0',sector:6};
 await a.event('appointment',job);
 const attendance={assignmentId:job.assignmentId,siteId:'fixture-site',duty:'off-duty'};
 sqlite.exec('BEGIN');
 manyObservations(sqlite,b.person);
 sqlite.exec('COMMIT');
 const p=await openFormalNpcPrincipal(db,a.person,economy);
 for(const [index,requestId] of ['paid','paid-again'].entries()){
  const attendanceReceipt=await a.event('attendance',attendance);
  const verified={verified:true,principalKey:p.principalKey,memberRevision:p.memberRevision+index+1,proofId:'growth-payment-'+index,
   firmKey:'6',firmRevision:scope.worldVersion,amount:9-index,completedWork:true,assignmentId:job.assignmentId,attendanceReceipt,
   escrowReservedNotDebited:true};
  const paid=await commitFormalNpcEconomicReceipt(db,{...a.person,kind:'npc-wage',requestId},
   {verifyOwner:async()=>verified},economy);
  assert.equal(paid.ok,true,paid.code);
  scope.worldVersion=paid.worldVersion;
 }
 const request={...scope,...b.person,firmKey:'6',roleKey:'base:0',roleIndex:0,postReceipt:null,requestId:'application'};
 const input={choice:'apply',choiceReceipt:'choice',qualificationReceipt:null,worksiteReceipt:null,budgetReceipt:null};
 assert.equal((await issueFormalJobChoice(db,request,input,{},choice)).ok,true);
 // Unpaid authorizations do not have matching receipts, even when the
 // amount, change of firm cash and member details look plausible.
 const ids=`WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<${ledgerLimit})`;
 sqlite.exec(`${ids} INSERT INTO society_npc_economic_authorizations
 SELECT principal_key,'draft-'||n,'draft-'||n,kind,delta,world_version,world_ms,member_revision,member_hash,
 actor_revision,actor_old,actor_next,firm_key,firm_revision,firm_old,firm_next
 FROM ids CROSS JOIN society_npc_economic_authorizations WHERE request_id='paid';
 ${ids} INSERT INTO world63_formal_job_choice_receipts
 SELECT epoch_id,epoch_at,'application-'||n,ordinal,cid,generation,member_revision,admission_source,admission_approval,
 world_version,world_ms,firm_key,firm_revision,city,sector,role_index,role_key,employer_id,
 post_receipt,site_id,shift_start,shift_end,'choice-'||n,choice,outcome,wage_quote,observed_cash,
 qualification_receipt,worksite_receipt,budget_receipt,payload_hash
 FROM ids CROSS JOIN world63_formal_job_choice_receipts WHERE request_id='application';`);
 return {...f,job,attendance};
}

test('bounded proofs recover exact current totals across old event, application and payroll histories',async t=>{
 const f=await growthFixture(t);
 const {sqlite,db,scope,a,job,attendance}=f;
 const exact=await bothReaders(f);
 assert.deepEqual([exact.employment.employed,exact.employment.seeking,exact.employment.value],[1,1,.5]);
 assert.deepEqual([exact.income.recipients,exact.income.payments,exact.income.total],[1,2,17]);
 assert.doesNotMatch(JSON.stringify(exact),/npc-economy:|npc-cid-|fixture|paid-again/);
 const live=()=>read(db,scope);
 f.state.now+=7*day+1;
 f.save();
 const expired=await live();
 assert.deepEqual([expired.employment.employed,expired.employment.seeking,expired.income.total],[1,null,null]);
 f.state.now-=7*day+1;
 f.save();
 sqlite.exec('UPDATE society_pop_registry_meta SET event_count=event_count+1');
 const badMeta=await live();
 assert.deepEqual([badMeta.employment.employed,badMeta.employment.seeking],[null,null]);
 sqlite.exec('UPDATE society_pop_registry_meta SET event_count=event_count-1');
 await a.event('leave',{assignmentId:job.assignmentId});
 const unmatched=await live();
 assert.deepEqual([unmatched.employment.employed,unmatched.employment.seeking,unmatched.employment.value],[0,null,null]);
 const proof=await a.event('appointment',job);
 const middle=await a.event('attendance',attendance);
 await a.event('attendance',attendance);
 assert.equal((await bothReaders(f)).employment.employed,1);
 sqlite.prepare('UPDATE society_pop_authority_proofs SET consumed_request=NULL WHERE proof_id=?').run(proof);
 assert.equal((await bothReaders(f)).employment.employed,0);
 sqlite.prepare('DELETE FROM society_pop_events WHERE proof_id=?').run(middle);
 assert.equal((await live()).employment.employed,null);
 const index=sqlite.prepare("SELECT sql FROM sqlite_master WHERE name='society_bank_history'").get().sql;
 sqlite.exec('DROP INDEX society_bank_history');
 assert.equal((await live()).income.total,null);
 sqlite.exec(index);
 sqlite.exec("DELETE FROM society_receipts WHERE request_id='paid'");
 const missing=await live();
 assert.deepEqual([missing.income.total,missing.income.recipients,missing.income.payments],[null,null,null]);
});
