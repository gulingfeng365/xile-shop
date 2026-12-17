import test from 'node:test';
import assert from 'node:assert/strict';
import {attachWorldCalendar} from './world-calendar-feed.mjs';

const baseline=Object.freeze({worldMs:7654321,rate:50,paused:true,deadlines:Object.freeze([7651000,7660000])});
const y1995=Object.freeze({version:1,revision:'era-1995-1',anchorWorldMs:baseline.worldMs,
 anchorDisplayMs:Date.UTC(1994,11,31,16)});

test('adds a 1995 UTC+8 display to the exact paused feed with old deadlines intact',()=>{
 const first=attachWorldCalendar(baseline,y1995);
 const {calendar,...original}=first;
 assert.deepEqual(original,baseline);
 assert.strictEqual(first.deadlines,baseline.deadlines);
 assert.equal(calendar.localIso,'1995-01-01T00:00:00.000+08:00');
 assert.deepEqual(attachWorldCalendar(baseline,y1995),first);
 assert.equal(baseline.calendar,undefined);
});

test('subsequent caller revision can re-anchor without changing authoritative timestamps',()=>{
 const later={...baseline,worldMs:baseline.worldMs+60000,paused:false};
 const repin={...y1995,revision:'era-1996-2',anchorWorldMs:later.worldMs,anchorDisplayMs:Date.UTC(1995,11,31,16)};
 assert.equal(attachWorldCalendar(later,y1995).calendar.localIso,'1995-01-01T00:01:00.000+08:00');
 const view=attachWorldCalendar(later,repin);
 assert.equal(view.calendar.localIso,'1996-01-01T00:00:00.000+08:00');
 assert.equal(view.calendar.revision,'era-1996-2');
 assert.equal(view.worldMs,later.worldMs);
 assert.equal(view.rate,baseline.rate);
 assert.strictEqual(view.deadlines,baseline.deadlines);
});

test('bad projection replaces any stale calendar but leaves authority unchanged',()=>{
 const sample={...baseline,calendar:{localIso:'stale'}};
 assert.deepEqual(attachWorldCalendar(sample,{...y1995,version:2}),{...baseline,calendar:null});
 assert.deepEqual(attachWorldCalendar(baseline,null),{...baseline,calendar:null});
 assert.equal(attachWorldCalendar({worldMs:'7654321'},y1995),null);
 assert.equal(attachWorldCalendar(null,y1995),null);
});
