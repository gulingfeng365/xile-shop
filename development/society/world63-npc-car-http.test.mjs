import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import formalWorker from './worker.mjs';
import {createNpcCarInternalFixture,npcCarFixturePath as path} from './world63-npc-car-internal-fixture.mjs';
import {fleet,quoteCar} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,driveSurface} from '../../site/city2d-drive-ground.js';

const schema=['world63-npc-private-garage.candidate.sql','world63-npc-car-purchase.candidate.sql']
 .map(file=>readFileSync(new URL(file,import.meta.url),'utf8')).join('\n');
const model=1, quote=quoteCar(model), npcId='civic-19-isolated', vehicleId='issued-unit-8';
const epoch='world63-reserved-test',city=0;
const count=db=>Object.fromEntries(['npc_car_sale_receipt','npc_car_dealer_cash','npc_car_treasury_cash',
 'npc_garage_title_proof','npc_garage_assignment','npc_garage_receipt']
 .map(table=>[table,db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n]));
const funds=db=>db.prepare('SELECT balance,revision FROM npc_car_sale_cash WHERE epoch=? AND npc_id=?').get(epoch,npcId);
const stock=db=>db.prepare('SELECT available FROM npc_car_sale_stock WHERE epoch=? AND vehicle_id=?').get(epoch,vehicleId);
async function exposeLoopback(t,getService){
 let origin='';
 const server=createServer(async(req,res)=>{
  try{
   if(req.headers.host!==new URL(origin).host){res.writeHead(404).end();return}
   const parts=[];let size=0;
   for await(const chunk of req){
    if((size+=chunk.length)>512){res.writeHead(413).end();return}
    parts.push(chunk);
   }
   const response=await getService().fetch(new Request(origin+req.url,
    {method:req.method,headers:req.headers,body:/^(GET|HEAD)$/.test(req.method)?undefined:Buffer.concat(parts)}));
   res.writeHead(response.status,Object.fromEntries(response.headers));
   res.end(await response.text());
  }catch{res.writeHead(500).end()}
 });
 await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));
 origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()});assert.equal(server.listening,false)});
 return origin;
}
function stockAtVerifiedTestBay(db,bayId){
 db.prepare('INSERT INTO npc_garage_world VALUES(?,?)').run(epoch,'map-exact-fixture');
 db.prepare('INSERT INTO npc_garage_identity_proof VALUES(?,?,?,1)').run(epoch,npcId,'internal-fixture-person:19');
 db.prepare('INSERT INTO npc_garage_bay_proof VALUES(?,?,?,?,?,?,?,?,1)').run(
  epoch,bayId,npcId,'map-exact-fixture','audited-approach:test:'+bayId,'surveyed:'+bayId,city,model);
 db.prepare('INSERT INTO npc_car_sale_cash VALUES(?,?,720,200,0)').run(epoch,npcId);
 db.prepare('INSERT INTO npc_car_sale_dealer VALUES(?,\'dealer-a\',?,1)').run(epoch,city);
 db.prepare("INSERT INTO npc_car_sale_stock VALUES(?,?,'dealer-a','issuer-private:8',?,100,1)").run(epoch,vehicleId,model);
 db.prepare("INSERT INTO npc_car_sale_quote VALUES(?,'dealer-a',?,1,?,?,?,?,1)")
  .run(epoch,model,quote.retail,quote.tax,quote.insurance,quote.registration);
}
function authorizeSale(db,id,bayId,cashRev){
 db.prepare(`INSERT INTO npc_car_sale_order_proof VALUES
 (?,?,?,?,?,'dealer-a',?,1,?,?,?,'map-exact-fixture',100,200)`)
 .run(epoch,id,npcId,vehicleId,bayId,model,quote.total,cashRev,'trusted-staging:'+id);
}
function authorizeMotion(db,id,action,bayId,rev){
 db.prepare(`INSERT INTO npc_garage_motion_proof VALUES
 (?,?,?,?,?,'map-exact-fixture',?,'commute-1',?,100,300)`)
 .run(epoch,id,npcId,vehicleId,bayId,action,rev);
}

test('loopback HTTP: actual map pickup lane, provider-backed IDs, no lossy money writes, persistent same car, dynamic proof fail-closed',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(':memory:');
 const {db}=env;t.after(()=>db.close());
 env.NPC_CAR_INTERNAL_FIXTURE='isolated-v1';
 db.exec(schema);
 const unrelatedGuest=await guest(db,2000);
 const world=region(simulate(0));expand(world,0,()=>{});
 const verified=chooseRegisteredDepotBay(world,{city,model});
 assert.equal(verified.ok,true);
 const p=verified.pickup;
 assert.equal(p.source,'freight-apron');
 const roadShape=models[fleet[model][4]],dx=p.access.x-p.x,dy=p.access.y-p.y;
 assert.equal(driveSurface(world.at(p.access.x,p.access.y),p.access.x,p.access.y),'paved');
 for(let i=0;i<=12;i++)assert.ok(clearDriveHull(world,roadShape,p.x+dx*i/12,p.y+dy*i/12,p.heading));
 stockAtVerifiedTestBay(db,p.key);authorizeSale(db,'seed-budget-order',p.key,0);
 const auth='Bearer '+crypto.randomUUID()+crypto.randomUUID();
 const authorized={epoch,npcId};
 const issued=new Map([['purchase:low',{orderId:'seed-budget-order'}],['status:current',{vehicleId}]]);
 let now=100,paused=false,service;
 const origin=await exposeLoopback(t,()=>service);
 const startWorker=()=>createNpcCarInternalFixture({
  env,origin,authorize:req=>req.headers.get('Authorization')===auth?authorized:null,
  clock:()=>({worldMs:now,paused}),
  resolve:({action,decision})=>issued.get(action+':'+decision)
 });
 service=startWorker();
 const send=async(action,decision,extra={},bearer=auth,extraHeaders={})=>{
  const res=await fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:bearer,...extraHeaders},
   body:JSON.stringify({action,decision,...extra})});
  assert.equal(res.headers.get('Cache-Control'),'no-store');
  return {code:res.status,body:await res.json()};
 };
 assert.equal((await formalWorker.fetch(new Request('https://local.invalid'+path,{method:'POST'}),env)).status,404);
 assert.equal((await send('purchase','low',{},'Bearer invalid',{'Cookie':'trial_id='+unrelatedGuest.token})).code,403);
 assert.equal((await send('purchase','low',{npcId},auth)).code,400);
 assert.equal((await send('purchase','low',{x:p.x,y:p.y},auth)).code,400);
 const baseline=count(db);
 assert.deepEqual(await send('purchase','low'),{code:409,body:{error:'budget-insufficient-or-changed'}});
 assert.deepEqual(count(db),baseline);assert.equal(funds(db).balance,720);assert.equal(stock(db).available,1);
 assert.deepEqual(await send('status','current'),{code:404,body:{error:'no-owned-vehicle'}});

 // Isolated provider funds only. Never a path offered through HTTP or a real top up.
 db.prepare("UPDATE npc_car_sale_cash SET balance=90000,revision=1 WHERE epoch=? AND npc_id=?").run(epoch,npcId);
 authorizeSale(db,'funded-order',p.key,1);
 issued.set('purchase:funded',{orderId:'funded-order'});
 paused=true;
 assert.equal((await send('purchase','funded')).code,503);
 assert.deepEqual(count(db),baseline);
 paused=false;
 now=110;
 const purchase=await send('purchase','funded');
 assert.deepEqual(purchase,{code:200,body:{ok:true,order:{total:67422,quoteRevision:1,occurredAt:110}}});
 const bought=count(db);
 assert.equal(funds(db).balance,90000-quote.total);
 assert.equal(stock(db).available,0);
 assert.equal(db.prepare('SELECT balance FROM npc_car_dealer_cash').get().balance,quote.retail);
 assert.equal(db.prepare('SELECT balance FROM npc_car_treasury_cash').get().balance,quote.total-quote.retail);
 const guestBank=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(unrelatedGuest.id);
 assert.equal(guestBank.deposit,2000);
 service=startWorker(); // no handler memory of purchase; read the authoritative row
 now=120;
 assert.deepEqual(await send('purchase','funded'),purchase);assert.deepEqual(count(db),bought);
 const parked=await send('status','current');
 assert.deepEqual(parked.body.vehicle,{vehicleId,bayId:p.key,status:'parked',tripId:null,revision:1});
 assert.equal((await send('depart','unverified-street-traffic')).code,409);
 assert.deepEqual(await send('status','current'),parked);assert.deepEqual(count(db),bought);

 // Controlled isolated NPC motion provider. No live vehicle movement is claimed.
 authorizeMotion(db,'verified-depart','depart',p.key,1);
 issued.set('depart:flight-of-fancy',{proofId:'verified-depart'});
 issued.set('return:wrong-kind',{proofId:'verified-depart'});
 assert.equal((await send('return','wrong-kind')).code,409);assert.deepEqual(count(db),bought);
 assert.equal((await send('depart','flight-of-fancy')).body.movement.action,'depart');
 service=startWorker();
 now=140;
 const rolling=await send('status','current');
 assert.deepEqual(rolling.body.vehicle,{vehicleId,bayId:p.key,status:'out',tripId:'commute-1',revision:2});
 assert.equal((await send('return','unverified-arrival')).code,409);
 assert.deepEqual(await send('status','current'),rolling);
 authorizeMotion(db,'verified-return','return',p.key,2);
 issued.set('return:observed-test-bay',{proofId:'verified-return'});
 now=151;
 assert.equal((await send('return','observed-test-bay')).body.movement.revision,3);
 assert.deepEqual((await send('status','current')).body.vehicle,{vehicleId,bayId:p.key,status:'parked',tripId:null,revision:3});
 assert.equal(count(db).npc_garage_assignment,1);
});

test('internal Worker fixture cannot mount in official mode, with untrusted origin, or without providers',()=>{
 const environment={SOCIETY:'sandbox',NPC_CAR_INTERNAL_FIXTURE:'isolated-v1',XILE_DB:{prepare(){}}};
 const opts={env:environment,origin:'http://127.0.0.1:7870',authorize:()=>null,clock:()=>null,resolve:()=>null};
 assert.throws(()=>createNpcCarInternalFixture({...opts,origin:'https://xn--fjqs1p.shop'}),/isolated loopback/);
 assert.throws(()=>createNpcCarInternalFixture({...opts,env:{...environment,SOCIETY:'enabled'}}),/isolated loopback/);
 assert.throws(()=>createNpcCarInternalFixture({...opts,resolve:null}),/isolated loopback/);
});
