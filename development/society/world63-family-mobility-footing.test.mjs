import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national} from '../../site/city2d-grid.js';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {origin} from './world63-family-mobility-gateway-fixture.mjs';
import {runtimeFixture} from './world63-family-mobility-runtime-fixture.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';
import {familyVehiclePath} from './world63-family-mobility-gateway.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));

async function scenario(t,options){
 const s=await runtimeFixture(options);t.after(s.close);
 const db=s.env.XILE_DB;
 const site=world63OwnerEntry({});
 const build=()=>createFamilyVehicleRuntime({site,bank:s.bank,manifestId:'test',mapLink:true},familyRuntimeAuthority).worker;
 let worker=build();
 const call=(path,i,body)=>worker.fetch(new Request(origin+path,{headers:{
   cookie:s.cookies[i],origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'
  },...(body?{method:'POST',body:JSON.stringify(body)}:{})}),s.env);
 const command=(i,ref,scope=i?'use':'finance')=>call(familyVehiclePath+'/'+scope,i,ref?{actionRef:ref}:undefined);
 const view=async i=>{
  const r=await command(i);assert.equal(r.status,200);return r.json();
 };
 const head=i=>db.prepare("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?")
  .bind(s.ids[i]).first();
 async function beat(i,other={}){
  const {x,y}=await head(i);
  const r=await call('/api/world/world63/society/presence',i,{room:'street',x,y,vehicle:false,...other});
  assert.equal(r.status,200);
 }
 return {s,command,view,head,beat,db,restart:()=>{worker=build()}};
}

async function complete(t,options){
 const {s,command,view,head,beat,restart}=await scenario(t,options);
 // Keep sending the actual map's authenticated stationary heartbeat at
 // its normal walking cadence while D1 checks the purchase. No motion
 // head changes and no renewal of spending approval in this loop.
 async function standing(i,ref){
  await beat(i);
  let pending=null,problem;
  const timer=setInterval(()=>{
   if(!pending)pending=beat(i).catch(error=>{problem=error}).finally(()=>{pending=null});
  },1200);
  try{return await command(i,ref)}finally{
   clearInterval(timer);await pending;
   if(problem)throw problem;
  }
 }
 const initial=await s.read();
 assert.equal((await view(0)).offer.footing,null);
 await s.atDealer(0);
 const {offer}=await view(0);
 assert.match(offer.footing,/^[a-f0-9]{64}$/);
 assert.notEqual(offer.actionRef,offer.footing);
 const original=await head(0);
 await delay(2100);
 await beat(0);
 assert.equal((await command(0,offer.actionRef)).status,409);
 assert.deepEqual(await s.read(),initial);
 const held=await standing(0,offer.footing);
 assert.equal(held.status,200);
 assert.deepEqual(await held.json(),{ok:true,stationary:true});
 assert.deepEqual(await s.read(),initial);
 assert.deepEqual({...await head(0)},{...original,seq:original.seq+1});
 restart();
 const buy=await standing(0,offer.actionRef);
 assert.equal(buy.status,200);
 const purchased=await s.read();
 assert.equal(purchased.loans,1);assert.ok(purchased.car);
 assert.equal((await command(0,offer.footing)).status,409);
 assert.ok((await (await command(0,offer.actionRef)).json()).replayed);
 assert.deepEqual(await s.read(),purchased);
 await s.license();await s.approve(await s.plan());await s.send(0,'grant');
 await s.atDealer(1);
 const approval=await view(1);
 assert.match(approval.footing,/^[a-f0-9]{64}$/);
 assert.ok(approval.actions.preparePickup);
 await delay(2100);
 await beat(1);
 assert.equal((await command(1,approval.actions.preparePickup)).status,409);
 const stationary=await standing(1,approval.footing);
 assert.equal(stationary.status,200);
 assert.deepEqual(await stationary.json(),{ok:true,stationary:true});
 await beat(1);
 assert.equal((await command(1,approval.actions.preparePickup)).status,200);
 assert.equal((await view(1)).phase,'reserved');
 const {bill}=await view(0);
 assert.equal(bill.footing,undefined);
 assert.equal((await command(0,bill.options[0].actionRef)).status,200);
 assert.equal((await s.read()).payments,1);
}

if(national)test('old display, explicit same-spot hold, one signed loan order and one later shared pickup',t=>complete(t));
if(national)test('wrong location, account, stale heartbeat and replay never move a pedestrian or spend cash',async t=>{
 const {s,command,view,head,beat}=await scenario(t);
 const initial=await s.read();
 await s.atDealer();
 const {offer}=await view(0),before=await head(0);
 assert.equal((await command(1,offer.footing,'finance')).status,409);
 await beat(0,{x:before.x+1});
 assert.equal((await command(0,offer.footing)).status,409);
 assert.equal((await command(0,offer.actionRef)).status,409);
 await beat(0);await delay(2100);
 assert.equal((await command(0,offer.footing)).status,409);
 assert.deepEqual(await head(0),before);
 await beat(0);
 assert.equal((await command(0,offer.footing)).status,200);
 const once=await head(0);
 assert.equal((await command(0,offer.footing)).status,409);
 assert.deepEqual(await head(0),once);
 assert.deepEqual(await s.read(),initial);
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 confirms actual stationary footsteps and keeps repayment independent of the map',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'footing'}});
 t.after(()=>mf.dispose());
 await complete(t,{d1:await mf.getD1Database('DB'),initialize:initializeFamilyD1});
});

if(national)test('a last-moment street change rolls back the actual loan and title, retry still posts once',async t=>{
 const {s,command,view,beat,db}=await scenario(t);
 const before=await s.read();
 await s.atDealer();
 const {offer}=await view(0);
 await beat(0);
 let moved=false;
 s.env.XILE_DB=new Proxy(db,{get(target,k){
  if(k==='batch')return async statements=>{
   if(!moved&&statements.length>4){
    moved=true;
    await db.prepare("UPDATE society_presence SET x=x+30 WHERE actor=?").bind(s.uid).run();
   }
   return db.batch(statements);
  };
  const v=target[k];return typeof v==='function'?v.bind(target):v;
 }});
 try{
  assert.equal((await command(0,offer.actionRef)).status,409);
  assert.equal(moved,true);
 }finally{s.env.XILE_DB=db}
 assert.deepEqual(await s.read(),before);
 await s.atDealer();await beat(0);
 const both=await Promise.all([command(0,offer.actionRef),command(0,offer.actionRef)]);
 const replies=await Promise.all(both.map(r=>r.json()));
 assert.equal(replies.filter(r=>r.ok&&r.replayed===false).length,1);
 assert.equal(replies.filter(r=>r.ok&&r.replayed===true).length,1);
 const after=await s.read();
 assert.deepEqual([after.stock,after.loans,after.liens,after.deposit],[1,1,1,5000]);
});
