import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareRequests,overlap} from './work-matched.mjs';

const req=(name,n,durationMs=300000,seats=8)=>({name,n,durationMs,waitMs:20000,arrival:1000,
  boardMs:21000,seats,key:'group',fit:true,segments:[{id:'a',slot:'vehicle/a/0',dockMs:0,m:350}]});

test('a lost connection cannot masquerade as shorter trips, and lost competing requests are visible',()=>{
  const old=[req('common',5),req('A-only',6,7200000)],next=[req('common',5,240000)];
  const {matched,full}=compareRequests(old,next);
  assert.equal(full.plans,5);
  assert.equal(full.meanScheduleGainMs,60000);
  assert.deepEqual(full.firstInBoth,[2,2]);
  assert.deepEqual(full.bothFirstGainMs,[120000,120000]);
  assert.deepEqual(matched.firstInBoth,[5,5]);
  assert.deepEqual(matched.bothFirstGainMs,[300000,300000]);
});

test('tied, anonymous seat allocations have bounds, including slower alternatives',()=>{
  const a=[req('shared',10)],b=[req('shared',10,305000,6)];
  const {matched}=compareRequests(a,b);
  assert.deepEqual(matched.firstInBoth,[4,6]);
  assert.deepEqual(matched.bothFirstGainMs,[-30000,-20000]);
  assert.equal(matched.slower,10);
  assert.equal(matched.before.firstFit,8);
  assert.throws(()=>compareRequests(a,[req('shared',9)]));
  assert.throws(()=>compareRequests([...a,...a],b));
});

test('unmatched plans remain outside the paired duration and irreversible coverage loss stays explicit',()=>{
  const make=(key,workers,reason)=>({key,workers,district:'d',walkMinutes:20,events:[workers,workers],
    options:[{from:'a-from',to:'a-to',reason,arms:[0,1].map(()=>({segments:['s']}))}]});
  const a={records:[make('old',4),make('both',2,'not-walkable')]};
  const b={records:[make('both',2),make('new',3)]};
  assert.deepEqual(overlap(a,b,'settlement'),{both:{profiles:1,workers:2,plans:4},
    onlyBefore:{profiles:1,workers:4,plans:8},onlyAfter:{profiles:1,workers:3,plans:6}});
  assert.equal(overlap(a,b,'approach').both.workers,0);
  assert.throws(()=>overlap(a,{records:[make('both',3)]},'settlement'));
  const q=compareRequests([req('old',1)],[req('new',2)]);
  assert.equal(q.full.meanScheduleGainMs,null);assert.equal(q.matched.plans,0);
});
