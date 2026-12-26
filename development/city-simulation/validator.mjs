import { lifecycleStages } from './engine.mjs';

const EPSILON = 1e-7;
const DEFAULT_ENTRANCE_TOLERANCE = 16;
const STAGES = new Set(lifecycleStages);

const finite = value => Number.isFinite(value);
const point = value => Array.isArray(value) && value.length >= 2 && finite(value[0]) && finite(value[1]);
const coordinate = value => point(value) ? [value[0], value[1]] : value && finite(value.x) && finite(value.z) ? [value.x, value.z] : null;
const bounds = value => value && [value.x, value.z, value.width, value.depth].every(finite) && value.width > 0 && value.depth > 0;
const area = value => ({ minX: value.x, maxX: value.x + value.width, minZ: value.z, maxZ: value.z + value.depth });
const inside = (p, box, epsilon = EPSILON) => p[0] >= box.x - epsilon && p[0] <= box.x + box.width + epsilon && p[1] >= box.z - epsilon && p[1] <= box.z + box.depth + epsilon;
const overlap = (a, b, epsilon = EPSILON) => a.minX < b.maxX - epsilon && a.maxX > b.minX + epsilon && a.minZ < b.maxZ - epsilon && a.maxZ > b.minZ + epsilon;

function forEachPotentialCrossPair(leftItems, leftBox, rightItems, rightBox, callback, cellSize = 32) {
  const buckets = new Map();
  const key = (x, z) => `${x}:${z}`;
  rightItems.forEach((item, index) => {
    const box = rightBox(item);
    if (!box) return;
    const minX = Math.floor(box.minX / cellSize);
    const maxX = Math.floor(box.maxX / cellSize);
    const minZ = Math.floor(box.minZ / cellSize);
    const maxZ = Math.floor(box.maxZ / cellSize);
    for (let x = minX; x <= maxX; x += 1) for (let z = minZ; z <= maxZ; z += 1) {
      const bucket = buckets.get(key(x, z));
      if (bucket) bucket.push(index);
      else buckets.set(key(x, z), [index]);
    }
  });
  leftItems.forEach(left => {
    const box = leftBox(left);
    if (!box) return;
    const minX = Math.floor(box.minX / cellSize);
    const maxX = Math.floor(box.maxX / cellSize);
    const minZ = Math.floor(box.minZ / cellSize);
    const maxZ = Math.floor(box.maxZ / cellSize);
    const seen = new Set();
    for (let x = minX; x <= maxX; x += 1) for (let z = minZ; z <= maxZ; z += 1) {
      for (const index of buckets.get(key(x, z)) || []) if (!seen.has(index)) {
        seen.add(index);
        callback(left, rightItems[index]);
      }
    }
  });
}

function orientation(a, b, c) {
  const value = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return Math.abs(value) <= EPSILON ? 0 : Math.sign(value);
}

function onSegment(a, b, p) {
  return p[0] >= Math.min(a[0], b[0]) - EPSILON && p[0] <= Math.max(a[0], b[0]) + EPSILON && p[1] >= Math.min(a[1], b[1]) - EPSILON && p[1] <= Math.max(a[1], b[1]) + EPSILON;
}

function segmentsIntersect(a, b, c, d) {
  const abC = orientation(a, b, c);
  const abD = orientation(a, b, d);
  const cdA = orientation(c, d, a);
  const cdB = orientation(c, d, b);
  if (abC * abD < 0 && cdA * cdB < 0) return true;
  return (abC === 0 && onSegment(a, b, c)) || (abD === 0 && onSegment(a, b, d)) || (cdA === 0 && onSegment(c, d, a)) || (cdB === 0 && onSegment(c, d, b));
}

function pointSegmentDistance(p, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared <= EPSILON) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lengthSquared));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
}

function roadSegments(road) {
  const points = road?.points || [];
  return points.slice(1).map((end, index) => [points[index], end]).filter(([a, b]) => point(a) && point(b));
}

function roadDistance(roads, p) {
  let nearest = Infinity;
  let nearestRoad = null;
  for (const road of roads) for (const [a, b] of roadSegments(road)) {
    const distance = pointSegmentDistance(p, a, b);
    if (distance < nearest) {
      nearest = distance;
      nearestRoad = road;
    }
  }
  return { distance: nearest, road: nearestRoad };
}

function checkUniqueIds(items, field, label, errors) {
  const seen = new Set();
  for (const item of items || []) {
    const value = item?.[field];
    if (typeof value !== 'string' || !value || seen.has(value)) errors.push(`${label}-id:${value || 'missing'}`);
    seen.add(value);
  }
}

function validateRoadNetwork(state, errors) {
  const roads = Array.isArray(state?.roads) ? state.roads : [];
  checkUniqueIds(roads, 'roadId', 'road', errors);
  roads.forEach(road => {
    if (!Array.isArray(road.points) || road.points.length < 2) {
      errors.push(`road-disconnected:${road.roadId || 'missing'}`);
      return;
    }
    roadSegments(road).forEach(([a, b]) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= EPSILON) errors.push(`road-zero-segment:${road.roadId}`);
    });
  });
  if (roads.length < 1) return;
  const graph = roads.map(() => new Set());
  for (let i = 0; i < roads.length; i += 1) for (let j = i + 1; j < roads.length; j += 1) {
    const connected = roadSegments(roads[i]).some(([a, b]) => roadSegments(roads[j]).some(([c, d]) => segmentsIntersect(a, b, c, d)));
    if (connected) {
      graph[i].add(j);
      graph[j].add(i);
    }
  }
  const visited = new Set([0]);
  const queue = [0];
  while (queue.length) for (const next of graph[queue.shift()]) if (!visited.has(next)) {
    visited.add(next);
    queue.push(next);
  }
  if (visited.size !== roads.length) for (let i = 0; i < roads.length; i += 1) if (!visited.has(i)) errors.push(`road-network-island:${roads[i].roadId || i}`);
}

function validateAxisAlignedOverlaps(entries, label, errors) {
  const sorted = entries.slice().sort((a, b) => a.box.minX - b.box.minX || a.box.minZ - b.box.minZ);
  const active = [];
  for (const current of sorted) {
    for (let index = active.length - 1; index >= 0; index -= 1) if (active[index].box.maxX <= current.box.minX + EPSILON) active.splice(index, 1);
    for (const previous of active) if (previous.box.minZ < current.box.maxZ - EPSILON && previous.box.maxZ > current.box.minZ + EPSILON) errors.push(`${label}-overlap:${previous.id}:${current.id}`);
    active.push(current);
  }
}

function validatePlots(state, errors) {
  const plots = Array.isArray(state?.plots) ? state.plots : [];
  checkUniqueIds(plots, 'plotId', 'plot', errors);
  const entries = [];
  for (const plot of plots) if (!bounds(plot.bounds)) errors.push(`plot-bounds:${plot.plotId || 'missing'}`); else entries.push({ id: plot.plotId, box: area(plot.bounds) });
  validateAxisAlignedOverlaps(entries, 'plot', errors);
}

function validateBuildings(state, errors, options) {
  const plots = new Map((state?.plots || []).map(plot => [plot.plotId, plot]));
  const buildings = Array.isArray(state?.buildings) ? state.buildings : [];
  checkUniqueIds(buildings, 'buildingId', 'building', errors);
  const footprintBoxes = [];
  for (const building of buildings) {
    const plot = plots.get(building.plotId);
    if (!plot) {
      errors.push(`building-plot-missing:${building.buildingId || 'missing'}`);
      continue;
    }
    if (!STAGES.has(building.status) || !STAGES.has(building.stage)) errors.push(`building-stage:${building.buildingId}`);
    if (!bounds(building.footprint)) {
      errors.push(`building-footprint:${building.buildingId}`);
      continue;
    }
    const footprint = area(building.footprint);
    const plotBox = area(plot.bounds);
    if (footprint.minX < plotBox.minX - EPSILON || footprint.maxX > plotBox.maxX + EPSILON || footprint.minZ < plotBox.minZ - EPSILON || footprint.maxZ > plotBox.maxZ + EPSILON) errors.push(`building-outside-plot:${building.buildingId}`);
    footprintBoxes.push([building, footprint]);
    if ((building.floors || 0) > 0 && (!Array.isArray(building.entrances) || building.entrances.length < 1)) errors.push(`building-entry-missing:${building.buildingId}`);
    for (const entrance of building.entrances || []) {
      const entrancePoint = [entrance.x, entrance.z];
      const entryInside = point(entrancePoint) && inside(entrancePoint, building.footprint, 2);
      if (!entryInside) errors.push(`building-entry-outside:${building.buildingId}`);
      const nearest = roadDistance(state.roads || [], entrancePoint);
      const tolerance = options.entranceTolerance ?? Math.max(DEFAULT_ENTRANCE_TOLERANCE, (nearest.road?.width || 0) + 8);
      if (!nearest.road || nearest.distance > tolerance) errors.push(`building-entry-unconnected:${building.buildingId}`);
    }
  }
  validateAxisAlignedOverlaps(footprintBoxes.map(([building, box]) => ({ id: building.buildingId, box })), 'building', errors);
}

function validateProjects(state, errors) {
  const plots = new Map((state?.plots || []).map(plot => [plot.plotId, plot]));
  const buildings = new Map((state?.buildings || []).map(building => [building.buildingId, building]));
  checkUniqueIds(state?.projects || [], 'projectId', 'project', errors);
  for (const project of state?.projects || []) {
    const plot = plots.get(project.plotId);
    if (!plot) errors.push(`project-plot-missing:${project.projectId}`);
    if (!STAGES.has(project.stage) || project.status !== project.stage) errors.push(`project-stage:${project.projectId}`);
    if (!project.buildingId) errors.push(`project-building-missing:${project.projectId}`);
    const building = buildings.get(project.buildingId);
    const completed = project.stage === 'completed' || ['active', 'maintenance'].includes(building?.status);
    if (completed && !building) errors.push(`project-completion-missing:${project.projectId}`);
    if (!completed && building) errors.push(`project-building-premature:${project.projectId}`);
    if (plot?.developmentState === 'reserved' && plot.reservedByProjectId !== project.projectId) errors.push(`plot-project-mismatch:${project.projectId}`);
  }
  for (const plot of state?.plots || []) if (plot.developmentState === 'reserved') {
    const project = (state.projects || []).find(item => item.projectId === plot.reservedByProjectId);
    if (!project) errors.push(`reserved-plot-project-missing:${plot.plotId}`);
  }
}


function validateLandscapes(state, errors) {
  const landscapes = state?.landscapes || state?.landscape?.features || state?.parks || [];
  if (!Array.isArray(landscapes) || landscapes.length === 0) return;
  const plots = new Map((state?.plots || []).map(plot => [plot.plotId, plot]));
  checkUniqueIds(landscapes, 'landscapeId', 'landscape', errors);
  for (const landscape of landscapes) {
    const plot = plots.get(landscape.plotId);
    const footprint = landscape.bounds || landscape.footprint;
    if (!plot) errors.push(`landscape-plot-missing:${landscape.landscapeId || 'missing'}`);
    if (!bounds(footprint)) {
      errors.push(`landscape-bounds:${landscape.landscapeId || 'missing'}`);
      continue;
    }
    if (plot && (!bounds(plot.bounds) || !inside([footprint.x, footprint.z], plot.bounds) || footprint.x + footprint.width > plot.bounds.x + plot.bounds.width + EPSILON || footprint.z + footprint.depth > plot.bounds.z + plot.bounds.depth + EPSILON)) errors.push(`landscape-outside-plot:${landscape.landscapeId}`);
    if (plot && plot.landUse !== 'park' && landscape.kind !== 'green-corridor') errors.push(`landscape-zoning:${landscape.landscapeId}`);
    if (landscape.access && !['public', 'permissioned', 'closed'].includes(landscape.access)) errors.push(`landscape-access:${landscape.landscapeId}`);
  }
  const buildings = (state?.buildings || []).filter(building => building.footprint);
  forEachPotentialCrossPair(landscapes, landscape => {
    const footprint = landscape.bounds || landscape.footprint;
    return bounds(footprint) ? area(footprint) : null;
  }, buildings, building => bounds(building.footprint) ? area(building.footprint) : null, (landscape, building) => {
    const footprint = landscape.bounds || landscape.footprint;
    const buildingPlot = (state.plots || []).find(plot => plot.plotId === building.plotId);
    if (landscape.plotId === building.plotId && buildingPlot?.landUse === 'park' && overlap(area(footprint), area(building.footprint))) errors.push(`landscape-building-overlap:${landscape.landscapeId}:${building.buildingId}`);
  });
}

function validateTransit(state, errors) {
  const transit = state?.transit || state?.transport || {};
  const stations = Array.isArray(transit.stations) ? transit.stations : Array.isArray(state?.stations) ? state.stations : [];
  const tracks = Array.isArray(transit.tracks) ? transit.tracks : Array.isArray(transit.rails) ? transit.rails : Array.isArray(state?.tracks) ? state.tracks : Array.isArray(state?.rails) ? state.rails : [];
  const trains = Array.isArray(transit.trains) ? transit.trains : [];
  if (!stations.length && !tracks.length && !trains.length) return;
  const roads = state?.roads || [];
  const roadIds = new Set(roads.map(road => road.roadId));
  const stationIds = new Set();
  const trackIds = new Set();
  const trackIdentifier = track => track?.trackId || track?.railId || track?.id;
  const explicitStationTrackIds = station => station?.trackIds || station?.railIds || station?.lines || [];
  const trackStationIds = track => track?.stationIds || track?.stations || [];
  for (const station of stations) {
    const stationId = station?.stationId || station?.id;
    if (typeof stationId !== 'string' || !stationId || stationIds.has(stationId)) errors.push(`station-id:${stationId || 'missing'}`);
    stationIds.add(stationId);
  }
  const inferredTrackIds = new Map();
  for (const track of tracks) {
    const trackId = trackIdentifier(track);
    if (typeof trackId !== 'string' || !trackId || trackIds.has(trackId)) errors.push(`track-id:${trackId || 'missing'}`);
    trackIds.add(trackId);
    if (!Array.isArray(track.points) || track.points.length < 2 || roadSegments(track).some(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) <= EPSILON)) errors.push(`track-geometry:${trackId || 'missing'}`);
    for (const stationId of trackStationIds(track)) {
      if (!stationIds.has(stationId)) errors.push(`track-station-missing:${trackId}:${stationId}`);
      const refs = inferredTrackIds.get(stationId) || [];
      refs.push(trackId);
      inferredTrackIds.set(stationId, refs);
    }
  }
  const stationTrackIds = station => [...new Set([...explicitStationTrackIds(station), ...(inferredTrackIds.get(station?.stationId || station?.id) || [])])];
  for (const track of tracks) for (const stationId of trackStationIds(track)) {
    const station = stations.find(item => (item.stationId || item.id) === stationId);
    if (station && !stationTrackIds(station).includes(trackIdentifier(track))) errors.push(`track-station-reciprocal:${trackIdentifier(track)}:${stationId}`);
  }
  for (const station of stations) {
    const stationId = station.stationId || station.id;
    const position = coordinate(station.position || [station.x, station.z]);
    const kind = station.kind || station.type;
    const stationTracks = stationTrackIds(station);
    if (!position) errors.push(`station-position:${stationId || 'missing'}`);
    if (['high-speed', 'high_speed', 'highSpeed'].includes(kind) && !stationTracks.length) errors.push(`station-track-missing:${stationId}`);
    for (const trackId of stationTracks) if (!trackIds.has(trackId)) errors.push(`station-track-unknown:${stationId}:${trackId}`);
    if (tracks.length && position) {
      const nearestTrack = roadDistance(tracks, position);
      const trackTolerance = station.trackTolerance ?? 16;
      if (!nearestTrack.road || nearestTrack.distance > trackTolerance) errors.push(`station-track-unconnected:${stationId}`);
      for (const trackId of stationTracks) {
        const track = tracks.find(item => trackIdentifier(item) === trackId);
        if (track && roadDistance([track], position).distance > trackTolerance) errors.push(`station-track-unconnected:${stationId}:${trackId}`);
      }
    }
    if (station.accessRoadId && !roadIds.has(station.accessRoadId)) errors.push(`station-road-unknown:${stationId}`);
    if (station.accessRoadId && position) {
      const road = roads.find(item => item.roadId === station.accessRoadId);
      const nearestRoad = road ? roadDistance([road], position) : { distance: Infinity };
      if (!road || nearestRoad.distance > (station.roadTolerance ?? 20)) errors.push(`station-road-unconnected:${stationId}`);
    }
    const entrances = station.entrances || [];
    if (['high-speed', 'high_speed', 'highSpeed'].includes(kind) && station.requiresEntry === true && entrances.length === 0) errors.push(`station-entry-missing:${stationId}`);
    for (const entrance of entrances) {
      const entry = coordinate(entrance.position || [entrance.x, entrance.z]);
      if (!entry) errors.push(`station-entry-position:${stationId}`);
      const nearestRoad = entry ? roadDistance(roads, entry) : { distance: Infinity };
      if (!nearestRoad.road || nearestRoad.distance > (station.roadTolerance ?? 20)) errors.push(`station-entry-unconnected:${stationId}`);
    }
  }
  const trainIds = new Set();
  for (const train of trains) {
    const trainId = train?.trainId || train?.id;
    if (typeof trainId !== 'string' || !trainId || trainIds.has(trainId)) errors.push(`train-id:${trainId || 'missing'}`);
    trainIds.add(trainId);
    const trainTracks = train.trackIds || (train.trackId ? [train.trackId] : []);
    if (!trainTracks.length) errors.push(`train-track-missing:${trainId || 'missing'}`);
    for (const trackId of trainTracks) if (!trackIds.has(trackId)) errors.push(`train-track-unknown:${trainId}:${trackId}`);
    const position = coordinate(train.position || [train.x, train.z]);
    if (position && trainTracks.length) {
      const tolerance = train.trackTolerance ?? 8;
      if (trainTracks.every(trackId => {
        const track = tracks.find(item => trackIdentifier(item) === trackId);
        return !track || roadDistance([track], position).distance > tolerance;
      })) errors.push(`train-track-unconnected:${trainId}`);
    }
  }
}

export function validateCityQuality(state, options = {}) {
  const errors = [];
  validateRoadNetwork(state, errors);
  validatePlots(state, errors);
  validateBuildings(state, errors, options);
  validateProjects(state, errors);
  validateLandscapes(state, errors);
  validateTransit(state, errors);
  return {
    ok: errors.length === 0,
    errors,
    stats: {
      roads: state?.roads?.length || 0,
      plots: state?.plots?.length || 0,
      buildings: state?.buildings?.length || 0,
      projects: state?.projects?.length || 0,
      landscapes: (state?.landscapes || state?.landscape?.features || state?.parks || []).length,
      stations: (state?.transit?.stations || state?.transport?.stations || state?.stations || []).length,
      rails: (state?.transit?.tracks || state?.transit?.rails || state?.transport?.tracks || state?.transport?.rails || state?.tracks || state?.rails || []).length,
      trains: (state?.transit?.trains || state?.transport?.trains || []).length
    }
  };
}

export function assertCityQuality(state, options = {}) {
  const result = validateCityQuality(state, options);
  if (!result.ok) throw new Error(`city quality failed: ${result.errors.join(', ')}`);
  return result;
}
