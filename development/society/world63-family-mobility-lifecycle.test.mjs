import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox} from './preview.mjs';
import {localFamily,localFoot,testMembers} from './world63-family-mobility-fixture.mjs';
import {readFamily,familyGarage,prepareFamilyTrade} from './world63-family-mobility.mjs';
import {familyLifecycleSchema,familyMaintenance,createFamilyLifecycle,familyLifecycleAuthority as A} from './world63-family-mobility-lifecycle.mjs';
import {readState} from './storage.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {familyLookupSchema} from './world63-family-mobility-lookup.mjs';
import {quoteCar,fleetPlate} from '../../site/city2d-fleet.js';

const world=expand(region(simulate(0)),0,()=>{}),price=quoteCar(1).total;
const owner=testMembers[0],buy={type:'registerCar',model:1,city:0,price};
const ledger='world63_family_vehicle_dispositions_v1';
async function fixture(t,{rent=false}={}){
 const temp=mkdtempSync(join(tmpdir(),'family-retire-')),file=join(temp,'test.sqlite');
 const a=sandbox(file),b=sandbox(file);
 t.after(()=>{a.db.close();b.db.close();rmSync(temp,{recursive:true,force:true})});
 const {ids,head,event}=await localFamily(a);
 for(const statement of [...familyLookupSchema,...familyLifecycleSchema])a.db.exec(statement);
 const uid=ids[0],db=a.XILE_DB;
 const balance=()=>a.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
 const current=async()=> (await readState(b.XILE_DB)).state.people[uid].caravan;
 const scope=async()=>({...head(),owner,uid,world,kind:'private',peers:[],motion:await localFoot(a,uid,world)});
 const trade=async cmd=>db.batch(await prepareFamilyTrade(db,{...await scope(),request:crypto.randomUUID()},cmd));
 await trade(rent?{...buy,type:'rentCar',price:quoteCar(1).daily}:buy);
 const original=await current();
 const count=()=>b.db.prepare('SELECT count(*) n FROM '+ledger).get().n;
 const order=async(op,change={},pending={})=>{
  const q={...await scope(),ticket:crypto.randomUUID(),...pending};
  const request=crypto.randomUUID(),c=await current();
  const proof={...q,cid:owner.cid,generation:owner.generation,operation:op,request,verified:true,validUntil:q.worldMs+5000,
   vehicleInstanceId:c.vehicleInstanceId,plate:c.plate,purchased:c.purchased,model:c.model,city:c.city,condition:c.condition,
   parkingRevision:c.vehicleParking.revision,bay:c.vehicleParking.key,classification:'private',ownerConfirmed:true,
   unencumbered:true,disposalAccepted:true,confirmedNoCompensation:true,
   ...(op==='replace'?{replacement:buy}:{}),...change};
  const service=createFamilyLifecycle({readTicket:async(_db,ref)=>ref.ticket===proof.ticket?proof:null},A);
  return {proof,q,execute:(store=db,overrides={},cmd={op,request})=>service(store,{...q,...overrides},cmd,A)};
 };
 return {a,b,db,uid,ids,head,event,trade,original,current,balance,count,order};
}

test('explicit voluntary retirement at the depot, no payout, same request across connections, old identifiers cannot return',async t=>{
 const f=await fixture(t),{original,uid,db,a,b}=f;
 const balance=f.balance();
 const action=await f.order('scrap');
 const responses=await Promise.all([action.execute(),action.execute(b.XILE_DB)]);
 assert.equal(responses.filter(r=>r.replayed).length,1);
 assert.equal(f.balance(),balance);assert.equal(f.count(),1);
 assert.equal(await f.current(),null);
 const family=await readFamily(db,f.head());
 assert.equal(familyGarage(family,[{owner,kind:'private',caravan:await f.current()}],world).registered,0);
 const row=a.db.prepare('SELECT * FROM '+ledger).get();
 assert.equal(row.vehicle_id,original.vehicleInstanceId);
 assert.equal(row.plate,original.plate);
 assert.throws(()=>a.db.prepare('DELETE FROM '+ledger).run(),/immutable/);
 await f.trade(buy);
 const next=await f.current();
 assert.notEqual(next.vehicleInstanceId,original.vehicleInstanceId);assert.notEqual(next.plate,original.plate);
 for(const [field,value] of [['plate',original.plate],['vehicleInstanceId',original.vehicleInstanceId]]){
  assert.throws(()=>a.db.prepare("UPDATE society_entities SET body=json_set(body,?,?) WHERE kind='people' AND entity_id=?")
   .run('$.caravan.'+field,value,uid),/retired_family_vehicle/);
 }
 const replay=await action.execute();
 assert.equal(replay.replayed,true);assert.deepEqual(await f.current(),next);
 assert.equal(f.balance(),balance-price);
});

test('replace is one original bank posting with recovery after freeze, occupied bay or lost acknowledgement',async t=>{
 const f=await fixture(t),{a,b,uid,db,original}=f;
 const baseline=f.balance(),action=await f.order('replace');
 await assert.rejects(action.execute(db,{peers:[original.vehicleParking]}),/占用/);
 assert.deepEqual(await f.current(),original);
 const freeze=v=>a.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(v,uid);
 freeze(1);
 for(let i=0;i<2;i++)await assert.rejects(action.execute(),/society_bank/);
 assert.deepEqual(await f.current(),original);
 assert.equal(f.balance(),baseline);assert.equal(f.count(),0);
 freeze(0);
 const result=await action.execute({...db,batch(statements){db.batch(statements);throw Error('ack lost')}});
 assert.equal(result.replayed,true);
 assert.equal((await action.execute(b.XILE_DB)).replayed,true);
 const replacement=await f.current();
 assert.notEqual(replacement.vehicleInstanceId,original.vehicleInstanceId);
 assert.notEqual(replacement.plate,original.plate);
 assert.equal(replacement.vehicleParking.key,original.vehicleParking.key);
 assert.equal(f.count(),1);assert.equal(f.balance(),baseline-price);
 assert.equal(a.db.prepare("SELECT count(*) n FROM society_receipts WHERE request_id=?").get(action.proof.request).n,1);
});

test('replacement sees remote duplicate titles, exact prior bay and the largest valid issuer serial',async t=>{
 const f=await fixture(t);
 const {original,a}=f;
 const statement=a.db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)");
 const insert=(id,change)=>statement.run(id,JSON.stringify({caravan:{city:1,
  vehicleParking:{key:id,pose:{x:100000000,y:100}},...change}}));
 for(let i=1;i<=300;i++)insert('far-'+i,{plate:fleetPlate(0,100000+i)});
 const initial=f.balance();
 for(const field of ['plate','vehicleInstanceId','vehicleParking']){
  insert('conflict',{[field]:original[field]});
  await assert.rejects((await f.order('replace')).execute(),/冲突/);
  assert.equal(f.count(),0);assert.equal(f.balance(),initial);
  assert.deepEqual(await f.current(),original);
  a.db.exec("DELETE FROM society_entities WHERE entity_id='conflict'");
 }
 const action=await f.order('replace');
 await action.execute();
 assert.equal((await f.current()).plate,fleetPlate(0,100301));
 assert.equal(f.count(),1);assert.equal(f.balance(),initial-price);
});

test('voluntary owner consent and private clear title only, no demographic or client-initiated disposal',async t=>{
 const f=await fixture(t);
 assert.equal(createFamilyLifecycle({readTicket(){}}),null);
 for(const bad of [{ownerConfirmed:false},{verified:false},{unencumbered:false},{confirmedNoCompensation:false},
  {classification:'enterprise'},{disposalAccepted:false},{condition:0},{generation:4},{validUntil:1},{plate:'other'}]){
  const action=await f.order('scrap',bad);
  await assert.rejects(action.execute());
 }
 const action=await f.order('scrap');
 await assert.rejects(action.execute(f.db,{uid:f.ids[1]}));
 await assert.rejects(action.execute(f.db,{}, {op:'scrap',request:action.proof.request,consent:true}));
 const moved=await f.order('replace');
 await f.event(owner,'household',{householdId:'different'});
 await assert.rejects(moved.execute());
 assert.deepEqual(await f.current(),f.original);assert.equal(f.count(),0);
});

test('leased cars go back to the original rental issuer; never a family disposition',async t=>{
 const f=await fixture(t,{rent:true});
 assert.equal(familyMaintenance(f.original,f.head().worldMs).returnDue,false);
 await assert.rejects((await f.order('scrap')).execute());
 await f.trade({type:'returnCar',plate:f.original.plate});
 assert.equal(f.count(),0);assert.equal(await f.current(),null);
});

test('original durability, integer condition, service quote and two competing owner orders',async t=>{
 const f=await fixture(t),{a,b}=f;
 const inspection=await f.order('inspection',{incidentVerified:true,impact:{speed:137,severity:1}});
 await inspection.execute();await inspection.execute(b.XILE_DB);
 const car=await f.current(),advice=familyMaintenance(car,f.head().worldMs);
 assert.equal(advice.condition,'damaged');assert.ok(Number.isInteger(car.condition));
 assert.equal(advice.serviceQuote,quoteCar(car.model).service);
 const before=f.balance();
 await f.trade({type:'serviceCar',plate:car.plate,price:advice.serviceQuote});
 assert.equal((await f.current()).condition,100);assert.equal(f.balance(),before-advice.serviceQuote);
 const first=await f.order('scrap'),second=await f.order('replace');
 // Both legitimate tickets refer to the last observed owner location.
 first.q.motion=second.q.motion;
 const r=await Promise.allSettled([first.execute(a.XILE_DB),second.execute(b.XILE_DB)]);
 assert.equal(r.filter(v=>v.status==='fulfilled').length,1);
 assert.equal(f.count(),2);
 const final=await f.current();
 assert.ok(!final||final.vehicleInstanceId!==car.vehicleInstanceId);
 assert.equal(f.balance(),before-advice.serviceQuote-(final?price:0));
});

if(process.env.FAMILY_MOBILITY_INTEGRATION==='1')test('an outstanding shared pickup blocks a retirement in the same original ledger',async t=>{
 const {familyDriveSchema}=await import('./world63-family-mobility-driving-schema.mjs');
 const {familyDriveCommand,familyDriveAuthority}=await import('./world63-family-mobility-driving.mjs');
 const {address}=await import('../../site/city2d-jobs.js');
 const {coreX,coreY}=await import('../../site/city2d-grid.js');
 const {presence}=await import('./presence.mjs');
 const f=await fixture(t),{a,db,ids,original}=f;
 for(const s of familyDriveSchema)a.db.exec(s);
 const now=f.head().worldMs;
 const scope=async(index)=>{
  const motion=await localFoot(a,ids[index],world);
  const h=f.head();
  return {...motion,...h,uid:ids[index],ownerOrdinal:1,driverOrdinal:2,grant:'owner-grant',tenure:'private',
   expires:now+100000,consent:true,licence:{...testMembers[1],valid:true,worldVersion:h.worldVersion,until:now+200000}};
 };
 const site=address(0,6);
 const shopping=driver=>({purpose:'shopping',siteId:site.id,pose:{x:50343+coreX,y:3246+coreY,angle:0},
  activity:{...site,uid:ids[1],cid:testMembers[1].cid,generation:1,householdId:driver.householdId,
   worldVersion:driver.worldVersion,city:0,sector:6,siteId:site.id,purpose:'shopping',receipt:'shop',
   start:now-1,end:now+20000}});
 const grant=await scope(0);
 grant.intent=shopping(grant);
 await familyDriveCommand(db,grant,{op:'grant',request:grant.grant},familyDriveAuthority);
 const driver=await scope(1),where=a.db.prepare('SELECT x,y FROM world63_formal_motion_heads WHERE subject_key=?').get(ids[1]);
 await presence(db,ids[1],{room:'street',...where},driver.nowMs,now);
 driver.intent=shopping(driver);
 await familyDriveCommand(db,driver,{op:'preparePickup',request:'reserve'},familyDriveAuthority);
 const before=f.balance();
 const ticket=await f.order('replace');
 await assert.rejects(ticket.execute(),/family_vehicle_busy/);
 assert.deepEqual(await f.current(),original);assert.equal(f.count(),0);assert.equal(f.balance(),before);
 await familyDriveCommand(db,await scope(0),{op:'cancel',request:'cancel'},familyDriveAuthority);
 await (await f.order('replace')).execute();
 assert.equal(f.count(),1);assert.equal(f.balance(),before-price);
});
