// Single disposable database, genuine public ordinals, original admission,
// payroll, principal, market and parking reducers. All office approvals,
// test households, opening capital and foot anchors here are isolated.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {localFamily} from './world63-family-mobility-fixture.mjs';
import {anchors} from '../../site/city2d-grid.js';
import {address,shiftMs,towns} from '../../site/city2d-jobs.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {familyStreetSpaces} from './world63-family-mobility-spaces.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {principalMigrationDDL,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt,
 formalNpcEconomyPrincipalAuthority as economy} from './world63-formal-npc-economy-principal.mjs';
import {familySchemaReview,prepareFamilyAssembly,verifyFamilyInstallation} from './world63-family-mobility-assembly.mjs';
import {recordFamilyRight,familyLicenceOffice,familyParkingOffice,familyTitleOffice} from './world63-family-mobility-rights.mjs';
import {approveFamilyPurchase,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {approveDealerFunding,familyDealerOffice} from './world63-family-mobility-credit.mjs';
import {dispatchFixture} from './world63-family-mobility-dispatch-fixture.mjs';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';
import bank from '../../site/_worker.js';
const directory=process.env.FAMILY_REGION_ROOT?pathToFileURL(resolve(process.env.FAMILY_REGION_ROOT)+'/'):new URL('./',import.meta.url);
const originals=['collision-coordinator','parked-fence'].map(name=>new URL('world63-regional-'+name+'-candidate.sql',directory));
export const regional=originals.every(file=>existsSync(file));
const day=86400000,month=30*day;
const districts=populationIndexInfo().districts;
const price=quoteCar(1).total;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export async function assemblyFixture(t,cities=[0],{withRegion=regional,nativeAllocation=false}={}){
 const e=sandbox(),{db}=e;
 t.after(()=>db.close());
 const base=await localFamily(e,{members:[],nativeAllocation,initialize(state){
  for(const city of cities){
   state.firms[city*12].cash=600000;
   state.districts[city].dealer=26000;
  }
 }});
 db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../../database/migrations/youdan-loans.sql',import.meta.url),'utf8'));
 for(const sql of principalMigrationDDL)db.exec(sql);
 if(withRegion)for(const file of originals)db.exec(readFileSync(file,'utf8'));
 return {e,base,cities};
}
export async function applyFixtureStatements(db,sql,statements){
 if(!sql)return db.batch(statements.map(([text,...args])=>args.length?db.prepare(text).bind(...args):db.prepare(text)));
 sql.exec('BEGIN IMMEDIATE');
 try{
  for(const [text,...args] of statements)sql.prepare(text).run(...args);
  sql.exec('COMMIT');
 }catch(error){sql.exec('ROLLBACK');throw error}
}
export async function initializeAssembly(db,sql){
 const initial=await prepareFamilyAssembly(db,familySchemaReview);
 assert.ok(initial?.ok,JSON.stringify(initial?.missing??initial?.code));
 await applyFixtureStatements(db,sql,initial.statements);
 assert.equal(await verifyFamilyInstallation(db,initial.expected,familySchemaReview),true);
 return initial.statements.length;
}

function space(world,city,used=[]){
 const [i,j]=anchors[city];
 for(const site of [{i,j},address(city,8)]){
  for(const {pose} of familyStreetSpaces(world,{city,model:1,i:site.i,j:site.j,rings:12})){
   const d=formalDistrictAtScene(pose.x,pose.y);
   if(!used.some(p=>Math.hypot(p.x-pose.x,p.y-pose.y)<150)&&
    districts.some(region=>region.district===d&&region.city===city))return pose;
  }
 }
 throw Error('no actual street parking in '+city);
}
// Prepare real isolated civil events before copying the original schema
// and accounts into an ephemeral D1. No live bindings accepted.
export async function oneWorld(t,cities=towns.map((_,i)=>i),children=[],{joint=false}={}){
 const {e,base}=await assemblyFixture(t,cities);
 const {db,XILE_DB:store}=e;
 const initial=base.head(),{epochId,epochAt,manifestId,worldMs:from}=initial;
 const topology=await readFormalSceneTopology(e,initial,formalMotionContextAuthority);
 const {map:world,topologyHash}=topology;
 const counts=new Map();
 const rows=cities.map(city=>{
  const i=counts.get(city)??0;
  counts.set(city,i+1);
  const district=districts.find(d=>d.city===city);
  const ordinal=district.ordinalFirst+i;
  assert.ok(ordinal<=district.ordinalLast);
  return {city,ordinal,sample:i?city+'-'+i:String(city)};
 });
 db.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,
  JSON.stringify([...rows,...children].map(r=>[r.ordinal,r.ordinal]).sort((a,b)=>a[0]-b[0])));
 for(const row of rows){
  const {city,ordinal,sample}=row,householdId='isolated-test-'+(joint?rows[0].sample:sample);
  const cid=await generatedFormalCidProposal({epochId,epochAt,ordinal});
  const door=chooseRegisteredDepotBay(world,{city,model:1}).pickup.door;
  const [x,y]=[Math.round(door.x),Math.round(door.y)];
  const pose=space(world,city,rows.filter(r=>r.city===city&&r.pose).map(r=>r.pose));
  const anchor='prior-scene-'+sample;
  db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
   epochId,epochAt,'generated-npc',String(ordinal),cid,1,anchor,-1,'generated-scene-anchor',2,from,
   Date.now()-4000,topologyHash,x,y,x,y,'fixture-scene',hash(anchor));
  const m=await base.addGenerated(ordinal,householdId);
  assert.equal(m.cid,cid);
  const firmKey=String(city*12),assignmentId='original-assignment-'+sample;
  const employerId='formal-unit:'+hash([epochId,epochAt,firmKey]);
  await base.event(m,'appointment',{employerId,assignmentId,roleKey:'base:0',sector:0});
  await base.event(m,'attendance',{assignmentId,duty:'off-duty',siteId:address(city,0).id});
  const v=await openFormalNpcPrincipal(store,{...initial,ordinal},economy);
  assert.equal(v.deposit,0);
  Object.assign(row,{m,householdId,pose,firmKey,assignmentId,principal:v.principalKey,foot:{x,y},
   memberRevision:v.memberRevision,attendanceReceipt:v.current.attendance.proofReceipt});
 }
 for(const child of children){
  const {householdId}=rows[child.parent];
  const m=await base.addGenerated(child.ordinal,householdId,child.age);
  Object.assign(child,{m,householdId});
 }
 const on=database=>{
  const {env,controls}=dispatchFixture(database);
  const pin=()=>readDispatchPin(env,manifestId,familyDispatchAuthority);
  const host=createFamilyVehicleRuntime({site:bank,manifestId},familyRuntimeAuthority);
  const step=(kind,city=null)=>host.step(env,{kind,city});
  const read=(sql,...args)=>database.prepare(sql).bind(...args).first();
  async function tick(ms){
   const q=await pin();
   assert.ok(ms>q.worldMs);
   await database.batch([database.prepare("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)")
    .bind('next-'+ms,q.worldVersion+1,ms),
    database.prepare("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?,'$.tick',?) WHERE version=?")
     .bind(ms,Math.floor(ms/shiftMs),q.worldVersion)]);
   controls.revision++;
  }
  async function payroll(){
   for(const {sample,ordinal,firmKey,assignmentId,memberRevision,principal,attendanceReceipt} of rows){
    const q=await pin();
    const {revision:firmRevision}=await read("SELECT revision FROM society_entities WHERE kind='firms' AND entity_id=?",firmKey);
    const r=await commitFormalNpcEconomicReceipt(database,{...q,ordinal,kind:'npc-wage',requestId:'shift-'+sample},{
     verifyOwner:()=>({verified:true,principalKey:principal,memberRevision,proofId:'work-'+sample,firmKey,firmRevision,
      amount:80000,completedWork:true,assignmentId,escrowReservedNotDebited:true,attendanceReceipt})},economy);
    assert.ok(r.ok,r.code);
   }
   await tick(from+month);
  }
  function documents(row){
   const {city,pose,ordinal,sample}=row;
   const until=from+month+day,approval='order-'+sample,contract='credit-'+sample;
   const issue=(evidence,extra)=>({op:'issue',verified:true,prior:null,evidence:evidence+'-'+sample,until,...extra});
   const rights={vacancy:issue('vacancy',{holderRevision:1}),licence:issue('licence'),
    parking:issue('parking',{pose,model:1,city,monthlyCost:0})};
   const finance={kind:'dealer',grantRef:contract,principal:22422,periodDays:30,periods:6,aprBps:1200,
    maximumInterest:784,consent:true,autoDebit:true,holdTitle:true};
   const proof={verified:true,consent:true,budgetApproved:true,stockVerified:true,travelVerified:true,completePeriod:true,
    approval,driverOrdinal:ordinal,city,model:1,stockRef:'dealer-'+city,
    bayKey:legalRegisteredPark(world,{city,model:1},pose).key,operatingEstimateRef:'operating-'+city,
    monthlyFuel:120,serviceVisitsPerYear:1,from,closedAt:from+month,until,maxPrice:price,
    budget:{basisRef:'payroll-'+city,revision:1,monthlyEssential:1400,cashLimit:city%2?80000:50000,
     protectedReserve:5000,monthlyFleetCost:0},need:{serviceRef:'verified-'+city,slot:'work',requiredTrips:30,
     tripsCoveredByCurrentFleet:0,tripsCoveredByAlternatives:4,monthlyAlternativeCost:360},finance:city%2?undefined:finance};
   const funding=city%2?null:{approval,underwritten:true,verified:true,contract,
    evidence:'lender-'+city,city,floor:2000,until,principal:22422,periods:6,aprBps:1200,totalDue:23206};
   return {rights,proof,funding};
  }
  async function approve(row){
   const {m,householdId,city}=row,q={...await pin(),...topology,...m,householdId,city};
   const {rights,proof,funding}=documents(row);
   for(const [kind,office] of [['vacancy',familyTitleOffice],['licence',familyLicenceOffice],['parking',familyParkingOffice]])
    await recordFamilyRight(database,q,{...m,...rights[kind]},office);
   await approveFamilyPurchase(database,q,{...q,...proof},familyMarketOffice);
   if(funding)await approveDealerFunding(database,q,{...q,...funding},familyDealerOffice);
  }
  return {env,pin,step,payroll,approve,documents,read,age:n=>tick(from+month*(1+n)),db:database};
 };
 return {e,store,on,rows,world,manifestId,event:base.event};
}
