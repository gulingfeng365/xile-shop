import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clinicPilotPlot, clinicPilotScope, createClinicPilot} from './world63-g07-public-clinic.mjs';
import {minute} from './world63-g07-public-pilot-space.mjs';

const opening = Date.UTC(2026, 11, 21, 0);
const spot = (x, y) => ({room: clinicPilotPlot + ':1', x, y});
const front = spot(420, 250);
const waiting = spot(420, 290);

function fixture(options = {}) {
  let duty = {doctor: 1, nurse: 1, receptionist: 1};
  let proofPlot = clinicPilotPlot;
  const clinic = createClinicPilot({
    readDuty: at => ({scope: clinicPilotScope, plotId: proofPlot, at, onDuty: duty}), ...options
  });
  let seq = 0;
  return {
    clinic,
    op(actor, action, elapsed = 0, position = front, id = 'request-' + ++seq) {
      return clinic.act(actor, {action, requestId: id}, {now: opening + elapsed * minute, spot: position});
    },
    roster(next) { duty = next; },
    venue(id) { proofPlot = id; }
  };
}

test('reuses the mapped hospital door, public indoor positions and actual waiting points', () => {
  const {clinic} = fixture();
  const view = clinic.view('one', opening);
  assert.deepEqual(view.facility.streetPosition, [7893688, 8350736]);
  assert.equal(view.facility.room, 'district-0-4:1');
  assert.deepEqual(view.stations, {register: [396, 250], waiting: [420, 290], consult: [420, 250]});
  assert.equal(view.capacity.waitingSeats, 3);
  assert.equal(view.capacity.hospitalBeds, null);
});

test('opens and closes on the game clock and requires arrival at the correct counter', () => {
  const {op} = fixture();
  assert.equal(op('one', 'register', -1).reason, 'closed');
  assert.equal(op('one', 'register', 0, {...front, room: 'street'}).reason, 'registration-desk-required');
  assert.equal(op('one', 'register', 0, {...front, room: 'district-1-4:1'}).reason, 'registration-desk-required');
  assert.equal(op('one', 'register', 0, spot(420, 490)).reason, 'registration-desk-required');
  assert.equal(op('one', 'register').view.own.status, 'waiting');
  assert.equal(op('one', 'call', 600, waiting).reason, 'closed');
});

test('queues FIFO and limits concurrent appointments, inventory and replay', () => {
  const {op, clinic} = fixture({stock: 1});
  const one = op('one', 'register', 0, front, 'register-once');
  assert.equal(one.view.own.number, 1);
  assert.equal(op('one', 'register', 0, front, 'register-once').replayed, true);
  assert.equal(op('one', 'cancel', 0, front, 'register-once').reason, 'request-conflict');
  const two = op('two', 'register', 1);
  assert.equal(two.view.own.ahead, 1);
  assert.equal(op('two', 'call', 2, waiting).reason, 'wait-your-turn');
  const started = op('one', 'call', 3, waiting);
  assert.equal(started.view.own.status, 'called');
  assert.equal(started.view.capacity.freeConsultations, 0);
  assert.equal(op('two', 'call', 3, waiting).reason, 'no-consultation-capacity');
  assert.equal(op('one', 'complete', 17).reason, 'visit-in-progress');
  const result = op('one', 'complete', 18, front, 'care-once');
  assert.deepEqual(result.view.own.receipt, {
    visitNumber: 1, completedAt: opening + 18 * minute, observedWaitMinutes: 3,
    healthBefore: 50, healthAfter: 85, energyBefore: 40, energyAfter: 80,
    treatmentStockUsed: 1, officialCharge: 0
  });
  assert.equal(op('one', 'complete', 19, front, 'care-once').replayed, true);
  assert.equal(clinic.view('two', opening + 19 * minute).own.receipt, null);
  assert.equal(result.view.activity.meanObservedWaitMinutes, 3);
  assert.equal(result.view.activity.completed, 1);
  assert.equal(result.view.capacity.treatmentStock, 0);
  assert.equal(op('two', 'call', 19, waiting).reason, 'no-consultation-capacity');
});

test('missing evidence, staff, equipment and departure during a visit limit actual capacity', () => {
  const {clinic, op, roster, venue} = fixture();
  venue('district-1-4');
  assert.equal(clinic.view('one', opening).capacity.staffedConsultations, null);
  assert.equal(op('one', 'register').reason, 'duty-unverified');
  venue(clinicPilotPlot);
  roster({doctor: 1, nurse: 0, receptionist: 0});
  assert.equal(op('one', 'register').reason, 'no-receptionist');
  roster({doctor: 1, nurse: 0, receptionist: 1});
  assert.equal(op('one', 'register').ok, true);
  assert.equal(op('one', 'call', 1, waiting).reason, 'no-consultation-capacity');
  roster({doctor: 2, nurse: 2, receptionist: 1});
  assert.equal(op('one', 'call', 2, waiting).view.capacity.staffedConsultations, 1);
  roster({doctor: 0, nurse: 2, receptionist: 1});
  assert.equal(op('one', 'complete', 17).reason, 'no-consultation-capacity');
  const unequipped = fixture({examKits: 0});
  assert.equal(unequipped.op('one', 'register').ok, true);
  assert.equal(unequipped.op('one', 'call', 1, waiting).reason, 'no-consultation-capacity');
});

test('seats are limited, cancellation releases a seat and overdue tickets expire', () => {
  const {clinic, op} = fixture();
  for (const name of ['one', 'two', 'three']) assert.equal(op(name, 'register').ok, true);
  assert.equal(op('four', 'register').reason, 'waiting-area-full');
  assert.equal(op('two', 'cancel').view.own.status, 'cancelled');
  assert.equal(op('four', 'register').ok, true);
  assert.equal(op('one', 'call', 1, waiting).ok, true);
  assert.equal(clinic.view('one', opening + 46 * minute).own.status, 'expired');
  assert.equal(clinic.view('three', opening + 119 * minute).activity.oldestWaitingMinutes, 119);
  assert.equal(clinic.view('three', opening + 120 * minute).own.status, 'expired');
  assert.equal(op('five', 'register', 120).view.activity.waiting, 1);
});

test('a second visit continues the same isolated condition and cannot treat the healthy sample again', () => {
  const {op} = fixture();
  assert.equal(op('one', 'register').ok, true);
  assert.equal(op('one', 'call', 0, waiting).ok, true);
  assert.equal(op('one', 'complete', 15).view.own.receipt.healthAfter, 85);
  assert.equal(op('one', 'register', 16).ok, true);
  assert.equal(op('one', 'call', 16, waiting).ok, true);
  const finished = op('one', 'complete', 31);
  assert.equal(finished.view.own.receipt.healthBefore, 85);
  assert.equal(finished.view.own.receipt.healthAfter, 100);
  assert.equal(op('one', 'register', 32).reason, 'care-not-needed');
});

test('a delayed duplicate after 64 commands cannot register another visit', () => {
  const {op} = fixture();
  for (let i = 0; i < 33; i++) {
    assert.ok(op('one', 'register').ok);
    assert.ok(op('one', 'cancel').ok);
  }
  const replay = op('one', 'register', 0, front, 'request-1');
  assert.equal(replay.replayed, true);
  assert.equal(replay.view.activity.waiting, 0);
});
test('a late call cannot consume a slot when completion would be after closing', () => {
  const {op} = fixture();
  assert.ok(op('one', 'register', 585).ok);
  assert.equal(op('one', 'call', 585, waiting).reason, 'insufficient-visit-time');
  assert.equal(op('one', 'cancel', 586).ok, true);
});
