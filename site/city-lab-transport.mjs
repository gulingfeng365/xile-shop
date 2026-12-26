/** Deterministic transport network for the isolated city laboratory. */

export const TRANSPORT_SCHEMA = 'xile-city-transport-v1';
export const SERVICE_INTERVAL_WORLD_MS = 30 * 60 * 1000;
export const HIGH_SPEED_TRAVEL_WORLD_MS = 90 * 60 * 1000;

const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
const finite = value => Number.isFinite(value);
const integer = value => Number.isSafeInteger(value);

function plotPoint(plot) {
  const bounds = plot?.bounds || {};
  return { x: bounds.x + bounds.width / 2, z: bounds.z + bounds.depth / 2 };
}

function plotFor(city, predicate, fallbackIndex = 0) {
  const found = (city?.plots || []).find(predicate);
  return found || city?.plots?.[fallbackIndex] || null;
}

function networkStations(city) {
  const plots = city?.plots || [];
  const urban = plotFor(city, plot => plot.district === 'urban-core' && plot.landUse !== 'park', 0);
  const north = plotFor(city, plot => plot.district === 'suburban' && plot.terrain !== 'waterfront', Math.min(plots.length - 1, 80));
  const village = plotFor(city, plot => plot.district === 'village' && plot.landUse !== 'park', Math.min(plots.length - 1, Math.floor(plots.length * .62)));
  const waterfront = plotFor(city, plot => plot.terrain === 'waterfront', Math.min(plots.length - 1, 160));
  const selected = [
    { key: 'central', plot: urban, kind: 'high-speed', name: '银杏路高铁站' },
    { key: 'north', plot: north, kind: 'high-speed', name: '北郊高铁站' },
    { key: 'village', plot: village, kind: 'high-speed', name: '乡村枢纽站' },
    { key: 'waterfront', plot: waterfront, kind: 'rail', name: '滨水站' }
  ];
  const used = new Set();
  return selected.map((entry, index) => {
    const plot = entry.plot || plots[index];
    const position = plotPoint(plot);
    const stationId = `station-${entry.kind === 'high-speed' ? 'hsr' : 'rail'}-${entry.key}`;
    used.add(stationId);
    return {
      stationId,
      name: entry.name,
      kind: entry.kind,
      mode: entry.kind === 'high-speed' ? 'high-speed-rail' : 'regional-rail',
      plotId: plot?.plotId || null,
      position,
      access: 'public',
      interaction: entry.kind === 'high-speed' ? 'board-high-speed-train' : 'board-regional-train'
    };
  }).filter(station => station.plotId || finite(station.position.x));
}

function trainFor(line, index, worldMs) {
  const progress = ((Math.max(0, worldMs) / SERVICE_INTERVAL_WORLD_MS + index * .37) % 1);
  return {
    trainId: `train-${line.mode === 'high-speed-rail' ? 'hsr' : 'regional'}-${String(index + 1).padStart(2, '0')}`,
    lineId: line.lineId,
    trackId: line.trackId,
    kind: line.mode === 'high-speed-rail' ? 'high-speed' : 'regional',
    service: line.mode,
    progress: Math.round(progress * 10000) / 10000,
    capacity: line.mode === 'high-speed-rail' ? 800 : 260,
    status: 'scheduled'
  };
}

export function createTransportNetwork(city, { worldMs = city?.lastWorldMs || 0 } = {}) {
  if (!city?.cityId || !Array.isArray(city.plots) || !city.plots.length) throw new TypeError('a generated city with plots is required');
  if (!integer(worldMs) || worldMs < 0) throw new RangeError('worldMs must be a non-negative integer');
  const stations = networkStations(city);
  const highSpeedStations = stations.filter(station => station.kind === 'high-speed');
  const regionalStations = stations.filter(station => station.kind === 'rail');
  const lines = [];
  if (highSpeedStations.length >= 2) lines.push({ lineId: 'line-high-speed-east-west', trackId: 'track-high-speed-east-west', mode: 'high-speed-rail', stationIds: highSpeedStations.map(station => station.stationId), durationWorldMs: HIGH_SPEED_TRAVEL_WORLD_MS, fare: 180 });
  if (regionalStations.length && highSpeedStations.length) lines.push({ lineId: 'line-regional-waterfront', trackId: 'track-regional-waterfront', mode: 'regional-rail', stationIds: [highSpeedStations[0].stationId, regionalStations[0].stationId], durationWorldMs: 45 * 60 * 1000, fare: 35 });
  const tracks = lines.map(line => ({
    trackId: line.trackId,
    lineId: line.lineId,
    kind: line.mode === 'high-speed-rail' ? 'high-speed' : 'regional',
    type: line.mode === 'high-speed-rail' ? 'high-speed' : 'rail',
    points: line.stationIds.map(stationId => {
      const station = stations.find(item => item.stationId === stationId);
      return [station.position.x, station.position.z];
    }),
    stationIds: line.stationIds
  }));
  const trains = lines.flatMap(line => [trainFor(line, 0, worldMs), trainFor(line, 1, worldMs)]);
  return {
    schema: TRANSPORT_SCHEMA,
    schemaVersion: 1,
    cityId: city.cityId,
    scope: city.scope || 'region',
    stations,
    lines,
    tracks,
    trains,
    requests: {},
    trips: [],
    lastWorldMs: worldMs
  };
}

export function getTrainDepartures(network, stationId, worldMs, { limit = 6 } = {}) {
  if (!network?.stations?.some(station => station.stationId === stationId)) return [];
  if (!integer(worldMs) || worldMs < 0) throw new RangeError('worldMs must be a non-negative integer');
  const lines = network.lines.filter(line => line.mode === 'high-speed-rail' && line.stationIds.includes(stationId));
  const safeLimit = Math.max(1, Math.min(24, Math.floor(limit)));
  const first = Math.ceil(worldMs / SERVICE_INTERVAL_WORLD_MS) * SERVICE_INTERVAL_WORLD_MS;
  return Array.from({ length: safeLimit }, (_, index) => {
    const departureWorldMs = first + index * SERVICE_INTERVAL_WORLD_MS;
    const line = lines[index % Math.max(1, lines.length)];
    const destinationStationId = line?.stationIds.find(id => id !== stationId) || stationId;
    return { departureId: `departure-${stationId}-${departureWorldMs}`, stationId, destinationStationId, lineId: line?.lineId || null, departureWorldMs, arrivalWorldMs: departureWorldMs + (line?.durationWorldMs || HIGH_SPEED_TRAVEL_WORLD_MS), fare: line?.fare || 180, classOptions: ['second-class', 'first-class', 'business-class'] };
  });
}

export function boardHighSpeedTrain(inputNetwork, input = {}) {
  const network = clone(inputNetwork);
  const requestId = typeof input.requestId === 'string' ? input.requestId.trim() : '';
  if (!requestId) throw new TypeError('requestId is required for idempotent boarding');
  if (network.requests?.[requestId]) return { network, trip: network.trips.find(trip => trip.tripId === network.requests[requestId].tripId) || null, replayed: true };
  if (!integer(input.worldMs) || input.worldMs < 0) throw new RangeError('worldMs must be a non-negative integer');
  const passengerId = typeof input.passengerId === 'string' ? input.passengerId.trim() : '';
  if (!passengerId) throw new TypeError('passengerId is required');
  const departures = getTrainDepartures(network, input.originStationId, input.worldMs, { limit: 1 });
  const departure = departures[0];
  if (!departure || !network.stations.some(station => station.stationId === input.destinationStationId && station.stationId === departure.destinationStationId)) {
    network.requests[requestId] = { requestId, accepted: false, reason: 'route-unavailable', worldMs: input.worldMs };
    return { network, trip: null, replayed: false };
  }
  const trip = { tripId: `trip-${network.cityId}-${String(network.trips.length + 1).padStart(5, '0')}`, requestId, passengerId, lineId: departure.lineId, originStationId: input.originStationId, destinationStationId: input.destinationStationId, departureWorldMs: departure.departureWorldMs, arrivalWorldMs: departure.arrivalWorldMs, fare: departure.fare, class: ['second-class', 'first-class', 'business-class'].includes(input.class) ? input.class : 'second-class', paymentHandoff: 'formal-money-ledger', status: 'booked' };
  network.trips.push(trip);
  network.requests[requestId] = { requestId, accepted: true, tripId: trip.tripId, worldMs: input.worldMs };
  network.lastWorldMs = Math.max(network.lastWorldMs || 0, input.worldMs);
  return { network, trip, replayed: false };
}

export function validateTransportNetwork(network) {
  const errors = [];
  if (!network || network.schema !== TRANSPORT_SCHEMA) errors.push('schema');
  if (!network?.cityId) errors.push('city-id');
  const stations = network?.stations || [];
  const stationIds = new Set();
  stations.forEach(station => {
    if (!station.stationId || stationIds.has(station.stationId)) errors.push(`station-id:${station.stationId || 'missing'}`);
    stationIds.add(station.stationId);
    if (!finite(station.position?.x) || !finite(station.position?.z)) errors.push(`station-position:${station.stationId}`);
  });
  const trackIds = new Set();
  (network?.tracks || []).forEach(track => {
    if (!track.trackId || trackIds.has(track.trackId)) errors.push(`track-id:${track.trackId || 'missing'}`);
    trackIds.add(track.trackId);
    if (!Array.isArray(track.points) || track.points.length < 2) errors.push(`track-points:${track.trackId}`);
    if ((track.stationIds || []).some(stationId => !stationIds.has(stationId))) errors.push(`track-station:${track.trackId}`);
  });
  return { ok: errors.length === 0, errors };
}

