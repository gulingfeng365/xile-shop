// A serializable simulation for one catchment and roster horizon. Consumes trusted
// schedule observations and trips, never issues a seat, payment or presence
// receipt. The optional anonymous model never creates CIDs or vehicles.
const modes = new Set(['公交', '地铁', '出租车']);
const integer = (n, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const key = s => typeof s === 'string' && s.trim() !== '' && s.length <= 512;
const check = (ok, message) => { if (!ok) throw new RangeError(message); };
const unique = a => Array.isArray(a) && a.every(key) && new Set(a).size === a.length;
const total = a => a.reduce((n, item) => n + item.count, 0);
const describe = s => ({ service: s.key, mode: s.mode, route: s.route });
const maxPeople = 25_000_000;

function serviceSpec(s, population, units) {
  check(s && key(s.key) && key(s.route) && modes.has(s.mode), 'service');
  check(unique(s.stops) && s.stops.length >= 2 && unique(s.vehicleIds), 'stops/fleet');
  check(s.mode !== '出租车' || s.stops.length === 2, 'taxi origin/destination');
  check(integer(s.capacity, 10000) && s.capacity > 0, 'capacity');
  const { commuters = 0, travelMinutes = 30, peak = 'both', weight = 1 } = s;
  check(integer(commuters, population) && Number.isFinite(travelMinutes) &&
    travelMinutes > 0 && travelMinutes <= 1440 && ['am','pm','both'].includes(peak) &&
    integer(weight, maxPeople) && weight > 0, 'demand parameters');
  for (const vehicleId of s.vehicleIds) {
    const previous = units.get(vehicleId);
    check(!previous || previous.mode === s.mode && previous.capacity === s.capacity,
      'conflicting vehicle');
    units.set(vehicleId, s);
  }
  const spec = { key:s.key, route:s.route, mode:s.mode, stops:[...s.stops],
    capacity:s.capacity, vehicleIds:[...s.vehicleIds], commuters, travelMinutes, peak, weight };
  if (s.legRoutes) {
    check(s.legRoutes.length === s.stops.length - 1 && s.legRoutes.every(key), 'leg routes');
    spec.legRoutes = [...s.legRoutes];
  }
  return spec;
}

// travelMinute is the local calendar minute. nowMs and trip wait times use
// the caller's monotonic motion timeline, never Date.now() or a clock multiplier.
export function createPassengerFlow({services, population, nowMs = 0, travelMinute = 0}) {
  check(integer(population, maxPeople) && integer(nowMs) && integer(travelMinute, 1439), 'time/population');
  check(Array.isArray(services) && unique(services.map(s => s?.key)), 'duplicate service');
  const units = new Map();
  const routes = services.map(s => serviceSpec(s, population, units));
  check(routes.reduce((n, s) => n + s.commuters, 0) <= population, 'commuter allocation');
  return { version:1, population, nowMs, travelMinute, services:routes, waiting:[], vehicles:[],
    receipts:[], events:[], entered:0, completed:0, boarded:0, waitMs:0, leftBehind:0 };
}

// Model parameters, not measured traffic. Split the common non-work trip
// budget across services; commuters have already been assigned a direction.
// A longer round trip ties up more vehicles for the same hourly passenger flow.
export function passengerSupply(state) {
  const {population, services, travelMinute:m, waiting, vehicles} = state;
  const am = m >= 420 && m < 540, pm = m >= 990 && m < 1140;
  const casualPerThousand = am || pm ? 12 : m >= 360 && m < 1320 ? 8 : 1;
  const weights = services.reduce((n, s) => n + s.weight, 0);
  const taken = new Set();
  const plans = new Map(services.map(s => {
    const peak = am && s.peak !== 'pm' || pm && s.peak !== 'am';
    const hourly = population * casualPerThousand / 1000 * s.weight / weights +
      s.commuters * (peak ? (am ? 1/2 : 1/2.5) : m >= 360 && m < 1320 ? 0.02 : 0);
    return [s.key, { ...describe(s), hourly:Math.round(hourly), waiting:0,
      oldestWaitMs:0, occupied:0, reserved:0, vehicleIds:[], parties:0 }];
  }));
  for (const p of waiting) {
    const row = plans.get(p.service);
    row.waiting += p.count;
    row.parties += p.soloBookings ? p.count : 1;
    row.oldestWaitMs = Math.max(row.oldestWaitMs, state.nowMs - p.sinceMs);
  }
  for (const v of vehicles) {
    if (!v.load && !v.reserved) continue;
    const row = plans.get(v.service);
    row.vehicleIds.push(v.vehicleId);
    row.occupied += v.load;
    row.reserved += v.reserved;
    taken.add(v.vehicleId);
  }
  // A physical vehicle is never offered on two directions at the same time.
  // Prioritize stranded passengers over projected demand; keep busy units.
  const ordered = [...services].sort((a,b) => {
    const x = plans.get(a.key), y = plans.get(b.key);
    return y.oldestWaitMs - x.oldestWaitMs || y.waiting - x.waiting ||
      y.hourly - x.hourly || a.vehicleIds.length - b.vehicleIds.length;
  });
  for (const s of ordered) {
    const row = plans.get(s.key);
    const seats = s.mode === '出租车' ? 1 : s.capacity;
    const waitingTrips = s.mode === '出租车' ? row.parties : Math.ceil(row.waiting / seats);
    const forecast = Math.ceil(row.hourly * s.travelMinutes / (60 * seats));
    row.target = Math.max(row.vehicleIds.length + waitingTrips, forecast);
    for (const id of s.vehicleIds) {
      if (row.vehicleIds.length >= row.target) break;
      if (!taken.has(id)) { taken.add(id); row.vehicleIds.push(id); }
    }
    row.shortage = row.target - row.vehicleIds.length;
    row.headwayMinutes = row.vehicleIds.length ? s.travelMinutes / row.vehicleIds.length : null;
  }
  return [...plans.values()];
}

function receipt(log, type, id, fields) {
  const index = type + ':' + JSON.stringify(id);
  const value = JSON.stringify(fields);
  if (log.has(index)) {
    check(log.get(index) === value, 'conflicting replay');
    return false;
  }
  log.set(index, value);
  return true;
}

function event(state, vehicle, action, group) {
  const { service, route, mode, vehicleId, stop } = vehicle;
  state.events.push({action, service, route, mode, vehicleId, stop, count:group.count,
    ids:group.cid == null ? [] : [group.cid]});
}

// A transaction covers arrivals at the platform followed by actual calls.
// Persist the returned value as one unit. Caller-supplied ids identify trips,
// not people; a CID can travel again only after alighting. Anonymous counts
// represent cohorts and never receive CIDs. An invalid batch leaves input intact.
export function advancePassengerFlow(state, step) {
  check(!state.model, 'modeled catchment cannot accept external trips');
  return advance(state, step);
}

function advance(state, {nowMs, travelMinute = state.travelMinute,
  arrivals = [], calls = [], busyCids = []}) {
  check(state.version === 1 && integer(nowMs) && nowMs >= state.nowMs &&
    integer(travelMinute, 1439), 'clock');
  const routes = new Map(state.services.map(s => [s.key, s]));
  const next = {...state, nowMs, travelMinute, waiting:state.waiting.slice(), events:[]};
  const fleet = new Map(state.vehicles.map(v => [v.vehicleId, v]));
  const log = new Map(state.receipts);
  const active = new Set(busyCids);
  for (const p of state.waiting) if (p.cid != null) active.add(p.cid);
  for (const v of state.vehicles) for (const p of v.riders) if (p.cid != null) active.add(p.cid);

  for (const {id, service, from, to, count = 1, cid = null} of arrivals) {
    const s = routes.get(service);
    check(s && key(id) && integer(count, maxPeople) && count > 0 &&
      (cid === null || count === 1 && (key(cid) || integer(cid))), 'trip');
    const a = s.stops.indexOf(from), b = s.stops.indexOf(to);
    const soloBookings = s.mode === '出租车' && !!state.model;
    check(a >= 0 && b > a && (soloBookings || s.mode !== '出租车' || count <= s.capacity), 'trip direction/party');
    if (!receipt(log, 'arrival', id, [service,from,to,count,cid])) continue;
    check(cid === null || !active.has(cid), 'passenger already travelling');
    if (cid !== null) active.add(cid);
    next.entered += count;
    check(next.entered - next.completed <= state.population, 'active population');
    next.waiting.push({id, service, from, to, count, cid, sinceMs:nowMs, soloBookings});
  }

  const touched = new Set();
  for (const call of calls) {
    if (!call || call.stopped !== true || !Number.isFinite(call.doors) ||
        call.doors < .6 || call.doors > 1) continue;
    const {service, vehicleId, stop, nextStop = null, reserved = 0, visitId, alightOnly = false} = call;
    const s = routes.get(service);
    check(s && key(visitId) && s.vehicleIds.includes(vehicleId), 'vehicle/visit');
    const index = s.stops.indexOf(stop);
    check(index >= 0 && nextStop === (s.stops[index + 1] ?? null), 'station sequence');
    check(integer(reserved, s.capacity) && typeof alightOnly === 'boolean', 'reserved seats');
    const bookingId = call.bookingId ?? null;
    check(s.mode === '出租车' ? key(bookingId) || state.model && bookingId === null :
      bookingId === null, 'booking');
    if (!receipt(log, 'visit:' + vehicleId, visitId, [service,stop,nextStop,reserved,alightOnly,bookingId])) continue;
    const old = fleet.get(vehicleId);
    check(!touched.has(vehicleId) && (!old || old.atMs < nowMs), 'simultaneous calls');
    touched.add(vehicleId);
    if (old?.load) {
      if (s.mode === '出租车') check(old.bookingId === bookingId, 'taxi booking mismatch');
      // A terminal call may simultaneously be the return departure of the
      // same physical vehicle. Never carry riders across a change of line.
      check(old.nextStop === stop && (old.service === service ||
        routes.get(old.service).stops.at(-1) === stop && index === 0), 'missed stop');
    }
    const v = {...describe(s), vehicleId, stop, nextStop, reserved, atMs:nowMs,
      capacity:s.capacity, riders:[], load:0, visitId, bookingId};
    for (const p of old?.riders ?? []) {
      if (p.to === stop) {
        next.completed += p.count;
        event(next, {...old, stop}, '下车', p);
      } else {
        v.riders.push(p);
        v.load += p.count;
      }
    }
    check(v.load + reserved <= s.capacity, 'occupied seats');
    if (nextStop && !alightOnly) {
      const queue = [];
      for (const p of next.waiting) {
        if (p.service !== service || p.from !== stop) { queue.push(p); continue; }
        // A named taxi dispatch picks its own booking, even out of FIFO order.
        if (s.mode === '出租车' && !p.soloBookings && p.id !== bookingId) {
          queue.push(p);
          continue;
        }
        const space = s.capacity - v.load - reserved;
        // A taxi serves one intact booking at a time. Bus and rail cohorts
        // may split; the unserved tail keeps its original position and age.
        const boarded = s.mode === '出租车'
          ? (v.load || reserved ? 0 : p.soloBookings ? 1 : p.count) : Math.min(space, p.count);
        if (boarded) {
          const part = {...p, count:boarded};
          v.riders.push(part);
          v.load += boarded;
          next.boarded += boarded;
          next.waitMs += (nowMs - p.sinceMs) * boarded;
          event(next, v, '上车', part);
        }
        if (boarded < p.count) {
          queue.push({...p, count:p.count - boarded});
          next.leftBehind += p.count - boarded;
        }
      }
      next.waiting = queue;
    }
    fleet.set(vehicleId, v);
  }

  if (nowMs === state.nowMs && state.travelMinute === travelMinute && log.size === state.receipts.length)
    return state;
  next.vehicles = [...fleet.values()];
  next.receipts = [...log];
  const riding = next.vehicles.reduce((n, v) => n + v.load, 0);
  check(next.entered === total(next.waiting) + riding + next.completed &&
    next.boarded === riding + next.completed && integer(next.waitMs), 'conservation');
  return next;
}

// Only internal callers should see the identity samples. Limit each collection
// independently, preserving the full cohort size even when no CID was supplied.
export function passengerScene(state, {limit = 48, stops, vehicleIds} = {}) {
  check(integer(limit, 512), 'scene limit');
  const platforms = stops == null ? null : new Set(stops);
  const selected = vehicleIds == null ? null : new Set(vehicleIds);
  const routes = new Map(state.services.map(s => [s.key, s]));
  const queues = new Map();
  let idsRemaining = limit;
  for (const p of state.waiting) {
    if (platforms && !platforms.has(p.from)) continue;
    const id = JSON.stringify([p.service,p.from,p.to]);
    if (!queues.has(id)) {
      if (queues.size >= limit) continue;
      queues.set(id, {...describe(routes.get(p.service)), stop:p.from, to:p.to,
        count:0, sinceMs:p.sinceMs, ids:[]});
    }
    const group = queues.get(id);
    group.count += p.count;
    if (p.cid !== null && idsRemaining > 0) { group.ids.push(p.cid); idsRemaining--; }
  }
  const visible = v => !selected || selected.has(v.vehicleId);
  return {
    nowMs:state.nowMs, anonymousModel:state.model != null,
    waiting:[...queues.values()],
    vehicles:state.vehicles.filter(visible).slice(0, limit).map(({riders, bookingId, visitId, ...v}) => v),
    events:state.events.filter(e => visible(e) && (!platforms || platforms.has(e.stop)))
      .slice(0, limit).map(e => ({...e, ids:e.ids.slice()}))
  };
}

// Adapters for already dispatched service. There is no import from the map
// here: the caller supplies its own crosstown book, poses and clock samples.
export function crossPassengerService(entry, d, options) {
  check((d === 1 || d === -1) && key(entry?.id), 'direction');
  const stops = entry.stops.filter(p => p.d === d && p.crosstown).map(p => p.name);
  const legs = entry.legs.filter(l => stops.includes(l.from));
  check(stops.length > 1 && unique(stops) && legs.length === stops.length - 1 &&
    legs.every((l,i) => key(l.key) && l.from === stops[i] && l.to === stops[i + 1]), 'directed legs');
  return {...options, key:entry.id + '/' + d, route:entry.id, mode:'公交',
    stops, legRoutes:legs.map(l => l.key)};
}

export function busPassengerCall(service, bus, {reserved = 0, terminal} = {}) {
  if (service?.mode !== '公交' || !bus?.bus || !key(bus.route)) return null;
  const vehicleId = bus.vehicleId ?? bus.route;
  if (!service.vehicleIds.includes(vehicleId)) return null;
  // crosstown.arrived(world, phase, ride, closures) confirms the final curb,
  // whereas a #rest hull alone has neither a boarding door nor an arrival.
  if (bus.layover) {
    const last = service.legRoutes?.at(-1);
    if (!last || !bus.alightOnly || bus.route !== last + '#rest' ||
        ![terminal?.x,terminal?.y,bus.x,bus.y].every(Number.isFinite) ||
        Math.hypot(terminal.x - bus.x, terminal.y - bus.y) > 72 ||
        !Number.isSafeInteger(bus.cycle)) return null;
    return {service:service.key, vehicleId, stop:service.stops.at(-1),
      nextStop:null, visitId:JSON.stringify([last,bus.cycle,'end']),
      stopped:true, doors:1, alightOnly:true, reserved};
  }
  const i = service.stops.indexOf(bus.atStop);
  if (!bus.stopped || i < 0 || (bus.nextStop ?? null) !== (service.stops[i+1] ?? null) ||
      (service.legRoutes?.[i] ?? service.route) !== bus.route ||
      ![bus.footX,bus.footY,bus.doorX,bus.doorY,bus.arrivalPhase].every(Number.isFinite)) return null;
  // The crosstown pose exposes the aperture as four coordinates only while stopped.
  const doors = bus.doors === undefined ? 1 : bus.doors;
  if (!Number.isFinite(doors) || doors < .6 || doors > 1) return null;
  return {service:service.key, vehicleId, stop:bus.atStop, nextStop:bus.nextStop ?? null,
    visitId:JSON.stringify([bus.route,bus.atStop,bus.arrivalPhase]), stopped:true, doors,
    alightOnly:!!bus.alightOnly, reserved};
}

// Use the existing metro2SampleAtMotion sample unchanged. Its id changes at
// each platform. A physical train id must be supplied by the fleet caller.
export function metroPassengerCall(service, sample, {vehicleId, reserved = 0, terminalOnly = false} = {}) {
  if (service?.mode !== '地铁' || !sample?.docked || !key(sample.id) ||
      !sample.id.startsWith(service.route + ':') || !service.vehicleIds.includes(vehicleId) ||
      !Number.isFinite(sample.doors) || sample.doors < .6 || sample.doors > 1) return null;
  const i = service.stops.indexOf(sample.from);
  // Use terminalOnly only for a one-way roster. With the reverse service
  // in the same scope the normal opposite-direction call handles both flows.
  if (terminalOnly) {
    if (i !== service.stops.length - 1 || sample.to !== service.stops[i - 1]) return null;
    return {service:service.key, vehicleId, stop:sample.from, nextStop:null,
      visitId:sample.id, stopped:true, doors:sample.doors, reserved, alightOnly:true};
  }
  if (i < 0 || sample.to !== service.stops[i + 1]) return null;
  return {service:service.key, vehicleId, stop:sample.from, nextStop:sample.to,
    visitId:sample.id, stopped:true, doors:sample.doors, reserved};
}

// The taxi candidate is isolated. An available unit is not a pickup. The
// caller must also supply the matching confirmed door-ready or arrived result.
export function taxiPassengerCall(service, unit, result, visitId) {
  if (service?.mode !== '出租车' || unit?.accepted !== true || unit.inService !== true ||
      unit.routeConfirmed !== true || !key(unit.driver) || unit.seats !== service.capacity ||
      !service.vehicleIds.includes(unit.unit) || !result?.ok || result.unit !== unit.unit ||
      !key(visitId) || !['door-ready','arrived'].includes(result.status)) return null;
  const i = result.status === 'arrived' ? 1 : 0;
  return {service:service.key, vehicleId:unit.unit, stop:service.stops[i],
    nextStop:service.stops[i + 1] ?? null, visitId:JSON.stringify([visitId,i]), bookingId:visitId,
    stopped:true, doors:1, alightOnly:i === 1, reserved:0};
}

// Integer proportional allocation, stable on equal remainders.
function allocate(n, weights) {
  const sum = weights.reduce((a,b)=>a+b,0);
  if (!sum) return weights.map(()=>0);
  const shares = weights.map((w,i)=>({i, remainder:n*w%sum, count:Math.floor(n*w/sum)}));
  const left = n - total(shares);
  const sorted = shares.slice().sort((a,b)=>b.remainder-a.remainder);
  for (let i=0; i<left; i++) sorted[i].count++;
  return shares.map(r=>r.count);
}

function odProjection(state, od, slot) {
  const destinations = new Map(state.services.map(s=>[s.key, new Map()]));
  const routes = new Map(state.services.map(s=>[s.key, s]));
  check(Array.isArray(od), 'OD observations');
  for (const {service, from, to, weight} of od) {
    const s = routes.get(service), i = s?.stops.indexOf(from);
    check(s && i >= 0 && s.stops.indexOf(to) > i && integer(weight, maxPeople) && weight,
      'directed OD weight');
    const pairs = destinations.get(service), pair = JSON.stringify([from,to]);
    check(!pairs.has(pair), 'duplicate OD');
    pairs.set(pair, {service, from, to, weight});
  }
  // Only the observed 15-minute slot is materialized. A clock jump never
  // invents hours of passengers who should have boarded unseen departures.
  const quarter = slot % 4;
  const requests = passengerSupply(state).map(row => {
    if (!destinations.get(row.service).size) return 0;
    return Math.floor(row.hourly*(quarter+1)/4) - Math.floor(row.hourly*quarter/4);
  });
  const demand = requests.reduce((n,x)=>n+x,0);
  const available = state.population - (state.entered - state.completed);
  const budgets = allocate(Math.min(available,demand), requests);
  const arrivals = [];
  for (const [i,s] of state.services.entries()) {
    const cells = [...destinations.get(s.key).values()];
    const counts = allocate(budgets[i], cells.map(c=>c.weight));
    for (const [j,cell] of cells.entries()) {
      if (counts[j]) arrivals.push({...cell, id:'od/'+slot+'/'+i+'/'+j, count:counts[j]});
    }
  }
  return arrivals;
}

// Standalone anonymous model only. Use a separate, disjoint population
// catchment from the trip-fed simulator. No admission, roster or fare writes.
// calendarMinute is an absolute local minute, distinct from monotonic motion.
// OD cells are supplied from the caller's verified stops and travel demand.
export function advanceModeledPassengerFlow(state, {nowMs, calendarMinute, od, calls=[], arrivals=[]}) {
  check(!arrivals.length && (state.model || !state.entered), 'cannot mix modeled and external trips');
  check(integer(calendarMinute) && calendarMinute >= (state.model?.calendarMinute ?? 0), 'calendar');
  const slot = Math.floor(calendarMinute/15), travelMinute = calendarMinute % 1440;
  let model = {...state.model, calendarMinute};
  let staged = {...state, model};
  if (slot !== model.slot) {
    const demand = odProjection({...staged, travelMinute}, od, slot);
    // The monotonic calendar guards OD replays beyond this slot. Keep actual
    // stop observations across windows because a dwell may span a boundary.
    staged.receipts = state.receipts.filter(([index])=>!index.startsWith('arrival:'));
    staged = advance(staged,{nowMs,travelMinute,arrivals:demand});
    model = {...model, slot, generated:total(demand),
      skippedWindows:model.slot === undefined ? 0 : slot-model.slot-1,
      dispatch:passengerSupply(staged)};
    staged = {...staged, model};
  }
  const assigned = new Map();
  for (const row of model.dispatch) for (const id of row.vehicleIds) assigned.set(id,row.service);
  const occupied = new Map(staged.vehicles.filter(v=>v.load || v.reserved).map(v=>[v.vehicleId,v]));
  const accepted = [];
  for (const call of calls) {
    if (!call) continue;
    const prior = occupied.get(call.vehicleId);
    // A physical train can change direction during this window. An observed
    // arrival must let its riders off even if outbound demand has dropped.
    if (!prior && assigned.get(call.vehicleId) !== call.service) continue;
    accepted.push(call);
  }
  return advance(staged,{nowMs,travelMinute,calls:accepted});
}
