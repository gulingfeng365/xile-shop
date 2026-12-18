import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkNpcWorkArrival} from '../development/society/npc-arrival-authority.mjs';

const shift=Object.freeze({worldScope:'synthetic-world',epochId:'epoch-a',epochMs:200,
  npcId:'npc-a',workplaceId:'work-a',workZoneId:'zone-a',assignmentRevision:'rev-3',
  routeRevision:'rev-7',shiftId:'shift-7',startsAt:800,endsAt:1500,nowMs:1100,maxObservationAgeMs:100});
const record=Object.freeze({worldScope:shift.worldScope,epochId:shift.epochId,epochMs:shift.epochMs,
  npcId:shift.npcId,workplaceId:shift.workplaceId,workZoneId:shift.workZoneId,
  assignmentRevision:shift.assignmentRevision,routeRevision:shift.routeRevision,
  shiftId:shift.shiftId,phase:'at-workplace',sequence:3,arrivedAt:900,observedAt:1000});
const withRecord=(override={})=>async()=>({...record,...override});
const reason=async(read,why,context=shift)=>assert.deepEqual(await checkNpcWorkArrival(context,read),
  {status:'unverified',reason:why});

test('fresh same-shift authority; query cannot filter out a newer phase',async()=>{
  assert.deepEqual(await checkNpcWorkArrival(shift,async args=>{
    assert.deepEqual(args,{worldScope:shift.worldScope,epochId:shift.epochId,epochMs:shift.epochMs,npcId:shift.npcId});
    return record;
  }),{status:'arrived',arrivedAt:900,observedAt:1000,sequence:3});
});
test('checkpoint closed without producer, even with a plan and cached point',async()=>{
  await reason(undefined,'no-server-movement-source',{...shift,activity:'working',x:8,y:3,plan:'arrived'});
  await reason(async()=>({expected:'arrived',x:8,y:3}),'observation-scope-mismatch');
});
test('prior shift, reset world, wrong NPC, changed job, entrance zone or route',async()=>{
  for(const key of ['worldScope','epochId','epochMs','npcId','shiftId','workplaceId','workZoneId','assignmentRevision','routeRevision']){
    await reason(withRecord({[key]:'previous'}),'observation-scope-mismatch');
  }
});
test('same shift stale, future or before shift start cannot count',async()=>{
  await reason(withRecord({observedAt:999}),'stale-server-observation');
  await reason(withRecord({observedAt:1101}),'invalid-observation-time');
  await reason(withRecord({arrivedAt:799}),'invalid-observation-time');
  await reason(withRecord({sequence:0}),'invalid-observation-time');
  await reason(withRecord({arrivedAt:1010}),'invalid-observation-time');
});
test('newer departure or en-route state is not arrival',async()=>{
  for(const phase of ['en-route','departed','blocked'])await reason(withRecord({phase,sequence:4}),'not-observed-at-workplace');
});
test('read failure, no record or invalid context are unverified, never absent',async()=>{
  await reason(async()=>{throw Error('unavailable')},'server-movement-unavailable');
  await reason(async()=>null,'no-server-observation');
  await reason(withRecord(),'not-current-shift',{...shift,nowMs:1500});
  await reason(withRecord(),'invalid-context',{...shift,maxObservationAgeMs:0});
});
