import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as turn,setTimeout as delay} from 'node:timers/promises';
import {isolated,member} from '../fixtures/connection.mjs';
import {readReceipt,receiptWatch,watchReceipt} from '../src/receipt-watch.mjs';
import {ownerFixture} from '../fixtures/owner.mjs';
import {societyReceipt} from '../src/receipts.mjs';
import {quote} from '../../society/model.mjs';

const id='unresolved-101';
const query=(c,request=id)=>({type:'check',generation:c.generation,last:c.number,request});
const result=actionId=>({state:'settled',actionId,version:2,worldMs:5,balance:123,actor:'private'});

test('coalesce status reads, drop late responses on replacement, enforce lookup scope and limits',async()=>{
 let finish,count=0,signal;
 const extend=receiptWatch({parallel:1,resolve:(c,id,s)=>{
  signal=s;count++;
  return new Promise(ok=>{finish=ok});
 }});
 const f=isolated(member(),{extend}),c=f.join(member()),other=f.join(member('visitor'));
 assert.equal(f.send(c,query(c)),true);assert.equal(f.send(c,query(c)),true);assert.equal(count,1);
 assert.equal(f.send(c,query(c,'another-2')),true);assert.equal(count,1);
 assert.equal(readReceipt(c.wire.frames.at(-1),'another-2').state,'pending');
 finish(result(id));await turn();
 assert.deepEqual(readReceipt(c.wire.frames.at(-1),id),{state:'settled',version:2,worldMs:5,actionId:id});
 assert.equal(readReceipt(c.wire.frames.at(-1),'another-2'),null);
 assert.doesNotMatch(JSON.stringify(c.wire.frames.at(-1)),/private|actor|balance/);
 assert.equal(other.wire.frames.filter(q=>q.type==='receipt').length,0);
 f.send(c,query(c));const fresh=f.join(member());
 assert.ok(signal.aborted);finish(result(id));await turn();
 assert.equal(c.wire.frames.filter(q=>q.request===id).length,1);
 assert.equal(fresh.wire.frames.length,1);
 assert.equal(f.send(fresh,{...query(fresh),alias:'visitor'}),false);
 assert.equal(fresh.wire.reason,'invalid');
 assert.throws(()=>receiptWatch({resolve:()=>{},parallel:999}));
});
test('a timeout stays pending, never settles an unrecognised or foreign request',async()=>{
 const extend=receiptWatch({timeout:10,resolve:(c,key)=>key===id?new Promise(()=>{}):result(id)});
 const f=isolated(member(),{extend}),c=f.join(member());
 f.send(c,query(c));await delay(25);
 assert.equal(c.wire.frames.at(-1).status,'pending');
 f.send(c,query(c,'unresolved-102'));await turn();
 assert.equal(c.wire.frames.at(-1).status,'pending');
 const channel={handle:c.generation,number:c.number,write:q=>f.send(c,q),authorized:()=>true};
 assert.equal(watchReceipt(channel,'a'),false);assert.equal(watchReceipt({...channel,frozen:true},id),false);
 f.region.stop();
});
test('a lost R849 checkout reply is recovered on the next lease without resubmitting the order',async t=>{
 const w=await ownerFixture(2);t.after(()=>w.close());
 const firm=6,before=await w.read(),price=quote(before.state.firms[firm]);
 const command={type:'shop',firm,price,request:id};
 const lookup=societyReceipt({db:w.env.XILE_DB,authorize:c=>w.users[c.actor.slot].id,
   belongs:({actor})=>actor.epoch==='trial'&&actor.life===1&&actor.slot===0});
 const extend=receiptWatch({resolve:c=>lookup(c,command)});
 const p=member('buyer',{slot:0}),f=isolated(p,{extend}),c=f.join(p);
 assert.equal((await w.send(0,command)).status,200);
 f.region.close(c);
 const next=f.join({...p,owner:2});
 const channel={handle:next.generation,number:next.number,write:q=>f.send(next,q),authorized:()=>true};
 assert.equal(watchReceipt(channel,id),true);await turn();
 const receipt=readReceipt(next.wire.frames.at(-1),id);
 assert.equal(receipt.state,'settled');
 const visitor=f.join(member('visitor',{slot:1}));
 f.send(visitor,query(visitor));await turn();
 assert.equal(visitor.wire.frames.at(-1).status,'pending');
 assert.equal(w.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 const after=await w.read();
 assert.equal(after.version,receipt.version);
 assert.equal(after.state.firms[firm].stock,before.state.firms[firm].stock-1);
});
