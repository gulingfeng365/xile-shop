import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cloneAdvance} from '../src/archive-clone.mjs';
import {available} from '../src/engine.mjs';
import {benchmark} from '../fixtures/archive-run.mjs';

const ledger=()=>[{id:1,period:'a',entry:{amount:200}}];
const receipts=()=>({a:{value:4,rows:[{amount:1}]}});
const module=()=>({opening:1,history:ledger(),receipts:receipts(),state:{pending:2}});
const state=()=>({...module(),fiscal:{cash:50,ledger:ledger(),receipts:receipts()},
  population:{history:ledger(),people:10},housing:module(),households:module(),fiscalRisk:module(),
  economy:{positions:[{stock:10}]}});
const json=x=>JSON.parse(JSON.stringify(x));

test('only owned immutable historical entries are reused, enclosing lists and current accounts are separate',()=>{
 const input=state();
 Object.freeze(input.history[0]);
 const next=cloneAdvance(input,'national',structuredClone);
 assert.equal(JSON.stringify(next),JSON.stringify(input));
 assert.notEqual(next.history[0],input.history[0]);
 input.history[0].entry.amount=13;
 assert.equal(next.history[0].entry.amount,200);
 assert.throws(()=>next.receipts.a.rows[0].amount=0,TypeError);
 assert.throws(()=>next.fiscal.ledger[0].entry.amount=0,TypeError);
 assert.throws(()=>next.population.history[0].entry.amount=0,TypeError);
 next.history.push({id:2,period:'b',entry:{amount:1}});
 next.fiscal.ledger.push({id:2,period:'b',entry:{amount:3}});
 next.economy.positions[0].stock=1;
 next.housing.state.pending=9;
 next.receipts.b={ok:true};
 assert.equal(input.housing.state.pending,2);
 assert.equal(input.economy.positions[0].stock,10);
 assert.equal(input.fiscal.ledger.length,1);
 assert.equal(input.history.length,1);
 assert.equal(input.receipts.b,undefined);
 const again=cloneAdvance(next,'national',structuredClone);
 assert.equal(again.history[0],next.history[0]);
 assert.notEqual(again.history[1],next.history[1]);
 assert.notEqual(again.history,next.history);
 assert.notEqual(again.receipts,next.receipts);
 assert.equal(again.receipts.a,next.receipts.a);
 assert.notEqual(again.receipts.b,next.receipts.b);
 assert.equal(again.fiscal.ledger[0],next.fiscal.ledger[0]);
 assert.notEqual(again.fiscal.ledger[1],next.fiscal.ledger[1]);
 assert.equal(again.housing.history[0],next.housing.history[0]);
 again.fiscal.ledger.shift();
 assert.equal(next.fiscal.ledger.length,2);
});

test('respect the original JSON ledger conversion, even for input from a previous structured copy',()=>{
 const input=state();
 input.fiscal.ledger[0].entry={amount:-0,extra:undefined};
 const initial=cloneAdvance(input,'national',structuredClone);
 const converted=cloneAdvance(initial.fiscal,'fiscal',json);
 assert.deepEqual(converted,json(input.fiscal));
 assert.notEqual(initial.fiscal.ledger[0],converted.ledger[0]);
 assert.equal(converted.ledger[0],cloneAdvance(converted,'fiscal',json).ledger[0]);
 assert.throws(()=>cloneAdvance(input,'state',structuredClone));
 assert.throws(()=>cloneAdvance(input,'unknown',structuredClone));
 assert.throws(()=>cloneAdvance({...input,receipts:[]},'national',structuredClone));
 assert.throws(()=>cloneAdvance({...input,history:{}},'national',structuredClone));
 assert.throws(()=>cloneAdvance({...input,history:[new Map()]},'national',structuredClone));
});

test('pinned isolated run validates a second close and replay against every published digest',{skip:!available()},async()=>{
 const report=await benchmark('archive','baseline',2);
 assert.equal(report.rows,744);
 assert.equal(report.levels[1].chain,report.chain);
 assert.equal(report.horizon,2);
 assert.equal(report.checksum,null);
 assert.equal(report.formal,false);
 await assert.rejects(benchmark('archive','distress',25));
 await assert.rejects(benchmark('unknown','baseline',1));
});

test('stored timings bind both runtimes to the same exact checkpoints, four-level aggregates and code',async()=>{
 const {createHash}=await import('node:crypto'),{readFileSync}=await import('node:fs');
 const {gunzipSync}=await import('node:zlib');
 const read=file=>readFileSync(new URL('../'+file,import.meta.url));
 const archive=JSON.parse(read('evidence/operating/comparison.json'));
 const runs=JSON.parse(read('evidence/archive-runs.json'));
 const records=gunzipSync(read('evidence/operating/periods.jsonl.gz')).toString().trim().split('\n').map(JSON.parse);
 const hash=createHash('sha256');
 for(const file of ['fixtures/archive-run.mjs','fixtures/archive-engine.mjs','src/archive-clone.mjs'])hash.update(read(file));
 const code=hash.digest('hex');
 assert.deepEqual(runs.filter(q=>q.restart).map(q=>q.scenario).sort(),
   ['baseline','demand','distress','supply']);
 assert.deepEqual(runs.filter(q=>q.scenario==='baseline').map(q=>[q.mode,q.restart]),
   [['copy',false],['archive',false],['archive',true]]);
 for(const q of runs){
   const meta=archive.audits.find(a=>a.series==='operating-'+q.scenario&&a.first===1);
   const series=records.filter(a=>a.series===meta.series);
   assert.equal(q.formal,false);assert.equal(q.root,meta.root);assert.equal(q.seed,meta.seed);
   assert.equal(q.pin,meta.pin);assert.equal(q.runner,code);assert.equal(q.chain,meta.chain);
   assert.equal(q.rows,q.horizon*372);assert.equal(q.horizon,meta.last);
   assert.match(q.checksum,/^[0-9a-f]{64}$/);
   if(q.scenario==='baseline')assert.equal(q.checksum,runs[0].checksum);
   assert.deepEqual(q.levels.map(s=>s.i),[1,6,12,24,60,120].filter(i=>i<=q.horizon));
   for(const [i,s] of q.levels.entries()){
     assert.equal(s.chain,series[s.i-1].chain);
     for(const k of ['cpuMs','elapsedMs','peakRssKiB']){
       assert.ok(Number.isSafeInteger(s[k])&&s[k]>0&&s[k]<=q[k]);
       if(i>0)assert.ok(s[k]>=q.levels[i-1][k]);
     }
   }
 }
});
