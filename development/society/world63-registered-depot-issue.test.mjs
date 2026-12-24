import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {processWorld} from './worker.mjs';
import {registeredParkingFixtureSchema,isolatedRegisteredParking} from './world63-registered-parking-isolated.mjs';
import {createRegisteredParkingScene} from './world63-registered-parking-scene.mjs';
import {readParkedObstacles} from './world63-parked-obstacles.mjs';
import {createIsolatedDepotIssueOwner,isolatedDepotIssueOwner} from './world63-registered-depot-issue.mjs';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {quoteCar} from '../../site/city2d-fleet.js';

const ms=1810000000000,epoch='national-initial-world.formal.v1',epochAt=ms-10000;
const price=quoteCar(0).total;
const command=()=>({type:'registerCar',city:0,model:0,price,request:crypto.randomUUID(),
 vehicleInstanceId:crypto.randomUUID(),x:42,y:99,bay:'client-made-up'});
const tokenReq=(u,body)=>new Request('https://example.invalid/private-park',{method:'POST',
 headers:{Cookie:'__Host-xile_session='+u.token},body:JSON.stringify(body)});
async function fixture(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const dir=mkdtempSync(join(tmpdir(),'depot-issue-'));const path=join(dir,'test.db');
 const env=sandbox(path),now={protocol:'world63-dual-phase-v1',worldMs:ms,motionMs:1200,revision:7,rate:1.5,paused:false};
 t.after(()=>{env.db.close();rmSync(dir,{recursive:true,force:true})});
 const users=await Promise.all([0,1,2].map(()=>guest(env.db,500000)));
 const state=create(epochAt);
 for(const [i,u] of users.entries())state.people[u.id]={...newBlankPlayer(),...(i!==2?{cid:'cid-'+u.id,generation:2}:{})};
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epoch,'initial-national-world',0,1,epochAt),
 ...writeState(env.XILE_DB,state,1)]);
 env.db.exec(registeredParkingFixtureSchema);
 let observe=sample=>({...sample,complete:true,bodies:[]}),seen=0;
 const owner=createIsolatedDepotIssueOwner(key=>{seen++;return observe(key)}),world=owner.world;
 function configure(e){
  e.WORLD63_DUAL_PHASE='isolated-v1';e.WORLD63_VEHICLE_INSTANCE='new-issues-v1';
  e.WORLD63_INITIAL_DEPOT='isolated-v1';e.WORLD_CLOCK.fetch=()=>Response.json(now);
  e[isolatedDepotIssueOwner]=owner;return e;
 }
 configure(env);
 const person=(u,db=env.db)=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(u.id).body);
 const balance=(u,db=env.db)=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(u.id).deposit;
 const rows=()=>env.db.prepare('SELECT * FROM r74_depot_parking').all().map(x=>({...x}));
 const version=()=>env.db.prepare('SELECT version FROM society_world').get().version;
 const key=()=>({epoch:epoch+':'+epochAt,worldVersion:version(),worldMs:now.worldMs,motionMs:now.motionMs,revision:now.revision,vehicleId:null});
 const read=(e=env)=>readParkedObstacles(e.XILE_DB,world,key());
 const purchase=(u,c=command(),e=env)=>processWorld(e,u.id,c);
 return {env,now,world,users,configure,person,balance,rows,version,key,read,purchase,path,
  seen:()=>seen,observe:f=>{observe=f}};
}
test('new private car is really delivered by the official purchase CAS to its surveyed off-road depot, never the client position',async t=>{
 const f=await fixture(t),u=f.users[0],a=command(),before=f.balance(u);
 assert.deepEqual(await f.read(),{parked:[]});assert.equal(f.rows().length,0);
 const bought=await f.purchase(u,a),holder=f.person(u),[p]=f.rows();
 assert.equal(bought.me.caravan.vehicleInstanceId,undefined);
 assert.equal(f.balance(u),before-price);assert.equal(p.instance_id,holder.caravan.vehicleInstanceId);
 assert.notEqual(p.instance_id,a.vehicleInstanceId);
 assert.equal(p.uid,u.id);assert.equal(p.cid,holder.cid);assert.equal(p.generation,2);assert.equal(p.epoch,epoch);
 assert.equal(p.epoch_at,epochAt);assert.equal(p.occupied,1);assert.equal(p.rev,1);
 const site=freightPickupCounter(f.world,'district-0-8'),bay=chooseRegisteredDepotBay(f.world,holder.caravan).pickup;
 assert.deepEqual([p.x,p.y,p.heading],[site.apron.x,site.apron.y,site.apron.heading]);assert.equal(p.bay,bay.key);
 assert.notEqual(p.x,a.x);assert.notEqual(p.y,a.y);
 const event=f.env.db.prepare('SELECT * FROM r74_depot_frames').get();
 assert.equal(event.event,a.request);assert.equal(event.op,'issue');assert.equal(event.world_version,f.version());
 const snap=await f.read();assert.equal(snap.parked.length,1);
 assert.equal(snap.parked[0].x,p.x);assert.ok(!JSON.stringify(snap).includes(p.instance_id));
 const other=f.configure(sandbox(f.path));t.after(()=>other.db.close());
 assert.deepEqual(await f.read(other),snap);
 const previous=f.seen();const replay=await f.purchase(u,a,other);assert.equal(replay.replay,true);
 assert.equal(f.seen(),previous);assert.deepEqual(f.rows(),[p]);assert.equal(f.balance(u),before-price);
 assert.equal(f.env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(u.id).n,1);
 // Start the existing R78 authoritative scene from the minted, real depot anchor.
 const key=await readRegisteredVehicleKey(f.env.XILE_DB,{ok:true,actor:{uid:u.id,cid:holder.cid,generation:2},expectedVersion:f.version(),epoch:{id:epoch,at:epochAt},clock:f.now});
 assert.equal(key.vehicleInstanceId,p.instance_id);
 const scope={uid:u.id,cid:holder.cid,generation:2,epoch,epochAt,title:key.titleKey,vehicleInstanceId:key.vehicleInstanceId,city:0,model:0};
 const clock=()=>({...f.now,motion:f.now.motionMs,real:ms});
 f.now.motionMs+=20;
 const scene=createRegisteredParkingScene({db:f.env.db,world:f.world,clock,
  readActor:()=>({...scope,...bay.door,motion:f.now.motionMs,revision:f.now.revision,room:'street',floor:0}),
  readOccupancySpan:q=>({...q,complete:true,cells:[]})});
 const tx=isolatedRegisteredParking({db:f.env.db,world:f.world,clock,observe:scene.observe});
 assert.equal(scene.start(scope).ok,true);
 const dir=Math.sign((bay.access.x-bay.x)*Math.cos(bay.heading)+(bay.access.y-bay.y)*Math.sin(bay.heading));
 let left=false;
 for(let n=1;n<=10;n++){f.now.motionMs+=50;assert.equal(scene.step(scope,{gear:dir}).ok,true);
  if(n<2)continue;
  const r=await tx.apply(tokenReq(u,{vehicleInstanceId:a.vehicleInstanceId,x:99,y:33}),'depart',crypto.randomUUID());
  if(r.ok){left=true;break}assert.equal(r.code,'vehicle-still-in-bay');
 }
 assert.equal(left,true);assert.equal(f.rows()[0].occupied,0);assert.deepEqual(await f.read(other),{parked:[]});
 await f.purchase(f.users[1]);assert.equal(f.rows().filter(p=>p.occupied===1).length,1);
 assert.equal(f.rows().filter(p=>p.occupied===1)[0].uid,f.users[1].id);
});
test('two independent SQLite connections for one real delivery bay: only the winner pays or receives a title',async t=>{
 const f=await fixture(t),[a,b]=f.users,second=f.configure(sandbox(f.path));t.after(()=>second.db.close());
 const result=await Promise.allSettled([f.purchase(a),f.purchase(b,command(),second)]);
 assert.equal(result.filter(x=>x.status==='fulfilled').length,1,JSON.stringify(result));
 const win=result[0].status==='fulfilled'?a:b,lose=win===a?b:a;
 assert.equal(f.balance(win),500000-price);assert.equal(f.balance(lose),500000);
 assert.equal(f.person(lose).caravan,undefined);assert.ok(f.person(win).caravan);
 assert.equal(f.rows().length,1);assert.equal(f.rows()[0].uid,win.id);
 assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor!=''").get().n,1);
 assert.equal((await f.read()).parked.length,1);
});
test('both collision evidence and the atomic parking-event insert must succeed, otherwise payment and title rollback',async t=>{
 const f=await fixture(t),u=f.users[0],a=command();
 f.observe(k=>({...k,complete:true,bodies:[{x:k.x,y:k.y,c:k.c,s:k.s,halfLength:k.halfLength,halfWidth:k.halfWidth,level:k.level}]}));
 await assert.rejects(f.purchase(u,a),/占用/);
 f.observe(k=>({...k,complete:false,bodies:[]}));
 await assert.rejects(f.purchase(u,a),/占用/);
 f.observe(k=>({...k,complete:true,revision:k.revision+1,bodies:[]}));
 await assert.rejects(f.purchase(u,a),/占用/);
 f.observe(k=>({...k,complete:true,bodies:[]}));
 f.env.db.exec("CREATE TRIGGER fail_issue_test BEFORE INSERT ON r74_depot_frames WHEN NEW.op='issue' BEGIN SELECT RAISE(ABORT,'injected-isolated-issue-failure'); END;");
 await assert.rejects(f.purchase(u,a),/injected-isolated-issue-failure/);
 assert.equal(f.version(),1);assert.equal(f.rows().length,0);assert.equal(f.balance(u),500000);assert.equal(f.person(u).caravan,undefined);
 assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor!=''").get().n,0);
 f.env.db.exec('DROP TRIGGER fail_issue_test');
 await f.purchase(u,a);assert.equal(f.rows().length,1);assert.equal(f.balance(u),500000-price);
});
test('missing CID does not create a pose or debit; legacy owned titles and old physical occupancy never move or disappear',async t=>{
 const f=await fixture(t),[a,,old]=f.users;
 await assert.rejects(f.purchase(old),/角色/);assert.equal(f.balance(old),500000);
 f.env.WORLD63_INITIAL_DEPOT=undefined;await f.purchase(old);
 const legacy=f.person(old).caravan;assert.ok(legacy);
 assert.deepEqual(await f.read(),{parked:[]});
 f.env.WORLD63_INITIAL_DEPOT='isolated-v1';
 await assert.rejects(f.purchase(old),/已有车辆/);
 assert.deepEqual(f.person(old).caravan,legacy);
 await f.purchase(a);const before=f.rows(),title=f.person(a).caravan;
 f.env.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.cid') WHERE kind='people' AND entity_id=?").run(a.id);
 assert.equal(await f.read(),null);assert.deepEqual(f.rows(),before);assert.deepEqual(f.person(a).caravan,title);
 assert.equal(f.balance(a),500000-price);
});
test('purchase receipt has to match the initial parking event; read never invents missing or transferred evidence',async t=>{
 const f=await fixture(t),u=f.users[0],a=command();
 await f.purchase(u,a);assert.equal((await f.read()).parked.length,1);
 f.env.db.prepare("UPDATE society_receipts SET command=json_set(command,'$.type','other') WHERE actor=? AND request_id=?").run(u.id,a.request);
 assert.equal(await f.read(),null);
 assert.equal(f.rows().length,1);
});
