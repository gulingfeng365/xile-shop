import test from 'node:test';import assert from 'node:assert/strict';import {services,translate,visibleChoices} from '../development/society/world63-pop-multi-service-registry.mjs';
const m=services.logistics,id='test-logistics-action-66';
test('logistics roles use existing server manifest; each role can only move to its actual workstation',()=>{
 for(const [r,allowed] of [['warehouse',['issue']],['courier',['issue','receive']],['dispatcher',['receive']]]) {
  assert.deepEqual(visibleChoices(m,r)['service-task'],allowed);
  for(const a of ['start-commute','advance-commute','check-in','wait-for-shift'])assert.deepEqual(translate(m,r,{action:a,requestId:id}),{action:a,requestId:id});
  for(const choice of ['issue','receive','newsdesk','another-address'])assert.deepEqual(translate(m,r,{action:'service-task',requestId:id,choice}),allowed.includes(choice)?{action:'service-task',task:choice,requestId:id}:null);
 }
 for(const [r,a] of [['warehouse','receive'],['warehouse','sort'],['warehouse','handoff'],['dispatcher','sign']]){
  assert.deepEqual(translate(m,r,{action:a}),{action:a});for(const extra of [{units:999},{bill:'made-up'},{role:'warehouse'},{localId:1},{x:0,y:1}])assert.equal(translate(m,r,{action:a,...extra}),null);
  assert.equal(translate(m,'courier',{action:a}),null);
 }
});
