import {confirmedBusClient,confirmedBusPanel} from '../site/city2d-confirmed-bus.js';
import assert from 'node:assert/strict';
import test from 'node:test';
const route='apricot-city-v2/7/5';
const walk={ok:true,state:'walking',x:30,y:50,seq:172};
const wait={...walk,state:'waiting',seq:173,from:'甲',to:'乙',route};
const ride={...wait,state:'riding',leaseId:'example',vehicleId:'7',cycle:8};
function setup(...responses){
 const log=[];
 const h={user:'abc',log,endpoint:'/private/bus',scope:()=>h.user,render:(s,p)=>{h.view=s;h.phase=p},
 request:async(url,options)=>{
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
  log.push(options.body?JSON.parse(options.body):options.method);
  const raw=responses.shift();return typeof raw==='function'?raw():Response.json(raw)
 }};
 h.client=confirmedBusClient(h);return h
}
test('waiting, fresh doors, board once, read-only reload and exit',async()=>{
 const h=setup(walk,wait,{...wait,doorOpen:true},ride,ride,{...ride,state:'awaiting-exit'},{...walk,stop:'乙',seq:174});
 const c=h.client;
 await c.read();await c.wait(route);assert.equal(c.boardFree(),false);
 await c.advance();const one=c.boardFree();assert.equal(c.boardFree(),false);await one;
 assert.equal(h.view.leaseId,'example');c.close();
 const other=confirmedBusClient(h);await other.read();assert.equal(h.view.vehicleId,'7');
 assert.deepEqual(h.log,['GET',{op:'wait',sequence:173,route},{op:'advance'},{op:'board',sequence:173,route},'GET']);
 await other.advance();assert.equal(h.view.x,undefined);await other.advance();assert.equal(h.view.stop,'乙')
});
test('step sends direction only and requires fresh status',async()=>{
 const h=setup(walk,{ok:true,x:999},{...walk,x:31,seq:173});
 await h.client.read();await h.client.step('east');
 assert.deepEqual(h.log,['GET',{op:'step',sequence:173,direction:'east'},'GET']);assert.equal(h.view.x,31)
});
test('late reply after account switch cannot render',async()=>{
 let finish;const h=setup(()=>new Promise(r=>finish=r));
 const read=h.client.read();h.user='xyz';finish(Response.json(ride));await read;
 assert.equal(h.view,null);assert.equal(h.phase,'closed')
});
test('no replay after lost board response',async()=>{
 const h=setup({...wait,doorOpen:true},()=>{throw Error('offline')},ride);
 await h.client.read();await h.client.boardFree();assert.equal(h.view,null);assert.equal(h.client.boardFree(),false);
 await h.client.read();assert.equal(h.view.leaseId,ride.leaseId);assert.equal(h.log.length,3)
});
for(const key of ['leaseId','vehicleId','cycle','from','to','route'])test('reject changed '+key,async()=>{
 const h=setup(ride,{...ride,[key]:key==='cycle'?9:key==='route'?route+'/back':'changed'});
 await h.client.read();await h.client.advance();assert.equal(h.view,null);assert.equal(h.phase,'recheck')
});
test('closed or malformed responses do not supply coordinates',async()=>{
 const h=setup({...ride,x:null},()=>Response.json({},{status:401}));
 await h.client.read();assert.equal(h.view,null);await h.client.read();assert.equal(h.phase,'closed')
});
test('reject cross site endpoint',()=>assert.throws(()=>confirmedBusClient({endpoint:'//other/path'})));
test('default panel does not expose pilot boarding',async()=>{
 const container={ownerDocument:{createElement:()=>({setAttribute(){}})},replaceChildren(...els){this.els=els}};
 const h=setup({...wait,doorOpen:true});const c=confirmedBusPanel({...h,container,onPosition:()=>{}});
 await c.read();assert.equal(container.els[1].hidden,true);assert.match(container.els[0].textContent,/车门已开/);
 c.close();assert.equal(container.els.length,0)
});
test('verified waiting state can feed ticket control without extra credentials',async()=>{
 const h=setup({...wait,cookie:'invalid',user:'not-needed',balance:123});await h.client.read();
 assert.deepEqual(h.view,{...wait,doorOpen:false});assert.ok(Object.isFrozen(h.view))
});
