import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {createOwnerEquipmentLease} from '../../site/city2d-owner-equipment-refresh.js';

test('registered legacy player can re-equip after fresh private GET, missing login or pending new player cannot inherit',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),clock={worldMs:1802480205842,paused:true,rate:0,revision:1};
 const old=await guest(env.db),newAccount=await guest(env.db);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:old.id});
 const actor=newBlankPlayer();delete actor.generation;
 env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(old.id,JSON.stringify(actor));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:clock.worldMs,revision:1})).ok,true);
 const worker=world63OwnerEntry([]);
 async function snapshot(token){
  const h={'X-Xile-Map-Mode':'national-63'};
  if(token)h.Cookie='__Host-xile_session='+token;
  const out=await worker.fetch(new Request('https://example.invalid/api/world/world63/society',{headers:h}),env);
  return {status:out.status,body:await out.json()};
 }
 const data=new Map(),storage=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const create=()=>createOwnerEquipmentLease({now:()=>100,hidden:()=>false,storage});
 try{
  Object.assign(clock,{paused:false,rate:50,revision:2});
  const oldSigned=await snapshot(old.token);
  assert.equal(oldSigned.status,200);
  assert.deepEqual(oldSigned.body.ownerEquipment,['super-walk']);
  assert.equal(oldSigned.body.me.generation,undefined);
  let page=create();assert.ok(page.observe(oldSigned.body,page.epoch()));assert.ok(page.set(true));
  page=create();assert.equal(page.equipped(),false);
  const verified=await snapshot(old.token);
  assert.ok(page.observe(verified.body,page.epoch()));assert.equal(page.equipped(),true);
  const outsider=await snapshot(newAccount.token);
  assert.equal(outsider.body.admission,'new-player');assert.notEqual(outsider.body.visualReturnScope,verified.body.visualReturnScope);
  const issued=page.epoch();page.observe(outsider.body,issued);assert.equal(page.observe(verified.body,issued),false);
  assert.equal(page.equipped(),false);assert.equal(data.size,0);
  page.observe(verified.body,page.epoch());page.set(true);page=create();
  const signedOut=await snapshot();assert.equal(signedOut.status,401);page.revoke();
  page.observe((await snapshot(old.token)).body,page.epoch());assert.equal(page.equipped(),false);
  page.set(true);Object.assign(clock,{paused:true,rate:0,revision:3});
  const paused=await snapshot(old.token);assert.equal(paused.body.paused,true);
  assert.equal(page.observe(paused.body,page.epoch()),false);assert.equal(page.equipped(),false);assert.equal(data.size,0);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 }finally{env.db.close()}
});
