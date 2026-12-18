import test from 'node:test';
import assert from 'node:assert/strict';
import {recordConfirmedBusClock,confirmedBusClockForResume} from './confirmed-bus-service-phase.mjs';

const authority=(clock={},worldEpoch='fixture-world:1')=>({ok:true,worldEpoch,clock:{
 protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:4,
 worldMs:52_000_000,motionMs:12_300,...clock,
}});

test('1.5× boarding and resume keep physical phase separate from calendar time',()=>{
 const boarded=recordConfirmedBusClock(authority());
 assert.equal(boarded.boardedWorldMs,52_000_000);
 assert.equal(boarded.boardedMotionMs,12_300);
 assert.notEqual(boarded.boardedMotionMs,boarded.boardedWorldMs/50);
 assert.deepEqual(confirmedBusClockForResume(authority({
  worldMs:52_000_150,motionMs:12_400,
 }),boarded), {boardedPhase:12_300,phase:12_400,paused:false});
});

test('no current trusted dual-phase sample or legacy-only receipt means no resume',()=>{
 const boarded=recordConfirmedBusClock(authority());
 assert.equal(recordConfirmedBusClock({ok:true,worldEpoch:'fixture',clock:{worldMs:55,paused:false,rate:50}}),null);
 assert.equal(recordConfirmedBusClock(authority({motionMs:undefined})),null);
 assert.equal(confirmedBusClockForResume(authority(),{boardedWorldMs:52_000_000}),null);
 assert.equal(confirmedBusClockForResume({ok:false,clock:authority().clock,worldEpoch:'fixture-world:1'},boarded),null);
});

test('pause blocks new boarding but returns authoritative frozen phase for existing seat',()=>{
 const boarded=recordConfirmedBusClock(authority());
 const paused=authority({paused:true,rate:0,revision:5});
 assert.equal(recordConfirmedBusClock(paused),null);
 assert.deepEqual(confirmedBusClockForResume(paused,boarded),
  {boardedPhase:12_300,phase:12_300,paused:true});
});

test('reject stale revision, reversed clocks and another world even when its motion matches',()=>{
 const boarded=recordConfirmedBusClock(authority());
 for(const candidate of [
  authority({revision:3}),authority({motionMs:12_299}),
  authority({worldMs:51_999_999}),authority({},'fixture-world:2'),
 ])assert.equal(confirmedBusClockForResume(candidate,boarded),null);
});
