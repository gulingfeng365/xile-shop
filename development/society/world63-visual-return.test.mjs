import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {visualReturnMemory,streetReentryStatus} from '../../site/city2d-visual-return.js';
import {world63VisualReturnScope} from './world63-visual-return.mjs';

test('formal map reset and character generation invalidate the actor-scoped visual cache',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE society_receipts(actor,request_id,command,delta,version,world_ms)');
 const D1={prepare(sql){return {first:()=>db.prepare(sql).get()}}};
 const insert=(v,actor='')=>db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .run(actor,'national-initial-world.formal.v'+v,'initial-national-world',0,v,400);
 assert.equal(await world63VisualReturnScope(D1,'A',{}),null);
 insert(2,'wrong-owner');insert(1);
 const one=await world63VisualReturnScope(D1,'A',{});
 assert.match(one,/^[a-f0-9]{64}$/);
 const uncreated=await world63VisualReturnScope(D1,'A',null);
 assert.match(uncreated,/^[a-f0-9]{64}$/);
 assert.notEqual(uncreated,one);
 assert.notEqual(await world63VisualReturnScope(D1,'B',null),uncreated);
 assert.equal(await world63VisualReturnScope(D1,'A',{generation:0}),null);
 assert.notEqual(await world63VisualReturnScope(D1,'B',{}),one);
 assert.notEqual(await world63VisualReturnScope(D1,'A',{generation:2}),one);
 insert(2);
 assert.notEqual(await world63VisualReturnScope(D1,'A',{}),one);
 assert.notEqual(await world63VisualReturnScope(D1,'A',null),uncreated);
 db.exec("UPDATE society_receipts SET command='wrong' WHERE actor='' AND version=2");
 assert.equal(await world63VisualReturnScope(D1,'A',{}),null)
});
test('reload reads only this actor/world and restores only safe street coordinates',()=>{
 const rows=new Map([['ginkgoTravel','{"x":5,"y":9}']]),reads=[];
 const storage=()=>({getItem:k=>{reads.push(k);return rows.get(k)},setItem:(k,v)=>rows.set(k,v)});
 const make=()=>visualReturnMemory({storage,walkable:(x,y)=>x<1000&&y<1000,now:()=>0});
 const a='a'.repeat(64),b='b'.repeat(64),first=make();
 assert.equal(first.observe(null),null);assert.equal(first.remember(10,20),false);
 assert.deepEqual(reads,[]);assert.equal(first.observe(a),null);
 assert.equal(first.remember(123,321),true);
 assert.deepEqual(make().observe(a),{x:123,y:321});
 assert.equal(make().observe(b),null);assert.equal(first.observe(b),null);
 assert.equal(first.remember(200,300,true),false);
 assert.ok(reads.every(x=>x.startsWith('xile.world63.visual-return.v1:')));
 const key=reads[0],p=JSON.parse(rows.get(key));
 rows.set(key,JSON.stringify({...p,x:12.5}));assert.deepEqual(make().observe(a),{x:12.5,y:321});
 for(const mutation of [{scene:'shop:1'},{mode:'ginkgo-legacy'},{x:9999},{x:'12.5'}]){
  rows.set(key,JSON.stringify({...p,...mutation}));assert.equal(make().observe(a),null)
 }
});

test('initial draw requires fresh completed identity and clock, then loads only that life',()=>{
 const a='a'.repeat(64),b='b'.repeat(64),previous=new Map();
 const mem=()=>visualReturnMemory({storage:()=>({getItem:k=>previous.get(k),setItem:(k,v)=>previous.set(k,v)}),
  walkable:(x,y)=>Number.isFinite(x)&&Number.isFinite(y),now:()=>0});
 const capture=mem();capture.observe(a);capture.remember(41.25,80.75,true);
 const reload=mem();
 const status=(fields={})=>streetReentryStatus({painted:false,clockReady:true,pending:false,scope:a,locked:reload.locked(),...fields});
 assert.equal(status({scope:null}),'waiting');
 assert.equal(status({scope:'stale'}),'waiting');
 assert.equal(status({pending:true}),'waiting');
 assert.equal(status({clockReady:false}),'waiting');
 assert.equal(status(),'ready');
 assert.deepEqual(reload.observe(a),{x:41.25,y:80.75});
 assert.equal(status({painted:true,scope:null}),'ready'); // no jump after a transient miss
 assert.equal(reload.observe(null),null);assert.equal(reload.locked(),false);
 assert.equal(reload.observe(b),null);assert.equal(reload.locked(),true);
 assert.equal(status({painted:true,scope:b}),'identity-changed');
 assert.equal(reload.remember(80,90,true),false);
});
