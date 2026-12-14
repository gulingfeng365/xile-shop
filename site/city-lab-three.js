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
  maxProjects: 120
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
const material = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .83, metalness: .02, ...options });

export function selectCityRenderables(city, options = {}) {
  const budget = { ...CITY_RENDER_BUDGET, ...options };
  const focus = { x: Number.isFinite(options.focusX) ? options.focusX : 0, z: Number.isFinite(options.focusZ) ? options.focusZ : 0 };
  const plots = new Map((city?.plots || []).map(plot => [plot.plotId, plot]));
  const roads = visibleByBudget(city?.roads || [], (road, point) => roadDistance(road, point), budget.maxRoads, budget.maxDistance, focus);
  const plotView = visibleByBudget(city?.plots || [], (plot, point) => Math.sqrt(distanceSquared(centerOfPlot(plot), point)), budget.maxPlots, budget.maxDistance, focus);
  const buildings = visibleByBudget(city?.buildings || [], (building, point) => {
    const plot = plots.get(building.plotId);
    return plot ? Math.sqrt(distanceSquared(centerOfBuilding(building, plot), point)) : Infinity;
  }, budget.maxBuildings, budget.maxDistance, focus);
  const activeProjects = (city?.projects || []).filter(project => !['completed', 'retired'].includes(project.status));
  const projects = visibleByBudget(activeProjects, (project, point) => {
    const plot = plots.get(project.plotId);
    return plot ? Math.sqrt(distanceSquared(centerOfPlot(plot), point)) : Infinity;
  }, budget.maxProjects, budget.maxDistance, focus);
  return { roads, plots: plotView, buildings, projects, budget, focus };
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
  let lastRenderStats = { roads: { total: 0, inRange: 0, visible: 0, culled: 0 }, plots: { total: 0, inRange: 0, visible: 0, culled: 0 }, buildings: { total: 0, inRange: 0, visible: 0, culled: 0 }, projects: { total: 0, inRange: 0, visible: 0, culled: 0 } };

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
      options.focusX || 0,
      options.focusZ || 0,
      options.maxDistance || CITY_RENDER_BUDGET.maxDistance,
      options.maxRoads || CITY_RENDER_BUDGET.maxRoads,
      options.maxPlots || CITY_RENDER_BUDGET.maxPlots,
      options.maxBuildings || CITY_RENDER_BUDGET.maxBuildings,
      options.maxProjects || CITY_RENDER_BUDGET.maxProjects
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
    lastRenderStats = { roads: selection.roads, plots: selection.plots, buildings: selection.buildings, projects: selection.projects, stateKey };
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
