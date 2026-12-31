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
test('panel checks actual door frames and alighting without automatic boarding',async()=>{
 const container={ownerDocument:{createElement:()=>({setAttribute(){}})},replaceChildren(...els){this.els=els}};
 const h=setup(wait,wait,{...wait,doorOpen:true},ride,{...ride,state:'awaiting-exit'},{...walk,stop:'乙',seq:174});
 const c=confirmedBusPanel({...h,container,freePilot:true,onPosition:()=>{}});
 const [note,board,check]=container.els;
 await check.onclick();await check.onclick();assert.ok(board.hidden);
 await check.onclick();assert.equal(board.hidden,false);
 assert.deepEqual(h.log,['GET',{op:'advance'},{op:'advance'}]);
 await board.onclick();assert.ok(board.hidden);
 await check.onclick();assert.match(note.textContent,/等待安全下车/);
 await check.onclick();assert.match(note.textContent,/已下车 · 乙/);
 assert.equal(h.log.filter(v=>v.op==='board').length,1);
 c.close()
});
test('walk away from a waiting stop with a genuine step and discard the prior open door',async()=>{
 const h=setup({...wait,doorOpen:true},{ok:true},{...walk,seq:174});
 await h.client.read();assert.equal(h.client.step('jump'),false);
 assert.ok(await h.client.step('west'));assert.equal(h.client.boardFree(),false);
 assert.deepEqual(h.log,['GET',{op:'step',direction:'west',sequence:174},'GET']);
 assert.equal(h.view.state,'walking')
});
test('a rider cannot walk off the vehicle',async()=>{
 const h=setup(ride);await h.client.read();
 assert.equal(h.client.step('west'),false);assert.deepEqual(h.log,['GET'])
});
test('hide invalidates open doors, resume reads once and close detaches',async()=>{
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),createElement:()=>({setAttribute(){}})});
 const container={ownerDocument:doc,replaceChildren(...els){this.els=els}};
 const h=setup({...wait,doorOpen:true},wait);
 const c=confirmedBusPanel({...h,container,freePilot:true,onPosition:()=>{}});
 await c.read();
 const [note,board,check]=container.els;
 assert.equal(board.hidden,false);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
 doc.defaultView.dispatchEvent(new Event('pagehide'));
 assert.ok(board.hidden&&check.disabled);assert.equal(c.boardFree(),false);
 assert.equal(await c.advance(),false);
 doc.hidden=false;doc.defaultView.dispatchEvent(new Event('pageshow'));
 doc.dispatchEvent(new Event('visibilitychange'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(note.textContent,/等候/);assert.ok(board.hidden&&!check.disabled);
 c.close();doc.defaultView.dispatchEvent(new Event('pagehide'));doc.defaultView.dispatchEvent(new Event('pageshow'));
 assert.deepEqual(h.log,['GET','GET'])
});
test('late board failure cannot close a resumed ride or replay a boarding',async()=>{
 let finish;
 const h=setup({...wait,doorOpen:true},()=>new Promise(resolve=>finish=resolve),ride);
 const c=h.client;await c.read();const pending=c.boardFree();
 c.suspend();assert.ok(await c.resume());
 finish(new Response(null,{status:401}));assert.equal(await pending,false);
 assert.equal(h.view.leaseId,ride.leaseId);
 assert.deepEqual(h.log,['GET',{op:'board',route,sequence:wait.seq},'GET'])
});
test('resume after account change closes without reading',async()=>{
 const h=setup(ride);await h.client.read();h.client.suspend();h.user='other';
 assert.equal(await h.client.resume(),false);assert.equal(h.phase,'closed');assert.deepEqual(h.log,['GET'])
});
test('connection loss and repeated reads do not erase the original seat',async()=>{
 const other={...ride,vehicleId:'next'};
 const h=setup(ride,()=>{throw Error('offline')},other,other,ride);
 const c=h.client;await c.read();c.suspend();assert.equal(await c.resume(),false);
 assert.equal(await c.read(),false);assert.equal(await c.read(),false);assert.ok(await c.read())
});


// The same life/foot sequence names one authoritative committed point and
// waiting intent. Visibility changes and retryable errors are not new
// ownership or a reason to rewind that observed motion sequence.
test('same-scope foot recovery rejects older and equivocated sequence even after hide and failed read',async()=>{
 const newer={...walk,x:31,seq:173};
 const h=setup(walk,newer,()=>{throw Error('offline')},walk,{...newer,x:999},newer,{...newer,x:32,seq:174});
 const c=h.client;
 assert.ok(await c.read());assert.ok(await c.read());assert.equal(h.view.x,31);
 c.suspend();assert.equal(await c.resume(),false);
 assert.equal(await c.read(),false);assert.equal(h.view,null);assert.equal(c.step('east'),false);
 assert.equal(await c.read(),false);assert.equal(h.view,null);assert.equal(c.step('east'),false);
 assert.ok(await c.read());assert.equal(h.view.x,31);
 assert.ok(await c.read());assert.equal(h.view.seq,174);
 c.close();assert.deepEqual(h.log,['GET','GET','GET','GET','GET','GET','GET'])
});
test('same foot sequence can observe an open door but cannot substitute a waiting intent',async()=>{
 const h=setup(wait,{...wait,doorOpen:true},{...wait,to:'陌生站'}, {...walk,seq:wait.seq}, {...walk,seq:wait.seq+1});
 const c=h.client;assert.ok(await c.read());
 assert.ok(await c.read());assert.equal(h.view.doorOpen,true);
 assert.equal(await c.read(),false);assert.equal(c.boardFree(),false);
 assert.equal(await c.read(),false);assert.equal(c.step('east'),false);
 assert.ok(await c.read());assert.equal(h.view.state,'walking')
});
test('stale unplaced response cannot re-register already verified same-scope foot',async()=>{
 const unplaced=()=>Response.json({code:'position-not-established'},{status:409});
 const h=setup(walk,unplaced,walk);const c=h.client;
 assert.ok(await c.read());c.suspend();assert.equal(await c.resume(),false);
 assert.equal(h.view,null);assert.equal(h.phase,'recheck');assert.equal(c.place(),false);
 assert.ok(await c.read());assert.equal(h.view.seq,walk.seq);assert.deepEqual(h.log,['GET','GET','GET']);
});
test('genuinely unplaced fresh scope still supports original registration',async()=>{
 const unplaced=()=>Response.json({code:'position-not-established'},{status:409});
 const h=setup(unplaced,{ok:true},walk);const c=h.client;
 assert.equal(await c.read(),false);assert.equal(h.phase,'unplaced');
 assert.ok(await c.place());assert.equal(h.view.seq,walk.seq);
 assert.deepEqual(h.log,['GET',{op:'place'},'GET']);
});