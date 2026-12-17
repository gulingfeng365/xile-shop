import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../development/society/worker.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {presence} from '../development/society/presence.mjs';
import {aircraft,confirmedFlight,flightGate,flightPlan} from '../site/city2d-aviation.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const request={type:'flight',origin:0,destination:1,model:0,request:'gate-fixture-01'};
test('flight authorization must be for the exact unexpired journey',()=>{
 assert.equal(confirmedFlight({me:{},now:100},request),null);
 const flight={origin:0,destination:1,model:0,until:200};
 assert.equal(confirmedFlight({me:{flight},now:200},request),null);
 assert.equal(confirmedFlight({me:{flight},now:100},{...request,destination:2}),null);
 assert.deepEqual(confirmedFlight({me:{flight},now:100},request),flightPlan(0,1,0));
});

test('authenticated official gate dispatch issues a matching journey and debits once',async()=>{
 const env=sandbox(),a=await guest(env.db);
 env.SOCIETY='enabled';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:1000000,rate:50});
 const origin='https://xn--fjqs1p.shop';
 const post=()=>worker.fetch(new Request(origin+'/api/world/society',{
  method:'POST',headers:{origin,cookie:'__Host-xile_session='+a.token,'content-type':'application/json'},
  body:JSON.stringify(request)
 }),env);
 const room=flightPlan(0,1,0).gate;
 const balance=()=>env.db.prepare('SELECT deposit FROM bank_accounts').get().deposit;
 await presence(env.XILE_DB,a.id,{room,x:flightGate.x,y:470},Date.now());
 const before=await post();
 assert.equal(confirmedFlight(await before.json(),request),null);
 assert.equal(balance(),2000);
 await presence(env.XILE_DB,a.id,{room,x:flightGate.x,y:flightGate.y},Date.now());
 const response=await post(),body=await response.json();
 assert.equal(response.status,200,JSON.stringify({error:body.error}));
 assert.ok(confirmedFlight(body,request));
 assert.equal(balance(),2000-aircraft[0].fee);
 const again=await post();
 assert.ok(confirmedFlight(await again.json(),request));
 assert.equal(balance(),2000-aircraft[0].fee);
});
