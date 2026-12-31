import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSchoolPilot, schoolPilotPlot, schoolPilotScope} from './world63-g07-public-school.mjs';
import {minute} from './world63-g07-public-pilot-space.mjs';

const opening = Date.UTC(2026, 11, 21, 0);
const desk = {room: schoolPilotPlot + ':1', x: 420, y: 250};
const seat = {...desk, x: 193, y: 248};
const schoolDay = 1440;

function fixture() {
  let teacher = 1;
  let registrar = 1;
  let sequence = 0;
  const students = new Map([['one', 7], ['two', 9], ['toddler', 4]]);
  const pilot = createSchoolPilot({
    readDuty: at => ({scope: schoolPilotScope, plotId: schoolPilotPlot, teacher, registrar, at}),
    readStudent: id => ({scope: schoolPilotScope, id: 'sample:' + id, age: students.get(id), city: 0})
  });
  return {
    pilot,
    act(actor, action, elapsed = 0, spot = desk, requestId = 'school-' + ++sequence) {
      return pilot.act(actor, {action, requestId}, {now: opening + elapsed * minute, spot});
    },
    duty(nextTeacher, nextRegistrar) {
      teacher = nextTeacher;
      registrar = nextRegistrar;
    }
  };
}

test('uses the existing primary school directory and accessible teaching points', () => {
  const {pilot} = fixture();
  const view = pilot.view('one', opening);
  assert.equal(view.facility.schoolIndex, 0);
  assert.equal(view.facility.name, '喜乐城·杏花旧坊小学');
  assert.deepEqual(view.facility.streetPosition, [7899536.5, 8330736]);
  assert.deepEqual(view.stations, {registration: [420, 250], teacher: [359, 153], seat: [193, 248]});
  assert.equal(view.capacity.mappedClassrooms, 1);
  assert.equal(view.capacity.mappedSeats, 1);
});

test('one verified seat permits one enrollment and reports a second application', () => {
  const {act} = fixture();
  assert.equal(act('one', 'enroll', 0, {...desk, room: 'street'}).reason, 'registration-desk-required');
  assert.equal(act('one', 'enroll', -1).reason, 'closed');
  assert.equal(act('toddler', 'enroll').reason, 'student-eligibility-unverified');
  assert.equal(act('missing', 'enroll').reason, 'student-eligibility-unverified');
  assert.equal(act('one', 'enroll', 0, desk, 'school-enroll').view.own.mastery, 10);
  assert.equal(act('one', 'enroll', 0, desk, 'school-enroll').replayed, true);
  assert.equal(act('one', 'withdraw', 0, desk, 'school-enroll').reason, 'request-conflict');
  const denied = act('two', 'enroll');
  assert.equal(denied.reason, 'no-school-seat');
  assert.deepEqual(denied.view.activity, {enrolled: 1, waitlisted: 1});
  assert.equal(act('two', 'enroll').view.activity.waitlisted, 1);
  assert.equal(act('one', 'withdraw').view.own.status, 'withdrawn');
  assert.deepEqual(act('two', 'enroll').view.activity, {enrolled: 1, waitlisted: 0});
});

test('actual lesson duration, on-duty teacher and presence gate the original coursework credit', () => {
  const {act, duty, pilot} = fixture();
  assert.equal(act('one', 'enroll').ok, true);
  assert.equal(act('one', 'complete-lesson').reason, 'lesson-required');
  assert.equal(act('one', 'start-lesson', 1, {...seat, room: schoolPilotPlot + ':2'}).reason, 'classroom-required');
  assert.equal(act('one', 'start-lesson', 1, seat).view.own.lessonEndsAt, opening + 21 * minute);
  assert.equal(act('one', 'complete-lesson', 20, seat).reason, 'lesson-in-progress');
  duty(0, 1);
  assert.equal(act('one', 'complete-lesson', 21, seat).reason, 'no-teacher');
  assert.equal(pilot.view('one', opening + 21 * minute).own.mastery, 10);
  duty(1, 1);
  const served = act('one', 'complete-lesson', 21, seat, 'school-attend');
  assert.equal(served.view.own.mastery, 39);
  assert.equal(served.view.own.attendance, 1);
  assert.equal(act('one', 'complete-lesson', 22, seat, 'school-attend').replayed, true);
  assert.equal(act('one', 'start-lesson', 22, seat).reason, 'already-taught-today');
  assert.equal(act('one', 'start-lesson', schoolDay, seat).ok, true);
  assert.equal(act('one', 'complete-lesson', schoolDay + 20, seat).view.own.attendance, 2);
  assert.equal(pilot.view('two', opening + (schoolDay + 20) * minute).own, null);
});

test('staffing, late opening and weekends preserve mapped seats and reject unavailable service', () => {
  const {act, duty, pilot} = fixture();
  duty(2, 0);
  assert.equal(act('one', 'enroll').reason, 'no-registrar');
  assert.equal(pilot.view('one', opening).capacity.staffedSeats, 1);
  duty(0, 1);
  assert.equal(act('one', 'enroll').reason, 'no-school-seat');
  assert.equal(pilot.view('one', opening).capacity.mappedSeats, 1);
  duty(1, 1);
  assert.equal(act('one', 'enroll').ok, true);
  assert.equal(act('one', 'start-lesson', 465).reason, 'insufficient-class-time');
  assert.equal(act('two', 'enroll', 5 * schoolDay).reason, 'closed');
});

test('a delayed original registration cannot undo withdrawal after 64 commands', () => {
  const {act} = fixture();
  for (let i = 0; i < 33; i++) {
    assert.ok(act('one', 'enroll').ok);
    assert.ok(act('one', 'withdraw').ok);
  }
  const replay = act('one', 'enroll', 0, desk, 'school-1');
  assert.equal(replay.replayed, true);
  assert.equal(replay.view.own.status, 'withdrawn');
});
