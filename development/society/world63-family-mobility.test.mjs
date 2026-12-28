import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox} from './preview.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {localFamily,localFoot,testMembers as members,household,familyWorldMs as now} from './world63-family-mobility-fixture.mjs';
import {readState} from './storage.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {quoteCar,secondHand,fleetPlate,fleet} from '../../site/city2d-fleet.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {privatePassenger,readFamily,familyGarage,prepareFamilyTrade,settleFamilyTrade,familyTradeAuthority,familyTrip,resumeFamilyTrip,familyImpact,travelOptions} from './world63-family-mobility.mjs';

const world=expand(region(simulate(0)),0,()=>{});
const family={...household,members};
const [owner,driver]=members;
const kind='private';

test('canonical admissions, moves and generated identities do not become player accounts',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const {event,addGenerated,ids}=await localFamily(env);
 assert.equal((await readFamily(XILE_DB,family)).members.length,3);
 assert.equal(await readFamily(XILE_DB,{...family,worldVersion:3}),null);
 assert.equal(await readFamily(XILE_DB,{...family,worldMs:now-1}),null);
 const npc=await addGenerated(4);
 const current=await readFamily(XILE_DB,family);
 assert.equal(current.members.length,4);
 const actor=current.members.at(-1);
 assert.equal(actor.sourceKind,'generated-npc');
 assert.equal(actor.cid,npc.cid);
 await assert.rejects(prepareFamilyTrade(XILE_DB,{...family,uid:ids[0],request:'wrong',owner:npc},{}),/玩家/);
 await event(driver,'household',{householdId:'moved'});
 const next=await readFamily(XILE_DB,family);
 assert.equal(next.members.length,3);
 assert.ok(next.members.every(m=>m.cid!==driver.cid));
 assert.equal((await readFamily(XILE_DB,{...family,householdId:'moved'})).members[0].sourceKey,ids[1]);
 db.exec("INSERT INTO world63_c38_allocation_revocations VALUES('test')");
 assert.equal(await readFamily(XILE_DB,family),null);
});

test('C38 receipt preserves provenance through a verified departure and rejects mismatched source ordinals',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const {event,addGenerated}=await localFamily(env,{members:[]});
 const a=await addGenerated(4),b=await addGenerated(5);
 const district=resolveGeneratedPopulation(a.ordinal,household).baselineDistrict;
 assert.equal(resolveGeneratedPopulation(b.ordinal,household).baselineDistrict,district);
 db.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,2,?)')
  .run(family.epochId,family.epochAt,family.householdId,'test',district,
   JSON.stringify([a,b].map(m=>({...m,sourceOrdinal:m.ordinal}))));
 assert.equal((await readFamily(XILE_DB,family)).members.length,2);
 db.exec("UPDATE world63_c38_initial_household_receipt_v1 SET district='incorrect-origin'");
 assert.equal(await readFamily(XILE_DB,family),null);
 db.prepare('UPDATE world63_c38_initial_household_receipt_v1 SET district=?').run(district);
 await event(b,'household',{householdId:'other'});
 assert.equal((await readFamily(XILE_DB,family)).members.length,1);
 db.exec('UPDATE world63_c38_alias_index SET source_ordinal=224 WHERE formal_ordinal=4');
 assert.equal(await readFamily(XILE_DB,family),null);
});

test('a dealer requires the same current verified foot receipt when posting the bank charge',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const {ids:[uid]}=await localFamily(env,{members:[owner]});
 const cmd={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const context={...family,uid,request:'at-counter',owner,world,kind,peers:[]};
 await assert.rejects(prepareFamilyTrade(XILE_DB,context,cmd));
 context.motion=await localFoot(env,uid,world);
 await assert.rejects(prepareFamilyTrade(XILE_DB,context,{...cmd,city:1}),/车行/);
 const staged=await prepareFamilyTrade(XILE_DB,context,cmd);
 await localFoot(env,uid,world);
 assert.throws(()=>XILE_DB.batch(staged),/NOT NULL/);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,500000);
 const fresh=await localFoot(env,uid,world);
 await XILE_DB.batch(await prepareFamilyTrade(XILE_DB,{...context,motion:fresh},cmd));
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,500000-cmd.price);
});

test('private bodies allow two-seaters while excluding fleet service vehicles',()=>{
 const eligible=fleet.filter((m,i)=>privatePassenger(i));
 assert.ok(eligible.some(m=>m[5]===1));
 assert.ok(eligible.length<fleet.length);
 assert.equal(privatePassenger(1),true);
 for(const m of eligible)assert.doesNotMatch(m[4],/taxi|ranger|flat|bus|tank|police/);
});

test('household change after quoting aborts the complete receipt batch without a clock tick',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const {event,ids}=await localFamily(env);
 const cmd={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const batch=await prepareFamilyTrade(XILE_DB,{...family,uid:ids[0],request:'race',owner,world,kind,peers:[],motion:await localFoot(env,ids[0],world)},cmd);
 await event(owner,'household',{householdId:'changed'});
 assert.throws(()=>XILE_DB.batch(batch),/NOT NULL/);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ids[0]).deposit,500000);
 assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE request_id='race'").get().n,0);
 assert.equal((await readState(XILE_DB)).state.people[ids[0]].caravan,null);
});

test('reuse an immutable matching roster only and retain the civil commit guard',async t=>{
 const e=sandbox(),{XILE_DB:db}=e;
 t.after(()=>e.db.close());
 const {ids:[uid],head,event}=await localFamily(e);
 const ctx={...head(),uid,request:'verified-short-transaction',owner,world,kind,peers:[],motion:await localFoot(e,uid,world)};
 const buy={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const roster=await readFamily(db,ctx);
 assert.throws(()=>roster.members.pop());
 assert.throws(()=>roster.members[0].age=19);
 await assert.rejects(prepareFamilyTrade(db,ctx,buy,structuredClone(roster)),/快照/);
 await assert.rejects(prepareFamilyTrade({...db},ctx,buy,roster),/快照/);
 await assert.rejects(prepareFamilyTrade(db,{...ctx,worldVersion:4},buy,roster),/快照/);
 const statements=await prepareFamilyTrade(db,ctx,buy,roster);
 await event(driver,'household',{householdId:'moved'});
 assert.throws(()=>db.batch(statements),/NOT NULL/);
 assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,500000);
});

test('a newer motion clock requires the matching committed cursor and never dates a posting in the future',async t=>{
 const e=sandbox(),{XILE_DB:db}=e;t.after(()=>e.db.close());
 const {ids:[uid],head}=await localFamily(e);
 const motion=await localFoot(e,uid,world);
 const ctx={...head(),uid,request:'current-cursor',owner,world,kind,peers:[],motion:{...motion,worldMs:now+60}};
 const buy={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const clock={...head(),source:'formal-committed-processed-clock-v1',ok:true,paused:false,readyForActualActivities:true,
  processedWorldMs:now,maxActualEventWorldMs:now,authoritativeWorldMs:now+60};
 for(const processedClock of [undefined,{...clock,paused:true},{...clock,worldVersion:4},
  {...clock,readyForActualActivities:false},{...clock,authoritativeWorldMs:now+61},{...clock,maxActualEventWorldMs:now+1}]){
  await assert.rejects(prepareFamilyTrade(db,{...ctx,processedClock},buy),/时钟/);
 }
 await db.batch(await prepareFamilyTrade(db,{...ctx,processedClock:clock},buy));
 assert.equal(e.db.prepare('SELECT world_ms FROM society_receipts WHERE actor=? AND request_id=?').get(uid,ctx.request).world_ms,now);
});

test('one bank posting across concurrent duplicate requests, timeouts, later sale and lost acknowledgement',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-replay-')),path=join(dir,'world.sqlite');
 const a=sandbox(path),b=sandbox(path);
 t.after(()=>{a.db.close();b.db.close();rmSync(dir,{recursive:true,force:true})});
 const {ids:[uid],head}=await localFamily(a,{members:[owner]});
 const ctx={...head(),uid,request:'buy-again',owner,world,kind,peers:[],motion:await localFoot(a,uid,world)};
 const buy={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 const trade=(env,order=buy,q=ctx)=>settleFamilyTrade(env.XILE_DB,q,order,familyTradeAuthority);
 const balance=()=>b.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
 await assert.rejects(settleFamilyTrade(a.XILE_DB,ctx,buy),/服务/);
 for(const changed of [{...buy,owner},{...buy,price:'1'},{...buy,pose:[1,2]},{...buy,generation:1}]){
  await assert.rejects(trade(a,changed),/订单字段/);
 }
 a.db.exec('UPDATE bank_accounts SET frozen=1');
 await assert.rejects(trade(a),/society_bank/);
 assert.equal(balance(),500000);
 a.db.exec('UPDATE bank_accounts SET frozen=0');
 const posted=await Promise.all([trade(a),trade(b)]);
 assert.deepEqual(posted.map(r=>r.replayed).sort(),[false,true]);
 const original=posted.find(r=>!r.replayed);
 assert.equal(original.delta,-buy.price);
 assert.equal(balance(),500000-buy.price);
 assert.equal(b.db.prepare("SELECT count(*) n FROM society_receipts WHERE request_id='buy-again'").get().n,1);
 await assert.rejects(trade(b,{...buy,price:buy.price+1}),/订单号/);
 await assert.rejects(trade(b,buy,{...ctx,owner:driver}),/订单号/);
 const read=async()=> (await readState(b.XILE_DB)).state.people[uid].caravan;
 const {plate}=await read();
 const sell={type:'sellCar',plate,minimum:0};
 const sellCtx={...ctx,...head(),request:'sell-it',motion:await localFoot(b,uid,world)};
 b.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.lien',1) WHERE entity_id=?").run(uid);
 await assert.rejects(trade(a,sell,sellCtx),/使用受限/);
 b.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan.lien') WHERE entity_id=?").run(uid);
 const sold=await trade(a,sell,sellCtx);
 const reordered={city:0,price:buy.price,type:buy.type,model:1};
 assert.deepEqual(await trade(b,reordered),{...original,replayed:true});
 assert.deepEqual(await trade(a,sell,sellCtx),{...sold,replayed:true});
 assert.equal(await read(),null);
 assert.equal(balance(),500000+original.delta+sold.delta);
});

test('short transactions read titles, the selected actors and their firms only',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const {ids,head}=await localFamily(env);
 const buy={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 await settleFamilyTrade(XILE_DB,{...head(),uid:ids[0],request:'real-car',owner,world,kind,peers:[],
  motion:await localFoot(env,ids[0],world)},buy,familyTradeAuthority);
 const original=await readState(XILE_DB);
 const old=original.state.people[ids[0]];
 const read=await familyFleetSnapshot(XILE_DB,[ids[1]],[8]);
 assert.equal(read.version,original.version);
 assert.deepEqual(read.state.people[ids[1]],original.state.people[ids[1]]);
 assert.deepEqual(read.state.people[ids[0]],{caravan:old.caravan});
 assert.equal(read.state.people[ids[2]],undefined);
 assert.equal(read.state.npcs,undefined);
 assert.equal(read.state.cases,undefined);
 assert.deepEqual(Object.keys(read.state.firms),['8']);
 assert.deepEqual(read.state.firms[8],original.state.firms[8]);
 assert.throws(()=>read.write(ids[0]),/主体/);
 // A bystander projection is disposable. It can neither replace their
 // full entity nor be posted as a second holder in a no-op write.
 read.state.people[ids[0]].caravan.plate='not-a-plate';
 assert.equal(read.write(ids[1]).length,1);
 const row=db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").get(ids[0]);
 assert.deepEqual(JSON.parse(row.body),old);
 assert.equal(row.revision,original.version);
 const mine=await familyFleetSnapshot(XILE_DB,[ids[0]]);
 assert.deepEqual(Object.keys(mine.state.firms),['7','8']);
});

test('SQLite bank CAS, resale race, service, refresh, rental and family totals',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-')),path=join(dir,'world.sqlite');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const a=sandbox(path),b=sandbox(path);t.after(()=>{a.db.close();b.db.close()});
 const {ids}=await localFamily(a);
 const read=async()=> (await readState(b.XILE_DB)).state;
 const balance=i=>a.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ids[i]).deposit;
 const trade=async(env,i,cmd,request=crypto.randomUUID())=>{
  const db=env.XILE_DB,uid=ids[i];
  const worldVersion=env.db.prepare('SELECT version FROM society_world').get().version;
  const batch=await prepareFamilyTrade(db,{...family,worldVersion,worldMs:now,uid,request,
   owner:members[i],world,kind,peers:[],motion:await localFoot(env,uid,world,i===1?1:0)},cmd);
  await db.batch(batch);
 };
 const garage=async()=>familyGarage(family,Object.values((await read()).people).map(owner=>({owner,kind,caravan:owner.caravan})),world);
 assert.equal((await garage()).registered,0);
 const buy={type:'registerCar',city:0,model:1,price:quoteCar(1).total};
 await trade(b,0,{...buy,type:'rentCar',price:quoteCar(1).daily});
 assert.equal((await garage()).registered,0);
 await trade(a,0,{type:'returnCar',plate:(await read()).people[ids[0]].caravan.plate});
 const initial=balance(0);
 assert.equal(initial,500000-quoteCar(1).daily);
 a.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(ids[0]);
 for(let i=0;i<2;i++)await assert.rejects(trade(a,0,buy,'retry'),/society_bank/);
 assert.equal(balance(0),initial);assert.equal((await garage()).registered,0);
 a.db.exec('UPDATE bank_accounts SET frozen=0');
 await trade(a,0,buy,'retry');
 assert.equal((await garage()).registered,1);
 const original=(await read()).people[ids[0]].caravan;
 const binding={owner,kind,caravan:original};
 assert.equal(familyGarage(family,[binding],world,new Set()).mapVehicles,0);
 assert.equal(familyGarage(family,[binding],world,new Set([original.vehicleInstanceId])).mapVehicles,1);
 assert.equal(familyGarage(family,[{...binding,kind:'enterprise'}],world).registered,0);
 assert.throws(()=>familyGarage(family,[binding,binding],world));
 for(const flags of [{ownerId:'enterprise'},{owner:'institution'},{legacyPlateUnknown:true},{listing:1},
  {rentedUntil:now+1000},{insuredUntil:0}]){
  assert.throws(()=>familyGarage(family,[{...binding,caravan:{...original,...flags}}],world),/产权/);
 }
 await assert.rejects(trade(a,0,buy,'retry'));
 assert.equal(balance(0),initial-buy.price);
 await assert.rejects(trade(a,2,buy),/占用/);
 assert.equal(balance(1),500000);
 await trade(b,1,{...buy,city:1});
 assert.equal((await garage()).registered,2);
 assert.equal((await garage()).parked,2);
 const damaged=familyImpact(original,{speed:200,severity:1});
 assert.ok(damaged.condition<100);
 a.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',?) WHERE entity_id=?").run(damaged.condition,ids[0]);
 const workshop=(await read()).firms[7],cash=balance(0);
 await trade(a,0,{type:'serviceCar',plate:original.plate,price:quoteCar(1).service});
 const repaired=await read();
 assert.equal(repaired.people[ids[0]].caravan.condition,100);
 assert.equal(repaired.firms[7].stock,workshop.stock-1);
 assert.equal(repaired.firms[7].cash,workshop.cash+quoteCar(1).service);
 assert.equal(balance(0),cash-quoteCar(1).service);
 await trade(a,0,{type:'sellCar',plate:original.plate,minimum:0});
 const listing=(await read()).districts[0].preowned[0];
 assert.deepEqual(listing.vehicleParking.pose,original.vehicleParking.pose);
 assert.equal(listing.vehicleParking.footHead,undefined);
 const used={type:'buyUsed',city:0,listing:listing.listing,price:secondHand(listing,now).total};
 const before=balance(0)+balance(2);
 const results=await Promise.allSettled([trade(a,0,used),trade(b,2,used)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(balance(0)+balance(2),before-used.price);
 const winner=results[0].status==='fulfilled'?0:2;
 const restored=(await read()).people[ids[winner]].caravan;
 assert.deepEqual(restored.vehicleParking.pose,original.vehicleParking.pose);
 assert.ok(restored.vehicleParking.revision>listing.vehicleParking.revision);
 assert.equal(restored.vehicleInstanceId,original.vehicleInstanceId);assert.equal(restored.plate,original.plate);
 await trade(a,winner,{type:'sellCar',plate:restored.plate,minimum:0});
 await assert.rejects(trade(b,0,{...buy,type:'rentCar',price:quoteCar(1).daily}),/占用/);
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
 const parkingContext={epochId:family.epochId,epochAt:family.epochAt,topologyHash:'a'.repeat(64)};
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
