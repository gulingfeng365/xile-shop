import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {origin} from './world63-family-mobility-gateway-fixture.mjs';
import {runtimeFixture} from './world63-family-mobility-runtime-fixture.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';
import {familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {end,returnSamples} from './world63-family-mobility-driving-fixture.mjs';

async function scene(t,options){
 const s=await runtimeFixture(options);t.after(s.close);
 const site=world63OwnerEntry({}),db=s.env.XILE_DB;
 const build=()=>createFamilyVehicleRuntime({site,bank:s.bank,manifestId:'test',mapLink:true},familyRuntimeAuthority).worker;
 let worker=build();
 const call=(path,body,i=1)=>worker.fetch(new Request(origin+path,{headers:{
   cookie:s.cookies[i],origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'
  },...(body?{method:'POST',body:JSON.stringify(body)}:{})}),s.env);
 const use=(body,i)=>call(familyVehiclePath+'/use',body,i);
 const view=async i=>{
  const response=await use(undefined,i);assert.equal(response.status,200);
  const text=await response.text();
  for(const secret of [s.uid,s.driver,s.token,'plate','vehicleInstanceId','householdId','topologyHash'])assert.equal(text.includes(secret),false);
  return JSON.parse(text);
 };
 const send=(v,op)=>{assert.ok(v.actions[op],op);return use({actionRef:v.actions[op]})};
 const beat=async(position,vehicle=false)=>{
  const r=await call('/api/world/world63/society/presence',{room:'street',vehicle,driving:vehicle,
   ...(vehicle?{style:'compact'}:{}),...position});
  assert.equal(r.status,200,(await r.text()).slice(0,100));
 };
 const {offer}=await s.view('/finance');
 await s.atDealer();
 assert.equal((await s.call('/finance',0,{actionRef:offer.actionRef})).status,200);
 await s.license();await s.approve(await s.plan());
 await s.send(0,'grant');
 await s.atDealer(1);
 const foot=await db.prepare("SELECT x,y FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").bind(s.driver).first();
 return {s,beat,view,use,send,foot,db,reload:()=>{worker=build()}};
}
async function depart(t,options){
 const f=await scene(t,options);
 const {s,beat,view,send,foot,db}=f;
 const offered=await view();
 assert.equal(offered.cabin,undefined);
 assert.equal(offered.drive,null);
 await beat(foot);
 assert.equal((await send(offered,'preparePickup')).status,200);
 const reserved=await view();
 assert.equal(reserved.phase,'reserved');
 assert.equal(reserved.cabin.model,1);
 assert.deepEqual(reserved.cabin.seat,end);
 assert.match(reserved.cabin.journey,/^[a-f0-9]{64}$/);
 assert.equal((await view(0)).cabin,undefined);
 assert.equal((await send(reserved,'depart')).status,409);
 await beat(end,true);
 const when=await db.prepare("SELECT json_extract(detail,'$.drive.at') at FROM society_outfits WHERE actor=?").bind(s.driver).first();
 assert.equal(when.at,s.clock.worldMs);
 assert.ok(when.at>s.q.worldMs);
 assert.equal((await send(reserved,'depart')).status,200);
 f.reload();
 const start=await view();
 assert.equal(start.phase,'driving');
 assert.deepEqual(start.drive,{sequence:0,pose:end});
 assert.deepEqual(start.cabin,{model:1,seat:null,journey:reserved.cabin.journey});
 assert.equal((await view(0)).cabin,undefined);
 const poses=returnSamples();
 await beat(poses[0],true);
 assert.equal((await send(start,'sample')).status,200);
 assert.equal((await send(start,'sample')).status,409);
 f.reload();
 const moved=await view();
 assert.deepEqual(moved.drive,{sequence:1,pose:poses[0]});
 assert.equal(moved.cabin.journey,start.cabin.journey);
 const record=await db.prepare("SELECT json_extract(body,'$.caravan.vehicleParking.at') at FROM society_entities WHERE kind='people' AND entity_id=?").bind(s.uid).first();
 assert.equal(record.at,s.q.worldMs);
 return f;
}
if(national)test('signed original HTTP presence, door, seat, dual clock, one motion receipt and same cabin on restart',async t=>{
 const {view,send,use,beat,s}=await depart(t),current=await view();
 assert.equal((await use({actionRef:current.actions.sample,x:end.x})).status,400);
 // The observed instant must not exceed the controller's actual clock.
 const before=await s.read();
 s.clock.worldMs+=50;
 await beat(returnSamples()[1],true);
 s.clock.worldMs-=50;
 assert.equal((await send(current,'sample')).status,409);
 assert.deepEqual((await view()).drive,current.drive);
 assert.deepEqual(await s.read(),before);
});
if(national&&process.env.MINIFLARE_MODULE)test('original presence and signed cabin handoff run through Workerd D1 with a processed clock lag',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'map'}});
 t.after(()=>mf.dispose());
 await depart(t,{d1:await mf.getD1Database('DB'),initialize:initializeFamilyD1});
});

// Delay a real SQL read in the door check without changing the clock.
function interruptDoor(f,once){
 const {db,s}=f;
 let interrupted=false;
 s.env.XILE_DB=new Proxy(db,{get(target,k){
  const value=target[k];
  if(k!=='prepare')return typeof value==='function'?value.bind(target):value;
  return sql=>{
   const stmt=target.prepare(sql);
   if(interrupted||!sql.includes('SELECT p.room,p.x,p.y,p.vehicle,p.seen,o.detail'))return stmt;
   return {bind(...args){return {async first(){
    const spot=await stmt.bind(...args).first();
    interrupted=true;
    await once();
    return spot;
   }}}};
  };
 }});
 return ()=>{s.env.XILE_DB=db;assert.equal(interrupted,true)};
}
if(national)test('a slow door query verifies an unchanged official head, never an expired first arrival',async t=>{
 const f=await scene(t),v=await f.view();
 const head=()=>f.db.prepare("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_key=?").bind(f.s.driver).first();
 const original=await head();
 await new Promise(r=>setTimeout(r,2100));await f.beat(f.foot);
 assert.equal((await f.send(v,'preparePickup')).status,409);
 assert.deepEqual(await head(),original);
 await f.s.atDealer(1);await f.beat(f.foot);
 const finish=interruptDoor(f,()=>new Promise(r=>setTimeout(r,2100)));
 assert.equal((await f.send(v,'preparePickup')).status,200);
 finish();
 assert.deepEqual({...await head()},{...original,seq:original.seq+2});
 assert.equal((await f.view()).phase,'reserved');
});
if(national)test('a concurrent walk during the last doorway check rolls back consumption of the key',async t=>{
 const f=await scene(t),v=await f.view();
 await f.beat(f.foot);
 const finish=interruptDoor(f,()=>f.beat({...f.foot,x:f.foot.x+25}));
 assert.equal((await f.send(v,'preparePickup')).status,409);
 finish();
 assert.equal((await f.view()).phase,'offered');
 assert.equal((await f.db.prepare('SELECT COUNT(*) n FROM world63_family_vehicle_live_v1').first()).n,0);
});
