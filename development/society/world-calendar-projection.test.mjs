import test from 'node:test';
import assert from 'node:assert/strict';
import {projectWorldCalendar} from './world-calendar-projection.mjs';

const day=86400000;
const anchor={version:1,revision:'display-2000-v1',anchorWorldMs:500000,
 anchorDisplayMs:Date.UTC(1999,11,31,16)};

test('maps sampled anchor to January 1, 2000 local UTC+8 and preserves both directions',()=>{
 const first=projectWorldCalendar(anchor.anchorWorldMs,anchor);
 const later=projectWorldCalendar(anchor.anchorWorldMs+day+42,anchor);
 const before=projectWorldCalendar(anchor.anchorWorldMs-1,anchor);
 assert.deepEqual(first,{revision:anchor.revision,displayInstantMs:anchor.anchorDisplayMs,localIso:'2000-01-01T00:00:00.000+08:00'});
 assert.equal(later.localIso,'2000-01-02T00:00:00.042+08:00');
 assert.equal(later.displayInstantMs-first.displayInstantMs,day+42);
 assert.equal(before.localIso,'1999-12-31T23:59:59.999+08:00');
});

test('immutable sampling at pause and explicit revised configuration',()=>{
 const paused=Object.freeze({worldMs:500002,rate:50,paused:true});
 const original=Object.freeze({...anchor});
 assert.deepEqual(projectWorldCalendar(paused.worldMs,original),projectWorldCalendar(paused.worldMs,original));
 const revised=Object.freeze({...original,revision:'display-2001-v2',anchorWorldMs:paused.worldMs,
  anchorDisplayMs:Date.UTC(2000,11,31,16)});
 assert.equal(projectWorldCalendar(paused.worldMs,revised).localIso,'2001-01-01T00:00:00.000+08:00');
 assert.equal(projectWorldCalendar(paused.worldMs,revised).revision,'display-2001-v2');
 assert.equal(projectWorldCalendar(paused.worldMs,original).localIso,'2000-01-01T00:00:00.002+08:00');
});

test('invalid configurations and date overflows return null without inventing a fallback',()=>{
 for(const bad of [null,[],{}, {...anchor,version:2},{...anchor,revision:'?'},{...anchor,anchorWorldMs:NaN},
                   {...anchor,anchorDisplayMs:'2000-01-01'},{...anchor,anchorDisplayMs:8640000000000000},
                   {...anchor,anchorDisplayMs:Infinity}]){
  assert.equal(projectWorldCalendar(anchor.anchorWorldMs,bad),null);
 }
 for(const value of [undefined,NaN,Infinity,0.5,'500000',Number.MAX_SAFE_INTEGER]){
  assert.equal(projectWorldCalendar(value,anchor),null);
 }
});
