import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {presence,localRoutines} from './presence.mjs';
import {readState} from './storage.mjs';
import {second,day} from '../../site/city2d-routine.js';

const street={room:'street',x:160,y:200};
function fixture(){
 const env=sandbox();
 env.now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:env.now,rate:50});
 return env;
}
const send=(env,id,type,args={})=>processWorld(env,id,{request:crypto.randomUUID(),type,...args});
test('Street presence only sends pauses close to this part of the region',()=>{
 const change={end:10};
 const all={'local-70--4-8':change,'ginkgo-8':change,'civic-160':change,'civic-91':change,'civic-101':{end:1}};
 const near=(i,j)=>Object.keys(localRoutines(all,'street',i*840,j*720,2));
 assert.deepEqual(near(70,-4),['local-70--4-8']);
 assert.deepEqual(near(0,0),['ginkgo-8']);
 assert.deepEqual(near(422,174),['civic-91']);
 assert.deepEqual(near(211,81),['civic-160']);
 assert.deepEqual(near(339,42),[]);
});
test('A shared meal, interrupted walk and disconnected shift survive storage reload and replay',async t=>{
 const env=fixture(),db=env.XILE_DB;
 t.after(()=>env.db.close());
 const a=await guest(env.db),b=await guest(env.db);
 const ping=(u,spot=street)=>presence(db,u.id,spot,Date.now(),env.now);
 const initial=await processWorld(env,a.id);
 await ping(a);
 const order={request:crypto.randomUUID(),type:'outing',op:'meal',resident:'ginkgo-0',vendor:6,price:initial.firms[6].price};
 await processWorld(env,a.id,order);
 const replay=await processWorld(env,a.id,order);
 assert.ok(replay.replay);
 assert.equal(replay.account.deposit,2000-order.price);
 assert.equal(replay.firms[6].stock,initial.firms[6].stock-1);
 assert.equal((await ping(b)).routines['ginkgo-0'].label,'一起吃饭');
 assert.deepEqual((await ping(b,{...street,x:60*840})).routines,{});
 await send(env,a.id,'apply',{firm:6,role:0});
 await send(env,a.id,'start');
 for(let i=0;i<3;i++){
  env.now+=6*second;await ping(a);await send(env,a.id,'pulse');
 }
 const before=await readState(db);
 assert.equal(before.state.people[a.id].work.away,18*second);
 await ping(a,{leave:true});
 env.now+=day;
 await processWorld(env);
 const after=await readState(db);
 assert.equal(after.state.people[a.id].work.away,18*second);
 assert.equal(after.state.people[a.id].work.elapsed,18*second);
 assert.equal(after.state.people[a.id].streetBonds['ginkgo-0'].trust,2);
 assert.ok(after.state.firms.some(f=>f.lastReceipt));
 assert.deepEqual((await ping(a)).routines,{});
 await send(env,a.id,'pulse');
 env.now+=6*second;await ping(a);
 const state=await send(env,a.id,'pulse');
 assert.equal(state.me.work.away,24*second);
 assert.equal(state.me.work.elapsed,24*second);
});
test('A short page departure between two pulses excludes the offline seconds from both clocks',async t=>{
 const env=fixture(),db=env.XILE_DB;
 t.after(()=>env.db.close());
 const a=await guest(env.db),b=await guest(env.db);
 await send(env,a.id,'apply',{firm:6,role:0});
 const ping=()=>presence(db,a.id,{...street,onlineSince:0},Date.now(),env.now);
 await ping();
 await send(env,a.id,'start');
 env.now+=6*second;
 await ping();
 await send(env,a.id,'pulse');
 await presence(db,a.id,{leave:true});
 env.now+=4*second;
 await ping();
 env.now+=2*second;
 await ping();
 const state=await send(env,a.id,'pulse');
 assert.equal(state.me.work.elapsed,8*second);
 assert.equal(state.me.work.away,8*second);
 const peer=await presence(db,b.id,street,Date.now(),env.now);
 assert.equal(peer.nearby.length,1);
 assert.ok(!('onlineSince' in peer.nearby[0]));
});
