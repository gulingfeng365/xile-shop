import test from 'node:test';
import assert from 'node:assert/strict';
import {projectFurniture,mayPlaceFurniture} from './q29-furniture-entitlement.mjs';
const sku='synthetic-chair';
const row={uid:'owner',orderWorld:'world1',orderId:'o1',lineId:'l1',requestId:'r1',sku,quantity:3};
const args={uid:'owner',world:'world1',approved:new Set([sku])};
test('no approved SKU or no order world proof means no entitlement',()=>{
 assert.deepEqual(projectFurniture([row],{...args,approved:undefined}),[]);
 assert.deepEqual(projectFurniture([{...row,orderWorld:undefined}],args),[]);
});
test('quantity creates stable per-unit keys, replay does not duplicate',()=>{
 const owned=projectFurniture([row],args);
 assert.equal(new Set(owned.map(x=>x.key)).size,3);
 assert.deepEqual(projectFurniture([row,{...row}],args),owned);
 assert.throws(()=>projectFurniture([row,{...row,quantity:2}],args),/conflicting/);
 assert.throws(()=>projectFurniture([row,{...row,orderId:'o2',lineId:'l2'}],args),/duplicate request/);
});
test('moving retains owned key while invalidating old lease; another world/account cannot use it',()=>{
 const owned=projectFurniture([row],args),key=owned[0].key;
 assert.equal(mayPlaceFurniture({key,layoutScope:'old'},owned,{activeLeaseScope:'new'}),false);
 assert.equal(mayPlaceFurniture({key,layoutScope:'new'},owned,{activeLeaseScope:'new'}),true);
 assert.deepEqual(projectFurniture([row],{...args,world:'world2'}),[]);
 assert.deepEqual(projectFurniture([row],{...args,uid:'other'}),[]);
});
