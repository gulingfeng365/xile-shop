import test from 'node:test';
import assert from 'node:assert/strict';
import {inputSource,revisionReader} from '../src/revisions.mjs';

const head={worldId:'example',epoch:'era-one',worldMs:5000,through:'2026-08',isolated:true};
const ref=(revision,eventId='first')=>({source:inputSource,eventId,revision});
const event=(revision=1,extra={})=>({schemaVersion:1,...ref(revision),worldId:head.worldId,
  epoch:head.epoch,worldMs:100+revision,kind:'statistics.settled-month',
  scope:{period:'2026-01',cohort:'activity',synthetic:true},visibility:'owner',
  payload:{settled:true,amount:revision*100},...extra});
function lab(){
  const source=new Map(),alarms=[],reads=[];
  const reader=()=>revisionReader({head,readRevision:async line=>{
    reads.push(line.revision);
    return source.get(line.eventId+line.revision);
  },onAlarm:r=>alarms.push(r),validatePayload:e=>assert.ok(Number.isSafeInteger(e.payload.amount))});
  const store=(...items)=>items.forEach(q=>source.set(q.eventId+q.revision,q));
  return {reader,store,alarms,reads};
}

test('source re-read fills gaps atomically, stale and idempotent heads produce no new receipts',async()=>{
  const {reader,store,reads}=lab(),r=reader();
  store(event(1),event(3));
  assert.equal(await r.sync(ref(3)),'reread');
  assert.throws(r.snapshot);
  store(event(2));
  assert.equal(await r.sync(ref(3)),'applied');
  assert.deepEqual(reads,[1,2,1,2,3]);
  assert.equal(r.snapshot().earliest,'2026-01');
  r.acknowledge();
  assert.equal(await r.sync(ref(1)),'stale');
  store(event(3,{payload:{amount:300,settled:true}}));
  assert.equal(await r.sync(ref(3)),'replay');
  assert.equal(r.snapshot().earliest,null);
  const saved=await r.checkpoint();
  assert.equal(saved.audit.length,3);
  assert.ok(!JSON.stringify(saved).includes('amount'));
  const fresh=reader();
  await fresh.restore(saved);
  assert.equal(fresh.snapshot().events[0].payload.amount,300);
  assert.deepEqual(await fresh.checkpoint(),saved);
  const failed=reader();
  store(event(2,{payload:{settled:true,amount:999}}));
  await assert.rejects(failed.restore(saved),/history/);
  assert.throws(failed.snapshot);
});
test('a conflicting revision blocks publication; an authoritative correction and withdrawal survive restart',async()=>{
  const {reader,store,alarms}=lab(),r=reader();
  const prior=event();
  store(prior);
  assert.equal(await r.sync(ref(1)),'applied');
  prior.payload.amount=9999;
  assert.equal(r.snapshot().events[0].payload.amount,100);
  assert.equal(await r.sync(ref(1)),'quarantined');
  assert.equal(alarms[0].reason,'revision-conflict');
  assert.throws(r.snapshot);
  store(event(1),event(2));
  assert.equal(await r.sync(ref(1)),'quarantined');
  assert.equal(await r.sync(ref(2)),'applied');
  assert.equal(r.snapshot().events[0].payload.amount,200);
  store(event(3,{kind:'statistics.withdrawn',payload:null}));
  assert.equal(await r.sync(ref(3)),'withdrawn');
  assert.equal(await r.sync(ref(2)),'stale');
  assert.deepEqual(r.snapshot().events,[]);
  const fresh=reader();
  await fresh.restore(await r.checkpoint());
  assert.deepEqual(fresh.snapshot().events,[]);
  store(event(4));
  assert.equal(await fresh.sync(ref(4)),'reread');
  assert.throws(fresh.snapshot);
});
test('fail closed on unidentified source, wrong epoch, unknown visibility, unclosed or mixed samples',async()=>{
  for(const patch of [{worldId:'bad'},{epoch:'bad'},{schemaVersion:2},{visibility:'members'},
    {kind:'news.edition'},{worldMs:5999},{revision:2},{payload:{settled:false,amount:10}},
    {scope:{period:'2026-09',cohort:'activity',synthetic:true}},
    {scope:{period:'2026-03',cohort:'registered',synthetic:false}},
    {scope:{period:'2026-03',cohort:'approved-model',synthetic:true},visibility:'public'}]){
    const {reader,store}=lab(),r=reader();
    store(event(1,patch));
    assert.equal(await r.sync(ref(1)),'reread');
    assert.throws(r.snapshot);
  }
  const {reader,store}=lab(),r=reader();
  await assert.rejects(r.sync({...ref(1),source:'capital.close'}));
  await assert.rejects(r.sync({...ref(1),payload:{}}));
  store(event(),event(1,{eventId:'other'}));
  await r.sync(ref(1));await r.sync(ref(1,'other'));
  assert.throws(r.snapshot,/duplicate month/);
});
test('one suspended source read cannot be overtaken or publish a partially rebuilt slot',async()=>{
  let resume;
  const reader=revisionReader({head,readRevision:()=>new Promise(resolve=>resume=resolve),validatePayload(){}});
  const operation=reader.sync(ref(1));
  await assert.rejects(reader.sync(ref(2)),/progress/);
  assert.throws(reader.snapshot);
  resume(event());
  assert.equal(await operation,'applied');
});

test('truncated audit and concurrent restore reads fail closed',async()=>{
  const {reader,store}=lab(),prior=reader();
  store(event(1),event(2));await prior.sync(ref(2));
  const saved=await prior.checkpoint();
  for(const audit of [[],saved.audit.slice(1),saved.audit.slice(0,1)]){
    const target=reader();
    await assert.rejects(target.restore({...saved,audit}),/incomplete audit/);
    assert.throws(target.snapshot);
  }
  let resume;
  const gate=new Promise(resolve=>resume=resolve);
  const fresh=revisionReader({head,readRevision:async r=>{await gate;return event(r.revision)},validatePayload(){}});
  const task=fresh.restore(saved);
  assert.throws(fresh.snapshot);
  await assert.rejects(fresh.checkpoint());
  await assert.rejects(fresh.sync(ref(3)),/restore in progress/);
  assert.throws(()=>fresh.advanceHead({...head,worldMs:6000}));
  resume();await task;
  assert.deepEqual(await fresh.checkpoint(),saved);
});
