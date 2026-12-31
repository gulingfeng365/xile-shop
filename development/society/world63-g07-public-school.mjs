import {localDay} from '../../site/city2d-leisure.js';
import {schools} from '../../site/city2d-schools.js';
import {schooling} from './qualifications.mjs';
import {isOpen, minute, nearStation, pilotWorkplace, publicAddress} from './world63-g07-public-pilot-space.mjs';

export const schoolPilotScope = 'g07-isolated-primary-school';
export const schoolPilotPlot = 'road-964043736';
const hours = {days: [1, 2, 3, 4, 5], startMinute: 480, endMinute: 960};
const lessonMinutes = 20;
const actions = new Set(['enroll', 'start-lesson', 'complete-lesson', 'withdraw']);
const count = n => Number.isSafeInteger(n) && n >= 0;

export function createSchoolPilot({readDuty, readStudent} = {}) {
  if (typeof readDuty !== 'function' || typeof readStudent !== 'function') {
    throw new TypeError('小学试点需要隔离学龄与排班证据');
  }
  const school = schools.find(entry => entry.id === schoolPilotPlot);
  const {space, reachable} = pilotWorkplace(schoolPilotPlot);
  const desk = reachable.find(station => station.key === 'service');
  const teacher = reachable.find(station => station.key === 'teacher');
  const seat = reachable.find(station => station.key === 'student');
  if (!school || school.stage !== 0 || school.city !== space.city || !desk || !teacher || !seat) {
    throw new Error('小学真实入口、学籍或教室位置无法核验');
  }
  const facility = {...publicAddress(space), schoolIndex: school.index};
  const enrollment = new Map();
  const waitlisted = new Set();
  const requests = new Map();
  let lastCommandAt = 0;

  function identity(actor) {
    const sample = readStudent(actor);
    return sample?.scope === schoolPilotScope && typeof sample.id === 'string' && sample.id &&
      sample.city === space.city && count(sample.age) ? sample : null;
  }

  function snapshot(studentId, now) {
    const sample = readDuty(now);
    const verified = sample?.scope === schoolPilotScope && sample.plotId === schoolPilotPlot &&
      sample.at === now && count(sample.teacher) && count(sample.registrar);
    const staff = verified ? {teacher: sample.teacher, registrar: sample.registrar} : null;
    const open = isOpen(now, hours);
    const day = localDay(now);
    const pupils = [...enrollment.values()].filter(record => record.status === 'enrolled');
    const row = enrollment.get(studentId);
    const student = row?.person.students.child;
    const attendance = student?.coursework?.[school.stage]?.attend ?? 0;
    const operationalSeats = staff ? (open ? Math.min(1, staff.teacher) : 0) : null;
    return {
      scope: schoolPilotScope, official: false, now, open,
      facility: structuredClone(facility), hours: structuredClone(hours),
      stations: {registration: [...desk.position], teacher: [...teacher.position], seat: [...seat.position]},
      capacity: {
        mappedClassrooms: 1, mappedSeats: 1, staffedSeats: operationalSeats,
        freeStaffedSeats: operationalSeats === null ? null : Math.max(0, operationalSeats - pupils.length),
        duty: staff
      },
      activity: {enrolled: pupils.length, waitlisted: waitlisted.size},
      own: row ? {
        status: row.status, mastery: student.mastery, attendance,
        taughtToday: student.attend === day,
        lessonEndsAt: row.lesson?.day === day ? row.lesson.endsAt : null
      } : null
    };
  }

  function apply(student, operation, now, spot, view) {
    if (!student || student.age < 6 || student.age > 11) return 'student-eligibility-unverified';
    const row = enrollment.get(student.id);
    if (!view.open) return 'closed';
    if (!view.capacity.duty) return 'duty-unverified';
    if (operation === 'enroll' || operation === 'withdraw') {
      if (!nearStation(spot, desk, 32)) return 'registration-desk-required';
      if (!view.capacity.duty.registrar) return 'no-registrar';
      if (operation === 'withdraw') {
        if (row?.status !== 'enrolled') return 'enrollment-required';
        row.status = 'withdrawn';
        row.lesson = null;
        return null;
      }
      if (row?.status === 'enrolled') return 'already-enrolled';
      if (!view.capacity.freeStaffedSeats) {
        waitlisted.add(student.id);
        return 'no-school-seat';
      }
      const person = row?.person ?? {energy: 100};
      if (!row) schooling({now}, person, {op: 'enroll', person: 'child', target: school.index}, spot, check);
      enrollment.set(student.id, {status: 'enrolled', person, lesson: null});
      waitlisted.delete(student.id);
      return null;
    }
    if (row?.status !== 'enrolled') return 'enrollment-required';
    if (!view.capacity.duty.teacher) return 'no-teacher';
    // The existing school service point and the separately mapped pupil seat
    // are in the same primary-school classroom on the ground floor.
    if (!nearStation(spot, seat, 28) && !nearStation(spot, desk, 32)) return 'classroom-required';
    if (view.own.taughtToday) return 'already-taught-today';
    const day = localDay(now);
    if (operation === 'start-lesson') {
      if (row.lesson?.day === day) return 'lesson-in-progress';
      const endsAt = now + lessonMinutes * minute;
      if (!isOpen(endsAt, hours)) return 'insufficient-class-time';
      row.lesson = {day, endsAt};
      return null;
    }
    if (row.lesson?.day !== day) return 'lesson-required';
    if (now < row.lesson.endsAt) return 'lesson-in-progress';
    if (row.person.energy < 3) return 'student-energy-insufficient';
    const person = structuredClone(row.person);
    schooling({now}, person, {op: 'attend', person: 'child'}, spot, check);
    row.person = person;
    row.lesson = null;
    return null;
  }

  return {
    view(actor, now) {
      if (!count(now)) throw new TypeError('无效的授课时钟');
      return snapshot(identity(actor)?.id, now);
    },
    act(actor, command, {now, spot} = {}) {
      if (typeof actor !== 'string' || !actor || !count(now) || now < lastCommandAt ||
          !actions.has(command?.action) || typeof command.requestId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(command?.requestId ?? '')) {
        return {ok: false, reason: 'invalid-command'};
      }
      const history = requests.get(actor) ?? new Map();
      const previous = history.get(command.requestId);
      const profile = identity(actor);
      const view = snapshot(profile?.id, now);
      if (previous) return previous.action === command.action && previous.student === profile?.id ?
        {ok: true, replayed: true, view} : {ok: false, reason: 'request-conflict', view};
      const reason = apply(profile, command.action, now, spot, view);
      if (reason) return {ok: false, reason, view: snapshot(profile?.id, now)};
      lastCommandAt = now;
      history.set(command.requestId, {action: command.action, student: profile.id});
      // Keep successful IDs for the entire lifetime of this in-memory owner.
      requests.set(actor, history);
      return {ok: true, replayed: false, view: snapshot(profile?.id, now)};
    }
  };
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}
