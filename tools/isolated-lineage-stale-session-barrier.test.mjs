import assert from 'node:assert/strict';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {guest} from '../development/society/preview.mjs';
import {hash} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {create,act,quote} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {planIsolatedNewCarDelivery,linkIsolatedNewCarDelivery} from '../development/society/world63-trial-new-car-delivery.mjs';
import {readRecordedParking} from '../development/society/world63-parking-read.mjs';
import {isolatedParkingInstanceKey} from '../development/society/world63-parking-instance-key.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {fleet,quoteCar,parseFleetPlate} from '../site/city2d-fleet.js';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

async function setup(t){
 const now=120*shiftMs, fixture=createIsolatedLineageHomeFixture(now,{parkedCar:true}),{env}=fixture;
 const sql=env.XILE_DB,db=env.db;t.after(()=>db.close());
 const buyer=await guest(db,500000),businessOwner=await guest(db,2500);
 const epoch={request_id:'national-initial-world.formal.v2',world_ms:now};
 const state=create(now),unit=wards.findIndex(x=>x.city===0);
 const parkingWorld=region(simulate(0));
 parkingWorld.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(parkingWorld,0,()=>{});
 const carModel=fleet.findIndex(v=>v[4]==='sedan'),city=0,price=quoteCar(carModel).total;
 const oldCid='registered-driver-old',newCid='reserved-new-role',event='historical-driver-event';
 const receipt=(actor,id,command,delta,version)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(actor,id,typeof command==='string'?command:JSON.stringify(command),delta,version,now);
 const leaseCmd={type:'lease',unit};const rent=act(state,buyer.id,leaseCmd);
 assert.equal(rent,-60);const role=state.people[buyer.id];Object.assign(role,{cid:oldCid,generation:2});
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 await sql.batch([receipt('',epoch.request_id,'initial-national-world',0,2),...writeState(sql,state,2)]);
 let version=2;
 const step=async (cmd,id,branch=null,owner=buyer)=>{
  const stamp=version+1,delta=act(state,owner.id,cmd);
  const extras=branch?[branch(stamp)]:[];
  assert.ok(extras.every(Boolean));
  await sql.batch([receipt(owner.id,id,cmd,delta,stamp),...extras,...writeState(sql,state,stamp)]);
  version=stamp;return delta
 };
 await sql.batch([receipt(buyer.id,'rent-setup',leaseCmd,rent,++version),...writeState(sql,state,version)]);
 const priceBag=quote(state.firms[6]);
 assert.equal(await step({type:'shop',firm:6,price:priceBag},'own-pocket-order'),-priceBag);
 assert.equal(await step({type:'found',city:0,sector:6,name:'独立隔离经营公司'},'third-party-lawful-company',null,businessOwner),-500);
 const companyIndex=state.firms.findIndex(f=>f.name==='独立隔离经营公司');
 assert.ok(companyIndex>=0&&state.firms[companyIndex].owner===businessOwner.id);
 db.exec(`CREATE TABLE world63_parked_pose_fixture(
 actor TEXT NOT NULL,scope TEXT NOT NULL,title_key TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,heading REAL NOT NULL,
 record_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,epoch_key TEXT NOT NULL,bay_key TEXT NOT NULL,
 occupied INTEGER NOT NULL CHECK(occupied IN(0,1)),PRIMARY KEY(actor,scope,title_key,bay_key));
 CREATE UNIQUE INDEX fixture_one_parked ON world63_parked_pose_fixture(epoch_key,bay_key) WHERE occupied=1;`);
 const purchase={type:'registerCar',model:carModel,city,price};
 const plan=await planIsolatedNewCarDelivery({SOCIETY:'sandbox',SOCIETY_NEW_CAR_DELIVERY:'isolated',
  ISOLATED_NEW_CAR_DEPOT_WORLD:parkingWorld},sql,buyer.id,role,purchase);
 assert.ok(plan?.ok);
 assert.equal(await step(purchase,'original-vehicle-invoice',v=>linkIsolatedNewCarDelivery(sql,plan,role,v,now)),-price);
 const title=activeDepotTitle({me:role,now},()=>true);
 const oldScope=await world63VisualReturnScope(sql,buyer.id,role,epoch),bounds={clock:{worldMs:now},requireVehicleInstance:true};
 assert.ok(title?.plate&&role.caravan.vehicleInstanceId);assert.equal(parseFleetPlate(title.plate).city,city);
 assert.deepEqual((await readRecordedParking(sql,{...bounds,user:buyer.id,me:role,scope:oldScope,version})).pose,
  {x:plan.bay.x,y:plan.bay.y,heading:plan.bay.heading});
 // Commit a real prior decoration on the original official-shaped apartment API.
 const origin='https://isolated-lineage.invalid',url=origin+'/api/world/world63/home-build';
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const route=(url,cmd,opts={})=>app.fetch(new Request(url,{
  method:cmd?'POST':'GET',headers:{Origin:origin,'X-Xile-Map-Mode':'national-63',
   Cookie:'__Host-xile_session='+(opts.token??buyer.token),'Content-Type':'application/json'},
  ...(cmd?{body:JSON.stringify(cmd)}:{})
 }),opts.env??env);
 const home=(cmd,opts)=>route(url,cmd,opts);
 const publicWorld=opts=>route(origin+'/api/world/world63/society',null,opts);
 const open=await home();assert.equal(open.status,200);
 const prior=await open.json();
 const savedResp=await home({eventId:'paid-home-original',layoutScope:prior.layoutScope,revision:prior.revision,
  plan:{...prior.plan,floor:1}});
 assert.equal(savedResp.status,200,await savedResp.clone().text());
 const saved=await savedResp.json();
 assert.equal(saved.revision,prior.revision+1);
 const confirmHistoricalTerminal=async()=>{
  const r=await readState(sql),p=r.state.people[buyer.id];
  p.deceased=true;p.lifeStatus='deceased';p.health=0;
  await sql.batch(writeState(sql,r.state,r.version+1,r.previous));
  db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(
   event,buyer.id,fixture.world,epoch.request_id,now,now,oldCid,2,JSON.stringify(p.lease),newCid);
 };
 const freshSession=async()=>{
  const token=crypto.randomUUID();
  db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token),buyer.id);
  return token;
 };
 const readTable=name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
 const oldParking=readTable('world63_parked_pose_fixture');
 const request=who=>new Request(fixture.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+who.token},
  body:JSON.stringify({event,nextCid:newCid,world:fixture.world})});
 const submit=who=>fixture.apply(request(who??buyer));
 const snapshot=()=>Object.fromEntries(['society_world','society_entities','society_receipts','world63_parked_pose_fixture','bank_accounts']
  .map(n=>[n,readTable(n)]));
 return {sql,env,db,buyer,businessOwner,companyIndex,epoch,bounds,plan,oldScope,oldParking,submit,snapshot,home,saved,publicWorld,confirmHistoricalTerminal,freshSession};
}



const expect=async(r,status)=>{const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data};
(national?test:test.skip)('an already validated previous-life request cannot commit over the new login and inherited personal assets',async t=>{
 const q=await setup(t),first=await expect(await q.publicWorld(),200);
 const old=await readState(q.sql);
 assert.equal(first.me.cid,old.state.people[q.buyer.id].cid);
 assert.equal(first.me.generation,2);assert.equal(first.me.bag[6],1);
 assert.equal(first.firms[q.companyIndex].mine,false);
 const latched=Promise.withResolvers(),release=Promise.withResolvers();
 let attempts=0;
 const captured={...q.env,XILE_DB:{...q.sql,async batch(stmts){
  assert.equal(stmts.length,3,'original home write already prepared receipt/entity/head');
  if(++attempts===1){latched.resolve();await release.promise;}
  return q.sql.batch(stmts);
 }}};
 const stale={eventId:'pending-previous-life',revision:q.saved.revision,layoutScope:q.saved.layoutScope,plan:{...q.saved.plan,paper:1}};
 const pending=q.home(stale,{env:captured});let afterLineage,token,fresh;
 try{
  await Promise.race([latched.promise,pending.then(async response=>{
   throw Error('original old save was not in flight: '+response.status+' '+(await response.clone().text()).slice(0,160));
  })]);
  assert.equal(attempts,1);
  assert.equal(q.snapshot().society_receipts.some(r=>r.request_id==='world63-home-build:'+stale.eventId),false);
  await q.confirmHistoricalTerminal();
  assert.deepEqual(await expect(await q.submit(),201),{status:'committed'});
  token=await q.freshSession();assert.notEqual(token,q.buyer.token);
  fresh=await expect(await q.publicWorld({token}),200);
  const opened=await expect(await q.home(undefined,{token}),200);
  const post=await readState(q.sql),me=post.state.people[q.buyer.id];
  assert.equal(fresh.me.cid,me.cid);assert.notEqual(fresh.me.cid,first.me.cid);
  assert.equal(fresh.me.generation,first.me.generation+1);
  assert.deepEqual(fresh.account,first.account);assert.deepEqual(fresh.ledger,first.ledger);
  assert.deepEqual(fresh.me.bag,first.me.bag);assert.deepEqual(fresh.me.caravan,first.me.caravan);
  assert.deepEqual(fresh.me.lease,first.me.lease);
  assert.notEqual(fresh.visualReturnScope,first.visualReturnScope);
  assert.equal(fresh.firms[q.companyIndex].mine,false);
  assert.equal((await expect(await q.publicWorld({token:q.businessOwner.token}),200)).firms[q.companyIndex].mine,true);
  assert.deepEqual(post.state.firms,old.state.firms);
  assert.notEqual(opened.layoutScope,q.saved.layoutScope);
  assert.deepEqual({...opened,layoutScope:q.saved.layoutScope},q.saved);
  const parked=await readRecordedParking(q.sql,{...q.bounds,user:q.buyer.id,scope:fresh.visualReturnScope,me,version:fresh.worldVersion});
  assert.deepEqual(parked.pose,{x:q.plan.bay.x,y:q.plan.bay.y,heading:q.plan.bay.heading});
  afterLineage=q.snapshot();
 }finally{release.resolve()}
 assert.equal((await expect(await pending,409)).code,'layout-scope');
 assert.equal(attempts,1,'stale write reached its original batch once, without a second attempted write');
 assert.deepEqual(q.snapshot(),afterLineage);
 for(const options of [{},{token}])assert.equal((await expect(await q.home(stale,options),409)).code,'layout-scope');
 assert.equal(afterLineage.society_receipts.filter(r=>r.request_id.startsWith('isolated-lineage-home:')).length,1);
 assert.ok(afterLineage.society_receipts.filter(r=>r.request_id.startsWith('isolated-lineage-home:')).every(r=>r.delta===0));
 assert.equal((await q.submit()).status,200);
 assert.deepEqual(q.snapshot(),afterLineage);
 // New role can save through the actual endpoint, but with its own scope.
 const current=await expect(await q.home(undefined,{token}),200);
 const legitimate=await expect(await q.home({eventId:'current-life-save',revision:current.revision,
  layoutScope:current.layoutScope,plan:{...current.plan,paper:1}},{token}),200);
 assert.equal(legitimate.revision,current.revision+1);
 assert.deepEqual(q.snapshot().bank_accounts,afterLineage.bank_accounts);
 assert.deepEqual(q.snapshot().world63_parked_pose_fixture,afterLineage.world63_parked_pose_fixture);
});
