import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox} from './preview.mjs';
import {create,advance,view} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {planDay} from './daybook.mjs';
import source from './world63-private-scene-source.mjs';
import {createCommuterFootReader} from './world63-commuter-feet.mjs';
import {identity,locate} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
const epoch='national-initial-world.formal.v1',midnight=57600000,ms=s=>midnight+s*1000;
const actor=identity('civic-28');
async function fixture(t){
 const d=mkdtempSync(join(tmpdir(),'commute-ledger-')),file=join(d,'world.sqlite');
 let env=sandbox(file),worldMs=ms(61000),ver=0,s=create(ms(55000));
 const clock=()=>({protocol:'world63-dual-phase-v1',paused:false,revision:7,rate:1.5,
  worldMs,motionMs:2000+Math.floor((worldMs-ms(61000))/1.5)});
 const config=()=>Object.assign(env,{WORLD_CLOCK:{fetch:()=>Response.json(clock())},SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
  WORLD63_SCENE_SOURCE_MODE:'formal-evidence-v1',WORLD63_COMMUTER_EVENING:'civic28-daybook-v1'});
 config();t.after(()=>{env.db.close();rmSync(d,{recursive:true,force:true})});
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,ms(55000));
 advance(s,worldMs);assert.equal(s.npcs[28].household,11);
 // Genuine daybook decision from low energy; no coordinate, home, plan or positive footprint supplied to source.
 s.npcs[28].energy=20;delete s.npcs[28].plan;planDay(s,worldMs);assert.equal(s.npcs[28].plan.visit,'home');
 const save=()=>env.XILE_DB.batch(writeState(env.XILE_DB,s,++ver));
 await save();
 const key=()=>({epoch:epoch+':'+ms(55000),worldVersion:ver,revision:7,worldMs,motionMs:clock().motionMs,vehicleId:null});
 const restart=async()=>{env.db.close();env=sandbox(file);config();const got=await readState(env.XILE_DB);s=got.state;assert.equal(got.version,ver)};
 const call=async(k=key())=>{const response=await source.fetch(new Request('https://scene.internal/v1/apricot-north/snapshot',
  {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(k)}),env);
  assert.equal(response.status,409,'partial, never complete');return response.json()};
 return {get env(){return env},get state(){return s},key,call,restart,save,async step(sec){
  worldMs=ms(sec);advance(s,worldMs);await save();
 }};
}
test('persisted daybook sends the same employee from work to dinner and back to their actual mapped residence; disk restart restores same state and street footprint',async t=>{
 const f=await fixture(t),map=expand(region(simulate(0)),0,()=>{}),coldHome=locate(map,actor,ms(25200),view(f.state,'guest').firms).room;
 assert.equal(coldHome,'road-966293246:1');assert.equal(map.venues.get(coldHome.split(':')[0]).use,'residential');
 let prev=null;
 for(const [sec,room] of [[61000,'district-0-5:1'],[61045,'street'],[61048,'street'],[61051,'district-0-6:1'],
   [67002,'district-0-6:1'],[67035,'street'],[67047,'street'],[67050,coldHome]]){
  await f.step(sec);
  const expected=locate(map,actor,ms(sec),view(f.state,'guest').firms),actual=await f.call();
  assert.equal(expected.room,room);assert.equal(actual.partitions?.civic28Evening,true,JSON.stringify([sec,actual]));
  assert.equal(actual.complete,false);assert.ok(Object.values(actual.coverage).every(v=>v===false));
  const feet=actual.pedestrians.filter(v=>v.id===actor.id);
  if(room==='street'){
   assert.equal(feet.length,1);assert.equal(feet[0].x,expected.x);assert.equal(feet[0].y,expected.y);
   if(prev){const d=Math.hypot(feet[0].x-prev.x,feet[0].y-prev.y);
    assert.ok(d>0&&d<=(sec-prev.s)*32+.01,'walk continues at the route pace, no teleports')}
   prev={...feet[0],s:sec};
   const before=f.key();await f.restart();assert.deepEqual(f.key(),before);assert.deepEqual(await f.call(),actual);
  }else{prev=null;assert.deepEqual(feet,[])}
 }
});
test('persisted plan, household/employer state, same clock and freshness are required; missing evidence never means a clear street',async t=>{
 const f=await fixture(t);await f.step(67035);
 const k=f.key(),base=await f.call();assert.equal(base.partitions.civic28Evening,true);
 for(const bad of [{revision:6},{worldMs:k.worldMs+1},{motionMs:k.motionMs+1},{epoch:'wrong'},{worldVersion:k.worldVersion+1}])
  assert.equal((await f.call({...k,...bad})).partitions,undefined);
 assert.equal(await createCommuterFootReader(f.env.XILE_DB,3)({...k,worldMs:k.worldMs+1001}),null);
 for(const choice of ['clinic','visit',null]){
  f.state.npcs[28].plan=choice?{visit:choice}:undefined;await f.save();const actual=await f.call();
  assert.equal(actual.partitions.civic28Evening,false);assert.deepEqual(actual.pedestrians.filter(x=>x.id===actor.id),[]);
 }
 let n=f.state.npcs[28];n.energy=20;delete n.plan;planDay(f.state,k.worldMs);await f.save();
 n.household=12;await f.save();assert.equal((await f.call()).partitions.civic28Evening,false);n.household=11;
 f.state.firms[6].open=false;await f.save();assert.equal((await f.call()).partitions.civic28Evening,false);
 f.state.firms[6].open=true;f.state.routines={[actor.id]:{until:k.worldMs+10}};await f.save();
 assert.equal((await f.call()).partitions.civic28Evening,false);
 delete f.env.WORLD63_COMMUTER_EVENING;assert.equal((await f.call()).partitions.civic28Evening,undefined);
});

test('same-version retraction between the two SQL reads discards an in-flight pedestrian sample',async t=>{
 const f=await fixture(t);await f.step(67035);let reads=0;
 const db={prepare(q){const stmt=f.env.XILE_DB.prepare(q);return {bind(...v){return {all:async()=>{
  if(++reads===2)f.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.plan.visit','clinic') WHERE kind='npcs' AND entity_id='28'").run();
  return stmt.bind(...v).all()
 }}}}}};
 assert.equal(await createCommuterFootReader(db,3)(f.key()),null);assert.equal(reads,2)
});

test('the second census keeps the original frame and area even when the caller moves on',async t=>{
 const f=await fixture(t);await f.step(67035);
 const input=f.key(),expected={...input},area={left:0,top:0,right:1,bottom:1};
 const read=createCommuterFootReader(f.env.XILE_DB,3);
 const pending=read(input,area);
 input.worldVersion++;input.worldMs+=1000;
 area.right=area.bottom=9000000;
 const answer=await pending;
 assert.ok(answer);
 for(const field of Object.keys(expected))assert.equal(answer[field],expected[field]);
 assert.deepEqual(answer.pedestrians,[]);
 assert.equal((await read(expected)).pedestrians.length,1);
});

test('the last clock read can revoke the same-version plan without asserting an empty street',async t=>{
 const f=await fixture(t);await f.step(67035);
 const original=f.env.WORLD_CLOCK.fetch;
 assert.equal((await f.call()).partitions.civic28Evening,true);
 let reads=0;
 f.env.WORLD_CLOCK.fetch=()=>{
  if(++reads===2)f.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.plan.visit','clinic') WHERE kind='npcs' AND entity_id='28'").run();
  return original();
 };
 const answer=await f.call();
 assert.equal(reads,2);
 assert.equal(answer.partitions.civic28Evening,false);
 assert.equal(answer.complete,false);
 assert.equal(answer.pedestrians.some(q=>q.id===actor.id),false);
});

test('two acceptable clock samples cannot move backwards or change rate',async t=>{
 const f=await fixture(t);await f.step(67035);
 const original=f.env.WORLD_CLOCK.fetch;
 for(const change of ['backwards','rate']){
  let reads=0;
  f.env.WORLD_CLOCK.fetch=async()=>{
   const clock=await (await original()).json();
   if(++reads===1&&change==='backwards'){clock.motionMs+=2;clock.worldMs+=3}
   if(reads===2&&change==='rate')clock.rate=50;
   return Response.json(clock);
  };
  assert.equal((await f.call()).partitions,undefined);
  assert.equal(reads,2);
 }
});
