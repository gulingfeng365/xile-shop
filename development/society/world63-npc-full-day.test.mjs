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
import {identity,locate,routinePhase} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const epoch='national-initial-world.formal.v1',midnight=57600000,ms=s=>midnight+s*1000;
const p=identity('civic-28'),home='road-966293246:1',office='district-0-5:1',shop='district-0-6:1';
const fixedDoors={[home]:[7894337,8350268],[office]:[7894128,8350760],[shop]:[7894484,8350760]};
async function fixture(t){
 const d=mkdtempSync(join(tmpdir(),'npc-full-day-')),file=join(d,'world.sqlite');
 let env=sandbox(file),worldMs=ms(0),ver=0,state=create(worldMs);
 const clock=()=>({protocol:'world63-dual-phase-v1',paused:false,revision:7,rate:1.5,worldMs,motionMs:Math.floor((worldMs-ms(0))/1.5)});
 const config=()=>Object.assign(env,{WORLD_CLOCK:{fetch:()=>Response.json(clock())},SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
  WORLD63_SCENE_SOURCE_MODE:'formal-evidence-v1',WORLD63_COMMUTER_EVENING:'civic28-daybook-v1',WORLD63_COMMUTER_FULLDAY:'civic28-frontage-day-v1'});
 config();t.after(()=>{env.db.close();rmSync(d,{recursive:true,force:true})});
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,ms(0));
 const save=async()=>env.XILE_DB.batch(writeState(env.XILE_DB,state,++ver));
 const key=()=>({epoch:epoch+':'+ms(0),worldVersion:ver,revision:7,worldMs,motionMs:clock().motionMs,vehicleId:null});
 const restart=async()=>{env.db.close();env=sandbox(file);config();const got=await readState(env.XILE_DB);state=got.state;assert.equal(got.version,ver);assert.equal(state.now,worldMs)};
 const read=async(k=key())=>{const response=await source.fetch(new Request('https://scene.internal/v1/apricot-north/snapshot',
  {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(k)}),env);
  assert.equal(response.status,409,'never full public coverage');return response.json()};
 return {get env(){return env},get state(){return state},key,save,restart,read,async step(sec){
  assert.ok(ms(sec)>=worldMs,'one monotonic clock only');
  worldMs=ms(sec);advance(state,worldMs);
  if(sec===55000){
   // Explicit test-only low-energy condition, not a fabricated plan or position.
   state.npcs[p.index].energy=20;delete state.npcs[p.index].plan;planDay(state,worldMs);
   assert.equal(state.npcs[p.index].plan.visit,'home');
  }
  await save()
 }};
}
const foot=a=>a.pedestrians?.filter(x=>x.id===p.id)??[];
test('one persisted NPC day, including naturally generated restaurant frontage, household, checkout and next morning',async t=>{
 const f=await fixture(t);
 const points=[[25200,home],[28493,'street'],[28495,'street'],[28498,'street'],[28500,office],[30600,office],[45000,office],
  [55000,office],[61000,office],[61045,'street'],[61048,'street'],[61051,shop],[67002,shop],
  [67035,'street'],[67047,'street'],[67050,home],[71500,home],[76000,home],[111600,home],
  [114895,'street'],[117000,office]];
 const reopen=new Set([28495,45000,61048,67002,67047,111600,114895]);
 let previousVersion=0,prev=null,observed=0,changed=0;
 for(const [sec,room] of points){
  await f.step(sec);const k=f.key(),n=f.state.npcs[p.index];
  assert.ok(k.worldVersion>previousVersion);previousVersion=k.worldVersion;
  assert.equal(n.household,11);
  const map=expand(region(simulate(0)),0,()=>{}),firms=view(f.state,'guest').firms;
  map.syncFronts(firms);const expected=locate(map,p,k.worldMs,firms),phase=routinePhase(p,k.worldMs).index;
  assert.equal(expected?.room,room,JSON.stringify([sec,expected?.room,phase]));
  assert.deepEqual(expected.door,fixedDoors[expected.entrance], 'same physical mapped door');
  const actual=await f.read();assert.equal(actual.complete,false);
  assert.ok(Object.values(actual.coverage).every(v=>v===false));
  assert.equal(Object.hasOwn(actual.partitions,'civic28Evening'),false,'same actor must not be emitted twice');
  assert.equal(actual.partitions.civic28Day,phase!==6,JSON.stringify([sec,phase,actual]));
  const bodies=foot(actual);assert.ok(bodies.length<=1);assert.equal(bodies.length,room==='street'?1:0);
  if(room==='street'){
   assert.equal(bodies[0].x,expected.x);assert.equal(bodies[0].y,expected.y);observed++;
   if(prev){const distance=Math.hypot(bodies[0].x-prev.x,bodies[0].y-prev.y);assert.ok(distance>0&&distance<=(sec-prev.sec)*32+.01)}
   prev={...bodies[0],sec};
  }else prev=null;
  if(sec===28495){
   const morning=await createCommuterFootReader(f.env.XILE_DB,2)(k);
   assert.deepEqual(foot(morning),bodies,'same resident, explicit expanded roster');
  }
  if(sec===45000){
   assert.ok(f.state.firms.some(g=>g.city===0&&g.sector===6&&g.founder!=null&&g.sites?.length),'actual model generated a branch before lunch');
   assert.equal(await createCommuterFootReader(f.env.XILE_DB,2)(k),null,'old guard correctly withheld at changed map');
   changed++;
  }
  if(sec===61045)assert.equal(await createCommuterFootReader(f.env.XILE_DB,3)(k),null,'old evening guard withheld at changed frontage');
  if(sec===61051)assert.equal(n.receipt?.sector,6,'actual isolated daybook settled a dinner from its own NPC funds');
  if(reopen.has(sec)){
   const before=JSON.stringify(n);await f.restart();assert.deepEqual(f.key(),k);
   assert.equal(JSON.stringify(f.state.npcs[p.index]),before);
   assert.deepEqual(await f.read(),actual);
  }
 }
 assert.equal(observed,8);assert.equal(changed,1);
 t.diagnostic(JSON.stringify({actor:p.id,household:11,worldVersions:previousVersion,streetSamples:observed,reopens:reopen.size,actualGeneratedFrontage:f.state.firms.filter(g=>g.city===0&&g.sites?.length).map(g=>({sector:g.sector,sites:g.sites})),scope:'offline-partial-only'}));
});
test('closed store, stale/duplicate/malformed frontage and concurrent same-head retraction fail closed',async t=>{
 const f=await fixture(t);for(const sec of [25200,28493,28495,28498,28500,30600,45000,55000,61000,61045])await f.step(sec);
 assert.equal((await f.read()).partitions.civic28Day,true);
 const k=f.key(),reader=createCommuterFootReader(f.env.XILE_DB,4);
 assert.equal(await reader({...k,worldMs:k.worldMs+1001}),null);
 assert.equal((await f.read({...k,revision:6})).partitions,undefined);
 f.state.firms[6].open=false;await f.save();
 assert.equal((await f.read()).partitions.civic28Day,false);
 f.state.firms[6].open=true;await f.save();
 const id=f.state.firms.findIndex(g=>g.city===0&&g.sector===6&&g.founder!=null&&g.sites?.length);
 assert.ok(id>=0);const sites=f.state.firms[id].sites;
 for(const value of [[sites[0],sites[0]],JSON.stringify(sites),[648]]){
  f.state.firms[id].sites=value;await f.save();const a=await f.read();
  assert.equal(a.partitions.civic28Day,false);assert.deepEqual(foot(a),[]);
 }
 f.state.firms[id].sites=sites;await f.save();
 const db=f.env.XILE_DB;let reads=0;
 const racing={prepare(q){const stmt=db.prepare(q);return {bind(...values){return {all:async()=>{
  if(++reads===2)f.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.sites',json('[0,1]')) WHERE kind='firms' AND entity_id=?").run(String(id));
  return stmt.bind(...values).all()
 }}}}}};
 assert.equal(await createCommuterFootReader(racing,4)(f.key()),null);assert.equal(reads,2);
 delete f.env.WORLD63_COMMUTER_FULLDAY;assert.equal((await f.read()).partitions.civic28Day,undefined,'default unchanged');
});
