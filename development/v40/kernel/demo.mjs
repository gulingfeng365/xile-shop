import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openFixture,anchor,commit,verifyReplay} from './sqlite.mjs';
const a=openFixture(),b=openFixture();
const digest=events=>createHash('sha256').update(JSON.stringify(events)).digest('hex');
const commands=[
  {action:'move',to:'street',requestId:'A1'},
  {action:'move',to:'stockroom',requestId:'A2'},
  {action:'collect',requestId:'A3'},
  {action:'move',to:'shop',requestId:'A4'},
  {action:'deliver',requestId:'A5'}
];
const day=1728000;
try{
  const first=await commit(a,commands);
  await commit(b,commands);
  const retried=await commit(a,commands);
  const batches=[];
  a.setReal(anchor+75*day);
  let result;
  do{
    result=await commit(a);
    batches.push({closed:result.closed,remaining:result.remaining});
  }while(result.remaining);
  for(let i=1;i<=75;i++){b.setReal(anchor+i*day);await commit(b);}
  const off=verifyReplay(a),on=verifyReplay(b);
  assert.deepEqual(off,on);assert.equal(retried.events.length,0);
  const sample={scope:'local G35 SQLite only; synthetic time / identities / stock',node:process.version,
    sqlite:a.db.prepare('SELECT sqlite_version() version').get().version,
    origin:first.snapshot,until:result.snapshot,manual:first.events,manualRetryNewEvents:retried.events.length,
    firstAutonomousSequence:off.events.slice(5,10),offlineBatches:batches,dailyBatches:75,
    events:off.events.length,offlineSHA256:digest(off.events),dailySHA256:digest(on.events),
    replaySame:true,finalStock:off.stock,deliveries:off.deliveries};
  console.log(JSON.stringify(sample,null,2));
}finally{a.close();b.close();}
