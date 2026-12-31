import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {hash} from './worker.mjs';
import {create,advance} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {ordinaryHall,readHall,stationSession,ordinaryHallReturn,writeHallPresence} from './world63-hall-return.mjs';
import {readFileSync} from 'node:fs';
import {blocker} from '../../site/city2d-geometry.js';
import {inCustody} from '../../site/city2d-law.js';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {width,height,originY} from '../../site/city2d-region.js';
import {blockCoords,coreX,coreY} from '../../site/city2d-grid.js';
import {blockKey,national} from '../../site/city2d-grid.js';
import {terminals} from '../../site/city2d-hubs.js';
import {shiftMs} from '../../site/city2d-jobs.js';

// The legacy fixture discards RETURNING rows. Keep its transaction and
// capture the D1 result shape required by the existing vehicle fence.
function hallFixture(){
 const env=sandbox(),db=env.XILE_DB,run=db.batch.bind(db);
 db.batch=statements=>{
  const results=[];
  run(statements.map(stmt=>({run(){results.push(stmt.all())}})));
  return results;
 };
 return env;
}
const room='metro-241469164:1',gate={room,x:420,y:220},cabin={...gate,room:'metro-ride-123:1'};
test('national station 1F only, with integer feet away from walls and fixtures',()=>{
 if(!national){assert.equal(ordinaryHall(gate),null);return}
 const west=terminals.find(t=>t.name==='喜乐西站');
 assert.equal(room,'metro-'+blockKey(west.i,west.j)+':1');
 assert.deepEqual(ordinaryHall(gate),gate);
 for(const patch of [cabin,{room:'street'},{room:'metro-1:1'},{room:'metro-0241469164:1'},
  {room:'metro-241469164:2'},{room:'metro-999999999:1'},{room:'metro-241469164:1\n'},
  {vehicle:true},{vehicle:1},{x:420.25},{x:0},{x:NaN},{y:'220'},{x:600,y:230}]){
  assert.equal(ordinaryHall({...gate,...patch}),null);
 }
});

for(const first of [false,true])test('private signed station hint across pagehide, initial character '+first,{skip:!national},async t=>{
 const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');
 const env=hallFixture(),{db,XILE_DB}=env;
 t.after(()=>db.close());
 const person=await guest(db,100),other=await guest(db,25),again=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(again),person.id);
 const s=create(0);advance(s,shiftMs);
 const me=first?newBlankPlayer():{...newBlankPlayer(),cid:'hall-actor',generation:1};
 s.people[person.id]=me;s.people[other.id]={...newBlankPlayer(),cid:'neighbour',generation:1};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),...writeState(XILE_DB,s,1)]);
 const clock={worldMs:s.now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:1000};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const app=world63OwnerEntry({}),origin='https://hall.invalid',url=origin+'/api/world/world63/society';
 const request=(token,body)=>app.fetch(new Request(url+(body?'/presence':''),{
  headers:{origin,'content-type':'application/json','x-xile-map-mode':'national-63',
   ...(token?{cookie:'__Host-xile_session='+token}:{})},
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
 const query=async(token=person.token,body)=>{
  const response=await request(token,body);assert.equal(response.status,200);
  return response.json()
 };
 const snap=()=>['society_entities','society_world','society_receipts','bank_accounts'].map(table=>
  db.prepare('SELECT * FROM '+table).all());
 assert.equal((await request(null)).status,401);
 const before=await query(),scope=before.visualReturnScope;
 assert.match(scope,/^[0-9a-f]{64}$/);assert.equal(before.ordinaryIndoorReturn,undefined);
 const previous=snap();
 // An existing rollout or an injected string property cannot enable it.
 env.ordinaryHallReturn=true;
 await query(person.token,gate);
 assert.equal((await query()).ordinaryIndoorReturn,undefined);
 assert.equal(JSON.parse(db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(person.id).detail)._ordinaryHall,undefined);
 env[ordinaryHallReturn]=true;
 await query(person.token,{...gate,_ordinaryHall:{stamp:0,tag:'forged'}});
 const active=await query();
 assert.deepEqual(active.ordinaryIndoorReturn,gate);
 assert.equal(active.me.railJourney,undefined);assert.equal(active.me.metro2Journey,undefined);
 assert.equal(active.account.deposit,100);assert.deepEqual(active.me.tickets,before.me.tickets);
 assert.equal((await query(other.token)).ordinaryIndoorReturn,undefined);
 assert.equal((await query(again)).ordinaryIndoorReturn,undefined);
 const own=db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(person.id);
 const {stamp,tag}=JSON.parse(own.detail)._ordinaryHall;
 assert.ok(Number.isSafeInteger(stamp));assert.match(tag,/^[a-f0-9]{64}$/);
 for(const value of [person.token,await hash(person.token),scope])assert.ok(!own.detail.includes(value));
 const peer=await query(other.token,gate);
 assert.equal(peer.nearby.length,1);
 for(const value of [tag,'_ordinaryHall',scope]){
  assert.ok(!JSON.stringify(peer).includes(value));assert.ok(!JSON.stringify(active.ordinaryIndoorReturn).includes(value))
 }
 await query(person.token,{leave:true});
 assert.equal(db.prepare('SELECT seen FROM society_presence WHERE actor=?').get(person.id).seen,0);
 assert.deepEqual((await query()).ordinaryIndoorReturn,gate);
 const bind=stationSession(person.token,hash);
 for(const otherScope of [
  await world63VisualReturnScope(XILE_DB,person.id,{...me,generation:2}),
  await world63VisualReturnScope(XILE_DB,person.id,me,{request_id:'national-initial-world.formal.v2',world_ms:5})
 ]){
  assert.notEqual(otherScope,scope);
  assert.equal(await readHall(XILE_DB,person.id,me,otherScope,bind,1,stamp),null);
 }
 assert.equal(await readHall(XILE_DB,person.id,me,scope,bind,2,stamp),null);
 assert.deepEqual(await readHall(XILE_DB,person.id,me,scope,bind,1,stamp+30000),gate);
 for(const now of [stamp-1,stamp+30001])assert.equal(await readHall(XILE_DB,person.id,me,scope,bind,1,now),null);
 assert.equal(await readHall(XILE_DB,person.id,me,'a'.repeat(64),bind,1,stamp),null);
 for(const patch of [{cid:'changed'},{highwayJourney:{}},{busRide:{}},{flight:{}},{coastRide:{}},{serverDrive:{}},{railJourney:{}},{metro2Journey:{}},{ride:{}},{tram:{}},{deceased:true},{incident:{}},
  {suspended:true},{armory:{case:{stage:'custody'}}},{caravan:{vehicleParking:{status:'driving'}}}]){
  assert.equal(await readHall(XILE_DB,person.id,{...me,...patch},scope,bind,1,stamp),null)
 }
 db.prepare('UPDATE society_presence SET x=440 WHERE actor=?').run(person.id);
 assert.equal((await query()).ordinaryIndoorReturn,undefined);
 for(const point of [cabin,{...gate,y:0},{room:'street',x:7893290,y:8346600}]){
  await query(person.token,point);assert.equal((await query()).ordinaryIndoorReturn,undefined)
 }
 assert.deepEqual(snap(),previous);
});

test('the client rejects a cabin, a mismatched identity and an active journey even on a cold map',{skip:!national},()=>{
 const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf('function ordinaryHallHint('),end=source.indexOf('function resumeStreetView()',start);
 assert.ok(start>=0&&end>start);
 const scope='3'.repeat(64),packet={me:{generation:1},visualReturnScope:scope,
  paused:false,preview:false,readOnly:true,ordinaryIndoorReturn:gate};
 let rejected=false;
 const env={world63OwnerPlay:true,blocker,world:{},society:{sessionRejected:()=>rejected},
  originY,width,height,coreX,coreY,blockCoords,inCustody};
 const hint=new Function(...Object.keys(env),source.slice(start,end)+';return ordinaryHallHint')(...Object.values(env));
 const hall=hint(packet,scope);
 assert.deepEqual([hall.scene,hall.locationId,hall.floor,hall.x,hall.y],['indoor','metro-241469164',1,420,220]);
 for(const change of [{visualReturnScope:'b'.repeat(64)},{readOnly:false},{preview:true},{paused:true},
   {ordinaryIndoorReturn:null},{ordinaryIndoorReturn:cabin},{ordinaryIndoorReturn:{...gate,x:10}},
   {ordinaryIndoorReturn:{...gate,y:220.5}},{ordinaryIndoorReturn:{...gate,room:'metro-1:1'}},
   {me:{highwayJourney:{}}},{me:{busRide:{}}},{me:{flight:{}}},{me:{coastRide:{}}},{me:{serverDrive:{}}},{me:{railJourney:{}}},{me:{metro2Journey:{}}},{me:{ride:{}}},{me:{incident:{}}},
   {me:{armory:{case:{stage:'sentence'}}}}]){
  assert.equal(hint({...packet,...change},scope),null)
 }
 rejected=true;assert.equal(hint(packet,scope),null);
});

test('same role and motion are required even for a newer station heartbeat',{skip:!national},async t=>{
 const {db,XILE_DB}=hallFixture();t.after(()=>db.close());
 const {id}=await guest(db);
 const actor={cid:'before',generation:2};
 db.prepare("INSERT INTO society_entities VALUES('people',?,1,?)").run(id,JSON.stringify(actor));
 db.prepare("INSERT INTO society_presence VALUES(?,?,'street',20,30,0,110)").run(id,crypto.randomUUID());
 db.prepare("INSERT INTO society_outfits VALUES(?,?)").run(id,'{}');
 const late=(stamp,prior={})=>writeHallPresence(XILE_DB,id,gate,stamp,{...actor,seen:110,...prior},{_ordinaryHall:{stamp}});
 for(const stamp of [109,110])assert.equal(await late(stamp),null);
 for(const prior of [{seen:100},{generation:1},{cid:'old'},{caravan:'{}'},{drive:'{}'},
   {nativePositionDrive:'{}'},{nativePositionArrival:'{}'},{registeredMotion:'{}'}])
  assert.equal(await late(112,prior),null);
 db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').run(id);
 assert.equal(await late(111),null);
 assert.equal(db.prepare('SELECT room FROM society_presence WHERE actor=?').get(id).room,'street');
 assert.equal(db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(id).detail,'{}');
 assert.ok(await late(113,{seen:0}));
 assert.equal(db.prepare('SELECT room FROM society_presence WHERE actor=?').get(id).room,gate.room);
 assert.equal(JSON.parse(db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(id).detail)._ordinaryHall.stamp,113);
});
