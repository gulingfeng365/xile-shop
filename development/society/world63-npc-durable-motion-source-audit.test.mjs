// CITY_NATIONAL=1 node --test development/society/world63-npc-durable-motion-source-audit.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {create,view} from './model.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,routinePhase,second} from '../../site/city2d-routine.js';

test('the persisted civic roster can resolve an existing profile, but scene projection never stores its last position',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox();
 try{
  const index=269,s=create(0),actor=identity('civic-'+index),m=expand(region(simulate(0)),0,()=>{});
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const saved=await readState(env.XILE_DB);
  const row=()=>env.db.prepare("SELECT revision,body FROM society_entities WHERE kind='npcs' AND entity_id=?").get(String(index));
  const current=row(),firm=()=>view(saved.state,'audit').firms[actor.firm],roster=firm().crew[actor.slot];
  assert.equal(roster.id,actor.id);assert.equal(roster.name,'梁书林');
  assert.deepEqual(JSON.parse(current.body),saved.state.npcs[index]);
  const before=JSON.stringify(saved.state.npcs[index]),clock=routinePhase(actor,0).time;
  for(const p of [35,50]){
   const located=locate(m,actor,Math.round((p-clock+1728)*second),view(saved.state,'audit').firms,{},true);
   assert.equal(located.room,'street');assert.equal(located.speech.actuallyWalking,true);
  }
  assert.equal(JSON.stringify(saved.state.npcs[index]),before);
  assert.deepEqual(row(),current);
  assert.equal((await readState(env.XILE_DB)).version,1);
  for(const k of ['x','y','room','pose','cid','route','journey','checkpoint','lastPosition','movement'])assert.equal(Object.hasOwn(JSON.parse(current.body),k),false,k);
  assert.equal(env.db.prepare('SELECT count(*) AS n FROM society_presence').get().n,0);
 }finally{env.db.close()}
});
