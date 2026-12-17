import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from '../../society/preview.mjs';
import {readState,writeState} from '../../society/storage.mjs';
import {processWorld} from '../../society/worker.mjs';
import {appendWorldEvent,recordSocietyReceipt} from '../shark/world-events.mjs';
import {archiveWorldRelay,initializeIsolatedArchive} from '../shark/event-archive.mjs';
import {inspectIsolatedEmploymentReceipts as inspect} from './employment-receipt-signal.mjs';
import {shiftMs} from '../../../site/city2d-jobs.js';

const jan=Date.UTC(2026,0,1)-28800000,feb=Date.UTC(2026,1,1)-28800000,periodKey='2026-01';
async function setup(t){
 const e=sandbox();t.after(()=>e.db.close());
 e.SOCIETY_WORLD_EVENTS='isolated';
 let now=jan;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,revision:1});
 await processWorld(e);
 return {e,set:ms=>{now=ms}};
}
async function save(e,build){
 const row=await readState(e.XILE_DB);
 build(row.state);
 await e.XILE_DB.batch(writeState(e.XILE_DB,row.state,row.version+1,row.previous));
}
function seed(s,{size=50,leavers=10}={}){
 for(let i=0;i<size;i++){
  const actor='fixture-reader-'+i;
  for(let k=0;k<2;k++)appendWorldEvent(s,{kind:'job.started',actor,receipt:'job-'+k,worldMs:jan,data:{firm:6,role:0}});
  if(i<leavers){s.people[actor]={firm:null,role:null,work:null};recordSocietyReceipt(s,{actor,command:{type:'quit',settle:true,request:'settle'},
   worldMs:jan,previousJob:{firm:6,role:0},previousWork:{done:true,escrow:12,elapsed:shiftMs},delta:12});}
 }
}
test('closed month uses verified hot and archived receipts and counts each actor once',async t=>{
 const {e,set}=await setup(t);await initializeIsolatedArchive(e);
 await save(e,s=>seed(s));
 assert.equal((await inspect(e,{periodKey})).reason,'period-not-closed');
 await archiveWorldRelay(e,44);set(feb);
 const result=await inspect(e,{periodKey});
 assert.deepEqual(result,{schema:'xile-freedom-employment-receipts/1',periodKey,scope:'isolated-confirmed-receipts',
  status:'observed',starts:'50-or-more',departures:'10-to-24'});
 assert.deepEqual(await inspect(e,{periodKey}),result);
 assert(!JSON.stringify(result).includes('fixture-reader'));
});
test('below minimum cohort and small categories are suppressed',async t=>{
 const {e,set}=await setup(t);await save(e,s=>seed(s,{size:49,leavers:4}));set(feb);
 assert.equal((await inspect(e,{periodKey})).reason,'insufficient-observed-cohort');
 await save(e,s=>appendWorldEvent(s,{kind:'job.started',actor:'new',receipt:'first',worldMs:jan,data:{firm:6,role:0}}));
 assert.equal((await inspect(e,{periodKey})).departures,null);
 assert.equal((await inspect({...e,SOCIETY:'enabled'},{periodKey})).reason,'isolation-required');
});
test('missing archive rows fail closed',async t=>{
 const {e,set}=await setup(t);await initializeIsolatedArchive(e);await save(e,s=>seed(s));
 await archiveWorldRelay(e,44);set(feb);
 e.db.prepare('DELETE FROM freedom_event_archive WHERE sequence=1').run();
 assert.equal((await inspect(e,{periodKey})).reason,'event-gap');
});

test('a duplicate source under a new sequence invalidates the observed band',async t=>{
 const {e,set}=await setup(t);
 await save(e,s=>{
  seed(s);
  const events=s.worldEventRelay.events,q=events.at(-1),sequence=q.sequence+1;
  events.push({...q,id:'world-event-'+sequence,sequence});
 });
 set(feb);
 assert.equal((await inspect(e,{periodKey})).reason,'event-gap-or-duplicate');
});
