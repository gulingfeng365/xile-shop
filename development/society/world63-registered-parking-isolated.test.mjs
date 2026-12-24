import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {writeState} from './storage.mjs';
import {create} from './model.mjs';
import {quoteCar} from '../../site/city2d-fleet.js';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {readParkedObstacles,withParkedEvidence} from './world63-parked-obstacles.mjs';
import {createPrivateParkingProjector} from './world63-depot-pose-validation.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRegisteredParkingScene} from './world63-registered-parking-scene.mjs';
import {hash} from './worker.mjs';
import {isolatedRegisteredParking,registeredParkingFixtureSchema} from './world63-registered-parking-isolated.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const origin='https://example.invalid',when=1810000000000;
const titleFor=(city,plate)=>({city,model:0,plate,purchased:when-1000,insuredUntil:when+3600000,vehicleInstanceId:crypto.randomUUID()});
const people={a:{cid:'cid-a',generation:2,caravan:titleFor(0,'杏·00201')},
 b:{cid:'cid-b',generation:1,caravan:titleFor(1,'埠·00301')},
 c:{cid:'cid-c',generation:1,caravan:titleFor(0,'杏·00202')}};
function mockRequest(token,method='GET',body){
 return new Request(origin+'/parking?uid=a&city=0&x=2&y=3',{
  method,headers:token?{Cookie:'pre=none; __Host-xile_session='+token}:{},
  ...(body?{body:JSON.stringify(body)}:{})
 });
}
async function setup(t,path=':memory:'){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const db=new DatabaseSync(path);t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 for(const path of ['database/schema.sql','database/migrations/youdan-bank.sql','database/migrations/city2d-society.sql'])
  db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
 db.exec(registeredParkingFixtureSchema);
 const run=(sql,...a)=>db.prepare(sql).run(...a);
 const now={protocol:'world63-dual-phase-v1',worldMs:when,motion:1200,real:when,rate:1.5,paused:false,revision:7};
 run("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)",when-10000);
 run('INSERT INTO society_world VALUES(1,1,?)',JSON.stringify({format:2,now:when}));
 const save=(who,data)=>run("INSERT INTO society_entities VALUES('people',?,1,?) ON CONFLICT(kind,entity_id) DO UPDATE SET body=excluded.body",who,JSON.stringify(data));
 const title={};
 const token={};
 for(const who of Object.keys(people)){
  run("INSERT INTO users VALUES(?,?,'','',1000,'')",who,who);
  save(who,people[who]);
  title[who]=activeDepotTitle({me:people[who],now:when},()=>true);
 }
 for(const [key,uid] of [['a','a'],['a2','a'],['b','b'],['c','c']]){
  token[key]=crypto.randomUUID();
  run("INSERT INTO sessions VALUES(?,?,'2099-01-01','')",await hash(token[key]),uid);
 }
 const bays=Object.fromEntries(Object.keys(title).map(k=>[k,chooseRegisteredDepotBay(world,title[k]).pickup]));
 let source=null,observed=0;
 const controller=(connection=db)=>isolatedRegisteredParking({db:connection,world,clock:()=>({...now}),observe:context=>{observed++;return source?.(context)}});
 const live=controller();
 const write=(who,op,event,payload={},service=live)=>service.apply(mockRequest(token[who],'POST',payload),op,event);
 const read=(who,svc=live)=>svc.read(mockRequest(token[who]));
 const state=()=>db.prepare('SELECT uid,cid,title,bay,x,y,heading,occupied,motion,rev FROM r74_depot_parking').all().map(r=>({...r}));
 function park(who,alter={}){
  const b=bays[who],p={x:Math.round(b.x+2*Math.cos(b.heading)),y:Math.round(b.y+2*Math.sin(b.heading)),heading:b.heading};
  return c=>({...c,complete:true,motion:now.motion,bay:b.key,sweptFrom:now.motion-250,sweptThrough:now.motion,swept:[],
   approach:{...p,x:p.x-4*Math.cos(b.heading),y:p.y-4*Math.sin(b.heading),driver:c.cid,motion:now.motion-250},
   halt:{...p,speed:0,motion:now.motion-150,driver:c.cid},exit:{...p,speed:0,motion:now.motion,driver:null},
   onFoot:{...b.door,room:'street',floor:0},...alter});
 }
 return {world,db,now,title,bays,controller,park,save,read,state,write,set:f=>{source=f},observed:()=>observed};
}
test('trusted stop persists an exact same-title pose across an independent owner session and reader',async t=>{
 const f=await setup(t);
 assert.equal(await f.read('unsigned'),null);
 assert.equal((await f.read('a')).state,'unrecorded');
 assert.equal((await f.write('a','park','spoof-body',{pose:f.bays.a,complete:true})).code,'no-trusted-scene');
 f.set(f.park('b'));
 assert.equal((await f.write('a','park','other-city')).code,'wrong-depot-bay');
 f.set(f.park('a',{title:f.title.b.key}));
 assert.equal((await f.write('a','park','other-title')).code,'no-trusted-scene');
 f.set(f.park('a',{sweptThrough:f.now.motion-1}));
 assert.equal((await f.write('a','park','partial-sweep')).code,'invalid-physical-park');
 f.set(f.park('a'));
 assert.deepEqual(await f.write('a','park','accepted-a'),{ok:true,state:'parked'});
 assert.equal((await f.write('a','park','accepted-a')).code,'scene-replayed');
 assert.equal(f.state().length,1);
 f.set(f.park('c'));assert.equal((await f.write('c','park','second-car')).code,'bay-conflict');
 const snapshots=f.observed(),a=await f.read('a'),reopened=await f.read('a2',f.controller());
 assert.equal(f.observed(),snapshots,'reading never invents a new scene');
 assert.deepEqual(reopened,a);
 assert.equal(a.state,'parked');assert.equal(a.pose.x,f.bays.a.x+2);
 assert.equal((await f.read('b')).state,'unrecorded');
 const hud=createPrivateParkingProjector();
 assert.equal(hud(f.world,f.title.a,a.scope,undefined).kind,'unmounted');
 assert.deepEqual(hud(f.world,f.title.a,a.scope,reopened),{kind:'parked',pose:a.pose});
 assert.equal(hud(f.world,f.title.a,a.scope,undefined).kind,'awaiting-scene');
 assert.equal(hud(f.world,f.title.b,a.scope,reopened).kind,'awaiting-scene');
 assert.equal(hud(f.world,f.title.a,a.scope,{...a,bay:f.bays.b.key,pose:f.bays.b}).kind,'awaiting-scene');
 assert.equal(hud(f.world,f.title.a,a.scope,{...a,pose:{...a.pose,x:55}}).kind,'awaiting-scene');
 assert.equal(f.db.prepare('SELECT SUM(balance) AS sum FROM users').get().sum,3000);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,0);
});
test('only physical departure releases the bay; reload does not recreate an old marker',async t=>{
 const f=await setup(t);f.set(f.park('a'));
 assert.equal((await f.write('a','park','record')).ok,true);
 const a=await f.read('a');
 f.now.motion+=380;
 const frames=length=>c=>{
  const poses=Array.from({length},(_,i)=>({...a.pose,x:a.pose.x+i*20,
   driver:c.cid,motion:f.now.motion-(length-1-i)*40}));
  return {...c,complete:true,motion:f.now.motion,bay:a.bay,poses,swept:[],sweptFrom:poses[0].motion,sweptThrough:f.now.motion};
 };
 f.set(frames(3));assert.equal((await f.write('a','depart','near-bay')).code,'vehicle-still-in-bay');
 f.set(frames(6));assert.deepEqual(await f.write('a','depart','left'),{ok:true,state:'departed'});
 const view=await f.read('a2',f.controller());
 assert.equal(view.state,'departed');assert.equal(Object.hasOwn(view,'pose'),false);
 const hud=createPrivateParkingProjector();
 assert.equal(hud(f.world,f.title.a,a.scope,view).kind,'awaiting-scene');
 assert.equal(hud(f.world,f.title.a,a.scope,undefined).kind,'awaiting-scene');
 f.save('a',{...people.a,generation:3,cid:'cid-replacement'});
 assert.equal((await f.read('a')).state,'unrecorded');
 f.save('a',{...people.a,caravan:titleFor(1,'埠·00501')});
 assert.equal((await f.read('a')).state,'unrecorded');
});

test('owner sessions on separate SQLite connections commit the same server-driven depot out-and-back only once',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'registered-parking-scene-'));const path=join(directory,'scene.db');
 const f=await setup(t,path),second=new DatabaseSync(path),other=f.controller(second);
 t.after(()=>{second.close();rmSync(directory,{recursive:true,force:true})});
 // Fixture for an independently persisted, authorized original parking row.
 // The actual runtime below will not bootstrap the first parking row by itself.
 const qaDb={prepare(sql){return {bind(...args){return {all:()=>({results:second.prepare(sql).all(...args)})}}}}};
 const surfaceKey=()=>({epoch:'national-initial-world.formal.v1:'+(when-10000),worldVersion:1,worldMs:when,motionMs:f.now.motion,revision:f.now.revision,vehicleId:null});
 const ext=k=>({...k,version:12,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:[]});
 const readSurface=withParkedEvidence(qaDb,f.world,ext);
 const bay=f.bays.a,scope={uid:'a',cid:'cid-a',generation:2,epoch:'national-initial-world.formal.v1',
  epochAt:when-10000,title:f.title.a.key,vehicleInstanceId:people.a.caravan.vehicleInstanceId,city:0,model:0};
 f.db.prepare('INSERT INTO r74_depot_parking VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  ...Object.values(scope),bay.key,bay.x,bay.y,bay.heading,1,f.now.motion-40,1);
 assert.equal(await readSurface(surfaceKey()),null,'seed has no committed stop evidence');
 let actor=null,cells=[],dropSpan=false;
 const scene=createRegisteredParkingScene({db:f.db,world:f.world,clock:()=>f.now,readActor:()=>actor,
  readOccupancySpan:q=>dropSpan?null:{...q,complete:true,cells}});
 assert.equal(scene.start({...scope,title:'made-up'}).code,'no-parked-anchor');
 assert.equal(scene.start({...scope,city:1}).code,'no-parked-anchor');
 assert.equal(scene.start(scope).code,'no-authoritative-driver-at-door');
 actor={...scope,...bay.door,motion:f.now.motion,revision:f.now.revision,room:'street',floor:0};
 assert.equal(scene.start({...scope,vehicleInstanceId:crypto.randomUUID()}).code,'no-parked-anchor');
 assert.equal(scene.start(scope).ok,true);
 assert.equal(scene.start(scope).code,'scene-in-use');
 f.set(scene.observe);
 const tick=(gear=0,exit=false)=>{f.now.motion+=50;return scene.step(scope,{gear,exit})};
 // The apron access indicates which end has the certified exit to the road.
 const going=Math.sign((bay.access.x-bay.x)*Math.cos(bay.heading)+(bay.access.y-bay.y)*Math.sin(bay.heading));
 assert.notEqual(going,0);
 // A physical footprint blocks the authoritative drive step, including when the endpoint alone looks close.
 cells=[{x:bay.x+going*53*Math.cos(bay.heading),y:bay.y+going*53*Math.sin(bay.heading),
  heading:bay.heading,level:'surface',halfLength:3,halfWidth:6}];
 assert.equal(tick(going).speed,0);
 assert.equal((await f.read('a2',other)).state,'parked');
 assert.equal(scene.forget(scope),true);
 cells=[];actor={...actor,motion:f.now.motion};
 assert.equal(scene.start(scope).ok,true);
 assert.equal((await f.write('a','depart','too-soon')).code,'no-trusted-scene');
 let steps=0,departed=false;
 while(steps<10){
  const r=tick(going);assert.equal(r.ok,true,JSON.stringify(r));steps++;
  if(steps<2)continue;
  const both=await Promise.all([f.write('a','depart','left-one'),f.write('a2','depart','left-two',{},other)]);
  if(both.some(x=>x.ok)){
   assert.equal(both.filter(x=>x.ok).length,1);
   assert.equal(both.find(x=>!x.ok).code,'wrong-parking-state');
   departed=true;break;
  }else for(const x of both)assert.equal(x.code,'vehicle-still-in-bay');
 }
 assert.ok(departed,JSON.stringify({bay,going,steps,state:f.state()}));
 assert.equal((await f.read('a2',other)).state,'departed');
 assert.deepEqual((await readSurface(surfaceKey())).parked,[]);
 for(let i=0;i<steps;i++){const r=tick(-going);assert.equal(r.ok,true,JSON.stringify(r))}
 for(let i=0;i<3;i++){const r=tick();assert.equal(r.ok,true,JSON.stringify(r))}
 {const r=tick(0,true);assert.equal(r.ok,true,JSON.stringify(r))}
 const forged=await f.write('b','park','outside-owner',{...scope,x:bay.x,y:bay.y});
 assert.equal(forged.code,'no-trusted-scene');
 const stored=await Promise.all([f.write('a','park','returned-one'),f.write('a2','park','returned-two',{},other)]);
 assert.equal(stored.filter(x=>x.ok).length,1,JSON.stringify(stored));
 assert.equal(stored.find(x=>!x.ok).code,'wrong-parking-state');
 assert.equal((await f.read('a2',other)).state,'parked');
 assert.equal(f.state()[0].rev,3);
 const parked=(await readSurface(surfaceKey())).parked;assert.equal(parked.length,1);
 assert.equal(parked[0].x,bay.x);assert.equal(parked[0].y,bay.y);
 assert.ok(!JSON.stringify(parked).includes(scope.vehicleInstanceId));
 const reopened=new DatabaseSync(path);
 try{
  const after={prepare(sql){return {bind(...args){return {all:()=>({results:reopened.prepare(sql).all(...args)})}}}}};
  assert.deepEqual(await readParkedObstacles(after,f.world,surfaceKey()),{parked});
 }finally{reopened.close()}
 assert.equal(await readSurface({...surfaceKey(),revision:f.now.revision+1}),null);
 assert.equal(await readSurface({...surfaceKey(),epoch:'different'}),null);
 assert.equal(await readSurface({...surfaceKey(),worldVersion:2}),null);
 for(const falsePart of ['parked','vehicles','pedestrians','closures','seats']){
  assert.equal(await withParkedEvidence(qaDb,f.world,k=>{const s=ext(k);s.coverage[falsePart]=false;return s})(surfaceKey()),null);
 }
 assert.equal(await withParkedEvidence(qaDb,f.world,k=>({...ext(k),vehicles:parked}))(surfaceKey()),null);
 assert.equal(await withParkedEvidence(qaDb,f.world,k=>({...ext(k),parked:[{...parked[0],x:bay.x+1}]}))(surfaceKey()),null);
 assert.deepEqual((await withParkedEvidence(qaDb,f.world,k=>({...ext(k),parked}))(surfaceKey())).parked,parked);
 f.save('a',{...people.a,caravan:{...people.a.caravan,vehicleInstanceId:crypto.randomUUID()}});
 assert.equal(await readSurface(surfaceKey()),null,'title reuse does not transfer physical evidence to a different vehicle');
 assert.equal((await f.read('a2',other)).state,'unrecorded');
 f.save('a',{...people.a,generation:3,cid:'other-cid'});
 assert.equal(await readSurface(surfaceKey()),null,'identity replacement cannot inherit an old physical scene');
 f.save('a',people.a);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM r74_depot_frames').get().n,2);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,0);
 assert.equal(f.db.prepare('SELECT SUM(balance) AS sum FROM users').get().sum,3000);

 // After real server ticks to a new terminal park, a fresh scene can claim
 // its correct pose, but a missing interval invalidates rather than catches up.
 f.now.motion+=20;actor={...actor,motion:f.now.motion};
 assert.equal(scene.start(scope).ok,true);
 dropSpan=true;
 assert.equal(tick(going).code,'missing-authoritative-span');
 dropSpan=false;
 assert.equal(tick(going).ok,false);
 assert.equal((await f.write('a','depart','fake-catch-up')).code,'no-trusted-scene');
 assert.equal(f.state()[0].rev,3);
});

test('real registration → immutable instance-bound parking transaction → regional snapshot on a reopened SQLite connection',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'registered-production-key-isolated-'));const path=join(directory,'scene.db');
 const env=sandbox(path);t.after(()=>{env.db.close();rmSync(directory,{recursive:true,force:true})});
 const now={protocol:'world63-dual-phase-v1',worldMs:when,motion:1200,real:when,rate:1.5,paused:false,revision:7};
 const ep='national-initial-world.formal.v1',at=when-10000;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD63_VEHICLE_INSTANCE='new-issues-v1';
 env.WORLD_CLOCK.fetch=()=>Response.json({...now,motionMs:now.motion});
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',ep,'initial-national-world',0,1,at),
  ...writeState(env.XILE_DB,create(at),1)]);
 const u=await guest(env.db,500000);const fake=crypto.randomUUID();
 await processWorld(env,u.id,{type:'registerCar',city:0,model:0,price:quoteCar(0).total,request:crypto.randomUUID(),vehicleInstanceId:fake});
 const p=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(u.id).body);
 assert.ok(p.caravan.vehicleInstanceId);assert.notEqual(p.caravan.vehicleInstanceId,fake);
 // Legitimate initial role identity is supplied by this isolated fixture, not by the client.
 p.cid='role-'+u.id;p.generation=2;
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),u.id);
 const version=env.db.prepare('SELECT version FROM society_world').get().version;
 const f={ok:true,actor:{uid:u.id,cid:p.cid,generation:2},expectedVersion:version,epoch:{id:ep,at},clock:now};
 const key=await readRegisteredVehicleKey(env.XILE_DB,f);assert.equal(key?.vehicleInstanceId,p.caravan.vehicleInstanceId);
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const scope={uid:u.id,cid:p.cid,generation:2,epoch:ep,epochAt:at,title:key.titleKey,vehicleInstanceId:key.vehicleInstanceId,city:key.city,model:key.model};
 const bay=chooseRegisteredDepotBay(world,scope).pickup;
 env.db.exec(registeredParkingFixtureSchema);
 // This initial parked anchor is an isolated input; never authorized by buying the title.
 env.db.prepare('INSERT INTO r74_depot_parking VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...Object.values(scope),bay.key,bay.x,bay.y,bay.heading,1,now.motion-40,1);
 const surfaceKey=()=>({epoch:ep+':'+at,worldVersion:version,worldMs:now.worldMs,motionMs:now.motion,revision:now.revision,vehicleId:null});
 const scene=createRegisteredParkingScene({db:env.db,world,clock:()=>now,readActor:()=>({...scope,...bay.door,motion:now.motion,revision:now.revision,room:'street',floor:0}),
  readOccupancySpan:q=>({...q,complete:true,cells:[]})});
 const tx=isolatedRegisteredParking({db:env.db,world,clock:()=>now,observe:scene.observe});
 const apply=(op,body)=>tx.apply(mockRequest(u.token,'POST',body),op,crypto.randomUUID());
 assert.equal(await readParkedObstacles(env.XILE_DB,world,surfaceKey()),null,'registration alone is not a park');
 assert.equal(scene.start({...scope,vehicleInstanceId:fake}).ok,false);
 assert.equal(scene.start(scope).ok,true);
 const step=(gear=0,exit=false)=>{now.motion+=50;const r=scene.step(scope,{gear,exit});assert.equal(r.ok,true,JSON.stringify(r))};
 const direction=Math.sign((bay.access.x-bay.x)*Math.cos(bay.heading)+(bay.access.y-bay.y)*Math.sin(bay.heading));
 let n=0,departed=false;
 while(n<10){step(direction);n++;if(n<2)continue;
  const r=await apply('depart',{vehicleInstanceId:fake,x:123,y:456});
  if(r.ok){departed=true;break}
  assert.equal(r.code,'vehicle-still-in-bay');
 }
 assert.ok(departed);
 assert.deepEqual(await readParkedObstacles(env.XILE_DB,world,surfaceKey()),{parked:[]});
 for(let i=0;i<n;i++)step(-direction);
 for(let i=0;i<3;i++)step();step(0,true);
 assert.equal((await apply('park',{vehicleInstanceId:fake,x:123,y:456})).ok,true);
 const second=sandbox(path);
 try{
  const result=await readParkedObstacles(second.XILE_DB,world,surfaceKey());
  assert.equal(result.parked.length,1);
  assert.equal(result.parked[0].x,bay.x);assert.equal(result.parked[0].y,bay.y);
  assert.ok(!JSON.stringify(result).includes(key.vehicleInstanceId));
  assert.ok(!JSON.stringify(result).includes(u.id));
 }finally{second.db.close()}
});
