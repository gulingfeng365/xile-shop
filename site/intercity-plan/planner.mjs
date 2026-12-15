// Read-only simulation. All times are minutes on a caller-selected planning clock.
export const TERRITORY_VERSION = '0.2';
export const TERRITORY_ROWS_SHA256 = 'ba04700f1aefa96583fc2cca9bd999bd586d1f98f3fb75adfdb7bbbe6e332210';
const DAY = 1440, HORIZON = 3 * DAY, TRANSFER = 12;
const integer = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
const require = (condition, reason) => { if (!condition) throw new Error(reason); };
const compare = (a, b) => a.time - b.time || a.used - b.used ||
  (a.city < b.city ? -1 : a.city > b.city ? 1 : 0);

function add(heap, value) {
  heap.push(value);
  let i = heap.length - 1;
  while (i > 0) {
    const p = Math.floor((i - 1) / 2);
    if (compare(heap[p], value) <= 0) break;
    heap[i] = heap[p]; i = p;
  }
  heap[i] = value;
}
function remove(heap) {
  const first = heap[0], last = heap.pop();
  if (heap.length) {
    let i = 0;
    while (i * 2 + 1 < heap.length) {
      const l = i * 2 + 1, r = l + 1;
      const j = r < heap.length && compare(heap[r], heap[l]) < 0 ? r : l;
      if (compare(last, heap[j]) <= 0) break;
      heap[i] = heap[j]; i = j;
    }
    heap[i] = last;
  }
  return first;
}

const elapsedDeparture = (t, offset, line) => {
  const day = Math.max(0, Math.floor((t - offset - line.firstMinute) / DAY));
  const first = day * DAY + line.firstMinute + offset;
  const slot = Math.max(0, Math.ceil((t - first) / line.headwayMinutes));
  const proposed = first + slot * line.headwayMinutes;
  return proposed <= day * DAY + line.lastMinute + offset ? proposed : first + DAY;
};
const hour = (m) => [Math.floor(m / 60), m % 60].map(x => String(x).padStart(2, '0')).join(':');
export function planningTime(minute) {
  require(integer(minute, 0, 1_004_320), 'INVALID_PLANNING_MINUTE');
  return '第' + (1 + Math.floor(minute / DAY)) + '日 ' + hour(minute % DAY);
}

export async function createIntercityPlanner(data, { cryptoProvider = globalThis.crypto } = {}) {
  require(data?.schema === 'xile-intercity-planning/1' && data.kind === 'nonoperational-proposal' &&
    data.territoryVersion === TERRITORY_VERSION && data.territoryRowsSha256 === TERRITORY_ROWS_SHA256 &&
    Array.isArray(data.territories) && data.territories.length === 372, 'UNKNOWN_TERRITORY_SNAPSHOT');
  const rows = data.territories.map(r => {
    require(typeof r?.id === 'string' && /^YD(?:-[A-Z0-9]+)*$/.test(r.id) &&
      (r.parentId === null || typeof r.parentId === 'string') &&
      ['federal','state','city','district'].includes(r.tier) &&
      typeof r.name === 'string' && !!r.name.trim() && r.name.length <= 40, 'INVALID_TERRITORY');
    return Object.freeze({ id: r.id, parentId: r.parentId, tier: r.tier, name: r.name });
  });
  require(cryptoProvider?.subtle, 'TERRITORY_VERIFICATION_UNAVAILABLE');
  const digest = await cryptoProvider.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(rows)));
  const actual = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  require(actual === TERRITORY_ROWS_SHA256, 'TERRITORY_SNAPSHOT_MISMATCH');
  const byId = new Map(rows.map(r => [r.id, r]));
  require(byId.size === rows.length, 'DUPLICATE_TERRITORY');
  for (const r of rows) {
    const expected = {state:'federal',city:'state',district:'city'}[r.tier];
    require(expected ? byId.get(r.parentId)?.tier === expected : r.id === 'YD' && r.parentId === null,
      'INVALID_TERRITORY_PARENT');
  }
  const states = Object.freeze(rows.filter(x => x.tier === 'state'));
  const cities = Object.freeze(rows.filter(x => x.tier === 'city'));
  const districts = Object.freeze(rows.filter(x => x.tier === 'district'));
  require(states.length === 12 && cities.length === 63 && districts.length === 296, 'INVALID_TERRITORY_COVERAGE');
  const adjacency = new Map(cities.map(c => [c.id, []]));
  const services = new Set(), covered = new Set();
  require(Array.isArray(data.lines) && data.lines.length >= 1 && data.lines.length <= 100, 'INVALID_LINES');
  const lines = [];
  for (const raw of data.lines) {
    require(typeof raw?.id === 'string' && /^[A-Z0-9-]{2,20}$/.test(raw.id) && !services.has(raw.id) &&
      typeof raw.name === 'string' && !!raw.name.trim() && raw.name.length <= 40 &&
      ['express','regional'].includes(raw.category) && Array.isArray(raw.stops) &&
      integer(raw.stops.length, 2, 24) && new Set(raw.stops).size === raw.stops.length &&
      raw.stops.every(id => adjacency.has(id)) &&
      Array.isArray(raw.travelMinutes) && raw.travelMinutes.length === raw.stops.length - 1 &&
      raw.travelMinutes.every(m => integer(m, 1, 240)) && integer(raw.dwellMinutes, 0, 30) &&
      integer(raw.firstMinute, 0, DAY - 1) && integer(raw.lastMinute, raw.firstMinute, DAY - 1) &&
      integer(raw.headwayMinutes, 5, DAY), 'INVALID_LINE');
    const linkedStates = new Set(raw.stops.map(id => byId.get(id).parentId));
    require(raw.category === 'regional' ? linkedStates.size === 1 : linkedStates.size > 1, 'INVALID_LINE_SCOPE');
    const totalMinutes = raw.travelMinutes.reduce((a,b) => a+b, 0) + (raw.stops.length - 2) * raw.dwellMinutes;
    require(totalMinutes <= DAY, 'INVALID_LINE_DURATION');
    services.add(raw.id); raw.stops.forEach(id => covered.add(id));
    const line = Object.freeze({...raw, stops:Object.freeze([...raw.stops]), travelMinutes:Object.freeze([...raw.travelMinutes])});
    lines.push(line);
    for (const reverse of [false, true]) {
      const stops = reverse ? [...line.stops].reverse() : line.stops;
      const parts = reverse ? [...line.travelMinutes].reverse() : line.travelMinutes;
      const arrival = [0], depart = [0];
      for (let k = 1; k < stops.length; k++) {
        arrival[k] = depart[k-1] + parts[k-1];
        depart[k] = arrival[k] + line.dwellMinutes;
      }
      // Include through services as one ride so intermediate stops do not become fake transfers.
      for (let i = 0; i < stops.length - 1; i++) {
        for (let j = i + 1; j < stops.length; j++) {
          adjacency.get(stops[i]).push({line, dir:reverse ? 'reverse' : 'forward', to:stops[j],
            offset:depart[i], duration:arrival[j] - depart[i], through:stops.slice(i+1,j)});
        }
      }
    }
  }
  require(covered.size === cities.length, 'UNSERVED_CITY');
  const reached = new Set([cities[0].id]), pending = [cities[0].id];
  while (pending.length) {
    for (const edge of adjacency.get(pending.pop())) {
      if (!reached.has(edge.to)) { reached.add(edge.to); pending.push(edge.to); }
    }
  }
  require(reached.size === cities.length, 'DISCONNECTED_NETWORK');

  function resolve(territoryId) {
    const r = byId.get(territoryId);
    if (!r || !['city','district'].includes(r.tier)) return null;
    const city = r.tier === 'city' ? r : byId.get(r.parentId);
    return {territory:r, city, state:byId.get(city.parentId),
      access:r.tier === 'district' ? 'district-connection-unplanned' : 'city-planning-node'};
  }

  function plan({fromId, toId, departMinute, maxTransfers = 4} = {}) {
    const from = resolve(fromId), to = resolve(toId);
    require(from && to, 'UNKNOWN_ENDPOINT');
    require(integer(departMinute, 0, 1_000_000) && integer(maxTransfers, 0, 6), 'INVALID_PLANNING_QUERY');
    const base = {mode:'planning-only', territoryVersion:TERRITORY_VERSION, clock:'caller-selected-game-minutes', from, to,
      departureRequestMinute:departMinute, minimumTransferMinutes:TRANSFER};
    if (from.city.id === to.city.id) return {...base,status:'same-city',legs:[]};
    const initial = {city:from.city.id,time:departMinute,used:0,prior:null,ride:null};
    const heap = [], best = new Map();
    const key = (city, used) => city + '|' + used;
    best.set(key(initial.city, 0), initial); add(heap,initial);
    while (heap.length) {
      const cur = remove(heap);
      if (best.get(key(cur.city,cur.used)) !== cur) continue;
      if (cur.city === to.city.id) {
        const legs = [];
        for (let p = cur; p.ride; p = p.prior) legs.push(p.ride);
        return {...base, status:'planned', arrivalMinute:cur.time, durationMinutes:cur.time-departMinute,
          transfers:cur.used-1, legs:legs.reverse()};
      }
      if (cur.used >= maxTransfers+1) continue;
      for (const edge of adjacency.get(cur.city)) {
        const leave = elapsedDeparture(cur.time + (cur.used ? TRANSFER : 0), edge.offset, edge.line);
        const arrival = leave + edge.duration;
        const used = cur.used+1;
        if (arrival > departMinute + HORIZON) continue;
        const k = key(edge.to,used);
        if ((best.get(k)?.time ?? Infinity) <= arrival) continue;
        const node = {city:edge.to,time:arrival,used,prior:cur,ride:{
          lineId:edge.line.id,lineName:edge.line.name,category:edge.line.category,direction:edge.dir,
          fromCityId:cur.city,toCityId:edge.to,fromCityName:byId.get(cur.city).name,toCityName:byId.get(edge.to).name,
          departureMinute:leave,arrivalMinute:arrival,waitMinutes:leave-cur.time,throughCityIds:[...edge.through]
        }};
        best.set(k,node); add(heap,node);
      }
    }
    return {...base,status:'no-planned-connection',legs:[]};
  }
  return Object.freeze({states,cities,districts,lines:Object.freeze(lines),resolve,plan});
}
