// A second sale is possible only after a second need and budget are
// approved, the first actual vehicle has left, and the parents have
// independent funds, licences, registrations and distinct parking.
import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {address} from '../../site/city2d-jobs.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {regional,initializeAssembly,oneWorld} from './world63-family-mobility-nationwide-fixture.mjs';
import {serviceFixture} from './world63-family-mobility-service-fixture.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {familyRouteOffice,familyNpcDriver} from './world63-family-mobility-npc-route.mjs';
import {createNpcRoad} from './world63-family-mobility-npc-road.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {returnSamples,start} from './world63-family-mobility-driving-fixture.mjs';

if(regional&&national)test('one family, four original ordinals, actual zero to one to two and two serviced notes',async t=>{
 const orig=populationIndexInfo().districts.find(d=>d.city===0).ordinalFirst;
 const children=[{ordinal:orig+2,age:7,parent:0},{ordinal:orig+3,age:16,parent:0}];
 const f=await oneWorld(t,[0,0],children,{joint:true}),[a,b]=f.rows;
 const {store:db}=f;
 await initializeAssembly(db,f.e.db);
 const s=f.on(db);
 await s.payroll();
 a.pose=start;
 const api=serviceFixture(f,s);
 const {files,apply,prepare,advance}=api;
 const first=files.get(a.ordinal).opportunity,second=files.get(b.ordinal).opportunity;
 const {from,closedAt,until}=first;
 for(const child of children){
  const grant=(label,details)=>({receipt:label+child.ordinal,evidence:label+child.ordinal,
   verified:true,op:'issue',prior:null,until,noPrincipal:true,...details});
  files.set(child.ordinal,{row:child,vacancy:grant('child-title-',{holderRevision:null,titleClear:true}),
   nonEarner:grant('child-payroll-',{from,closedAt,completePeriod:true,noEarnings:true})});
  await apply(child,'vacancy');await apply(child,'nonEarner');
 }
 const reg=createNationalVehicleRegister({manifestId:f.manifestId,world:f.world},familyVehicleReadAuthority);
 const totals=async()=>{
  const stock=await reg.openStock(db,await s.pin());
  const r=await stock.advance(1);
  assert.ok(r.ok&&r.done);
  assert.deepEqual([r.linked.members,r.linked.households],[4,1]);
  return r.linked;
 };
 const read=async row=>{
  const r=await s.read(`SELECT actor_json body,deposit FROM society_npc_economic_principals p
   JOIN bank_accounts c ON c.npc_principal_key=p.principal_key WHERE p.ordinal=?`,row.ordinal);
  return {car:JSON.parse(r.body).caravan,deposit:r.deposit};
 };
 const credit=(row)=>apply(row,'opportunity').then(v=>v.status);
 const buy=()=>advance({kind:'buyer',city:0}).then(v=>v.counts.purchased);
 const money=async()=>(await s.read(`SELECT json_extract(body,'$.treasury')+json_extract(body,'$.districts[0].dealer')
  +(SELECT sum(deposit) FROM bank_accounts) funds FROM society_world`)).funds;
 await prepare(a);await prepare(b);
 const sum=await money();
 assert.equal((await totals()).verifiedZero,1);
 assert.equal(await credit(a),'queued');
 assert.equal(await buy(),1);
 assert.equal((await totals()).verifiedOne,1);
 const original=await read(a),id=original.car.vehicleInstanceId;
 assert.equal(original.deposit,35000);
 assert.equal(await credit(b),'held');
 second.offers[0].stockRef='another-stock-unit';
 second.offers[0].operatingEstimateRef='second-estimate';
 second.need={...second.need,slot:'second-commute',serviceRef:'different-route',tripsCoveredByCurrentFleet:6};
 second.budget={...second.budget,basisRef:'updated-for-first-car',revision:2,monthlyFleetCost:4300};
 assert.equal(await credit(b),'held');
 assert.equal((await read(b)).deposit,80000);
 const route='original-escort',ref='school-pickup';
 const channel=bindFamilySource('route',async(env,q,receipt)=>{
  if(receipt!==route||q.ordinal!==a.ordinal)return null;
  return {...q,receipt,route,vehicleId:id,verified:true,consent:true,trafficApproved:true,firstMs:q.worldMs,
   until:q.worldMs+7200000,destination:first.offers[0].bayKey,path:returnSamples(),
   activity:{city:0,sector:5,siteId:address(0,5).id,receipt:ref,purpose:'escort',
    passengerCid:children[0].m.cid,passengerGeneration:children[0].m.generation}};
 },familyRouteOffice);
 const {service}=api.mount([channel]);
 assert.equal((await service.apply(s.env,{kind:'route',receipt:route,ordinal:a.ordinal})).status,'recorded');
 const road=createNpcRoad({manifestId:f.manifestId},familyNpcDriver);
 let trip=await road.advance(s.env,{route,seq:-1});
 while(!trip.arrived){
  await new Promise(resolve=>setTimeout(resolve,trip.leg===175?270:107));
  const next=await road.advance(s.env,{route,seq:trip.seq});
  if(next.status==='waiting')continue;
  assert.ok(next.arrived||next.seq===trip.seq+1);
  assert.ok(next.seq<200);
  trip=next;
 }
 const parked=await read(a);
 assert.equal(parked.car.vehicleInstanceId,id);
 assert.equal(parked.car.vehicleParking.key,first.offers[0].bayKey);
 assert.equal(parked.deposit,original.deposit);
 // Two borrowers may not present the same dealer's funding receipt.
 const funding=files.get(b.ordinal).underwriting;
 assert.equal(funding.evidence,files.get(a.ordinal).underwriting.evidence);
 await assert.rejects(credit(b),/dealer_history/);
 assert.equal((await s.read('SELECT count(*) n FROM world63_family_market_v1')).n,1);
 assert.equal((await read(b)).deposit,80000);
 funding.evidence='second-independently-approved-loan';
 assert.equal(await credit(b),'queued');
 assert.equal(await buy(),1);
 const current=await read(b);
 assert.equal(current.deposit,35000);
 assert.notEqual(current.car.vehicleInstanceId,id);
 assert.notEqual(current.car.plate,original.car.plate);
 assert.notEqual(current.car.vehicleParking.key,parked.car.vehicleParking.key);
 const two=await totals();
 assert.equal(two.verifiedMultiple,1);assert.equal(two.registeredOwned,2);assert.equal(two.verifiedParked,2);
 assert.equal(await money(),sum);
 for(let i=1;i<=6;i++){
  await s.age(i);
  const due=await advance({kind:'payment',limit:4});
  assert.equal(due.counts.paid,2);
  assert.equal(await money(),sum);
 }
 assert.equal((await read(a)).deposit,35000-23206);
 assert.equal((await read(b)).deposit,35000-23206);
 assert.equal((await read(a)).car.vehicleInstanceId,id);
 assert.equal((await read(b)).car.vehicleInstanceId,current.car.vehicleInstanceId);
 // The one-day absence decisions have expired. Both actual cars and
 // payments are intact, but fleet completeness needs current evidence.
 const expired=await totals();
 assert.equal(expired.registeredOwned,null);
 assert.equal(expired.unknownSlots,2);
 assert.equal(expired.observedPrivateOwnedSlots,2);
 const now=await s.pin();
 for(const child of children){
  const doc=files.get(child.ordinal),prior=doc.vacancy.evidence;
  doc.vacancy={...doc.vacancy,receipt:prior+'-again',evidence:prior+'-again',prior,until:now.worldMs+86400000};
  assert.equal((await apply(child,'vacancy')).status,'recorded');
 }
 assert.equal((await totals()).verifiedMultiple,1);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({members:4,licences:2,accounts:2,registrations:[0,1,2],escortRouteSteps:trip.seq,
   parked:2,instalments:12,total:46412,balanced:true}));
});
