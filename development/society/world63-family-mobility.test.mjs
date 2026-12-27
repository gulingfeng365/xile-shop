import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {quoteCar,secondHand,fleetPlate} from '../../site/city2d-fleet.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {readFamily,familyGarage,prepareFamilyTrade,familyTrip,resumeFamilyTrip,familyImpact,travelOptions} from './world63-family-mobility.mjs';

const world=expand(region(simulate(0)),0,()=>{}),now=1810000000000;
const members=[1,2,3].map(ordinal=>({ordinal,cid:'npc-cid-'+String(ordinal).repeat(64),generation:1,age:30,lifeState:'active'}));
const family={householdId:'isolated',members,epochId:'e',epochAt:1,manifestId:'test',worldVersion:1};
const [owner,driver]=members;
const kind='private';

function populate(db){
 db.exec(`CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id,epoch_at,household_id,manifest_id,world_version,member_count,members_json);
 CREATE TABLE society_pop_members(epoch_id,epoch_at,ordinal,cid,generation,world_version,source_kind,current_json);
 CREATE TABLE world63_c38_alias_index(manifest_id,formal_ordinal,formal_cid,generation);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id);
`);
 db.prepare("INSERT INTO world63_c38_initial_household_receipt_v1 VALUES('e',1,'isolated','test',1,3,?)").run(JSON.stringify(members));
 for(const m of members){
  db.prepare("INSERT INTO society_pop_members VALUES('e',1,?,?,1,1,'generated-npc',?)").run(m.ordinal,m.cid,JSON.stringify({...m,household:'isolated'}));
  db.prepare("INSERT INTO world63_c38_alias_index VALUES('test',?,?,1)").run(m.ordinal,m.cid);
 }
}

test('native receipt join rejects stale heads and changed membership',async t=>{
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 db.exec("INSERT INTO society_world VALUES(1,1,'{}')");
 populate(db);
 assert.equal((await readFamily(XILE_DB,family)).members.length,3);
 assert.equal(await readFamily(XILE_DB,{...family,worldVersion:2}),null);
 db.exec("UPDATE society_pop_members SET current_json='{}' WHERE ordinal=2");
 assert.equal(await readFamily(XILE_DB,family),null);
});

test('SQLite bank CAS, resale race, service, refresh, rental and family totals',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-')),path=join(dir,'world.sqlite');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const a=sandbox(path),b=sandbox(path);t.after(()=>{a.db.close();b.db.close()});
 const s=create(now),ids=[];
 for(const m of members){
  const {id}=await guest(a.db,500000);ids.push(id);s.people[id]={...m};
 }
 await a.XILE_DB.batch(writeState(a.XILE_DB,s,1));
 populate(a.db);
 const read=async()=> (await readState(b.XILE_DB)).state;
 const balance=i=>a.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ids[i]).deposit;
 const trade=async(env,i,cmd,request=crypto.randomUUID())=>{
  const db=env.XILE_DB,uid=ids[i];
  const worldVersion=env.db.prepare('SELECT version FROM society_world').get().version;
  const batch=await prepareFamilyTrade(db,{...family,worldVersion,worldMs:now,uid,request,
   owner:members[i],world,kind,peers:[]},cmd);
  await db.batch(batch);
 };
 const garage=async()=>familyGarage(family,Object.values((await read()).people).map(owner=>({owner,kind,caravan:owner.caravan})),world);
 assert.equal((await garage()).registered,0);
 const buy={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 a.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(ids[0]);
 for(let i=0;i<2;i++)await assert.rejects(trade(a,0,buy,'retry'),/society_bank/);
 assert.equal(balance(0),500000);assert.equal((await garage()).registered,0);
 a.db.exec('UPDATE bank_accounts SET frozen=0');
 await trade(a,0,buy,'retry');
 assert.equal((await garage()).registered,1);
 const original=(await read()).people[ids[0]].caravan;
 const binding={owner,kind,caravan:original};
 assert.equal(familyGarage(family,[binding],world,new Set()).mapVehicles,0);
 assert.equal(familyGarage(family,[binding],world,new Set([original.vehicleInstanceId])).mapVehicles,1);
 assert.equal(familyGarage(family,[{...binding,kind:'enterprise'}],world).registered,0);
 assert.throws(()=>familyGarage(family,[binding,binding],world));
 await assert.rejects(trade(a,0,buy,'retry'));
 assert.equal(balance(0),500000-buy.price);
 await assert.rejects(trade(a,1,buy),/占用/);
 assert.equal(balance(1),500000);
 await trade(b,1,{...buy,city:1});
 assert.equal((await garage()).registered,2);
 assert.equal((await garage()).parked,2);
 const damaged=familyImpact(original,{speed:200,severity:1});
 assert.ok(damaged.condition<100);
 a.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',?) WHERE entity_id=?").run(damaged.condition,ids[0]);
 await trade(a,0,{type:'serviceCar',plate:original.plate,price:quoteCar(1).service});
 assert.equal((await read()).people[ids[0]].caravan.condition,100);
 await trade(a,0,{type:'sellCar',plate:original.plate,minimum:0});
 const listing=(await read()).districts[0].preowned[0];
 const used={type:'buyUsed',city:0,listing:listing.listing,price:secondHand(listing,now).total};
 const before=balance(0)+balance(2);
 const results=await Promise.allSettled([trade(a,0,used),trade(b,2,used)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(balance(0)+balance(2),before-used.price);
 const winner=results[0].status==='fulfilled'?0:2;
 const restored=(await read()).people[ids[winner]].caravan;
 assert.equal(restored.vehicleInstanceId,original.vehicleInstanceId);assert.equal(restored.plate,original.plate);
 await trade(a,winner,{type:'sellCar',plate:restored.plate,minimum:0});
 await trade(b,0,{...buy,type:'rentCar',price:quoteCar(1).daily});
 assert.equal((await garage()).registered,1);
 await trade(a,0,{type:'returnCar',plate:(await read()).people[ids[0]].caravan.plate});
 assert.equal((await garage()).cars.length,1);
});

test('shared commute between a real street bay and dealer workplace with refresh and no jump',()=>{
 const dx=national?7843080:0,dy=national?8346960:0;
 const start={x:50343+dx,y:3246+dy,angle:0},end={x:52337+dx,y:2768+dy,angle:0};
 const car={vehicleInstanceId:crypto.randomUUID(),plate:fleetPlate(0,1),city:0,model:1,
  purchased:now-1,insuredUntil:now+60000,condition:100};
 const from=legalRegisteredPark(world,car,start),to=legalRegisteredPark(world,car,end);
 assert.notEqual(from.key,to.key);
 car.vehicleParking={status:'parked',revision:1,pose:start,at:now,...from};
 const parkingContext={epochId:'e',epochAt:1,topologyHash:'a'.repeat(64)};
 const proof={...parkingContext,source:'server-owned-motion-receipt',room:'street',uid:'b',
  actorCid:driver.cid,actorGeneration:1,receiptRevision:1,receiptId:'door',position:[start.x,start.y+35]};
 const frame={owner,driver,uid:'b',kind,world,now,caravan:car,licensed:true,family,
  people:{a:{...owner,caravan:car},b:driver},peers:[],request:'test-park',
  activity:{purpose:'work',destinationBay:to.key},
  spot:{room:'street',x:start.x,y:start.y+35,seen:1,serverNow:1,footAuthority:proof,parkingContext}};
 assert.throws(()=>familyTrip(frame,'preparePickup'));
 frame.grants=[{driver,owner,householdId:family.householdId,vehicleInstanceId:car.vehicleInstanceId,expires:now+60000}];
 assert.throws(()=>familyTrip({...frame,licensed:false},'preparePickup'));
 const apply=op=>{
  frame.caravan=frame.people.a.caravan=JSON.parse(JSON.stringify(familyTrip(frame,op)));
 };
 apply('preparePickup');
 frame.pickupId=frame.caravan.vehicleParking.pickup.id;
 const sample=(pose,seen)=>({...pose,room:'street',vehicle:true,driving:true,style:'compact',seen,serverNow:seen,parkingContext});
 frame.spot={...sample(start,100),footAuthority:{...proof,source:'server-owned-motion-preview'}};
 apply('depart');
 assert.throws(()=>familyTrip(frame,'depart'));
 assert.equal(resumeFamilyTrip(frame.caravan,owner,world),null);
 assert.deepEqual(resumeFamilyTrip(frame.caravan,driver,world),start);
 const route=[start];
 const turn=national?[[50777,3104],[50849,3032],[50849,2792],[50897,2744]]:
  [[50729,3104],[50753,3080],[50777,3080],[50849,3008],[50849,2768],[50873,2744]];
 for(const [u,v] of [[50369,3224],[50489,3104],...turn,[52073,2744],[52097,2768],[52337,2768]]){
  const x=u+dx,y=v+dy;
  const a=route.at(-1),n=Math.ceil(Math.hypot(x-a.x,y-a.y)/36);
  for(let j=1;j<=n;j++)route.push({x:Math.round(a.x+(x-a.x)*j/n),y:Math.round(a.y+(y-a.y)*j/n),angle:0});
 }
 for(const [i,p] of route.entries()){
  frame.spot=sample(p,200+i*200);
  apply('motion');
  assert.deepEqual(frame.caravan.familyTrip.motion.pose,p);
  if(i===6||i===route.length-1)assert.deepEqual(resumeFamilyTrip(frame.caravan,driver,world),p);
  if(!i)assert.throws(()=>familyTrip({...frame,spot:sample(end,210)},'motion'));
 }
 assert.throws(()=>familyTrip(frame,'park'));
 frame.spot=sample(end,frame.spot.seen+400);
 apply('motion');
 const parked=familyTrip(frame,'park');
 assert.equal(parked.vehicleInstanceId,car.vehicleInstanceId);
 assert.equal(parked.vehicleParking.key,to.key);
 assert.equal(parked.lastFamilyTrip.arrived,true);
 assert.equal(parked.familyTrip,undefined);
 assert.deepEqual(travelOptions(['walk','bus','taxi'],false),['walk','bus','taxi']);
});
