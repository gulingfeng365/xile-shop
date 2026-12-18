import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {readFirmDispatchSummary} from './firm-dispatch-summary.mjs';

const b='fixture-firm-owner',prior='previous-owner',other='unrelated-ordinary-member';
const sell={owner:b,at:100,product:6,units:1,direction:'sent',partner:'synthetic counterparty A',amount:30};
const buy={...sell,at:101,direction:'received',partner:'synthetic counterparty B',amount:32,output:2};
const scope={firmIndex:18,viewerUid:b,worldVersion:10};
function fixture(t,receipts,owner=b){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(readFileSync(new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8'));
 sql.prepare("INSERT INTO society_world VALUES(1,10,?)").run('{"format":2}');
 sql.prepare("INSERT INTO society_entities VALUES('firms','18',7,?)")
  .run(JSON.stringify({owner,dispatchReceipts:receipts,cash:900,walletLedger:[{kind:'test-grant',amount:999}]}));
 sql.prepare("INSERT INTO society_entities VALUES('firms','19',7,?)").run(JSON.stringify({owner:other,dispatchReceipts:[sell,buy]}));
 sql.exec('PRAGMA query_only=ON');
 const db={prepare:statement=>({bind:(...args)=>({first:async()=>sql.prepare(statement).get(...args)})})};
 return {sql,db}
}

test('actual v2 firm query reports only retained authorized operating amounts, not profit or wallet',async t=>{
 const {db}=fixture(t,[buy,sell,{...sell,owner:prior,amount:700}]);
 const want={ok:true,scope:'retained-dispatch-only',coverage:'partial',worldVersion:10,firmIndex:18,
  receiptCount:2,dispatchIncome:30,dispatchExpense:32};
 assert.deepEqual(await readFirmDispatchSummary(db,scope),want);
 assert.deepEqual(await readFirmDispatchSummary(db,scope),want);
 for(const q of [{firmIndex:19},{viewerUid:other},{viewerUid:prior},{worldVersion:9}]){
  assert.deepEqual(await readFirmDispatchSummary(db,{...scope,...q}),{ok:false,code:'snapshot-unavailable'});
 }
});
test('unverifiable duplicate, refund-like data and missing amounts do not produce totals',async t=>{
 for(const [rows,code] of [
  [[sell,{...sell}],'receipt-set-ambiguous'],
  [[sell,{...sell,direction:'refund'}],'receipt-set-invalid'],
  [[buy,{...sell,amount:undefined}],'receipt-set-invalid'],
  [Array.from({length:9},(_,i)=>({...sell,at:i})),'receipt-set-invalid'],
  [[{...sell,owner:prior}],'no-retained-receipts'],
  [undefined,'no-retained-receipts'],
 ]){
  const {db}=fixture(t,rows);
  assert.deepEqual(await readFirmDispatchSummary(db,scope),{ok:false,code});
 }
});

test('ahead-of-head firm rows and legacy snapshotted firms do not map to current v2 reports',async t=>{
 const {sql,db}=fixture(t,[sell]);
 // Modify only this synthetic setup, then turn query-only back on before either read.
 sql.exec('PRAGMA query_only=OFF; UPDATE society_entities SET revision=11; PRAGMA query_only=ON');
 assert.deepEqual(await readFirmDispatchSummary(db,scope),{ok:false,code:'snapshot-unavailable'});
 sql.exec('PRAGMA query_only=OFF; UPDATE society_entities SET revision=10; UPDATE society_world SET body=\'{"format":1}\'; PRAGMA query_only=ON');
 assert.deepEqual(await readFirmDispatchSummary(db,scope),{ok:false,code:'snapshot-unavailable'});
});
