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
  assert.equal(endOfDay.nextTransitionWorldMs, 24 * hour);
});
test('custom profile must cover one complete day', () => {
  const profile = { phases: [
    { startMinute: 0, endMinute: 720, phase: 'a', intent: 'a', location: 'a' },
    { startMinute: 720, endMinute: 1440, phase: 'b', intent: 'b', location: 'b' }
  ]};
  assert.equal(getNpcSchedule(720 * 60_000 - 1, profile).nextTransitionWorldMs, 720 * 60_000);
  assert.equal(getNpcSchedule(720 * 60_000, profile).phase, 'b');
  assert.throws(() => getNpcSchedule(0, { phases: [] }), /invalid_phases/);
  assert.throws(() => getNpcSchedule(0, { phases: [{ startMinute: 0, endMinute: 1, phase: 'a', intent: 'a', location: 'a' }] }), /phases_must_cover_day/);
});
test('inputs and offsets are bounded', () => {
  assert.throws(() => getNpcSchedule(-1), /invalid_world_ms/);
  assert.throws(() => getNpcSchedule(1.2), /invalid_world_ms/);
  for (const offset of [-841, 841, 0.5]) {
    assert.throws(() => getNpcSchedule(0, { timezoneOffsetMinutes: offset }), /invalid_timezone_offset/);
  }
  assert.throws(() => getNpcSchedule(Number.MAX_SAFE_INTEGER + 1), /invalid_world_ms/);
});

test('transitions align to local boundaries, including a previous local day', () => {
  for (const offset of [-840, -330, 0, 345, 480, 840]) {
    const options = { timezoneOffsetMinutes: offset };
    for (const end of [6, 9, 12, 14, 18, 21, 24]) {
      const boundary = (24 + end) * hour - offset * 60_000;
      const before = getNpcSchedule(boundary - 1, options);
      const after = getNpcSchedule(boundary, options);
      assert.equal(before.nextTransitionWorldMs, boundary);
      assert.equal(before.localDay, 1);
      assert.equal(before.dayStartWorldMs, 24 * hour - offset * 60_000);
      assert.equal(after.localDay, end === 24 ? 2 : 1);
      assert.notEqual(after.phase, before.phase);
      assert.ok(after.nextTransitionWorldMs > boundary);
    }
  }
  const previous = getNpcSchedule(0, { timezoneOffsetMinutes: -330 });
  assert.equal(previous.localDay, -1);
  assert.equal(previous.minuteOfDay, 1110);
  assert.equal(previous.dayStartWorldMs, -1110 * 60_000);
  assert.equal(previous.nextTransitionWorldMs, 150 * 60_000);
});

test('reject invalid profiles and unrepresentable next transitions', () => {
  for (const value of [null, false, 3, [], 'work']) {
    assert.throws(() => getNpcSchedule(0, value), /invalid_profile/);
  }
  assert.throws(() => getNpcSchedule(0, { timezoneOffsetMinutes: null }), /invalid_timezone_offset/);
  assert.throws(() => getNpcSchedule(0, { phases: null }), /invalid_phases/);
  assert.throws(() => getNpcSchedule(Number.MAX_SAFE_INTEGER), /transition_out_of_range/);
  const day = [{ startMinute: 0, endMinute: 1440, phase: 'work', intent: '   ', location: 'office' }];
  assert.throws(() => getNpcSchedule(0, { phases: day }), /invalid_phase/);
});
