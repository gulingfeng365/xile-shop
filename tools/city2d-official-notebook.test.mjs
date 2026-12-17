import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialNotebook,fetchOfficialBackpack,officialBackpackURL} from '../site/city2d-official-backpack.js';
const own={items:[{id:'notes',name:'纸上旅行笔记本',quantity:1}]};
test('ownership must be rechecked before opening the private account journal',async()=>{
 let scope='a'.repeat(64),eligible=true,inventory=own,reads=0;
 const n=createOfficialNotebook({identity:()=>scope,eligible:()=>eligible,load:async()=>{reads++;return inventory}});
 assert.equal(await n.use(),false);
 assert.equal(await n.hold(),true);
 assert.equal(n.current(),true);
 assert.equal(await n.use(),true);assert.equal(reads,2);
 inventory={items:[]};assert.equal(await n.use(),false);assert.equal(n.current(),false);
 inventory=own;assert.equal(await n.hold(),true);
 eligible=false;assert.equal(await n.use(),false);assert.equal(n.current(),false);
 eligible=true;assert.equal(await n.hold(),true);
 scope='b'.repeat(64);assert.equal(n.current(),false);assert.equal(await n.use(),false)
});
test('scope switches and hidden view reset cannot accept an in-flight prior owner reply',async()=>{
 let scope='a'.repeat(64),resolve;
 const n=createOfficialNotebook({identity:()=>scope,eligible:()=>true,load:()=>new Promise(r=>resolve=r)});
 const pending=n.hold();scope='b'.repeat(64);n.reset();resolve(own);
 assert.equal(await pending,false);assert.equal(n.current(),false)
});
test('the exact-SKU read is same-origin, read-only and does not authorize unknown ids',async()=>{
 let requests=0;
 const data=await fetchOfficialBackpack({sku:'notes',fetcher:async(path,options)=>{
  requests++;
  assert.equal(path,officialBackpackURL+'?sku=notes');
  assert.equal(options.credentials,'same-origin');assert.equal(options.method,undefined);
  return Response.json({...own,source:'official-owned-sku',access:'read-only',truncated:false})
 }});
 assert.deepEqual(data.items,own.items);
 await assert.rejects(fetchOfficialBackpack({sku:'bike',fetcher:async()=>{requests++}}));
 assert.equal(requests,1)
});