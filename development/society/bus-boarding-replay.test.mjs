import assert from 'node:assert/strict';
import test from 'node:test';
import {makeBusBoardingReplayReader} from './bus-boarding-replay.mjs';
const actor={worldId:'test-world',accountId:'test-user',characterId:'test-character',generation:1};
const run={runId:'test-run-53',routeId:'test-line',vehicleId:'test-vehicle',from:'甲站',to:'乙站',departMotion:1000,arrivalMotion:2000};
const row=Object.freeze({id:'test-existing-receipt',actor:Object.freeze(actor),run:Object.freeze(run),
 status:'aboard',proofKind:'world63-verified-right-door',doorProofId:'test-issued-proof',boardedMotion:995});
const args={actor,run,nowMotion:1200};
test('same authenticated character and immutable run reuse one existing receipt, never write or settle',async()=>{
 let reads=0,writes=0;
 const store=Object.freeze({readRecord:async q=>{reads++;assert.deepEqual(q,{actor,runId:run.runId});return row},
 write(){writes++},settle(){writes++}});
 const replay=makeBusBoardingReplayReader(store);
 const first=await replay(args),second=await replay({...args,actor:{...actor}});
 assert.deepEqual(first,{status:'aboard',replay:true,receiptId:row.id,runId:run.runId,vehicleId:run.vehicleId,from:run.from,to:run.to});
 assert.deepEqual(second,first);assert.equal(reads,2);assert.equal(writes,0);
});
test('mismatched player life, vehicle, direction or cycle never attaches a stale receipt',async()=>{
 const replay=makeBusBoardingReplayReader({readRecord:async()=>row});
 for(const v of [{accountId:'different-user'},{generation:2},{worldId:'different-world'},{characterId:'different-character'}])
  assert.equal((await replay({...args,actor:{...actor,...v}})).status,'not-confirmed');
 for(const v of [{runId:'test-run-54'},{vehicleId:'different-vehicle'},{from:run.to,to:run.from},{arrivalMotion:2100}])
  assert.equal((await replay({...args,run:{...run,...v}})).status,'not-confirmed');
});
test('signed clock must place already-boarded player before arrival; no stored proof means no passenger',async()=>{
 const rr=r=>makeBusBoardingReplayReader({readRecord:async()=>r});
 assert.equal((await rr(row)({...args,nowMotion:994})).status,'inactive');
 assert.equal((await rr(row)({...args,nowMotion:2000})).status,'inactive');
 for(const value of [null,{...row,status:'alighted'},{...row,proofKind:'client-visible'},{...row,doorProofId:null},{...row,boardedMotion:1000}])
  assert.equal((await rr(value)(args)).status,'not-confirmed');
});
