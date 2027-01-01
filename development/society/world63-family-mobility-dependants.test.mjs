import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {openFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {oneWorld,initializeAssembly,regional} from './world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';
import {readFamilyLicence,familyTitleOffice,familyPeriodOffice} from './world63-family-mobility-rights.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {readFamilyWagePeriod} from './world63-family-mobility-income.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';

const enabled=national&&regional;
async function setup(t,ages=[7],db,copy){
 const start=populationIndexInfo().districts.find(d=>d.city===1).ordinalFirst;
 const children=ages.map((age,i)=>({ordinal:start+i+1,age,parent:0}));
 const f=await oneWorld(t,[1],children),parent=f.rows[0];
 if(db)await copy(db,f.e);
 db??=f.store;
 await initializeAssembly(db,db===f.store?f.e.db:null);
 const s=f.on(db);
 await s.payroll();
 const api=serviceFixture(f,s);
 await api.prepare(parent);
 const {opportunity:offer}=api.files.get(parent.ordinal);
 const {from,closedAt,until}=offer;
 const {householdId}=parent;
 const q=async()=>({...await s.pin(),householdId});
 const register=createNationalVehicleRegister({manifestId:f.manifestId,world:f.world},familyVehicleReadAuthority);
 const read=async()=>register.readRegistry(s.env,await q());
 const pay=async()=>readFamilyWagePeriod(db,await readFamily(db,await q()),{from,closedAt});
 const decision=(child,ref,details)=>({op:'issue',prior:null,verified:true,evidence:ref+'-'+child.ordinal,
   receipt:ref+'-'+child.ordinal,until,...details});
 for(const child of children){
  api.files.set(child.ordinal,{row:child,
   licence:decision(child,'child-driver',{}),
   vacancy:decision(child,'verified-empty',{holderRevision:null,noPrincipal:true,titleClear:true}),
   nonEarner:decision(child,'closed-month',{from,closedAt,noPrincipal:true,completePeriod:true,noEarnings:true})});
 }
 const facts=async()=>({...await s.read(`SELECT (SELECT count(*) FROM users) players,
    (SELECT count(*) FROM society_npc_economic_principals) principals,
    (SELECT count(*) FROM bank_accounts) accounts,
    (SELECT count(*) FROM world63_family_stock_sales_v1) sales,
    (SELECT count(*) FROM society_receipts WHERE command='npc-wage') wages,
    (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-buy') purchases,
    (SELECT count(*) FROM world63_family_market_v1) orders,
    (SELECT count(*) FROM world63_family_vehicle_rights_v1 WHERE domain='licence') licences,
    (SELECT deposit FROM bank_accounts WHERE npc_principal_key=?) money`,parent.principal)});
 const consider=async()=>(await api.apply(parent,'opportunity')).status;
 const buy=()=>api.advance({kind:'buyer',city:1});
 return {...api,parent,children,s,db,f,decision,offer,facts,read,pay,q,consider,buy};
}
async function familyPurchase(t,db,copy){
 const a=await setup(t,[7,16],db,copy),[junior,senior]=a.children;
 const before=await a.facts();
 assert.deepEqual(before,{players:0,principals:1,accounts:1,sales:0,wages:1,purchases:0,orders:0,licences:1,money:80000});
 assert.equal((await a.read()).completeTitleRead,false);
 assert.equal(await a.consider(),'held');
 for(const child of a.children){
  await assert.rejects(a.apply(child,'licence'));
  assert.equal((await a.apply(child,'vacancy')).status,'recorded');
  assert.equal((await a.apply(child,'vacancy')).status,'replayed');
  if(child===junior)assert.equal((await a.read()).completeTitleRead,false);
 }
 const empty=await a.read();
 assert.ok(empty.completeTitleRead);
 assert.equal(empty.garage.registered,0);
 await assert.rejects(a.pay(),/当期收入待核实/);
 assert.equal(await a.consider(),'held');
 assert.equal((await a.apply(junior,'nonEarner')).status,'recorded');
 assert.equal(await a.consider(),'held');
 assert.equal((await a.apply(senior,'nonEarner')).status,'recorded');
 const period=await a.pay();
 assert.equal(period.receipts.length,1);
 assert.equal(period.receipts[0].amount,80000);
 assert.equal(period.dependants.length,2);
 const q=await a.q(),family=await readFamily(a.db,q);
 assert.equal(family.members.length,3);
 assert.equal(await readFamilyLicence(a.db,q,family.members[1]),null);
 const driver=a.offer.driverOrdinal;
 a.offer.driverOrdinal=senior.ordinal;
 assert.equal(await a.consider(),'held');
 a.offer.driverOrdinal=driver;
 assert.deepEqual(await a.facts(),before);
 assert.equal(await a.consider(),'queued');
 assert.equal((await a.read()).garage.registered,0);
 assert.equal((await a.buy()).counts.purchased,1);
 const result=await a.read();
 assert.equal(result.garage.registered,1);
 assert.equal(result.garage.parked,1);
 assert.equal(result.garage.cars[0].owner.cid,a.parent.m.cid);
 assert.deepEqual(await a.facts(),{...before,money:80000-a.offer.maxPrice,sales:1,orders:1,purchases:1});
 const stock=await registerTotals(a);
 assert.equal(stock.linked.verifiedOne,1);
 assert.equal(stock.linked.members,3);
 assert.equal(stock.nationwideOwnedVehicles,null);
 assert.equal(stock.mapVehicles,null);
 assert.deepEqual((await a.db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({members:3,accounts:1,wages:1,licensed:1,purchased:1,childAssetsChanged:0}));
}
async function registerTotals(a){
 const r=createNationalVehicleRegister({manifestId:a.f.manifestId,world:a.f.world},familyVehicleReadAuthority);
 const stock=await r.openStock(a.db,await a.s.pin());
 const totals=await stock.advance(2);
 assert.equal(totals.done,true);
 return totals;
}
if(enabled)test('a three-member household with two unbanked children, one wage, one licence and one actual purchase',familyPurchase);

if(enabled&&process.env.MINIFLARE_MODULE)test('Workerd D1 keeps unbanked members in the same actual purchase and registration',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{FAMILY:'original-household'}});
 t.after(()=>mf.dispose());
 await familyPurchase(t,await mf.getD1Database('FAMILY'),initializeFamilyD1);
});

if(enabled)test('one office cannot sign for another or declare an adult or a missing approval to be a non-earner',async t=>{
 const a=await setup(t),[child]=a.children,files=a.files.get(child.ordinal);
 assert.equal(bindFamilySource('nonEarner',async()=>null,familyTitleOffice),null);
 assert.equal(bindFamilySource('vacancy',async()=>null,familyPeriodOffice),null);
 const before=await a.facts();
 for(const [kind,changes] of [['vacancy',{titleClear:false}],['vacancy',{holderRevision:1}],
   ['vacancy',{noPrincipal:false}],['nonEarner',{completePeriod:false}],['nonEarner',{noEarnings:false}],
   ['nonEarner',{noPrincipal:false}],['nonEarner',{from:a.offer.closedAt-1}],['nonEarner',{memberRevision:100}],
   ['nonEarner',{until:a.offer.closedAt+86400000*32}]]){
  const old=files[kind];
  files[kind]={...old,...changes};
  await assert.rejects(a.apply(child,kind));
  files[kind]=old;
 }
 a.files.get(a.parent.ordinal).nonEarner=files.nonEarner;
 await assert.rejects(a.apply(a.parent,'nonEarner'));
 assert.equal((await a.apply(child,'nonEarner')).status,'recorded');
 assert.equal((await a.pay()).receipts.length,1);
 assert.equal((await a.read()).completeTitleRead,false);
 assert.equal(await a.consider(),'held');
 assert.deepEqual(await a.facts(),before);
 const other={from:a.offer.from,closedAt:a.offer.closedAt-86400000};
 await assert.rejects(async()=>readFamilyWagePeriod(a.db,await readFamily(a.db,await a.q()),other),/待核实/);
 assert.equal((await a.apply(child,'vacancy')).status,'recorded');
 await a.f.event(child.m,'life-state',{lifeState:'active',age:18});
 assert.equal((await a.read()).completeTitleRead,false);
 assert.equal(await a.consider(),'held');
 await assert.rejects(a.apply(child,'vacancy'));
 assert.deepEqual(await a.facts(),before);
});

for(const change of ['vacancy','nonEarner','new-principal','moved'])if(enabled)
test('commit refuses stale dependant evidence after '+change,async t=>{
 const a=await setup(t),[child]=a.children,source=a.files.get(child.ordinal);
 for(const k of ['vacancy','nonEarner'])await a.apply(child,k);
 assert.equal(await a.consider(),'queued');
 const before=await a.facts(),q=await a.q();
 let fired=0;
 const race={prepare:sql=>a.db.prepare(sql),batch:async statements=>{
  if(statements.length>2){
   fired++;
   if(change==='new-principal'){
    const v=await openFormalNpcPrincipal(a.db,{...q,ordinal:child.ordinal},formalNpcEconomyPrincipalAuthority);
    assert.ok(v.ok&&v.nativeMarketAccount);
   }else if(change==='moved'){
    await a.f.event(child.m,'household',{householdId:'moved-out'});
   }else{
    const prior=source[change].evidence;
    source[change]=a.decision(child,'revoked',{op:'revoke',prior});
    assert.equal((await a.apply(child,change)).status,'recorded');
   }
  }
  return a.db.batch(statements);
 }};
 const report=await a.service.advance({...a.s.env,XILE_DB:race},{kind:'buyer'});
 assert.equal(fired,1);
 assert.equal(report.counts.held,1);
 const after=await a.facts();
 assert.deepEqual(after,change==='new-principal'?{...before,principals:2,accounts:2}:before);
 if(change==='vacancy'||change==='new-principal')assert.equal((await a.read()).completeTitleRead,false);
 if(change==='nonEarner'){
  assert.equal((await a.read()).garage.registered,0);
  await assert.rejects(a.pay(),/当期收入待核实/);
 }
 if(change==='moved')assert.equal((await readFamily(a.db,q)).members.length,1);
 assert.deepEqual((await a.db.prepare('PRAGMA foreign_key_check').all()).results,[]);
});

if(enabled)test('an already banked child must use the real holder and cannot rely on an old no-account statement',async t=>{
 const a=await setup(t,[15]),[child]=a.children,source=a.files.get(child.ordinal);
 const q=await a.q();
 for(const k of ['vacancy','nonEarner'])await a.apply(child,k);
 const v=await openFormalNpcPrincipal(a.db,{...q,ordinal:child.ordinal},formalNpcEconomyPrincipalAuthority);
 assert.ok(v.nativeMarketAccount);
 await assert.rejects(a.apply(child,'nonEarner'));
 assert.equal(await a.consider(),'held');
 source.vacancy=a.decision(child,'check-actual-holder',{prior:source.vacancy.evidence,holderRevision:v.actorRevision});
 assert.equal((await a.apply(child,'vacancy')).status,'recorded');
 assert.equal((await a.read()).garage.registered,0);
 assert.equal((await a.pay()).dependants,undefined);
 assert.equal(await a.consider(),'queued');
 const before=await a.facts();
 let changed=false;
 const db={prepare:sql=>a.db.prepare(sql),batch:async statements=>{
  if(statements.length>2){
   source.vacancy=a.decision(child,'stop-recheck',{prior:source.vacancy.evidence,op:'revoke'});
   changed=(await a.apply(child,'vacancy')).status==='recorded';
  }
  return a.db.batch(statements);
 }};
 const result=await a.service.advance({...a.s.env,XILE_DB:db},{kind:'buyer'});
 assert.equal(changed,true);
 assert.equal(result.counts.held,1);
 assert.deepEqual(await a.facts(),before);
 assert.equal((await a.read()).completeTitleRead,false);
});
