import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld63PaidBusOwner} from './world63-bus-service.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
const origin='https://fixture.invalid';
const request=(body,options={})=>new Request(origin+'/ticket',{
 method:'POST',headers:{origin,'content-type':'application/json',cookie:'synthetic=1'},body,...options});
test('private paid owner rejects free boarding, isolates slow streams and serializes requests',async()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const db={},env={XILE_DB:db},options={world,db,numbers:[7],readSnapshot:()=>null};
 assert.equal(createWorld63PaidBusOwner(options),null);
 const gate=Promise.withResolvers(),started=Promise.withResolvers();
 const log=[];
 const owner=createWorld63PaidBusOwner(options,config=>{
  assert.equal(config.db,db);assert.equal(typeof config.fleet.capture,'function');
  return async(req,source)=>{
   log.push([await req.text(),req.headers.get('cookie'),source===env]);
   if(log.length===1){started.resolve();await gate.promise}
   if(log.length===2)throw Error('transient');
   return Response.json({ok:true})
  }
 });
 const board=JSON.stringify({op:'board',route:'apricot-city-v2/7/5',sequence:173});
 const quote=JSON.stringify({op:'quote'});
 assert.equal((await (await owner.handle(request(board),env)).json()).code,'ticket-required');
 assert.equal((await owner.ticket(request(quote),{})).status,503);
 assert.equal((await owner.ticket(request('x'.repeat(513)),env)).status,400);
 assert.equal((await owner.ticket(request(quote,{headers:{origin:'https://other.invalid'}}),env)).status,403);
 let stream;
 const slow=owner.ticket(request(new ReadableStream({start(c){stream=c}}),{duplex:'half'}),env);
 const first=owner.ticket(request(quote),env);
 await started.promise;
 try{
  assert.equal((await owner.onFrame(env)).code,'owner-busy');
  assert.equal((await (await owner.ticket(request(quote),env)).json()).code,'owner-busy');
  assert.equal((await (await owner.handle(new Request(origin+'/bus'),env)).json()).code,'owner-busy');
  assert.deepEqual(log,[[quote,'synthetic=1',true]]);
 }finally{gate.resolve()}
 assert.ok((await first).ok);
 stream.enqueue(new TextEncoder().encode(quote));stream.close();
 assert.equal((await slow).status,503);
 assert.equal((await owner.ticket(request(quote),env)).status,200);
 assert.equal(log.length,3)
});
