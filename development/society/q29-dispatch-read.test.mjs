import assert from 'node:assert/strict';
import test from 'node:test';
import {readDispatches} from './q29-dispatch-read.mjs';
const seller={firm:'A',term:'A1',owner:'same-owner'};
const buyer={firm:'B',term:'B1',owner:'other-owner'};
const old={scope:'test',generation:7,version:10,actor:'worker',request:'r1',seller,buyer,paid:32,received:30,tax:2};
const next={...old,version:11,request:'r2',seller:{...seller,term:'A2'}};
const read=(rows,side=seller,args={})=>readDispatches(rows,{grant:{...side,scope:'test',generation:7},coveredFrom:10,watermark:11,from:10,through:11,...args});
test('same transaction retry deduplicates; conflicts fail closed',()=>{
 assert.equal(read([old,{...old},next]).entries.length,1);
 assert.throws(()=>read([old,{...old,paid:33,tax:3}]),/conflicting/);
});
test('new term for same account cannot read previous term',()=>{
 assert.deepEqual(read([old,next],next.seller).entries,[{version:11,direction:'sent',amount:30}]);
 assert.deepEqual(read([old,next],buyer).entries,[{version:10,direction:'received',amount:-32},{version:11,direction:'received',amount:-32}]);
});
test('unproven watermarks do not pretend to show zero history',()=>{
 assert.equal(read([old],seller,{watermark:10}).status,'not-covered');
 assert.equal(read([],seller).status,'covered');
});
test('old display fragments cannot be backfilled even with timestamps',()=>{
 assert.throws(()=>read([{at:10,product:2,amount:30}]),/no historical backfill/);
 assert.throws(()=>read([{...old,seller:{firm:'A',owner:'same-owner'}}]),/no historical backfill/);
});
test('stable page boundary, colliding positions rejected and wrong world blocked',()=>{
 const first=read([next,old],buyer,{limit:1});
 assert.equal(first.next,10);
 assert.deepEqual(read([old,next],buyer,{limit:1,cursor:first.next}).entries,[{version:11,direction:'received',amount:-32}]);
 assert.throws(()=>read([old,{...next,version:10}]),/ambiguous/);
 assert.throws(()=>read([{...old,generation:8}]),/unscoped/);
});
