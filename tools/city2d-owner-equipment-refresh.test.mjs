import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerEquipmentRead} from '../site/city2d-owner-equipment-refresh.js';

test('opening during an operation waits for a single server GET and coalesces two callers',async()=>{
 let busy=true,reads=0,complete;
 const q=createOwnerEquipmentRead({ready:()=>!busy,read:()=>{reads++;return new Promise(r=>{complete=r})}});
 const open=q.request(),visibility=q.request();
 assert.equal(open,visibility);
 assert.equal(q.pump(),false);
 assert.equal(reads,0);
 busy=false;assert.equal(q.pump(),true);
 assert.equal(q.pump(),false);
 assert.equal(reads,1);
 const server={ownerEquipment:['super-walk']};complete(server);
 assert.equal(await open,server);
 const expired=q.request();
 assert.equal(reads,2);
 complete({});
 assert.deepEqual(await expired,{});
});
test('failed read supplies no owner equipment',async()=>{
 let i=0;
 const q=createOwnerEquipmentRead({ready:()=>true,read(){
  if(i++===0)throw Error('offline');
  return Promise.reject(Error('offline'));
 }});
 assert.equal(await q.request(),null);
 assert.equal(await q.request(),null);
});
