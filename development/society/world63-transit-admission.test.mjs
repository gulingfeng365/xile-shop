import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {departureIssue} from '../../site/city2d-traffic-clock.js';
import {canBoardTransitLeg,stops} from '../../site/city2d-transit.js';

test('official original UID boarding distinguishes login, world, character, pause, clock and platform',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),clock={worldMs:1802480205842,paused:true,rate:0,revision:1};
 const sample=()=>Response.json(clock);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:sample}});
 const app=world63OwnerEntry([]);
 async function issue(actor){
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(actor)headers.Cookie='__Host-xile_session='+actor.token;
  const response=await app.fetch(new Request('https://example.invalid/api/world/world63/society',{headers}),env);
  return departureIssue(response.status,await response.json());
 }
 try{
  const owner=await guest(env.db),uninitialized=await guest(env.db);
  assert.match(await issue(),/登录官网/);
  assert.match(await issue(owner),/世界尚未初始化/);
  env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(owner.id,JSON.stringify(newBlankPlayer()));
  assert.equal((await initializePausedNationalWorld(env,{worldMs:clock.worldMs,revision:1})).ok,true);
  assert.match(await issue(uninitialized),/尚未建档/);
  assert.match(await issue(owner),/世界已暂停/);
  env.WORLD_CLOCK.fetch=()=>{throw Error('isolated test')};
  assert.match(await issue(owner),/时钟异常/);
  env.WORLD_CLOCK.fetch=sample;
  Object.assign(clock,{paused:false,rate:50,revision:2});
  assert.equal(await issue(owner),'');
  const leg={from:'大学路',line:{mode:'公交',name:'接驳车'}};
  assert.equal(canBoardTransitLeg(leg,stops.get('大学路'),()=>false),false);
  assert.equal(canBoardTransitLeg(leg,stops.get('大学路'),(s,m)=>s.name==='大学路'&&m==='公交'),true);
  assert.match(departureIssue(200,{me:{},paused:false,trafficClock:{worldMs:0,paused:true}}),/时钟异常/);
  assert.match(departureIssue(503,{}),/无法核实/);
 }finally{env.db.close()}
});

test('national public entry does not grant a restored bus seat from a saved curb or client trip declaration',async()=>{
 const env=sandbox(),clock={worldMs:1802480205842,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const app=world63OwnerEntry([]);
 try{
  const owner=await guest(env.db);
  env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(owner.id,JSON.stringify(newBlankPlayer()));
  assert.equal((await initializePausedNationalWorld(env,{worldMs:clock.worldMs,revision:1})).ok,true);
  Object.assign(clock,{paused:false,rate:50,revision:2});
  const hdr={'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+owner.token};
  const base='https://example.invalid/api/world/world63/society';
  const snapshot=await app.fetch(new Request(base,{headers:hdr}),env);
  assert.equal(snapshot.status,200);
  assert.equal(snapshot.headers.get('Cache-Control'),'private, no-store');
  const state=await snapshot.json();
  assert.ok(state.me&&state.visualReturnScope);
  assert.equal(state.me.confirmedBusRide,undefined);
  const restore=await app.fetch(new Request(base+'/confirmed-ride',{headers:hdr}),env);
  assert.equal(restore.status,404);
  const after=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit;
  assert.equal(after,2000);
 }finally{env.db.close()}
});
