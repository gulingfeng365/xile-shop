import test from 'node:test';
import assert from 'node:assert/strict';
import {createDriverImpact} from './driver-impact.mjs';
import {initializeAssetWear} from './asset-wear.mjs';
import {actorVitals} from './vitals.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';

test('private drive input sweeps a real game fixture and atomically stops at the obstacle',async()=>{
 const env=sandbox(),now=1802479753842;
 const clock={worldMs:now,paused:false,rate:50,revision:3};
 env.WORLD_CLOCK={fetch:()=>Response.json(clock)};
 try{
  const {id}=await guest(env.db),cid='c:driver',vehicleKey='fleet:71';
  const serverDrive={cid,vehicleKey,revision:3,seq:5,zone:'lane:001',worldMs:now-1000,
   x:100,y:105,heading:0,speed:30};
  const actor={cid,fitness:50,health:100,caravan:initializeAssetWear({condition:90},'vehicle',vehicleKey),serverDrive};
  const initial={now,people:{[id]:actor},npcs:[],firms:[],cases:[],projects:[]};
  await env.XILE_DB.batch(writeState(env.XILE_DB,initial,1));
  const wall={key:'fixture.zone',x:0,y:0,boxes:[[114,100,4,20]]};
  const world={top:0,w:500,h:500,at:()=>wall};
  const intent={id:'runtime:frame6',actor:id,input:'accelerate',revision:3,seq:6,worldVersion:1};
  const queue=new Map([[intent.id,intent]]);
  const privateOptions={readIntent:id=>queue.get(id),terrainAt:(zone,x,y)=>
   zone!=='lane:001'?null:blocker('street',x,y,world)?'solid':'clear'};
  const settle=createDriverImpact(privateOptions);
  assert.equal((await settle(env,{id:intent.id,x:114,points:900})).code,'invalid-frame-id');
  assert.equal((await settle(env,'unknown:frame')).code,'unverified-frame');
  assert.equal((await createDriverImpact({...privateOptions,terrainAt:()=>null})(env,intent.id)).code,'unverified-frame');
  assert.equal((await createDriverImpact({...privateOptions,readIntent:()=>({...intent,x:114})})(env,intent.id)).code,'unverified-frame');
  clock.paused=true;clock.rate=0;
  assert.equal((await settle(env,intent.id)).code,'paused');
  clock.paused=false;clock.rate=50;
  const results=await Promise.all([settle(env,intent.id),settle(env,intent.id)]);
  assert.equal(results.filter(x=>x.ok&&!x.replayed).length,1);
  assert.equal(results.filter(x=>x.replayed).length,1);
  const {state,version}=await readState(env.XILE_DB),p=state.people[id];
  assert.equal(version,2);
  assert.deepEqual(p.serverDrive,{...serverDrive,seq:6,x:113,speed:0,worldMs:now});
  assert.equal(p.caravan.condition,78);
  assert.equal(p.structuredInjuries.episodes[0].shieldLost,28);
  assert.equal(actorVitals(p).health,91);
  assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE request_id='motion:v1:runtime:frame6'").get().n,1);
 }finally{env.db.close()}
});
