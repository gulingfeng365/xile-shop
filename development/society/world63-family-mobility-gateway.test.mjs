import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {createFamilyVehicleGateway,createFamilySessionHandler,familyGatewayAuthority,familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {endpoint,gatewayScene} from './world63-family-mobility-gateway-fixture.mjs';

async function start(t){
 const s=await gatewayScene();t.after(s.close);return s;
}
test('the family gateway is unmounted by default',async t=>{
 assert.equal(createFamilyVehicleGateway({}),null);
 assert.equal(createFamilySessionHandler('use',()=>{}),null);
 assert.equal(createFamilySessionHandler('unknown',()=>{},familyGatewayAuthority),null);
 const s=await start(t);
 const closed=await s.handle(new Request(endpoint),{...s.env,WORLD63_OWNER_ROLLOUT:undefined});
 assert.equal(closed.status,404);
 if(!national)assert.equal((await s.req()).status,503);
 assert.equal(s.count(),0);
});

if(national)test('real session, rollout, current household, clock and untrusted fields are all checked before checkout',async t=>{
 const s=await start(t);
 assert.equal(new URL(endpoint).pathname,familyVehiclePath);
 const {req}=s;
 assert.equal((await req(undefined,{cookie:''})).status,401);
 assert.equal((await req(undefined,{cookie:'__Host-xile_session=invalid'})).status,401);
 assert.equal((await req(undefined,{},endpoint+'?uid=other')).status,400);
 assert.equal((await req(undefined,{},endpoint+'-other')).status,404);
 assert.equal((await req(undefined,{'X-Xile-Map-Mode':'legacy'})).status,400);
 assert.equal((await req(undefined,{'Sec-Fetch-Site':'cross-site'})).status,403);
 const token={quoteRef:'a'.repeat(64)};
 assert.equal((await req(token,{origin:'https://another.invalid'})).status,403);
 assert.equal((await req(token,{'Content-Type':'text/plain'})).status,400);
 for(const body of [{actionRef:token.quoteRef},{...token,uid:s.uid},{...token,price:1},{...token,householdId:'another'},{...token,x:0,y:0},
  JSON.stringify(token).replace('}',',"quoteRef":"'+token.quoteRef+'"}'),'{','x'.repeat(1024)]){
  assert.equal((await req(body)).status,400);
 }
 for(const access of [{verified:false},{canRead:false},{householdId:'moved'},{generation:2},{uid:s.ids[1]},{worldVersion:99}]){
  s.access(access);assert.equal((await req()).status,404);
 }
 s.access({canPurchase:false});
 assert.equal((await (await req()).json()).decision,null);
 assert.equal((await req(token)).status,403);
 s.access({});s.unknown(true);
 const unavailable=await (await req()).json();
 assert.equal(unavailable.summary.registered,null);
 assert.equal(unavailable.decision,null);
 assert.equal((await req(token)).status,403);
 s.clock.worldMs+=300001;
 assert.equal((await req()).status,409);
 s.clock.worldMs-=300001;
 s.db.exec("UPDATE sessions SET expires_at='2000-01-01'");
 assert.equal((await req()).status,401);
 assert.equal(s.count(),0);assert.equal(s.balance(),500000);
});

if(national)test('original formal map and clock lead to dealer-only posted purchase, redacted refresh and durable retries',async t=>{
 const s=await start(t);
 const get=async()=>{
  const r=await s.req();
  assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/);
  const data=await r.json();
  assert.deepEqual(Object.keys(data.summary).sort(),['mapVehicles','modes','parked','registered','rentals']);
  const raw=JSON.stringify(data);
  for(const privateValue of [s.uid,s.token,'test-approval','local-resident','"cash":500000','"x":7893423','vehicleInstanceId','owner','deposit'])assert.ok(!raw.includes(privateValue));
  return data;
 };
 const first=await get();
 assert.equal(first.summary.registered,0);
 assert.equal(first.summary.mapVehicles,null);
 assert.deepEqual(first.summary.modes,['walk','cycle','bus','taxi']);
 const token={quoteRef:first.decision.quote.ref};
 assert.equal((await s.req(token)).status,409); // no server foot receipt
 assert.equal(s.balance(),500000);assert.equal(s.count(),0);
 await s.atDealer();
 const before=s.head();
 const r=await s.req(token);
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{ok:true,replayed:false});
 const original=s.title();
 assert.equal(original.vehicleParking.status,'parked');assert.equal(original.vehicleParking.kind,'depot');
 assert.equal(original.purchased,before.worldMs);
 assert.equal(s.head().worldVersion,before.worldVersion+1);
 const repeat=await s.req(token);
 assert.deepEqual(await repeat.json(),{ok:true,replayed:true});
 assert.equal(s.balance(),500000-quoteCar(1).total);assert.equal(s.count(),1);
 const second=await get();
 assert.equal(second.summary.registered,1);assert.equal(second.summary.parked,1);
 assert.equal(second.summary.mapVehicles,null);
 assert.equal(second.decision.quote,null);
 assert.deepEqual(s.title(),original);
});

if(national&&process.env.MINIFLARE_MODULE)test('session through original registry to original D1 account and one dealer receipt',async t=>{
 const {pathToFileURL}=await import('node:url');
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
 const {initializeFamilyD1}=await import(process.env.FAMILY_D1_FIXTURE?pathToFileURL(process.env.FAMILY_D1_FIXTURE).href:
  '../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'family-gateway'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),s=await start(t);
 await s.workerd(db,initializeFamilyD1);
 const get=async()=>{
  const result=await s.req();
  assert.equal(result.status,200);return result.json();
 };
 const initial=await get();
 assert.equal(initial.summary.registered,0);
 const payload={quoteRef:initial.decision.quote.ref};
 assert.equal((await s.req(payload)).status,409);
 await s.atDealer();
 const started=Date.now(),result=await s.req(payload);
 assert.equal(result.status,200,'gateway after '+(Date.now()-started)+'ms');
 assert.equal((await result.json()).replayed,false);
 assert.equal((await (await s.req(payload)).json()).replayed,true);
 const {summary}=await get();
 assert.equal(summary.registered,1);assert.equal(summary.parked,1);assert.equal(summary.mapVehicles,null);
 const evidence=await db.prepare(`SELECT b.deposit deposit,r.delta delta,r.world_ms worldMs,
   COUNT(*) n FROM bank_accounts b JOIN society_receipts r ON r.actor=b.user_id
   JOIN world63_family_vehicle_checkout_v1 g USING(actor,request_id)
   JOIN society_entities p ON p.kind='people' AND p.entity_id=r.actor
    AND json_extract(p.body,'$.caravan.vehicleInstanceId')=g.vehicle_id
   WHERE b.user_id=? GROUP BY b.user_id,r.delta,r.world_ms`).bind(s.uid).first();
 const amount=quoteCar(1).total;
 assert.deepEqual(evidence,{deposit:500000-amount,delta:-amount,worldMs:s.head().worldMs,n:1});
});

// Run the actual #1032 read plan beside the gateway, without including the
// statistics team's files in this branch or reading any live database.
if(national&&(process.env.FAMILY_STATISTICS_MODULE||process.env.FAMILY_MOBILITY_INTEGRATION==='1'))
test('one household, three people, dealer inventory, rentals and the same second-hand title agree with #1032',async t=>{
 const {pathToFileURL}=await import('node:url');
 const {economyReadPlan,projectStatisticsEconomy}=await import(process.env.FAMILY_STATISTICS_MODULE?
  pathToFileURL(process.env.FAMILY_STATISTICS_MODULE):'./world63-statistics-economy.mjs');
 const {readAuthority}=await import('./authority-read.mjs');
 const {readFormalMotionContext,formalMotionContextAuthority}=await import('./world63-pop-formal-local-scene-feed.mjs');
 const {readFormalProcessedClockContract}=await import('./world63-formal-world-catchup.mjs');
 const {settleFamilyTrade,familyTradeAuthority}=await import('./world63-family-mobility.mjs');
 const {secondHand}=await import('../../site/city2d-fleet.js');
 const s=await start(t);
 assert.ok(s.registry,'use the real registry from #1011');
 const state=()=>JSON.parse(s.db.prepare('SELECT body FROM society_world').get().body);
 async function compare(owned,rented,lots){
  const scope={...s.head(),tick:state().tick};
  const plan=economyReadPlan(scope,new Set(['users','society_entities']));
  const get=({sql,args})=>s.db.prepare(sql).get(...args);
  const rows={head:get(plan.queries.head),vehicles:get(plan.queries.vehicles)};
  const report=await projectStatisticsEconomy(scope,{},plan,rows);
  assert.ok(report.ok,report.code);
  const v=report.vehicles;
  assert.deepEqual([v.denominator,v.owned,v.rented,v.value,v.unverified,v.npcOwners,v.npcOwnershipRate,rows.vehicles.lots],
   [3,owned,rented,owned/3,0,null,null,lots]);
  const response=await s.req();
  assert.equal(response.status,200);
  const {summary}=await response.json();
  assert.deepEqual([summary.registered,summary.rentals,summary.parked,summary.mapVehicles],
   [owned,rented,owned+rented,null]);
 }
 await compare(0,0,0);
 const first=await (await s.req()).json();
 await s.atDealer();
 assert.equal((await s.req({quoteRef:first.decision.quote.ref})).status,200);
 const old=s.title();
 await compare(1,0,0);
 await s.atDealer();
 const a=await readAuthority(s.env,s.uid);
 const motion=await readFormalMotionContext(s.env,s.uid,a,formalMotionContextAuthority);
 const processedClock=await readFormalProcessedClockContract(s.env,{readClock:async()=>a.clock});
 const sale={...s.head(),uid:s.uid,owner:{cid:motion.actorCid,generation:motion.actorGeneration},
  kind:'private',world:motion.map,motion,processedClock,peers:[],request:crypto.randomUUID()};
 const trade=(q,order)=>settleFamilyTrade(s.env.XILE_DB,q,order,familyTradeAuthority);
 await trade(sale,{type:'sellCar',plate:old.plate,minimum:0});
 await compare(0,0,1);
 await trade(await s.context(1),{type:'rentCar',model:1,city:1,price:quoteCar(1).daily});
 await compare(0,1,1);
 const row=state().districts[0].preowned[0];
 await trade(await s.context(2),{type:'buyUsed',city:0,listing:row.listing,price:secondHand(row,s.head().worldMs).total});
 await compare(1,1,0);
 assert.equal(s.title(2).vehicleInstanceId,old.vehicleInstanceId);
 assert.equal(s.title(2).plate,old.plate);
 assert.equal(s.title(),undefined);
});
