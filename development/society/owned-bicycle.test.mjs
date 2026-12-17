import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {world63OwnedBikeEntry} from './world63-owned-bike-entry.mjs';
import {registerPurchasedBicycle} from './owned-bicycle.mjs';
import {national,coreX,coreY} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {expand} from '../../site/city2d-roam.js';
import {driveSurface} from '../../site/city2d-drive-ground.js';
import {twoWheelProps} from '../../site/city2d-two-wheel.js';
import {ownedBikeView,stepOwnedBike} from '../../site/city2d-owned-bike.js';
const path='/api/world/world63/society/owned-bicycle';
const approved='official-fixture-bicycle-sku',uidStyle='https://isolated-owner.test';
const migrate=(db,name)=>db.exec(readFileSync(new URL('../../database/migrations/'+name+'.sql',import.meta.url),'utf8'));

async function fixture(){
 const env=sandbox(),{db}=env;
 env.SOCIETY='enabled';
 for(const n of ['youdan-debit-checkout','youdan-credit','world63-owned-bicycle'])migrate(db,n);
 const [owner,visitor]=await Promise.all([guest(db),guest(db)]);
 const sessionScope=await hash(owner.token),visitorScope=await hash(visitor.token);
 const r1={id:'ginkgo-bicycle-a',x:coreX+190,y:coreY+204,heading:0,certified:true};
 const r2={id:'ginkgo-bicycle-b',x:coreX+250,y:coreY+204,heading:0,certified:true};
 const contract={version:'isolated-seller-v1',approved:true,mode:'bike',sku:approved,racks:new Map([[r1.id,r1],[r2.id,r2]])};
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const surface=(x,y)=>driveSurface(world.at(x,y),x,y);
 const geometry=()=>({walkable,surface,clear(a,b){
  const h=twoWheelProps(b);if(!h)return false;
  for(const i of [-h.halfLength+2,0,h.halfLength-2])for(const j of [-h.halfWidth,0,h.halfWidth]){
   const x=h.x+i*h.c-j*h.s,y=h.y+i*h.s+j*h.c;
   if(!surface(x,y)||!walkable(x,y))return false
  }
  return true
 },passage:walkable});
 db.exec(`CREATE TABLE bike_motion_fixture(uid TEXT PRIMARY KEY, body TEXT NOT NULL, rev INTEGER NOT NULL)`);
 const put=(uid,sessionScope,x,y)=>db.prepare('INSERT INTO bike_motion_fixture VALUES(?,?,0)').run(uid,JSON.stringify({
  uid,sessionScope,generation:1,worldMs:1000000,paused:false,motion:'stationary',room:'street',x,y,heading:0,speed:0
 }));
 put(owner.id,sessionScope,r1.x,r1.y+19);put(visitor.id,visitorScope,r1.x,r1.y+19);
 const read=uid=>db.prepare('SELECT * FROM bike_motion_fixture WHERE uid=?').get(uid);
 const move=(uid,parts)=>{const actor=read(uid),next={...JSON.parse(actor.body),...parts};
  db.prepare('UPDATE bike_motion_fixture SET body=?,rev=rev+1 WHERE uid=?').run(JSON.stringify(next),uid)
 };
 const adapter={
  async snapshot(uid,wanted){
   const actor=read(uid);if(!actor)return null;
   const body=JSON.parse(actor.body);
   return body.sessionScope===wanted?{...body,motionVersion:actor.rev}:null;
  },
  geometry,
  fencedMutation({actor,statement,nextLease}){
   db.exec('BEGIN IMMEDIATE');
   try{
    if(read(actor.uid)?.rev!==actor.motionVersion){db.exec('ROLLBACK');return null}
    const result=statement.first();
    if(!result){db.exec('ROLLBACK');return null}
    if(adapter.testInjectedError)throw Error('isolated fault after title update');
    const bay=contract.racks.get(result.rack_id);
    move(actor.uid,{ownedBikeLease:nextLease,motion:nextLease?'bike':'stationary',x:bay.x,y:bay.y+(nextLease?0:19)});
    db.exec('COMMIT');return result;
   }catch(e){db.exec('ROLLBACK');throw e}
  }
 };
 const order=(who,id,sku=approved,receipt='wallet')=>{
  db.prepare('INSERT INTO orders VALUES(?,?,?,?,?)').run(id,who.id,id,120,'2026-01-01');
  db.prepare('INSERT INTO order_items VALUES(?,?,?,?,?,?,?)').run(id+'-line',id,sku,'永久自行车（测试合约）',60,2,120);
  if(receipt==='wallet')db.prepare('INSERT INTO wallet_ledger VALUES(?,?,?,?,?,?,?)')
   .run(id+'-settled',who.id,-120,'purchase',id,'fixture purchase','2026-01-01');
 };
 const req=(app,who,input,headers={})=>app.fetch(new Request(uidStyle+path,{method:input?'POST':'GET',headers:{
  Cookie:who?'__Host-xile_session='+who.token:'',Origin:uidStyle,'Content-Type':'application/json',
  'X-Xile-Map-Mode':'national-63',...headers
 },...(input?{body:JSON.stringify(input)}:{})}),env);
 return {env,db,owner,visitor,contract,r1,r2,order,req,adapter,geometry,read,move};
}

test('only settled approved bicycle orders reserve one unique physical asset and no other payment',async t=>{
 if(!national){t.skip('run with CITY_NATIONAL=1');return}
 const f=await fixture();t.after(()=>f.db.close());
 const {db,owner,visitor,contract,r1,r2,order,req,adapter}=f;
 order(owner,'good');order(owner,'bad','fixture-something-else');order(owner,'unsettled',approved,'none');order(visitor,'visitor-paid');
 const register=(who,line,unit,rack)=>registerPurchasedBicycle(f.env.XILE_DB,{uid:who.id,orderLineId:line+'-line',unitIndex:unit,rackId:rack.id},contract);
 for(const [who,line,unit] of [[owner,'bad',0],[owner,'unsettled',0],[visitor,'good',0],[owner,'good',2]])
  assert.equal((await register(who,line,unit,r1)).ok,false);
 const one=await register(owner,'good',0,r1);assert.ok(one.ok,JSON.stringify(one));
 assert.deepEqual(await register(owner,'good',0,r1),{ok:true,asset:one.asset,replay:true});
 assert.equal((await register(owner,'good',1,r1)).ok,false);
 assert.equal((await register(owner,'good',0,r2)).ok,false);
 const two=await register(owner,'good',1,r2);assert.ok(two.ok);
 assert.notEqual(two.asset,one.asset);
 assert.equal((await register(visitor,'visitor-paid',0,r1)).ok,false);
 assert.equal((await req(world63OwnedBikeEntry(),owner)).status,404);
 const app=world63OwnedBikeEntry({contract,motion:adapter});
 assert.equal((await req(app,null)).status,401);
 assert.deepEqual((await (await req(app,visitor)).json()).titles,[]);
 const own=(await (await req(app,owner)).json()).titles;
 assert.deepEqual(new Set(own.map(a=>a.asset)),new Set([one.asset,two.asset]));
 assert.ok(own.every(a=>a.kind==='bike'&&a.state==='parked'));
 assert.equal(db.prepare('SELECT count(*) AS n FROM wallet_ledger').get().n,3);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit,2000);
});

test('same-session near-rack admission, one CAS ride, stable identity in real physics, and safe park',async t=>{
 if(!national){t.skip('run with CITY_NATIONAL=1');return}
 const f=await fixture();t.after(()=>f.db.close());
 const {owner,visitor,contract,req,adapter,order,move,r1,r2}=f;
 order(owner,'ride');
 const newTitle=(i,r)=>registerPurchasedBicycle(f.env.XILE_DB,{uid:owner.id,orderLineId:'ride-line',unitIndex:i,rackId:r.id},contract);
 const a=await newTitle(0,r1),b=await newTitle(1,r2);
 const app=world63OwnedBikeEntry({contract,motion:adapter});
 const pick={op:'mount',asset:a.asset,revision:0};
 assert.equal((await req(app,visitor,pick)).status,409);
 assert.equal((await req(app,owner,{...pick,kind:'moto',x:r1.x})).status,400);
 assert.equal((await req(app,owner,pick,{Origin:'https://outside.test'})).status,403);
 move(owner.id,{x:r1.x+120});
 assert.equal((await req(app,owner,pick)).status,409);
 move(owner.id,{x:r1.x,paused:true});
 assert.equal((await req(app,owner,pick)).status,409);
 move(owner.id,{paused:false});
 adapter.testInjectedError=true;
 assert.equal((await req(app,owner,pick)).status,503);
 adapter.testInjectedError=false;
 const afterFault=(await (await req(app,owner)).json()).titles.find(q=>q.asset===a.asset);
 assert.equal(afterFault.state,'parked');assert.equal(afterFault.revision,0);
 const both=await Promise.all([req(app,owner,pick),req(app,owner,pick)]);
 const receipts=await Promise.all(both.map(x=>x.json()));
 const mounted=receipts.find(p=>p.ok&&!p.replay);
 assert.ok(mounted,JSON.stringify(receipts));
 assert.equal(receipts.filter(p=>p.ok&&!p.replay).length,1);
 assert.ok(receipts.filter(p=>p.ok).every(p=>p.lease.leaseId===mounted.lease.leaseId));
 assert.equal(mounted.lease.scope,undefined);
 const otherToken=crypto.randomUUID(),otherScope=await hash(otherToken);
 f.db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(otherScope,owner.id);
 const differentSession={token:otherToken};
 assert.equal((await req(app,differentSession)).status,409);
 assert.equal((await req(app,differentSession,pick)).status,409);
 const stored=(await (await req(app,owner)).json()).titles.find(q=>q.asset===a.asset);
 assert.equal(stored.lease.leaseId,mounted.lease.leaseId);
 assert.equal(ownedBikeView(stored,a.asset),null,'list alone cannot respawn a moving asset');
 assert.equal((await req(app,owner,{op:'mount',asset:b.asset,revision:0})).status,409);
 const ride=ownedBikeView(mounted,a.asset);assert.ok(ride);assert.equal(ride.id,'bike');
 assert.equal(ownedBikeView({...mounted,lease:{...mounted.lease,kind:'moto'}},a.asset),null);
 let v=ride;
 for(let i=0;i<15;i++)v=stepOwnedBike(v,{x:1,y:0},.04,f.geometry());
 assert.ok(v.blocked&&v.x<ride.x+15,'east-side collision stops the same bicycle');
 v=ride;
 for(let i=0;i<22;i++)v=stepOwnedBike(v,{x:0,y:1},.04,f.geometry());
 assert.ok(v.y>ride.y+20,JSON.stringify({v,ride}));assert.equal(v.instanceId,a.asset);assert.equal(v.leaseId,ride.leaseId);
 const parked={op:'park',asset:a.asset,revision:ride.revision,leaseId:ride.leaseId};
 move(owner.id,{x:v.x,y:v.y,speed:v.speed});
 assert.equal((await req(app,owner,parked)).status,409);
 move(owner.id,{x:r1.x,y:r1.y,speed:0,generation:2});
 assert.equal((await req(app,owner,parked)).status,409);
 move(owner.id,{generation:1});
 const park=await req(app,owner,parked);
 assert.equal(park.status,200);
 assert.equal((await req(app,owner,parked)).status,409);
 assert.equal((await req(app,owner,pick)).status,409);
 const now=(await (await req(app,owner)).json()).titles.find(q=>q.asset===a.asset);
 assert.equal(now.state,'parked');assert.equal(now.revision,2);assert.equal(now.pickup.rack,r1.id);
 assert.equal(f.db.prepare('SELECT count(*) AS n FROM wallet_ledger').get().n,1);
 assert.equal(f.db.prepare('SELECT count(*) AS n FROM society_presence').get().n,0);
});
