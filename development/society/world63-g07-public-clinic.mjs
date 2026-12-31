import {address, shiftMs} from '../../site/city2d-jobs.js';
import {atWork} from './attendance.mjs';
import {recover} from './habits.mjs';
import {performFormalClinicCare} from './world63-formal-clinic.mjs';
import {isOpen, minute, nearStation, pilotWorkplace, publicAddress} from './world63-g07-public-pilot-space.mjs';

export const clinicPilotScope = 'g07-isolated-outpatient';
export const clinicPilotPlot = address(0, 4).id;
const hours = {days: [0, 1, 2, 3, 4, 5, 6], startMinute: 480, endMinute: 1080};
const visitMinutes = 15;
const waitLimit = 120 * minute;
const callLimit = 45 * minute;
const roles = ['receptionist', 'doctor', 'nurse'];
const count = n => Number.isSafeInteger(n) && n >= 0;
const actions = new Set(['register', 'call', 'complete', 'cancel']);
const refusal = (reason, view) => ({ok: false, reason, view});
const pending = row => row?.status === 'waiting' || row?.status === 'called';

function currentDuty(readDuty, now) {
  const sample = readDuty(now);
  if (sample?.scope !== clinicPilotScope || sample.plotId !== clinicPilotPlot ||
      sample.at !== now || !roles.every(role => count(sample.onDuty?.[role]))) return null;
  return Object.fromEntries(roles.map(role => [role, sample.onDuty[role]]));
}

export function createClinicPilot({readDuty, examKits = 1, stock = 12} = {}) {
  if (typeof readDuty !== 'function' || !count(examKits) || !count(stock)) {
    throw new TypeError('无效的隔离门诊排班或物资');
  }
  const {space, reachable} = pilotWorkplace(clinicPilotPlot);
  const intake = reachable.find(station => station.key === 'intake');
  const consult = reachable.find(station => station.key === 'service');
  const waiting = reachable.find(station => station.key === 'waiting');
  if (!intake || !consult || !waiting) throw new Error('门诊挂号、候诊或诊室不可到达');
  const waitingSeats = reachable.filter(station => station.kind === 'visitor' && station.key !== 'companion').length;
  const facility = publicAddress(space);
  const appointments = new Map();
  const patients = new Map();
  const requests = new Map();
  let nextNumber = 0;
  let completed = 0;
  let totalWait = 0;
  let longestWait = 0;
  let lastCommandAt = 0;

  function activeAt(row, now) {
    if (!pending(row)) return false;
    return row.status === 'waiting' ? now - row.registeredAt < waitLimit : now - row.calledAt < callLimit;
  }

  function liveRows(now) {
    return [...appointments.values()].filter(row => activeAt(row, now))
      .sort((a, b) => a.number - b.number);
  }

  function snapshot(actor, now) {
    const duty = currentDuty(readDuty, now);
    const open = isOpen(now, hours);
    const rows = liveRows(now);
    const queue = rows.filter(row => row.status === 'waiting');
    const inService = rows.filter(row => row.status === 'called');
    const slots = duty && (open ? Math.min(duty.doctor, duty.nurse, examKits, 1, stock) : 0);
    const row = appointments.get(actor);
    let own = null;
    if (row) {
      const status = pending(row) && !activeAt(row, now) ? 'expired' : row.status;
      const ahead = status === 'waiting' ? queue.findIndex(entry => entry.number === row.number) : null;
      const untilReady = inService.length ? Math.max(0, inService[0].readyAt - now) : 0;
      const estimate = ahead !== null && slots > 0 && ahead + inService.length < stock ?
        Math.ceil(untilReady / minute) + ahead * visitMinutes : null;
      own = {
        number: row.number, status, ahead, estimatedWaitMinutes: estimate,
        registeredAt: row.registeredAt, calledAt: row.calledAt ?? null,
        readyAt: row.readyAt ?? null, receipt: row.receipt ? {...row.receipt} : null
      };
    }
    return {
      scope: clinicPilotScope, official: false, now, open,
      facility: structuredClone(facility), hours: structuredClone(hours),
      stations: {register: [...intake.position], waiting: [...waiting.position], consult: [...consult.position]},
      capacity: {
        duty, waitingSeats, examKits, consultationStations: 1, staffedConsultations: slots,
        freeConsultations: slots === null ? null : Math.max(0, slots - inService.length),
        treatmentStock: stock, hospitalBeds: null
      },
      activity: {
        waiting: queue.length, inService: inService.length, completed,
        oldestWaitingMinutes: queue.length ? Math.floor((now - queue[0].registeredAt) / minute) : null,
        meanObservedWaitMinutes: completed ? Math.round(totalWait / completed / minute) : null,
        longestObservedWaitMinutes: completed ? Math.ceil(longestWait / minute) : null
      },
      own
    };
  }

  function apply(actor, operation, now, spot, v) {
    const row = appointments.get(actor);
    if (operation === 'cancel') {
      if (!activeAt(row, now)) return 'no-current-visit';
      row.status = 'cancelled';
      return null;
    }
    if (!v.open) return 'closed';
    if (!v.capacity.duty) return 'duty-unverified';
    if (operation === 'register') {
      if (!nearStation(spot, intake, 32)) return 'registration-desk-required';
      if (activeAt(row, now)) return 'already-registered';
      if (!v.capacity.duty.receptionist) return 'no-receptionist';
      if (v.activity.waiting >= waitingSeats) return 'waiting-area-full';
      const person = patients.get(actor);
      if (person?.health === 100 && person.energy > 60) return 'care-not-needed';
      appointments.set(actor, {number: ++nextNumber, status: 'waiting', registeredAt: now});
      return null;
    }
    if (!activeAt(row, now)) return 'no-current-visit';
    if (operation === 'call') {
      if (!nearStation(spot, waiting, 48)) return 'waiting-area-required';
      if (row.status !== 'waiting' || v.own.ahead !== 0) return 'wait-your-turn';
      if (!v.capacity.freeConsultations) return 'no-consultation-capacity';
      if (!isOpen(now + visitMinutes * minute, hours)) return 'insufficient-visit-time';
      row.status = 'called';
      row.calledAt = now;
      row.readyAt = now + visitMinutes * minute;
      return null;
    }
    if (row.status !== 'called') return 'call-required';
    if (!nearStation(spot, consult)) return 'consultation-desk-required';
    if (now < row.readyAt) return 'visit-in-progress';
    if (!v.capacity.staffedConsultations) return 'no-consultation-capacity';
    const person = structuredClone(patients.get(actor) ??
      {cid: 'g07-patient-' + row.number, generation: 1, health: 50, energy: 40});
    const firm = {sector: 4, city: 0, stock, cash: 0, open: true};
    const firms = [];
    firms[4] = firm;
    const visit = performFormalClinicCare(
      {now, tick: Math.floor(now / shiftMs), people: {patient: person}, firms},
      'patient', 4, 'g07-visit-' + row.number, {recover, atHospital: atWork, serverSpot: spot}
    );
    if (!visit.ok) return 'care-unavailable';
    stock = firm.stock;
    patients.set(actor, person);
    const wait = row.calledAt - row.registeredAt;
    completed++;
    totalWait += wait;
    longestWait = Math.max(wait, longestWait);
    row.status = 'completed';
    row.receipt = {
      visitNumber: row.number, completedAt: now, observedWaitMinutes: Math.floor(wait / minute),
      healthBefore: visit.receipt.healthBefore, healthAfter: person.health,
      energyBefore: visit.receipt.energyBefore, energyAfter: person.energy,
      treatmentStockUsed: visit.receipt.stockUsed, officialCharge: 0
    };
    return null;
  }

  return {
    view(actor, now) {
      if (!count(now)) throw new TypeError('无效的门诊试点时钟');
      return snapshot(actor, now);
    },
    act(actor, command, {now, spot} = {}) {
      if (typeof actor !== 'string' || !actor || !count(now) || now < lastCommandAt ||
          !actions.has(command?.action) || typeof command.requestId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(command?.requestId ?? '')) {
        return refusal('invalid-command');
      }
      const actorRequests = requests.get(actor);
      const previous = actorRequests?.get(command.requestId);
      const view = snapshot(actor, now);
      if (previous) return previous === command.action ?
        {ok: true, replayed: true, view} : refusal('request-conflict', view);
      const reason = apply(actor, command.action, now, spot, view);
      if (reason) return refusal(reason, view);
      lastCommandAt = now;
      const history = actorRequests ?? new Map();
      history.set(command.requestId, command.action);
      // Keep successful IDs for the entire lifetime of this in-memory owner.
      requests.set(actor, history);
      return {ok: true, replayed: false, view: snapshot(actor, now)};
    }
  };
}
