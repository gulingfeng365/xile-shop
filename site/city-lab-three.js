/**
 * Optional Three.js renderer for the isolated city lab.
 * The simulation state remains authoritative in city-lab-engine.mjs. This
 * adapter only turns roads, plots, buildings and active projects into meshes.
 */
import * as T from './three-walk/vendor/three.module.min.js';

const PLOT_COLORS = Object.freeze({
  residential: 0xc3d8cf,
  office: 0xc8d8e1,
  retail: 0xe6d5b7,
  education: 0xd7c6da,
  healthcare: 0xd9c5bd,
  industrial: 0xc9c7bb,
  civic: 0xc7d6bb,
  park: 0xb8d4b4
});
const TERRAIN_COLORS = Object.freeze({ urban: null, suburban: 0xd9e0c6, rural: 0xd8d0af, village: 0xc8d9bf, farmland: 0xe3d29c, forest: 0xa9c29f, wetland: 0xb1d0c9, hill: 0xc8c4a9, waterfront: 0xa8c9d4 });
const STAGE_COLORS = Object.freeze({
  planned: 0xa49a77,
  entitled: 0x9a8c70,
  'site-prep': 0xb77943,
  structure: 0xbc6b38,
  fitout: 0xbc8c3d,
  completed: 0x23634e,
  active: 0x347b8a,
  maintenance: 0x5f6f75
});

export const CITY_RENDER_BUDGET = Object.freeze({
  maxDistance: 145,
  maxRoads: 96,
  maxPlots: 320,
  maxBuildings: 220,
  maxProjects: 120,
  maxScenery: 520,
  maxStations: 48,
  maxTracks: 64,
  maxTrains: 24
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const centerOfPlot = plot => ({
  x: plot.bounds.x + plot.bounds.width / 2,
  z: plot.bounds.z + plot.bounds.depth / 2
});
const centerOfBuilding = (building, plot) => {
  const footprint = building.footprint || plot.bounds;
  return { x: footprint.x + footprint.width / 2, z: footprint.z + footprint.depth / 2 };
};
const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
function pointSegmentDistance(point, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSquared = dx * dx + dz * dz;
  if (!lengthSquared) return Math.hypot(point.x - a[0], point.z - a[1]);
  const t = clamp(((point.x - a[0]) * dx + (point.z - a[1]) * dz) / lengthSquared, 0, 1);
  return Math.hypot(point.x - (a[0] + t * dx), point.z - (a[1] + t * dz));
}
function roadDistance(road, focus) {
  const points = Array.isArray(road.points) ? road.points : [];
  let nearest = Infinity;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (Array.isArray(a) && Array.isArray(b)) nearest = Math.min(nearest, pointSegmentDistance(focus, a, b));
  }
  return nearest;
}
function visibleByBudget(items, locate, limit, maxDistance, focus = { x: 0, z: 0 }) {
  const inRange = items.map((item, index) => ({
    item,
    index,
    distance: locate(item, focus)
  })).filter(entry => entry.distance <= maxDistance);
  inRange.sort((a, b) => a.distance - b.distance || a.index - b.index);
  return {
    items: inRange.slice(0, limit).map(entry => entry.item),
    total: items.length,
    inRange: inRange.length,
    visible: Math.min(limit, inRange.length),
    culled: items.length - Math.min(limit, inRange.length)
  };
}

function transitData(city) {
  const transit = city?.transit || city?.transport || {};
  return {
    stations: transit.stations || city?.stations || [],
    tracks: transit.tracks || transit.railLines || city?.tracks || [],
    trains: transit.trains || city?.trains || []
  };
}
function sceneryData(city) {
  const scenery = city?.scenery || {};
  return scenery.landscapes || city?.landscapes || [];
}
function stationPoint(station) {
  const position = station?.position;
  return { x: Number.isFinite(position?.x) ? position.x : Number(station?.x) || 0, z: Number.isFinite(position?.z) ? position.z : Number(station?.z) || 0 };
}
function trainPoint(train, tracks) {
  if (train?.position && Number.isFinite(train.position.x) && Number.isFinite(train.position.z)) return { x: train.position.x, z: train.position.z };
  const track = tracks.find(item => item.trackId === train?.trackId || item.id === train?.trackId);
  const points = track?.points || [];
  if (points.length < 2) return { x: Infinity, z: Infinity };
  const progress = clamp(Number(train?.progress) || 0, 0, 1);
  let total = 0;
  const lengths = [];
  for (let index = 1; index < points.length; index += 1) {
    const length = Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    lengths.push(length);
    total += length;
  }
  let target = total * progress;
  for (let index = 1; index < points.length; index += 1) {
    const length = lengths[index - 1];
    if (target <= length || index === points.length - 1) {
      const t = length ? target / length : 0;
      return { x: points[index - 1][0] + (points[index][0] - points[index - 1][0]) * t, z: points[index - 1][1] + (points[index][1] - points[index - 1][1]) * t };
    }
    target -= length;
  }
  return { x: points.at(-1)[0], z: points.at(-1)[1] };
}
function trackDistance(track, focus) {
  const points = Array.isArray(track?.points) ? track.points : [];
  let nearest = Infinity;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (Array.isArray(a) && Array.isArray(b)) nearest = Math.min(nearest, pointSegmentDistance(focus, a, b));
  }
  return nearest;
}
const material = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .83, metalness: .02, ...options });

export function selectCityRenderables(city, options = {}) {
  const budget = { ...CITY_RENDER_BUDGET, ...options };
  const focus = { x: Number.isFinite(options.focusX) ? options.focusX : 0, z: Number.isFinite(options.focusZ) ? options.focusZ : 0 };
  const plots = new Map((city?.plots || []).map(plot => [plot.plotId, plot]));
  const roads = visibleByBudget(city?.roads || [], (road, point) => roadDistance(road, point), budget.maxRoads, budget.maxDistance, focus);
  const plotView = visibleByBudget(city?.plots || [], (plot, point) => Math.sqrt(distanceSquared(centerOfPlot(plot), point)), budget.maxPlots, budget.maxDistance, focus);
  const transit = transitData(city);
  const stations = visibleByBudget(transit.stations, (station, point) => Math.hypot(stationPoint(station).x - point.x, stationPoint(station).z - point.z), budget.maxStations, budget.maxDistance, focus);
  const tracks = visibleByBudget(transit.tracks, (track, point) => trackDistance(track, point), budget.maxTracks, budget.maxDistance, focus);
  const trains = visibleByBudget(transit.trains, (train, point) => Math.hypot(trainPoint(train, transit.tracks).x - point.x, trainPoint(train, transit.tracks).z - point.z), budget.maxTrains, budget.maxDistance, focus);
  const buildings = visibleByBudget(city?.buildings || [], (building, point) => {
    const plot = plots.get(building.plotId);
    return plot ? Math.sqrt(distanceSquared(centerOfBuilding(building, plot), point)) : Infinity;
  }, budget.maxBuildings, budget.maxDistance, focus);
  const activeProjects = (city?.projects || []).filter(project => !['completed', 'retired'].includes(project.status));
  const projects = visibleByBudget(activeProjects, (project, point) => {
    const plot = plots.get(project.plotId);
    return plot ? Math.sqrt(distanceSquared(centerOfPlot(plot), point)) : Infinity;
  }, budget.maxProjects, budget.maxDistance, focus);
  const scenery = visibleByBudget(sceneryData(city), (item, point) => Math.hypot((item.position?.x ?? item.bounds?.x ?? 0) - point.x, (item.position?.z ?? item.bounds?.z ?? 0) - point.z), budget.maxScenery, budget.maxDistance, focus);
  return { roads, plots: plotView, buildings, projects, scenery, stations, tracks, trains, budget, focus };
}

function roadMesh(road) {
  const group = new T.Group();
  group.name = road.roadId;
  for (let index = 1; index < road.points.length; index += 1) {
    const [x0, z0] = road.points[index - 1];
    const [x1, z1] = road.points[index];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const length = Math.hypot(dx, dz);
    const mesh = new T.Mesh(
      new T.BoxGeometry(Math.max(.1, road.width), .08, Math.max(.1, length)),
      material(road.kind === 'arterial' ? 0xe9e5d4 : 0xdad9ca)
    );
    mesh.position.set((x0 + x1) / 2, .02, (z0 + z1) / 2);
    mesh.rotation.y = -Math.atan2(dx, dz);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function plotMesh(plot) {
  const { x, z, width, depth } = plot.bounds;
  const mesh = new T.Mesh(new T.BoxGeometry(width * .96, .035, depth * .96), material(TERRAIN_COLORS[plot.terrain] || PLOT_COLORS[plot.landUse] || 0xcbd5c5));
  mesh.name = plot.plotId;
  mesh.position.set(x + width / 2, -.02, z + depth / 2);
  mesh.receiveShadow = true;
  return mesh;
}

function buildingMesh(building, plot) {
  const footprint = building.footprint || {
    x: plot.bounds.x + 1,
    z: plot.bounds.z + 1,
    width: plot.bounds.width - 2,
    depth: plot.bounds.depth - 2
  };
  const height = Math.max(.15, building.height || 1);
  const mesh = new T.Mesh(
    new T.BoxGeometry(Math.max(.3, footprint.width * .82), height, Math.max(.3, footprint.depth * .82)),
    material(STAGE_COLORS[building.status] || STAGE_COLORS.active)
  );
  mesh.name = building.buildingId;
  mesh.position.set(footprint.x + footprint.width / 2, height / 2, footprint.z + footprint.depth / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { buildingId: building.buildingId, plotId: building.plotId, use: building.use, status: building.status };
  return mesh;
}

function projectMesh(project, plot) {
  const footprint = {
    x: plot.bounds.x + 1,
    z: plot.bounds.z + 1,
    width: plot.bounds.width - 2,
    depth: plot.bounds.depth - 2
  };
  const progress = clamp(project.stageIndex / 5, .08, 1);
  const height = Math.max(.15, project.floors * 3.2 * progress);
  const group = new T.Group();
  group.name = project.projectId;
  const body = new T.Mesh(
    new T.BoxGeometry(footprint.width * .82, height, footprint.depth * .82),
    material(STAGE_COLORS[project.stage] || STAGE_COLORS.planned, { transparent: true, opacity: .78 })
  );
  body.position.set(footprint.x + footprint.width / 2, height / 2, footprint.z + footprint.depth / 2);
  body.castShadow = true;
  body.userData = { projectId: project.projectId, buildingId: project.buildingId, stage: project.stage };
  group.add(body);
  const scaffold = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(footprint.width * .9, height + .25, footprint.depth * .9)),
    new T.LineBasicMaterial({ color: 0x6b5035, transparent: true, opacity: .82 })
  );
  scaffold.position.copy(body.position);
  group.add(scaffold);
  return group;
}

function sceneryMesh(item) {
  const x = Number(item.position?.x ?? item.bounds?.x ?? 0);
  const z = Number(item.position?.z ?? item.bounds?.z ?? 0);
  const scale = Number(item.scale) || 1;
  const group = new T.Group();
  group.name = item.landscapeId || item.sceneryId || 'landscape';
  const kind = item.kind || 'tree';
  if (kind === 'tree' || kind === 'street-tree' || kind === 'tree-cluster') {
    const trunk = new T.Mesh(new T.CylinderGeometry(.16 * scale, .24 * scale, 1.5 * scale, 6), material(0x73523b));
    trunk.position.set(x, .75 * scale, z);
    const crown = new T.Mesh(new T.IcosahedronGeometry(1.05 * scale, 1), material(kind === 'tree-cluster' ? 0x537d5a : 0x6e9b68));
    crown.position.set(x, 1.9 * scale, z);
    crown.castShadow = true;
    group.add(trunk, crown);
  } else if (kind === 'rock' || kind === 'viewpoint') {
    const rock = new T.Mesh(new T.DodecahedronGeometry(kind === 'viewpoint' ? .95 * scale : .6 * scale, 0), material(0x777d75));
    rock.position.set(x, .35 * scale, z);
    rock.castShadow = true;
    group.add(rock);
  } else if (kind === 'pier' || kind === 'boardwalk' || kind === 'irrigation-ditch') {
    const deck = new T.Mesh(new T.BoxGeometry(3 * scale, .12, .8 * scale), material(kind === 'irrigation-ditch' ? 0x829d9a : 0x927b58));
    deck.position.set(x, .08, z);
    group.add(deck);
  } else if (kind === 'crop-row' || kind === 'reed-bed' || kind === 'hedge') {
    const bed = new T.Mesh(new T.BoxGeometry(2.6 * scale, .18, 1.2 * scale), material(kind === 'crop-row' ? 0xb49c53 : 0x668d67));
    bed.position.set(x, .09, z);
    group.add(bed);
  } else if (kind === 'street-lamp') {
    const pole = new T.Mesh(new T.CylinderGeometry(.04, .06, 2.5 * scale, 6), material(0x4a5751));
    pole.position.set(x, 1.25 * scale, z);
    const light = new T.Mesh(new T.SphereGeometry(.14 * scale, 6, 4), material(0xf0db8a, { emissive: 0x4a3b1e, emissiveIntensity: .5 }));
    light.position.set(x, 2.5 * scale, z);
    group.add(pole, light);
  } else {
    const marker = new T.Mesh(new T.BoxGeometry(1.2 * scale, .25, 1.2 * scale), material(0x8a9b83));
    marker.position.set(x, .12, z);
    group.add(marker);
  }
  group.userData = { landscapeId: group.name, kind, interactive: Boolean(item.interactive), interaction: item.interaction || null };
  return group;
}


function stationMesh(station) {
  const point = stationPoint(station);
  const highSpeed = station.kind === 'high-speed' || station.type === 'high-speed' || station.service === 'high-speed';
  const group = new T.Group();
  group.name = station.stationId || station.id || 'station';
  const platform = new T.Mesh(new T.BoxGeometry(highSpeed ? 9 : 6, .22, highSpeed ? 4 : 3), material(highSpeed ? 0x8aa4b2 : 0x809a83));
  platform.position.set(point.x, .12, point.z);
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);
  const canopy = new T.Mesh(new T.BoxGeometry(highSpeed ? 8 : 5, .15, highSpeed ? 3 : 2.2), material(highSpeed ? 0xd5e0e4 : 0xd7c9a5, { transparent: true, opacity: .88 }));
  canopy.position.set(point.x, 3.1, point.z);
  group.add(canopy);
  const pillar = new T.Mesh(new T.BoxGeometry(.16, 3, .16), material(0x6b817c));
  for (const offset of [-2.5, 2.5]) {
    const copy = pillar.clone();
    copy.position.set(point.x + offset, 1.55, point.z);
    group.add(copy);
  }
  group.userData = { stationId: group.name, kind: station.kind || station.type || 'station', name: station.name || group.name };
  return group;
}
function trackMesh(track) {
  const group = new T.Group();
  group.name = track.trackId || track.id || 'track';
  const width = Math.max(.8, Number(track.width) || 1.6);
  const railMaterial = material(track.kind === 'high-speed' || track.type === 'high-speed' ? 0x586c75 : 0x6a6259);
  const sleeperMaterial = material(0x8d795b);
  const points = track.points || [];
  for (let index = 1; index < points.length; index += 1) {
    const [x0, z0] = points[index - 1];
    const [x1, z1] = points[index];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const length = Math.hypot(dx, dz);
    if (!length) continue;
    const angle = -Math.atan2(dx, dz);
    const center = new T.Vector3((x0 + x1) / 2, .1, (z0 + z1) / 2);
    for (const offset of [-width * .28, width * .28]) {
      const rail = new T.Mesh(new T.BoxGeometry(.12, .08, length), railMaterial);
      rail.position.copy(center);
      rail.position.x += Math.cos(angle) * offset;
      rail.position.z += Math.sin(angle) * offset;
      rail.rotation.y = angle;
      group.add(rail);
    }
    const sleepers = Math.max(1, Math.floor(length / 3));
    for (let sleeperIndex = 0; sleeperIndex < sleepers; sleeperIndex += 1) {
      const t = (sleeperIndex + .5) / sleepers;
      const sleeper = new T.Mesh(new T.BoxGeometry(width * 1.2, .05, .16), sleeperMaterial);
      sleeper.position.set(x0 + dx * t, .04, z0 + dz * t);
      sleeper.rotation.y = angle;
      group.add(sleeper);
    }
  }
  group.userData = { trackId: group.name, kind: track.kind || track.type || 'rail' };
  return group;
}
function trainMesh(train, tracks) {
  const point = trainPoint(train, tracks);
  const track = tracks.find(item => item.trackId === train?.trackId || item.id === train?.trackId);
  const points = track?.points || [];
  const progress = clamp(Number(train?.progress) || 0, 0, 1);
  let angle = 0;
  if (points.length >= 2) {
    const a = points[0];
    const b = points[1];
    angle = -Math.atan2(b[0] - a[0], b[1] - a[1]);
  }
  const group = new T.Group();
  group.name = train.trainId || train.id || 'train';
  const highSpeed = train.kind === 'high-speed' || train.type === 'high-speed' || train.service === 'high-speed';
  const body = new T.Mesh(new T.BoxGeometry(highSpeed ? 11 : 7, 2, 2.1), material(highSpeed ? 0xe8edf0 : 0x9ca9ad));
  body.position.set(point.x, 1.3, point.z);
  body.rotation.y = angle;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const nose = new T.Mesh(new T.BoxGeometry(highSpeed ? 1.4 : .8, 1.4, 1.9), material(highSpeed ? 0x39739a : 0x536b72));
  nose.position.set(point.x + Math.sin(angle) * (highSpeed ? 5.1 : 3.1), 1.3, point.z + Math.cos(angle) * (highSpeed ? 5.1 : 3.1));
  nose.rotation.y = angle;
  group.add(nose);
  group.userData = { trainId: group.name, kind: train.kind || train.type || 'train', progress };
  return group;
}

export function createCityThreeRenderer({ canvas, onUnavailable = () => {} } = {}) {
  if (!canvas) throw new TypeError('city-lab-three requires a canvas');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'default' });
  } catch (error) {
    onUnavailable(error);
    return null;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(0xb6d0c9);
  scene.fog = new T.Fog(0xb6d0c9, 90, 175);
  const camera = new T.PerspectiveCamera(42, 1, .1, 260);
  camera.position.set(66, 78, 82);
  camera.lookAt(0, 0, 0);
  const ambient = new T.HemisphereLight(0xf2eedb, 0x3c5d53, 1.6);
  scene.add(ambient);
  const sun = new T.DirectionalLight(0xfff0c5, 2.1);
  sun.position.set(-46, 90, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  const ground = new T.Mesh(new T.PlaneGeometry(600, 600), material(0xb2cbb9));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.08;
  ground.receiveShadow = true;
  scene.add(ground);
  const root = new T.Group();
  scene.add(root);
  let disposed = false;
  let dragging = false;
  let lastPointer = null;
  let yaw = .67;
  let pitch = .72;
  let distance = 112;
  let lastStateKey = null;
  let lastRenderStats = { roads: { total: 0, inRange: 0, visible: 0, culled: 0 }, plots: { total: 0, inRange: 0, visible: 0, culled: 0 }, buildings: { total: 0, inRange: 0, visible: 0, culled: 0 }, projects: { total: 0, inRange: 0, visible: 0, culled: 0 }, scenery: { total: 0, inRange: 0, visible: 0, culled: 0 } };

  function clearRoot() {
    while (root.children.length) {
      const item = root.children.pop();
      item.traverse(child => {
        child.geometry?.dispose?.();
        if (child.material) {
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach(value => value.dispose?.());
        }
      });
    }
  }
  function positionCamera() {
    const horizontal = Math.cos(pitch) * distance;
    camera.position.set(Math.sin(yaw) * horizontal, Math.sin(pitch) * distance, Math.cos(yaw) * horizontal);
    camera.lookAt(0, 0, 0);
  }
  function resizeRenderer() {
    if (disposed) return;
    const width = Math.max(1, canvas.clientWidth || 640);
    const height = Math.max(1, canvas.clientHeight || 420);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function paint() {
    if (disposed) return;
    positionCamera();
    resizeRenderer();
    renderer.render(scene, camera);
  }
  function render(city, options = {}) {
    if (disposed || !city) return;
    const stateKey = [
      city.cityId,
      city.lastWorldMs,
      city.eventSequence || 0,
      city.roads?.length || 0,
      city.plots?.length || 0,
      city.buildings?.length || 0,
      city.projects?.length || 0,
      sceneryData(city).length || 0,
      options.focusX || 0,
      options.focusZ || 0,
      options.maxDistance || CITY_RENDER_BUDGET.maxDistance,
      options.maxRoads || CITY_RENDER_BUDGET.maxRoads,
      options.maxPlots || CITY_RENDER_BUDGET.maxPlots,
      options.maxBuildings || CITY_RENDER_BUDGET.maxBuildings,
      options.maxProjects || CITY_RENDER_BUDGET.maxProjects,
      options.maxScenery || CITY_RENDER_BUDGET.maxScenery
    ].join(':');
    if (stateKey === lastStateKey) {
      paint();
      return;
    }
    clearRoot();
    const plots = new Map((city.plots || []).map(plot => [plot.plotId, plot]));
    const selection = selectCityRenderables(city, options);
    selection.roads.items.forEach(road => root.add(roadMesh(road)));
    selection.plots.items.forEach(plot => root.add(plotMesh(plot)));
    selection.buildings.items.forEach(building => {
      const plot = plots.get(building.plotId);
      if (plot) root.add(buildingMesh(building, plot));
    });
    selection.projects.items.forEach(project => {
      const plot = plots.get(project.plotId);
      if (plot) root.add(projectMesh(project, plot));
    });
    selection.scenery.items.forEach(item => root.add(sceneryMesh(item)));
    selection.tracks.items.forEach(track => root.add(trackMesh(track)));
    selection.stations.items.forEach(station => root.add(stationMesh(station)));
    selection.trains.items.forEach(train => root.add(trainMesh(train, transitData(city).tracks)));
    lastRenderStats = { roads: selection.roads, plots: selection.plots, buildings: selection.buildings, projects: selection.projects, scenery: selection.scenery, stations: selection.stations, tracks: selection.tracks, trains: selection.trains, stateKey };
    lastStateKey = stateKey;
    paint();
  }
  function pointerDown(event) {
    dragging = true;
    lastPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture?.(event.pointerId);
  }
  function pointerMove(event) {
    if (!dragging || !lastPointer) return;
    const dx = event.clientX - lastPointer.x;
    const dy = event.clientY - lastPointer.y;
    lastPointer = { x: event.clientX, y: event.clientY };
    yaw += dx * .008;
    pitch = clamp(pitch + dy * .006, .35, 1.18);
    paint();
  }
  function pointerUp() {
    dragging = false;
    lastPointer = null;
  }
  function wheel(event) {
    event.preventDefault();
    distance = clamp(distance + event.deltaY * .06, 68, 165);
    paint();
  }
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('wheel', wheel, { passive: false });
  resizeRenderer();
  return {
    render,
    resize() { paint(); },
    getRenderStats() { return JSON.parse(JSON.stringify(lastRenderStats)); },
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerUp);
      canvas.removeEventListener('wheel', wheel);
      clearRoot();
      renderer.dispose();
    }
  };
}
