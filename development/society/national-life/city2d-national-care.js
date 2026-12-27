// Isolated daily projection only. Inputs are a complete roster and fresh venue
// snapshots for one or more cities. Never issue credentials, consume official
// stock, bill patients or mark an NPC present. Feed the prior result back whole.
(function (root) {
  'use strict';
  function count(value, label, max = Number.MAX_SAFE_INTEGER) {
    if (!Number.isSafeInteger(value) || value < 0 || value > max) throw RangeError(label);
    return value;
  }

  // Gameplay assumptions per thousand residents/day, overridable by needsCare.
  // Replay and input ordering do not change which residents need a visit.
  function visit(id, day, age) {
    const rate = age < 6 ? 15 : age < 18 ? 6 : age < 65 ? 8 : 22;
    let h = 2166136261;
    for (const c of day + '/' + id) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    return ((h ^ (h >>> 13)) >>> 0) % 1000 < rate;
  }

  function unique(set, id) {
    if (!(typeof id === 'string' && id.trim()) && !Number.isSafeInteger(id)) throw TypeError('missing id');
    if (set.has(String(id))) throw Error('duplicate id: ' + id);
    set.add(String(id));
    return id;
  }

  function step({day, people, schools = [], hospitals = [], firms, seats = []}, previous) {
    count(day, 'day');
    if (previous && previous.day === day) return previous;
    if (previous && previous.day + 1 !== day) throw RangeError('expected next day');
    const codes = new Map(seats.map((seat, i) => [seat.id, i]));
    const cityIndex = city => count(codes.get(city) ?? city, 'city', 62);
    const groups = new Map(), facilities = [], ids = new Set();
    const groupKey = row => row.city * 7 + (row.stage ?? 6);
    function add(f, kind) {
      if (kind === 'school') count(f.stage, 'stage', 5);
      const row = {id: unique(ids, f.id), city: cityIndex(f.city), kind, used: 0};
      if (kind === 'school') row.stage = f.stage;
      // WORLD_DESIGN defaults are planning limits, not verified staffed capacity.
      row.capacity = count(f.capacity === undefined ? (kind === 'school' ? 850 : 60) : f.capacity, 'capacity');
      if (kind === 'medical' && f.stock !== undefined) row.capacity = Math.min(row.capacity, count(f.stock, 'stock'));
      if (f.sealed || f.open === false) row.capacity = 0;
      facilities.push(row);
      const key = groupKey(row);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    schools.forEach(s => add(s, 'school'));
    // Same indexed firms and sector as performFormalClinicCare. A missing
    // stock or open flag never grants a visit against a raw firm snapshot.
    if (firms) {
      if (hospitals.length) throw Error('supply firms or hospitals');
      firms.forEach((f, i) => {
        if (f?.sector === 4) add({...f, id: i, open: f.open === true, stock: f.stock ?? 0}, 'medical');
      });
    } else hospitals.forEach(f => add(f, 'medical'));

    const incumbents = new Map(), schoolQueue = new Map(), clinicQueue = new Map();
    for (const r of previous?.enrolled ?? []) incumbents.set(r.personId, r);
    for (const r of previous?.waiting ?? []) (r.kind === 'school' ? schoolQueue : clinicQueue).set(r.personId, r);
    const enrolled = [], waiting = [], treated = [], demand = [], populationIds = new Set();
    const summary = {population: 0, unresolved: 0, schoolDemand: 0, medicalDemand: 0,
      waitingSchool: 0, waitingMedical: 0};
    function request(personId, city, stage, old, urgent) {
      const school = stage !== undefined;
      const r = {personId, city, kind: school ? 'school' : 'medical', since: day};
      if (school) r.stage = stage;
      if (urgent) r.urgent = true;
      if (old && old.stage === stage && old.city === city) {
        r.since = old.since;
        if (school && old.facilityId !== undefined) r.facilityId = old.facilityId;
      }
      demand.push(r);
      summary[school ? 'schoolDemand' : 'medicalDemand']++;
    }
    for (const p of people) {
      const id = unique(populationIds, p.cid ?? p.id);
      const age = p.ageAtAuthoritativeWorldMs ?? p.age ?? p.simulationState?.age;
      const city = p.city ?? p.baselineCity;
      summary.population++;
      if (age == null || city == null || p.ageConflict || p.simulationState?.lifecycle === 'canonical-overlay-required') {
        summary.unresolved++;
        continue;
      }
      count(age, 'age');
      const index = cityIndex(city);
      const stage = age < 6 ? undefined : age < 12 ? 0 : age < 15 ? 1 : age < 18 ? 2 : p.educationStage;
      if (stage != null) {
        count(stage, 'educationStage', 5);
        request(id, index, stage, incumbents.get(id) ?? schoolQueue.get(id));
      }
      const prior = clinicQueue.get(id);
      const urgent = p.urgent === true || (p.health != null && p.health <= 30);
      if (urgent || (p.needsCare ?? (prior || (p.health != null && p.health < 70) || visit(id, day, age)))) {
        request(id, index, undefined, prior, urgent || prior?.urgent);
      }
    }

    // Hold existing seats before allocating transfers. Urgent visits precede
    // ordinary visits, then FIFO with stable identity as the final tie breaker.
    const priority = r => r.facilityId !== undefined ? 0 : r.urgent ? 1 : 2;
    demand.sort((a,b) => priority(a) - priority(b) || a.since - b.since ||
      (String(a.personId) < String(b.personId) ? -1 : String(a.personId) > String(b.personId) ? 1 : 0));
    function assign(r, f) {
      f.used++;
      r.facilityId = f.id;
      (r.kind === 'school' ? enrolled : treated).push(r);
    }
    const pending = [];
    for (const r of demand) {
      const current = r.facilityId === undefined ? null :
        groups.get(groupKey(r))?.find(f => f.id === r.facilityId && f.used < f.capacity);
      if (current) assign(r, current);
      else {
        delete r.facilityId;
        pending.push(r);
      }
    }
    for (const r of pending) {
      const site = groups.get(groupKey(r))?.find(f => f.used < f.capacity);
      if (site) assign(r, site);
      else {
        waiting.push(r);
        summary[r.kind === 'school' ? 'waitingSchool' : 'waitingMedical']++;
      }
    }
    summary.enrolled = enrolled.length;
    summary.treated = treated.length;
    return {day, formal: false, enrolled, waiting, treated, facilities, summary};
  }
  const api = Object.freeze({step});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.XileCare = api;
})(globalThis);
