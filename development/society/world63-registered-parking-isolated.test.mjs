import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {isolatedRegisteredParking,registeredParkingFixtureSchema} from './world63-registered-parking-isolated.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay,createPrivateParkingProjector} from '../../site/city2d-depot-bays.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const origin='https://example.invalid',when=1810000000000;
const titleFor=(city,plate)=>({city,model:0,plate,purchased:when-1000,insuredUntil:when+3600000});
const people={a:{cid:'cid-a',generation:2,caravan:titleFor(0,'杏·00201')},
 b:{cid:'cid-b',generation:1,caravan:titleFor(1,'埠·00301')},
 c:{cid:'cid-c',generation:1,caravan:titleFor(0,'杏·00202')}};
function mockRequest(token,method='GET',body){
 return new Request(origin+'/parking?uid=a&city=0&x=2&y=3',{
  method,headers:token?{Cookie:'pre=none; __Host-xile_session='+token}:{},
  ...(body?{body:JSON.stringify(body)}:{})
 });
}
async function setup(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 for(const path of ['database/schema.sql','database/migrations/youdan-bank.sql','database/migrations/city2d-society.sql'])
  db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
 db.exec(registeredParkingFixtureSchema);
 const run=(sql,...a)=>db.prepare(sql).run(...a);
 const now={protocol:'world63-dual-phase-v1',worldMs:when,motion:1200,real:when,rate:1.5,paused:false,revision:7};
 run("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)",when-10000);
 run('INSERT INTO society_world VALUES(1,1,?)',JSON.stringify({now:when}));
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
 const controller=()=>isolatedRegisteredParking({db,world,clock:()=>({...now}),observe:context=>{observed++;return source?.(context)}});
 const live=controller();
 const write=(who,op,event,payload={})=>live.apply(mockRequest(token[who],'POST',payload),op,event);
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
