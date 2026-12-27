import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {national,blockKey} from '../../site/city2d-grid.js';
import {terminals} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {transitCabinLocation} from '../../site/city2d-rail-resume.js';
import {isCabinRoom,ordinaryStationHall,validateOrdinaryIndoorSpot} from '../../site/city2d-indoor-return.js';
import {readWorld63OrdinaryIndoorReturn} from './world63-indoor-return.mjs';

const west=()=>terminals.find(t=>t.name==='喜乐西站');
const westRoom=()=>'metro-'+blockKey(west().i,west().j)+':1';
const cabinRoom=()=>transitCabinLocation('高铁','G102','喜乐西站','松泽湖站')+':1';

test('ordinary hall validation accepts 喜乐西站 1F and rejects cabins or forged rooms',{skip:!national},()=>{
 const room=westRoom();
 assert.equal(ordinaryStationHall(room)?.name,'喜乐西站');
 assert.deepEqual(validateOrdinaryIndoorSpot({room,x:metro2Gate.x,y:metro2Gate.y}),{
  room,x:metro2Gate.x,y:metro2Gate.y,floor:1,name:'喜乐西站',kind:'terminal',
  key:blockKey(west().i,west().j),i:west().i,j:west().j
 });
 assert.equal(validateOrdinaryIndoorSpot({room,x:420,y:470})?.y,470);
 assert.equal(isCabinRoom(cabinRoom()),true);
 assert.equal(validateOrdinaryIndoorSpot({room:cabinRoom(),x:420,y:402}),null);
 assert.equal(validateOrdinaryIndoorSpot({room:'street',x:metro2Gate.x,y:metro2Gate.y}),null);
 assert.equal(validateOrdinaryIndoorSpot({room,x:10,y:10}),null);
 assert.equal(validateOrdinaryIndoorSpot({room,x:420.5,y:220}),null);
 assert.equal(validateOrdinaryIndoorSpot({room:'metro-1:1',x:420,y:220}),null);
 assert.equal(validateOrdinaryIndoorSpot({room,x:420,y:220,vehicle:1}),null);
});

test('authenticated indoor return reads last hall presence and never a carriage',{skip:!national},async()=>{
 const {db,XILE_DB}=sandbox();
 const rider=await guest(db,321),stranger=await guest(db,88);
 const worldMs=1700000000000;
 const state=create(worldMs);
 for(const person of [rider,stranger]){
  act(state,person.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[person.id],{cid:'fixture-'+person.id,generation:2});
 }
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:33000000000,worldMs,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({});
 const origin='https://example.invalid';
 const api=origin+'/api/world/world63/society';
 const req=(token,path=api,body=null)=>app.fetch(new Request(path,{method:body?'POST':'GET',headers:{
  Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',
  ...(token?{Cookie:'__Host-xile_session='+token}:{})
 },...(body?{body:JSON.stringify(body)}:{})}),env);
 const get=async token=>{
  const response=await req(token);
  assert.equal(response.status,200);
  return response.json();
 };
 const before=await get(rider.token);
 const deposit=before.account.deposit,tickets=JSON.stringify(before.me.tickets??null);
 assert.equal(before.ordinaryIndoorReturn,undefined);
 assert.equal((await req(null)).status,401);

 const room=westRoom();
 const posted=await req(rider.token,api+'/presence',{room,x:metro2Gate.x,y:metro2Gate.y});
 assert.equal(posted.status,200);
 const hall=await get(rider.token);
 assert.deepEqual(hall.ordinaryIndoorReturn,{
  room,x:metro2Gate.x,y:metro2Gate.y,floor:1,name:'喜乐西站',kind:'terminal',
  key:blockKey(west().i,west().j),i:west().i,j:west().j
 });
 assert.equal(hall.account.deposit,deposit);
 assert.equal(JSON.stringify(hall.me.tickets??null),tickets);
 assert.equal(hall.me.railJourney,undefined);
 assert.equal((await get(stranger.token)).ordinaryIndoorReturn,undefined);

 const left=await req(rider.token,api+'/presence',{leave:true});
 assert.equal(left.status,200);
 assert.equal(db.prepare('SELECT seen FROM society_presence WHERE actor=?').get(rider.id).seen,0);
 assert.equal((await get(rider.token)).ordinaryIndoorReturn.room,room);

 db.prepare('UPDATE society_presence SET room=?,x=?,y=?,vehicle=0,seen=? WHERE actor=?')
  .run(cabinRoom(),420,402,Date.now(),rider.id);
 assert.equal(await readWorld63OrdinaryIndoorReturn(XILE_DB,rider.id),null);
 const forged=await get(rider.token);
 assert.equal(forged.ordinaryIndoorReturn,undefined);
 assert.equal(forged.me.railJourney,undefined);
 assert.equal(forged.account.deposit,deposit);

 const cabinPost=await req(rider.token,api+'/presence',{room:cabinRoom(),x:420,y:402});
 assert.equal(cabinPost.status,200);
 const afterCabin=await get(rider.token);
 assert.equal(afterCabin.ordinaryIndoorReturn,undefined);
 assert.equal(afterCabin.me.railJourney,undefined);
 assert.equal(afterCabin.account.deposit,deposit);

 const street=await req(rider.token,api+'/presence',{room:'street',x:Math.round(west().i*840+420),y:Math.round(west().j*720+300)});
 assert.equal(street.status,200);
 assert.equal((await get(rider.token)).ordinaryIndoorReturn,undefined);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit,deposit);
});

test('map restore uses the authenticated hall projection and refuses cabin rooms',async()=>{
 const source=await readFile(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const restore=source.slice(source.indexOf('function restoreOrdinaryIndoorHall('),source.indexOf('// Public district venues are generated lazily.'));
 assert.match(restore,/validateOrdinaryIndoorSpot\(data\?\.ordinaryIndoorReturn\)/);
 assert.match(restore,/isCabinRoom\(spot\.room\)/);
 assert.match(restore,/data\?\.me\?\.railJourney/);
 assert.doesNotMatch(restore,/localStorage|railLife|compete\(|boardMetro|type:'railLife'/);
 assert.match(source,/if\(!mapEntryPainted&&restoreOrdinaryIndoorHall\(data\)\)return true/);
});
