import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Checkpoints,activity,interval,resumeProjection} from '../src/checkpoints.mjs';
import {temporaryStore} from '../fixtures/position-store.mjs';
import {member,testMap} from '../fixtures/connection.mjs';

const point=(cursor,now=0,extra={})=>({cursor,now,mark:{event:8,revision:20},state:'walk',...extra});
const actor=member('one',{expires:9e12});
const rowKey='world63|trial|one|1';
test('real SQLite restart, confirmed tail supersedes motion, settlement is checked before reading, stale writer blocked',async t=>{
 const root=mkdtempSync(join(tmpdir(),'xlrt-position-'));
 const path=join(root,'points.sqlite');
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 let owner=1;
 const current=p=>p.owner===owner;
 let store=temporaryStore(path,current);
 const batch=new Checkpoints({bounds:testMap,persist:store.persist});
 batch.observe({...actor,balance:1000},point(1,0,{immediate:true}));await batch.flush(0);
 const old=store.read(rowKey);assert.equal(old.x,actor.x);assert.ok(!Object.hasOwn(old,'balance'));
 assert.equal(store.changed(),1);store.close();
 store=temporaryStore(path,current);t.after(()=>store.close());
 const order=[];
 const options={actor,bounds:testMap,read:k=>{order.push('read');return store.read(k)},
  settle:()=>{order.push('receipts');return {complete:true,mark:{revision:23,event:9}}},
  tail:(p,hint,mark)=>{
   order.push('events');
   return {complete:true,id:rowKey,after:hint?.mark.event,mark,actor:{...p,version:2,x:890}};
  },current};
 const result=await resumeProjection(options);
 assert.equal(result.actor.x,890);assert.ok(result.usedHint);
 assert.deepEqual(order,['receipts','read','events']);
 assert.equal(await resumeProjection({...options,settle:()=>({complete:false})}),null);
 assert.equal(await resumeProjection({...options,tail:()=>({complete:false})}),null);
 assert.equal(await resumeProjection({...options,current:()=>false}),null);
 const stale=await resumeProjection({...options,read:()=>({...old,mark:{event:10,revision:25}})});
 assert.equal(stale.usedHint,false);
 owner=2;
 assert.deepEqual(store.persist([{...old,owner:2,version:3,cursor:0,mark:result.mark}]),['saved']);
 assert.deepEqual(store.persist([{...old,version:10,cursor:100}]),['superseded']);
 assert.deepEqual(store.persist([{...old,owner:2,version:4,cursor:100}]),['superseded']);
 assert.equal(store.read(rowKey).owner,2);
});
test('one pending observation per actor, coalesce while saving, retry, forced final sample and cleanup',async()=>{
 let resume,first=true,down=false;
 const saves=[];
 const batch=new Checkpoints({bounds:testMap,maximum:1,persist:async list=>{
  if(first){first=false;await new Promise(resolve=>resume=resolve)}
  if(down)throw Error('temporary');
  saves.push(...list);return ['saved'];
 }});
 batch.observe(actor,point(1,0,{immediate:true}));
 const waiting=batch.flush(0);
 assert.equal(await batch.flush(0),false);
 assert.equal(batch.retire(actor),false);
 assert.throws(()=>batch.observe(member('else'),point(1)),/backlog/);
 const moved={...actor,x:400};
 batch.observe(moved,point(2,20,{immediate:true}));resume();await waiting;
 assert.equal(batch.rows.get(rowKey).dirty,true);
 down=true;await batch.flush(20);assert.equal(batch.stats.retries,1);
 down=false;await batch.flush(520);
 assert.equal(saves.at(-1).x,400);assert.equal(batch.rows.size,1);
 assert.equal(batch.observe(moved,point(3,700)),false);
 assert.equal(batch.observe(moved,point(2,900)),false);
 assert.equal(batch.retire(moved),true);
 assert.equal(batch.rows.size,0);
});
test('state-specific deadlines and no extra writes for unchanged points, NPCs or transit',async()=>{
 const span={idle:[30000,60000],walk:[10000,30000],run:[5000,10000],drive:[2000,5000],fast:[2000,5000],
  engaged:[1000,2000],dense:[500,1000]};
 for(const [type,[min,max]] of Object.entries(span)){
  const n=interval(rowKey,type);assert.ok(n>=min&&n<=max);
 }
 for(const type of ['npc','interaction','distant','transit'])assert.equal(interval(rowKey,type),0);
 assert.equal(activity.fast[0],40);
 const store=temporaryStore(':memory:',()=>true);
 try{
  const q=new Checkpoints({bounds:testMap,persist:store.persist});
  for(let i=0;i<500;i++){
   q.observe(actor,point(i,i*1000,{state:'idle'}));await q.flush(i*1000);
  }
  assert.equal(store.changed(),1);
 }finally{store.close()}
});
test('1000 moving actors, 90 simulated seconds, bounded batches on a real isolated SQLite engine',async t=>{
 const store=temporaryStore(':memory:',()=>true);t.after(store.close);
 const actors=Array.from({length:1000},(_,i)=>member('p'+i));
 let peak=0;
 const q=new Checkpoints({bounds:testMap,persist:rows=>{
  peak=Math.max(peak,rows.length);return store.persist(rows);
 }});
 for(let i=0;i<900;i++){
  const p=point(i,i*100);
  for(const actor of actors){actor.x++;q.observe(actor,p)}
  await q.flush(i*100);
 }
 assert.ok(peak<=64);assert.equal(q.stats.saved,store.changed());
 assert.ok(store.changed()>3000&&store.changed()<=4500);
 t.diagnostic(JSON.stringify({...q.stats,peak,perSecond:store.changed()/90}));
});
test('an actor returning to its old position during a delayed save must not leave a stale intermediate point',async()=>{
 let unblock,latest;
 const queue=new Checkpoints({bounds:testMap,persist:async ([item])=>{
  if(item.cursor===2)await new Promise(resolve=>unblock=resolve);
  latest=item;return ['saved'];
 }});
 queue.observe(actor,point(1,0,{immediate:true}));await queue.flush(0);
 queue.observe({...actor,x:800},point(2,100));
 const saving=queue.flush(40000);
 queue.observe(actor,point(3,40001));
 assert.equal(queue.retire(actor),false);
 unblock();await saving;
 assert.equal(latest.x,800);
 await queue.flush(80000);assert.equal(latest.x,actor.x);
});
