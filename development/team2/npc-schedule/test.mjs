import test from 'node:test';
import assert from 'node:assert/strict';
import { getNpcSchedule } from './schedule.mjs';

const hour = 60 * 60 * 1000;
test('deterministic phases and next transition', () => {
  const atNine = getNpcSchedule(9 * hour);
  assert.equal(atNine.phase, 'work');
  assert.equal(atNine.intent, 'serve_customers');
  assert.equal(atNine.minuteOfDay, 540);
  assert.equal(atNine.nextTransitionWorldMs, 12 * hour);
});
test('timezone offset changes local phase without changing world clock', () => {
  const utcMidnight = getNpcSchedule(0, { timezoneOffsetMinutes: 480 });
  assert.equal(utcMidnight.minuteOfDay, 480);
  assert.equal(utcMidnight.phase, 'commute');
  assert.equal(utcMidnight.nextTransitionWorldMs, 60 * 60 * 1000);
});
test('boundaries roll into the next local day', () => {
  const endOfDay = getNpcSchedule(24 * hour - 1);
  assert.equal(endOfDay.phase, 'home');
  assert.equal(endOfDay.nextTransitionWorldMs, 24 * hour - 1 + 1 * 60 * 1000);
});
test('custom profile must cover one complete day', () => {
  const profile = { phases: [
    { startMinute: 0, endMinute: 720, phase: 'a', intent: 'a', location: 'a' },
    { startMinute: 720, endMinute: 1440, phase: 'b', intent: 'b', location: 'b' }
  ]};
  assert.equal(getNpcSchedule(720 * 60_000, profile).phase, 'b');
  assert.throws(() => getNpcSchedule(0, { phases: [] }), /invalid_phases/);
  assert.throws(() => getNpcSchedule(0, { phases: [{ startMinute: 0, endMinute: 1, phase: 'a', intent: 'a', location: 'a' }] }), /phases_must_cover_day/);
});
test('inputs and offsets are bounded', () => {
  assert.throws(() => getNpcSchedule(-1), /invalid_world_ms/);
  assert.throws(() => getNpcSchedule(1.2), /invalid_world_ms/);
  assert.throws(() => getNpcSchedule(0, { timezoneOffsetMinutes: 841.5 }), /invalid_timezone_offset/);
});
