import { RATE, WORLD_DAY_MS, advanceCity, generateCity, requestConstruction, restoreCity, serializeCity } from './city-lab-engine.mjs';
import { createHistory, developmentReport, recordSnapshot, restoreHistory, serializeHistory } from './city-lab-history.mjs';
import { compareScenarios, runScenario } from './city-lab-scenario.mjs';
import { authorizeConstruction, createPropertyRegistry, leaseProperty, purchaseLand, restorePropertyRegistry, serializePropertyRegistry, settlePropertyRegistry } from './city-lab-property.mjs';
import { boardHighSpeedTrain, createTransportNetwork, getTrainDepartures, validateTransportNetwork } from './city-lab-transport.mjs';
import { createSceneryCatalog } from './city-lab-scenery.mjs';
import { createBuildingInteractionProfile, interactWithBuilding } from './city-lab-interactions.mjs';
import { city2dPalette, drawCity2dFigure, drawCity2dHouse, drawCity2dTower, drawCity2dTree } from './city2d-art.js?v=m44';
import { restoreStorageBundle, serializeStorageBundle } from './city-lab-storage.mjs';

const $ = id => document.getElementById(id);
const STORAGE_KEY = 'xile-city-lab-v2';
const HISTORY_KEY = 'xile-city-lab-history-v2';
const PROPERTY_KEY = 'xile-city-lab-property-v2';
const TRANSPORT_KEY = 'xile-city-lab-transport-v1';
const STORAGE_BUNDLE_KEY = 'xile-city-lab-bundle-v1';
const seed = 'ginkgo-lab-v1';
let city = generateCity({ seed, cityId: 'ginkgo-lab', startWorldMs: Date.UTC(2026, 0, 1) });
let history = createHistory(city, { maxSnapshots: 128 });
let propertyRegistry = createPropertyRegistry(city);
let transportNetwork = createTransportNetwork(city, { worldMs: city.lastWorldMs });
let sceneryCatalog = createSceneryCatalog(city);
let historicalView = null;
let selectedPlotId = null;
let selectedEntity = null;
let eventFilter = 'all';
let viewRange = 'all';
let objectPage = 0;
const OBJECT_PAGE_SIZE = 12;
const PROPERTY_OPTION_LIMIT = 600;
const PLOT_OPTION_LIMIT = 600;
const canvas = $('city');
const threeCanvas = $('city-three');
const ctx = canvas.getContext('2d');
let threeRenderer = null;
let threeVisible = false;
let player = { x: 0, z: 0, phase: 0, dir: 1 };
function resetPlayer() { player = { x: 0, z: 0, phase: 0, dir: 1 }; }
function playerCanOccupy(current, x, z) {
  const range = activeRange(current);
  let plotMap;
  const getPlot = plotId => {
    plotMap ||= new Map(current.plots.map(plot => [plot.plotId, plot]));
    return plotMap.get(plotId);
  };
  return current.buildings.every(building => {
    const plot = building.footprint ? null : getPlot(building.plotId);
    const box = building.footprint || plot?.bounds;
    if (!box || !boxIntersectsRange(box, range)) return true;
    return !(x >= box.x - 2 && x <= box.x + box.width + 2 && z >= box.z - 2 && z <= box.z + box.depth + 2);
  });
}
const plotColors = { residential: '#c3d8cf', office: '#c8d8e1', retail: '#e6d5b7', education: '#d7c6da', healthcare: '#d9c5bd', industrial: '#c9c7bb', civic: '#c7d6bb', park: '#b8d4b4' };
const terrainColors = { urban: null, suburban: '#d9e0c6', rural: '#d8d0af', village: '#c8d9bf', farmland: '#e3d29c', forest: '#a9c29f', wetland: '#b1d0c9', hill: '#c8c4a9', waterfront: '#a8c9d4' };
const stageColors = { planned: '#a49a77', entitled: '#9a8c70', 'site-prep': '#b77943', structure: '#bc6b38', fitout: '#bc8c3d', completed: '#23634e', active: '#347b8a', maintenance: '#5f6f75' };
const CANVAS_RENDER_BUDGET = Object.freeze({ roads: 96, plots: 420, buildings: 240, fineBuildings: 360, projects: 120, landscapes: 900 });

function fmtDate(worldMs) { return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeZone: 'Asia/Shanghai' }).format(new Date(worldMs)); }
function fmtNumber(value) { return new Intl.NumberFormat('zh-CN').format(Math.round(value)); }
function pct(value) { return `${Math.round(value * 100)}%`; }
function notify(element, message) { element.textContent = message; window.clearTimeout(element._timer); element._timer = window.setTimeout(() => { element.textContent = ''; }, 4500); }
function shownCity() { return historicalView || city; }
function syncTransport(nextCity) {
  const previous = transportNetwork?.cityId === nextCity.cityId ? transportNetwork : null;
  transportNetwork = createTransportNetwork(nextCity, { worldMs: nextCity.lastWorldMs });
  sceneryCatalog = createSceneryCatalog(nextCity);
  if (previous) {
    transportNetwork.requests = previous.requests || {};
    transportNetwork.trips = previous.trips || [];
  }
  const status = $('transport-status');
  if (status) { status.dataset.sticky = ''; status.textContent = ''; }
}
function renderCityWithTransit(current) {
  if (current === city && transportNetwork) return { ...current, transit: transportNetwork, landscapes: sceneryCatalog.landscapes };
  return { ...current, transit: createTransportNetwork(current, { worldMs: current.lastWorldMs }), landscapes: createSceneryCatalog(current) };
}
function recordCurrent(reason) { history = recordSnapshot(history, city, { reason }).history; }
function settleProperties(nextCity = city) {
  if (!propertyRegistry || propertyRegistry.cityId !== nextCity.cityId) propertyRegistry = createPropertyRegistry(nextCity);
  else propertyRegistry = settlePropertyRegistry(propertyRegistry, nextCity, nextCity.lastWorldMs).state;
  const activeProjects = new Map(nextCity.projects.filter(project => !['completed', 'retired'].includes(project.status)).map(project => [project.plotId, project]));
  nextCity.plots.forEach(plot => {
    const property = propertyRegistry.properties.find(item => item.plotId === plot.plotId);
    if (!property) return;
    const project = activeProjects.get(plot.plotId);
    if (project) {
      if (property.status === 'available') property.status = 'reserved';
      property.projectRef ||= project.projectId;
      property.ownerId ||= project.ownerId;
    } else if (plot.developmentState === 'developed' && property.status === 'reserved') {
      property.status = 'owned';
      property.projectRef = null;
      property.ownerId ||= plot.ownerId || 'city-holdings';
    }
  });
}
const RANGE_NAMES = { all: '全城', center: '中心街区', north: '北侧街区', south: '南侧街区', west: '西侧街区', east: '东侧街区' };
function cityBounds(current = shownCity()) {
  const xs = [], zs = [];
  current.roads.forEach(road => road.points.forEach(([x, z]) => { xs.push(x); zs.push(z); }));
  current.plots.forEach(plot => { xs.push(plot.bounds.x, plot.bounds.x + plot.bounds.width); zs.push(plot.bounds.z, plot.bounds.z + plot.bounds.depth); });
  const minX = Math.floor(Math.min(...xs, -50) - 6), maxX = Math.ceil(Math.max(...xs, 50) + 6);
  const minZ = Math.floor(Math.min(...zs, -50) - 6), maxZ = Math.ceil(Math.max(...zs, 50) + 6);
  return { minX, maxX, minZ, maxZ };
}
function activeRange(current = shownCity()) {
  const base = cityBounds(current);
  if (viewRange === 'all') return base;
  // The fine block is anchored to the original Silver Ginkgo Road junction.
  // This keeps the authored 2D neighborhood stable when the world grows into
  // a regional or mega-scale simulation.
  if (viewRange === 'center') return { minX: -190, maxX: 190, minZ: -190, maxZ: 190 };
  const cx = (base.minX + base.maxX) / 2, cz = (base.minZ + base.maxZ) / 2;
  const halfX = (base.maxX - base.minX) * .36, halfZ = (base.maxZ - base.minZ) * .36;
  if (viewRange === 'center') return { minX: cx - halfX, maxX: cx + halfX, minZ: cz - halfZ, maxZ: cz + halfZ };
  if (viewRange === 'north') return { minX: base.minX, maxX: base.maxX, minZ: base.minZ, maxZ: cz + halfZ * .25 };
  if (viewRange === 'south') return { minX: base.minX, maxX: base.maxX, minZ: cz - halfZ * .25, maxZ: base.maxZ };
  if (viewRange === 'west') return { minX: base.minX, maxX: cx + halfX * .25, minZ: base.minZ, maxZ: base.maxZ };
  return { minX: cx - halfX * .25, maxX: base.maxX, minZ: base.minZ, maxZ: base.maxZ };
}
function boxIntersectsRange(box, range = activeRange()) {
  return box && box.x <= range.maxX && box.x + box.width >= range.minX && box.z <= range.maxZ && box.z + box.depth >= range.minZ;
}
function projectBox(plot) {
  if (!plot?.bounds) return null;
  const b = plot.bounds;
  return { x: b.x + 1, z: b.z + 1, width: Math.max(0, b.width - 2), depth: Math.max(0, b.depth - 2) };
}
function roadIntersectsRange(road, range) {
  return road.points.some(([x, z]) => x >= range.minX && x <= range.maxX && z >= range.minZ && z <= range.maxZ)
    || road.points.slice(1).some(([x, z], index) => {
      const [startX, startZ] = road.points[index];
      return Math.max(startX, x) >= range.minX && Math.min(startX, x) <= range.maxX
        && Math.max(startZ, z) >= range.minZ && Math.min(startZ, z) <= range.maxZ;
    });
}
function objectEntries(current = shownCity()) {
  const range = activeRange(current);
  const plots = current.plots.filter(plot => boxIntersectsRange(plot.bounds, range));
  const plotMap = new Map(current.plots.map(plot => [plot.plotId, plot]));
  const buildings = current.buildings.filter(building => boxIntersectsRange(building.footprint || plotMap.get(building.plotId)?.bounds, range));
  const projects = current.projects.filter(project => !['completed', 'retired'].includes(project.status) && boxIntersectsRange(projectBox(plotMap.get(project.plotId)), range));
  return [
    ...buildings.map(value => ({ kind: 'building', value, plot: plotMap.get(value.plotId) })),
    ...projects.map(value => ({ kind: 'project', value, plot: plotMap.get(value.plotId) })),
    ...plots.map(value => ({ kind: 'plot', value }))
  ].sort((a, b) => `${a.kind}:${a.value.buildingId || a.value.projectId || a.value.plotId}`.localeCompare(`${b.kind}:${b.value.buildingId || b.value.projectId || b.value.plotId}`));
}
function projectByPlot(plotId) { return city.projects.find(project => project.plotId === plotId && !['completed', 'retired'].includes(project.status)); }
function availablePlots() { return city.plots.filter(plot => plot.developmentState === 'available' && plot.landUse !== 'park'); }
function fillPlotOptions() {
  const select = $('plot');
  const plots = availablePlots();
  const range = activeRange(city);
  const candidates = plots.filter(plot => boxIntersectsRange(plot.bounds, range));
  const visible = candidates.slice(0, PLOT_OPTION_LIMIT);
  if (selectedPlotId && !visible.some(plot => plot.plotId === selectedPlotId)) {
    const selectedPlot = plots.find(plot => plot.plotId === selectedPlotId);
    if (selectedPlot) visible.push(selectedPlot);
  }
  select.replaceChildren();
  visible.forEach(plot => { const option = document.createElement('option'); option.value = plot.plotId; option.textContent = `${plot.plotId} · ${plot.landUse === 'residential' ? '住宅' : plot.landUse === 'office' ? '办公' : '商业'} · ${plot.area}㎡`; select.append(option); });
  selectedPlotId = visible[0]?.plotId || null;
  if (selectedPlotId) select.value = selectedPlotId;
  select.disabled = !plots.length;
  $('use').disabled = !plots.length;
}
function propertyLabel(property) {
  const useNames = { residential: '住宅', office: '办公', retail: '商业', education: '教育', healthcare: '医疗', industrial: '工业', civic: '公共服务', park: '公园' };
  const statusNames = { available: '可开发', owned: '已持有', leased: '已租赁', reserved: '已预留' };
  return `${property.plotId} · ${useNames[property.landUse] || property.landUse} · ¥${fmtNumber(property.askingPrice)} · ${statusNames[property.status] || property.status}`;
}
function selectedProperty() {
  return propertyRegistry?.properties.find(property => property.plotId === $('property-plot')?.value) || null;
}
function fillPropertyOptions() {
  const select = $('property-plot');
  if (!select || !propertyRegistry) return;
  const selected = select.value;
  const plots = new Map(city.plots.map(plot => [plot.plotId, plot]));
  const range = activeRange(city);
  const candidates = propertyRegistry.properties.filter(property => boxIntersectsRange(plots.get(property.plotId)?.bounds, range));
  const visible = candidates.length > PROPERTY_OPTION_LIMIT ? candidates.slice(0, PROPERTY_OPTION_LIMIT) : candidates;
  if (selected && !visible.some(property => property.plotId === selected)) {
    const selectedPropertyRecord = propertyRegistry.properties.find(property => property.plotId === selected);
    if (selectedPropertyRecord) visible.push(selectedPropertyRecord);
  }
  select.replaceChildren();
  visible.forEach(property => {
    const option = document.createElement('option');
    option.value = property.plotId;
    option.textContent = propertyLabel(property);
    select.append(option);
  });
  if (visible.some(property => property.plotId === selected)) select.value = selected;
  renderPropertySummary();
}
function renderPropertySummary() {
  const element = $('property-summary');
  const property = selectedProperty();
  if (!element || !property) return;
  const lease = property.lease ? ` · 租约至 ${fmtDate(property.lease.endWorldMs)}` : '';
  const statusNames = { available: '可开发', owned: '已持有', leased: '已租赁', reserved: '已预留' };
  element.textContent = `${statusNames[property.status] || property.status} · 估值 ¥${fmtNumber(property.assessedValue)} · 月租 ¥${fmtNumber(property.monthlyRent)}${lease}`;
  const cityPlot = city.plots.find(plot => plot.plotId === property.plotId);
  const canDevelop = cityPlot?.developmentState === 'available';
  $('property-purchase').disabled = property.status !== 'available' || property.landUse === 'park';
  $('property-lease').disabled = property.landUse === 'park' || Boolean(property.lease && property.lease.endWorldMs > city.lastWorldMs);
  $('property-authorize').disabled = property.landUse === 'park' || property.status === 'available' || Boolean(property.projectRef) || !canDevelop;
}
function renderTransportPanel() {
  const stationSelect = $('transport-station');
  const destinationSelect = $('transport-destination');
  const status = $('transport-status');
  if (!stationSelect || !destinationSelect || !status || !transportNetwork) return;
  const stations = transportNetwork.stations.filter(station => station.kind === 'high-speed');
  const previousStation = stationSelect.value;
  stationSelect.replaceChildren();
  stations.forEach(station => { const option = document.createElement('option'); option.value = station.stationId; option.textContent = station.name; stationSelect.append(option); });
  if (stations.some(station => station.stationId === previousStation)) stationSelect.value = previousStation;
  const stationId = stationSelect.value || stations[0]?.stationId;
  const departures = stationId ? getTrainDepartures(transportNetwork, stationId, city.lastWorldMs, { limit: 4 }) : [];
  const previousDestination = destinationSelect.value;
  destinationSelect.replaceChildren();
  departures.forEach(departure => { const option = document.createElement('option'); option.value = departure.destinationStationId; const destination = stations.find(station => station.stationId === departure.destinationStationId); option.textContent = `${destination?.name || departure.destinationStationId} · ${fmtDate(departure.departureWorldMs)} · ¥${fmtNumber(departure.fare)}`; destinationSelect.append(option); });
  if (departures.some(departure => departure.destinationStationId === previousDestination)) destinationSelect.value = previousDestination;
  $('transport-board').disabled = Boolean(historicalView) || !departures.length;
  if (!status.dataset.sticky) status.textContent = departures.length ? `下一班 ${fmtDate(departures[0].departureWorldMs)} · 抵达 ${fmtDate(departures[0].arrivalWorldMs)}` : '当前没有可用高铁班次。';
}
function updateUseForPlot() {
  const plot = city.plots.find(item => item.plotId === $('plot').value);
  if (plot) $('use').value = ['residential', 'office', 'retail'].includes(plot.landUse) ? plot.landUse : 'residential';
}
function resizeCanvas() { const box = canvas.getBoundingClientRect(); const ratio = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.max(1, Math.floor(box.width * ratio)); canvas.height = Math.max(1, Math.floor(box.height * ratio)); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); threeRenderer?.resize(); }
function projectionUnit() { return Math.max(.1, Math.abs(project(0, 0, 1, 0).sx)); }
function rangeCenter(range) { return { x: (range.minX + range.maxX) / 2, z: (range.minZ + range.maxZ) / 2 }; }
function selectNearest(items, locate, limit, focus) {
  if (items.length <= limit) return items;
  return items.map((item, index) => ({ item, index, distance: locate(item, focus) }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, limit)
    .map(entry => entry.item);
}
function plotCenter(plot) { return { x: plot.bounds.x + plot.bounds.width / 2, z: plot.bounds.z + plot.bounds.depth / 2 }; }
function buildingCenter(building, plot) { const box = building.footprint || plot?.bounds; return box ? { x: box.x + box.width / 2, z: box.z + box.depth / 2 } : { x: Infinity, z: Infinity }; }
function roadCenter(road) { const point = road.points[Math.floor(road.points.length / 2)] || [Infinity, Infinity]; return { x: point[0], z: point[1] }; }
function visiblePlots(current, range) {
  const candidates = current.plots.filter(plot => boxIntersectsRange(plot.bounds, range));
  return selectNearest(candidates, plotCenter, CANVAS_RENDER_BUDGET.plots, rangeCenter(range));
}
function visibleBuildings(current, range, plotMap, fine) {
  const candidates = current.buildings.filter(building => boxIntersectsRange(building.footprint || plotMap.get(building.plotId)?.bounds, range));
  return selectNearest(candidates, (building, focus) => { const center = buildingCenter(building, plotMap.get(building.plotId)); return Math.hypot(center.x - focus.x, center.z - focus.z); }, fine ? CANVAS_RENDER_BUDGET.fineBuildings : CANVAS_RENDER_BUDGET.buildings, rangeCenter(range));
}
function visibleProjects(current, range, plotMap) {
  const candidates = current.projects.filter(project => !['completed', 'retired'].includes(project.status) && boxIntersectsRange(projectBox(plotMap.get(project.plotId)), range));
  return selectNearest(candidates, (project, focus) => { const center = plotCenter(plotMap.get(project.plotId)); return Math.hypot(center.x - focus.x, center.z - focus.z); }, CANVAS_RENDER_BUDGET.projects, rangeCenter(range));
}
function project(x, z, width, height) { const w = canvas.clientWidth, h = canvas.clientHeight; const range = activeRange(); const cx = (range.minX + range.maxX) / 2, cz = (range.minZ + range.maxZ) / 2; const extent = (range.maxX - range.minX) + (range.maxZ - range.minZ); const scale = Math.max(.1, Math.min(w / (extent * .67), h / (extent * .62)) * .92); return { x: w / 2 + ((x - z) - (cx - cz)) * scale * .67, y: h * .52 + ((x + z) - (cx + cz)) * scale * .31, sx: width * scale * .67, sy: height * scale * .31 }; }
function poly(points, fill, stroke = '') { ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } }
function plotStyle(plot) {
  if (plot.terrain === 'forest') return city2dPalette.grass;
  if (plot.terrain === 'farmland') return city2dPalette.grassLight;
  if (plot.terrain === 'wetland' || plot.terrain === 'waterfront') return '#a8c9c3';
  if (plot.terrain === 'hill') return '#c9b889';
  if (['suburban', 'village', 'rural'].includes(plot.terrain)) return '#d8cdb5';
  if (plot.landUse === 'park') return city2dPalette.grass;
  return ['#f3dcb0', '#ffdf9a', '#e8d5aa', '#d8e0c1'][Math.abs(String(plot.plotId).length + (plot.landValue || 0)) % 4];
}
function buildingStyle(building) {
  const index = ['residential', 'retail', 'office', 'education', 'healthcare', 'industrial', 'civic'].indexOf(building.use);
  return { wall: city2dPalette.walls[index < 0 ? 0 : index % city2dPalette.walls.length], roof: city2dPalette.roofs[index < 0 ? 0 : index % city2dPalette.roofs.length], trim: building.use === 'education' ? '#f5d28f' : building.use === 'healthcare' ? '#d1e0c0' : city2dPalette.cream };
}
function fineCityView(current = shownCity()) { return viewRange === 'center' || current.scope === 'urban-core'; }
function drawRoads(current = shownCity()) {
  const range = activeRange(current); const unit = projectionUnit(); const roads = selectNearest(current.roads.filter(road => roadIntersectsRange(road, range)), roadCenter, CANVAS_RENDER_BUDGET.roads, rangeCenter(range)); ctx.save(); ctx.lineCap = 'round';
  roads.forEach(road => {
    const points = road.points.map(([x, z]) => project(x, z, 0, 0));
    const width = Math.max(1.25, road.width * unit);
    ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y + Math.min(3, width * .28)) : ctx.moveTo(p.x, p.y + Math.min(3, width * .28))); ctx.strokeStyle = city2dPalette.shadow; ctx.lineWidth = width + Math.min(3, width * .3); ctx.stroke();
    ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.strokeStyle = road.kind === 'arterial' ? city2dPalette.asphalt : city2dPalette.pavement; ctx.lineWidth = width; ctx.stroke();
    if (road.kind !== 'rural' && width > 2) { ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.strokeStyle = city2dPalette.roadMark; ctx.lineWidth = Math.max(1, Math.min(2.5, width * .12)); ctx.setLineDash([7, 9]); ctx.stroke(); ctx.setLineDash([]); }
  }); ctx.restore();
}
function drawPlot(plot) {
  const b = plot.bounds, p = project(b.x, b.z, b.width, b.depth), corners = [[p.x, p.y], [p.x + p.sx, p.y + p.sy], [p.x, p.y + 2 * p.sy], [p.x - p.sx, p.y + p.sy]];
  poly(corners.map(([x, y]) => [x + 1, y + 3]), city2dPalette.shadow); poly(corners, plotStyle(plot), plot.developmentState === 'available' ? '#78956e' : '#b39d7b');
  if (plot.terrain === 'farmland') { ctx.save(); ctx.strokeStyle = '#a98f49'; ctx.lineWidth = 1; for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(p.x - p.sx * .7, p.y + p.sy + i * 3); ctx.lineTo(p.x + p.sx * .7, p.y + p.sy + i * 3); ctx.stroke(); } ctx.restore(); }
  if (plot.developmentState === 'available') { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#73966e'; ctx.stroke(); ctx.setLineDash([]); }
}
function drawStylizedTree(x, y, kind, scale = 1) {
  const canopy = kind === 'tree-cluster' ? ['#285e43', '#458654', '#72a34e', '#a3c753'] : ['#357250', '#5e8e4b', '#8eb34f', '#d2e482'];
  ctx.fillStyle = city2dPalette.shadow; ctx.beginPath(); ctx.ellipse(x + 6 * scale, y + 2 * scale, 12 * scale, 4 * scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = city2dPalette.trunk; ctx.fillRect(x - 2 * scale, y - 15 * scale, 4 * scale, 16 * scale);
  for (let i = 0; i < 4; i += 1) { ctx.fillStyle = canopy[i]; ctx.beginPath(); ctx.arc(x + Math.sin(i * 2) * 7 * scale, y - 21 * scale + Math.cos(i * 2) * 5 * scale, (10 - i) * scale, 0, Math.PI * 2); ctx.fill(); }
}
function drawLandscapes(current) {
  const landscapes = current.landscapes || current.scenery?.landscapes || [], range = activeRange(current), unit = projectionUnit();
  const candidates = landscapes.filter(item => item.position && item.position.x >= range.minX && item.position.x <= range.maxX && item.position.z >= range.minZ && item.position.z <= range.maxZ);
  selectNearest(candidates, (item, focus) => Math.hypot(item.position.x - focus.x, item.position.z - focus.z), CANVAS_RENDER_BUDGET.landscapes, rangeCenter(range)).forEach(item => {
    const p = project(item.position.x, item.position.z, .8, .8), scale = Math.max(.55, Number(item.scale) || 1) * unit;
    if (['tree', 'street-tree', 'tree-cluster'].includes(item.kind)) {
      if (fineCityView(current)) { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(Math.max(.5, Math.min(1, unit)), Math.max(.5, Math.min(1, unit))); drawCity2dTree(ctx, 0, 0, item.kind === 'tree-cluster' ? 1 : item.kind === 'street-tree' ? 0 : 2, item.position.x, item.position.z); ctx.restore(); }
      else drawStylizedTree(p.x, p.y, item.kind, scale);
    }
    else if (item.kind === 'street-lamp') { ctx.strokeStyle = '#4f5546'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 12 * scale); ctx.stroke(); ctx.fillStyle = '#f4d47f'; ctx.beginPath(); ctx.arc(p.x, p.y - 13 * scale, 2.5 * scale, 0, Math.PI * 2); ctx.fill(); }
    else if (['crop-row', 'reed-bed', 'hedge'].includes(item.kind)) { ctx.strokeStyle = item.kind === 'crop-row' ? '#a98f49' : '#56805b'; ctx.lineWidth = Math.max(1, 2 * unit); for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(p.x - 7 * unit, p.y + i * 2 * unit); ctx.lineTo(p.x + 7 * unit, p.y + i * 2 * unit); ctx.stroke(); } }
    else if (['boardwalk', 'pier', 'irrigation-ditch'].includes(item.kind)) { ctx.fillStyle = item.kind === 'irrigation-ditch' ? '#789f96' : '#876b4b'; ctx.fillRect(p.x - 9 * unit, p.y - 2 * unit, 18 * unit, 4 * unit); ctx.strokeStyle = '#e7c98f'; ctx.lineWidth = Math.max(.75, unit); for (let i = -7; i < 9; i += 4) { ctx.beginPath(); ctx.moveTo(p.x + i * unit, p.y - 2 * unit); ctx.lineTo(p.x + i * unit, p.y + 2 * unit); ctx.stroke(); } }
    else { ctx.fillStyle = item.kind === 'viewpoint' ? '#686f69' : '#7d8179'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, (item.interactive ? 4 : 2.5) * unit), 0, Math.PI * 2); ctx.fill(); }
  });
}
function drawBuilding(building, plot) {
  const f = building.footprint || { x: plot.bounds.x + 1, z: plot.bounds.z + 1, width: plot.bounds.width - 2, depth: plot.bounds.depth - 2 };
  const p = project(f.x, f.z, f.width, f.depth);
  if (fineCityView()) {
    const width = Math.max(18, Math.abs(p.sx) * 1.75);
    const height = Math.max(24, Math.min(150, (building.height || 5) * Math.max(.55, canvas.clientWidth / 260)));
    const left = p.x - width / 2;
    const top = p.y + p.sy - height;
    const wall = ({ residential: 0, retail: 1, office: 3, education: 2, healthcare: 4, civic: 1, industrial: 2 })[building.use] ?? 0;
    const roof = ({ residential: 0, retail: 1, office: 2, education: 3, healthcare: 4, civic: 1, industrial: 2 })[building.use] ?? 0;
    ctx.fillStyle = city2dPalette.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x + 6, p.y + p.sy + 3, width * .58, Math.max(4, width * .16), 0, 0, Math.PI * 2);
    ctx.fill();
    if (building.floors >= 7 || ['office', 'healthcare'].includes(building.use)) {
      const label = building.use === 'office' ? '办公' : building.use === 'healthcare' ? '医院' : '';
      drawCity2dTower(ctx, left, top, width, height, wall, roof, label);
    } else {
      drawCity2dHouse(ctx, left, top, width, height, wall, roof);
    }
    ctx.fillStyle = city2dPalette.ink;
    ctx.font = 'bold 9px "Noto Sans CJK SC",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(building.buildingId.replace('building-ginkgo-', 'B'), p.x, top - 4);
    return;
  }
  const base = [[p.x, p.y], [p.x + p.sx, p.y + p.sy], [p.x, p.y + 2 * p.sy], [p.x - p.sx, p.y + p.sy]];
  const unit = projectionUnit();
  const height = Math.max(2, (building.height || 5) * unit);
  const top = base.map(([x, y]) => [x, y - height]);
  const style = buildingStyle(building);
  const shade = building.use === 'healthcare' ? '#8eada3' : building.use === 'education' ? '#d29a62' : '#d0925d';
  poly([[...base[0]], [...base[1]], [...top[1]], [...top[0]]], style.wall, shade);
  poly([[...base[1]], [...base[2]], [...top[2]], [...top[1]]], shade, '#815840');
  poly([[top[0][0], top[0][1] - 2], [top[1][0], top[1][1] - 2], [top[2][0], top[2][1] - 2], [top[3][0], top[3][1] - 2]], style.roof, city2dPalette.cream);
  const floors = Math.max(1, Math.min(10, Math.round(building.floors || height / 3.2)));
  const windows = Math.max(1, Math.min(5, Math.round(f.width / 5)));
  for (let row = 0; row < floors; row += 1) {
    const y = top[0][1] + (row + .65) * (height / floors);
    for (let column = 0; column < windows; column += 1) {
      const t = (column + .55) / (windows + .1);
      const wx = top[0][0] + (top[1][0] - top[0][0]) * t;
      const wy = y + (top[1][1] - top[0][1]) * t;
      ctx.fillStyle = row % 4 === 0 ? city2dPalette.cream : city2dPalette.windows;
      ctx.fillRect(wx - 1.7, wy - 1.5, 3.4, 3);
    }
  }
  if (unit > .45) { ctx.fillStyle = city2dPalette.ink; ctx.font = `${Math.max(8, Math.min(10, unit * 8))}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(building.buildingId.replace('building-ginkgo-', 'B'), p.x, top[2][1] - 5); }
}
function drawCity2dPeople(current) {
  const range = activeRange(current);
  const unit = projectionUnit();
  if (unit < .45) return;
  const roads = current.roads.filter(road => roadIntersectsRange(road, range)).slice(0, 12);
  const shirts = ['#2468b6', '#307352', '#ad663e', '#8c5a9a'];
  roads.forEach((road, index) => {
    const point = road.points[index % road.points.length];
    if (!point) return;
    const p = project(point[0] + .8, point[1] + .8, 0, 0);
    const scale = Math.max(.42, Math.min(.78, unit * .78));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    drawCity2dFigure(ctx, 0, 0, shirts[index % shirts.length], Math.sin(performance.now() / 500 + index) * 1.4, index % 4 === 0, index % 2 ? 1 : -1);
    ctx.restore();
  });
}
function drawFinePlayer(current) {
  if (!fineCityView(current)) return;
  const point = project(player.x, player.z, 0, 0);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.scale(Math.max(.52, Math.min(.86, canvas.clientWidth / 760)), Math.max(.52, Math.min(.86, canvas.clientWidth / 760)));
  drawCity2dFigure(ctx, 0, 0, '#2468b6', Math.sin(player.phase) * 2.6, false, player.dir);
  ctx.restore();
}
function drawProject(item, plot) { const f = { x: plot.bounds.x + 1, z: plot.bounds.z + 1, width: plot.bounds.width - 2, depth: plot.bounds.depth - 2 }; const p = project(f.x, f.z, f.width, f.depth); const base = [[p.x, p.y], [p.x + p.sx, p.y + p.sy], [p.x, p.y + 2 * p.sy], [p.x - p.sx, p.y + p.sy]]; const unit = projectionUnit(); const height = Math.max(1.5, item.floors * unit * Math.max(.12, item.stageIndex / 5)); poly(base, stageColors[item.stage] || '#a49a77', '#785d3a'); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#785d3a'; ctx.stroke(); ctx.setLineDash([]); if (unit > .45) { ctx.fillStyle = '#543e2d'; ctx.font = `${Math.max(8, Math.min(10, unit * 8))}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(item.projectId.replace('project-ginkgo-lab-', 'P'), p.x, p.y + p.sy + 4); } }
function threeRenderOptions(current = shownCity()) { const range = activeRange(current); const focusX = (range.minX + range.maxX) / 2; const focusZ = (range.minZ + range.maxZ) / 2; const span = Math.hypot(range.maxX - range.minX, range.maxZ - range.minZ); return { focusX, focusZ, maxDistance: viewRange === 'all' ? 145 : Math.max(145, span * .24) }; }
function draw() { const current = shownCity(); const started = performance.now(); const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; ctx.save(); ctx.clearRect(0, 0, w, h); const fine = fineCityView(current); if (fine) { ctx.fillStyle = city2dPalette.grass; ctx.fillRect(0, 0, w, h); } else { const gradient = ctx.createLinearGradient(0, 0, w, h); gradient.addColorStop(0, '#d9deb0'); gradient.addColorStop(1, '#b8c78e'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h); } const range = activeRange(current); const plotMap = new Map(current.plots.map(plot => [plot.plotId, plot])); visiblePlots(current, range).forEach(drawPlot); drawLandscapes(current === city ? { ...current, landscapes: sceneryCatalog.landscapes } : { ...current, landscapes: createSceneryCatalog(current).landscapes }); drawRoads(current); visibleBuildings(current, range, plotMap, fine).slice().sort((a, b) => (a.footprint?.z || 0) - (b.footprint?.z || 0)).forEach(building => drawBuilding(building, plotMap.get(building.plotId))); visibleProjects(current, range, plotMap).forEach(project => { const plot = plotMap.get(project.plotId); if (plot) drawProject(project, plot); }); drawCity2dPeople(current); drawFinePlayer(current); ctx.restore(); $('performance-status').textContent = `Canvas ${Math.round(performance.now() - started)} ms · ${current.roads.length + current.plots.length + current.buildings.length + current.projects.length} 个总对象`; }
function canvasWorldPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const range = activeRange();
  const extent = (range.maxX - range.minX) + (range.maxZ - range.minZ);
  const scale = Math.max(.1, Math.min(rect.width / (extent * .67), rect.height / (extent * .62)) * .92);
  const cx = (range.minX + range.maxX) / 2, cz = (range.minZ + range.maxZ) / 2;
  const dx = (event.clientX - rect.left - rect.width / 2) / (scale * .67) + (cx - cz);
  const dz = (event.clientY - rect.top - rect.height * .52) / (scale * .31) + (cx + cz);
  return { x: (dx + dz) / 2, z: (dz - dx) / 2 };
}
function contains(point, box, padding = 0) { return point.x >= box.x - padding && point.x <= box.x + box.width + padding && point.z >= box.z - padding && point.z <= box.z + box.depth + padding; }
function findEntityAt(event) {
  const current = shownCity();
  const point = canvasWorldPoint(event);
  const range = activeRange(current);
  const plots = new Map(current.plots.map(plot => [plot.plotId, plot]));
  for (const building of current.buildings.slice().reverse()) if (boxIntersectsRange(building.footprint || plots.get(building.plotId)?.bounds, range) && contains(point, building.footprint || plots.get(building.plotId)?.bounds || {})) return { kind: 'building', value: building, plot: plots.get(building.plotId) };
  for (const project of current.projects.slice().reverse()) { const plot = plots.get(project.plotId); const box = projectBox(plot); if (plot && !['completed', 'retired'].includes(project.status) && boxIntersectsRange(box, range) && contains(point, box)) return { kind: 'project', value: project, plot }; }
  for (const plot of current.plots.slice().reverse()) if (boxIntersectsRange(plot.bounds, range) && contains(point, plot.bounds)) return { kind: 'plot', value: plot };
  return null;
}
function renderObjectIndex() {
  const current = shownCity();
  const entries = objectEntries(current);
  const pages = Math.max(1, Math.ceil(entries.length / OBJECT_PAGE_SIZE));
  objectPage = Math.min(objectPage, pages - 1);
  const start = objectPage * OBJECT_PAGE_SIZE;
  const visible = entries.slice(start, start + OBJECT_PAGE_SIZE);
  const index = $('object-index');
  if (!index) return;
  index.replaceChildren();
  visible.forEach(entry => {
    const value = entry.value;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.kind = entry.kind;
    button.textContent = entry.kind === 'building' ? value.buildingId : entry.kind === 'project' ? value.projectId : value.plotId;
    button.title = button.textContent;
    button.addEventListener('click', () => { selectedEntity = entry; renderInspector(); });
    index.append(button);
  });
  $('object-page-label').textContent = `第 ${objectPage + 1} / ${pages} 页`;
  $('object-prev').disabled = objectPage <= 0;
  $('object-next').disabled = objectPage >= pages - 1;
  $('visible-count').textContent = `范围 ${RANGE_NAMES[viewRange] || RANGE_NAMES.all} · ${entries.length} 个可选对象`;
}
function renderInspector() {
  const panel = $('inspector');
  if (!panel) return;
  if (!selectedEntity) { panel.hidden = true; return; }
  const { kind, value, plot } = selectedEntity;
  panel.hidden = false;
  const isBuilding = kind === 'building';
  const isProject = kind === 'project';
  $('inspector-title').textContent = isBuilding ? `建筑 ${value.buildingId}` : isProject ? `项目 ${value.projectId}` : `地块 ${value.plotId}`;
  $('inspector-id').textContent = isBuilding ? value.buildingId : isProject ? value.projectId : value.plotId;
  const useNames = { residential: '住宅', office: '办公', retail: '商业', education: '教育', healthcare: '医疗', industrial: '工业', civic: '公共服务', park: '公园' };
  $('inspector-status').textContent = `${useNames[value.use || value.landUse] || value.use || value.landUse || '—'} · ${value.status || value.stage || value.developmentState}`;
  const bounds = value.footprint || value.bounds || plot?.bounds;
  $('inspector-location').textContent = bounds ? `${Math.round(bounds.width * bounds.depth)}㎡ · (${Math.round(bounds.x)}, ${Math.round(bounds.z)})` : '—';
  const interactionButton = $('interact-building');
  if (interactionButton) {
    interactionButton.hidden = !isBuilding;
    if (isBuilding) {
      const profile = createBuildingInteractionProfile(value);
      interactionButton.dataset.buildingId = value.buildingId;
      interactionButton.textContent = `进入建筑 · ${profile.interactions.length} 项互动`;
    }
  }
  $('inspector-meta').textContent = isBuilding ? `${value.floors} 层 · ${value.units || 0} 套单元 · ${value.jobs || 0} 个岗位` : isProject ? `${value.floors} 层 · ${Math.round(value.stageIndex / 5 * 100)}% 阶段进度 · 预算 ¥${fmtNumber(value.budget)}` : `土地价值 ¥${fmtNumber(value.landValue)} · ${value.terrain || '城市地貌'} · ${value.district || '—'} · ${value.accessRoadId || '无道路接口'}`;
}
function inspectCanvas(event) { selectedEntity = findEntityAt(event); renderInspector(); }
function interactNearestBuilding() {
  const current = shownCity();
  const plots = new Map(current.plots.map(plot => [plot.plotId, plot]));
  const candidate = current.buildings
    .map(building => ({ building, plot: plots.get(building.plotId) }))
    .filter(({ building, plot }) => plot && boxIntersectsRange(building.footprint || plot.bounds, activeRange(current)))
    .map(item => {
      const box = item.building.footprint || item.plot.bounds;
      const entrance = item.building.entrances?.[0];
      const targetX = entrance?.x ?? box.x + box.width / 2;
      const targetZ = entrance?.z ?? box.z + box.depth / 2;
      return { ...item, distance: Math.hypot(player.x - targetX, player.z - targetZ) };
    })
    .sort((a, b) => a.distance - b.distance)[0];
  if (!candidate || candidate.distance > 34) {
    notify($('interaction-status'), '请走近建筑入口后再按 E。');
    return;
  }
  selectedEntity = { kind: 'building', value: candidate.building, plot: candidate.plot };
  renderInspector();
  notify($('interaction-status'), `已靠近 ${candidate.building.buildingId}，可在详情面板进入建筑。`);
}
function updateMetrics() { const current = shownCity(); const m = current.metrics; $('clock').textContent = `世界时间 ${fmtDate(current.lastWorldMs)} · ${RATE}×`; $('population').textContent = fmtNumber(m.population); $('housing-demand').textContent = pct(m.housingDemand); $('office-demand').textContent = pct(m.officeDemand); $('jobs').textContent = fmtNumber(m.jobs); $('traffic').textContent = fmtNumber(m.trafficDemand); $('congestion').textContent = pct(m.congestion); $('budget').textContent = `¥${fmtNumber(m.publicBudget)}`; $('entity-count').textContent = `${current.roads.length} 条道路 · ${current.plots.length} 个地块 · ${current.buildings.length} 座建筑 · ${current.projects.filter(p => !['completed', 'retired'].includes(p.status)).length} 个在建项目`; }
function renderEvents() { const current = shownCity(); const list = $('events'); list.replaceChildren(); const matches = item => eventFilter === 'all' || (eventFilter === 'construction' && (item.type.startsWith('construction-') || item.type.startsWith('project-'))) || (eventFilter === 'roads' && item.type === 'road-opened') || (eventFilter === 'buildings' && (item.type.startsWith('building-') || item.type === 'building-in-use')); const events = current.events.filter(matches).slice(-9).reverse(); if (!events.length) { const empty = document.createElement('li'); empty.className = 'empty'; empty.textContent = '当前筛选没有城市事件。'; list.append(empty); return; } events.forEach(item => { const li = document.createElement('li'); const time = document.createElement('time'); time.textContent = fmtDate(item.worldMs); const strong = document.createElement('strong'); strong.textContent = ({ 'city-created': '城市实验创建', 'construction-planned': '建设项目获准', 'construction-rejected': '建设申请未通过', 'project-site-prep': '施工准备开始', 'project-structure': '主体施工开始', 'project-fitout': '内部装修开始', 'project-completed': '项目竣工', 'building-completed': '建筑竣工入册', 'building-in-use': '建筑投入使用', 'building-maintenance': '建筑进入维护', 'road-opened': '道路正式开通' }[item.type] || item.type); li.append(time, strong); list.append(li); }); }
function render() { updateMetrics(); fillPlotOptions(); fillPropertyOptions(); renderTransportPanel(); renderEvents(); renderHistory(); renderObjectIndex(); renderInspector(); draw(); threeRenderer?.render(renderCityWithTransit(shownCity()), threeRenderOptions(shownCity())); }
function advance(days) { historicalView = null; selectedEntity = null; objectPage = 0; const result = advanceCity(city, { worldMs: city.lastWorldMs + days * WORLD_DAY_MS, rate: RATE }); city = result.state; syncTransport(city); settleProperties(city); recordCurrent(`推进 ${days} 天`); render(); notify($('save-status'), `城市已推进 ${days >= 365 ? `${Math.round(days / 365)} 年` : `${days} 天`}。`); }
function clearSavedState() {
  [STORAGE_BUNDLE_KEY, STORAGE_KEY, HISTORY_KEY, PROPERTY_KEY, TRANSPORT_KEY].forEach(key => localStorage.removeItem(key));
}
function save() {
  try {
    localStorage.setItem(STORAGE_BUNDLE_KEY, serializeStorageBundle({
      city: serializeCity(city),
      history: serializeHistory(history),
      property: serializePropertyRegistry(propertyRegistry),
      transport: JSON.stringify(transportNetwork)
    }));
    notify($('save-status'), '实验存档已保存。');
  } catch {
    notify($('save-status'), '浏览器拒绝了本地存档。');
  }
}
function restore() {
  try {
    selectedEntity = null;
    const bundleRaw = localStorage.getItem(STORAGE_BUNDLE_KEY);
    let bundle = null;
    if (bundleRaw) {
      try { bundle = restoreStorageBundle(bundleRaw); } catch { bundle = null; }
    }
    const raw = bundle?.city || localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    city = restoreCity(raw);
    resetPlayer();
    syncTransport(city);
    const transportRaw = bundle?.transport || localStorage.getItem(TRANSPORT_KEY);
    if (transportRaw) {
      const storedTransport = JSON.parse(transportRaw);
      if (storedTransport.cityId === city.cityId && validateTransportNetwork(storedTransport).ok) transportNetwork = storedTransport;
    }
    const historyRaw = bundle?.history || localStorage.getItem(HISTORY_KEY);
    if (historyRaw) {
      const restoredHistory = restoreHistory(historyRaw);
      history = restoredHistory.cityId === city.cityId && restoredHistory.seed === city.seed
        ? restoredHistory
        : createHistory(city, { maxSnapshots: 128 });
    } else {
      history = createHistory(city, { maxSnapshots: 128 });
      recordCurrent('恢复存档');
    }
    const propertyRaw = bundle?.property || localStorage.getItem(PROPERTY_KEY);
    if (propertyRaw) {
      const restoredProperty = restorePropertyRegistry(propertyRaw);
      propertyRegistry = restoredProperty.cityId === city.cityId && (!restoredProperty.seed || restoredProperty.seed === city.seed)
        ? restoredProperty
        : createPropertyRegistry(city);
    } else propertyRegistry = createPropertyRegistry(city);
    settleProperties(city);
    render();
    notify($('save-status'), '已恢复上次实验存档。');
    return true;
  } catch {
    clearSavedState();
    return false;
  }
}
function renderHistory() {
  const select = $('history-snapshots');
  if (!select) return;
  const snapshots = history.snapshots || [];
  select.replaceChildren();
  snapshots.slice().reverse().forEach(snapshot => {
    const option = document.createElement('option');
    option.value = snapshot.snapshotId;
    option.textContent = `${fmtDate(snapshot.worldMs)} · ${snapshot.reason}`;
    select.append(option);
  });
  $('history-view').disabled = !snapshots.length;
  $('history-current').disabled = !historicalView;
  $('history-status').textContent = historicalView ? `正在查看 ${fmtDate(historicalView.lastWorldMs)} 的只读快照。` : `已保存 ${snapshots.length} 个历史快照。`;
}
$('history-view').addEventListener('click', () => {
  const snapshot = history.snapshots.find(item => item.snapshotId === $('history-snapshots').value);
  if (!snapshot) return;
  historicalView = restoreCity(snapshot.state);
  render();
});
$('history-current').addEventListener('click', () => { historicalView = null; render(); });
$('history-report').addEventListener('click', () => { const report = developmentReport(history); const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `xile-city-report-${report.toWorldMs}.json`; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); notify($('history-status'), '发展报告已生成。'); });
canvas.addEventListener('click', inspectCanvas);
function movePlayerBy(dx, dz) {
  if (historicalView || !fineCityView()) return;
  const current = shownCity();
  const nextX = Math.max(-180, Math.min(180, player.x + dx));
  const nextZ = Math.max(-180, Math.min(180, player.z + dz));
  if (!playerCanOccupy(current, nextX, nextZ)) return;
  player.x = nextX;
  player.z = nextZ;
  if (dx) player.dir = Math.sign(dx);
  player.phase += .8;
  draw();
}
document.querySelectorAll('[data-move]').forEach(button => button.addEventListener('pointerdown', event => {
  event.preventDefault();
  const step = 6;
  const moves = { up: [0, -step], down: [0, step], left: [-step, 0], right: [step, 0] };
  const [dx, dz] = moves[button.dataset.move] || [0, 0];
  movePlayerBy(dx, dz);
}));
window.addEventListener('keydown', event => {
  if (historicalView || !fineCityView() || event.metaKey || event.ctrlKey || event.altKey) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
    if (document.activeElement?.matches('input,select,textarea,button')) return;
    event.preventDefault();
    const step = 6;
    const dx = (event.code === 'ArrowRight' || event.code === 'KeyD' ? step : 0) - (event.code === 'ArrowLeft' || event.code === 'KeyA' ? step : 0);
    const dz = (event.code === 'ArrowDown' || event.code === 'KeyS' ? step : 0) - (event.code === 'ArrowUp' || event.code === 'KeyW' ? step : 0);
    movePlayerBy(dx, dz);
  } else if (event.code === 'KeyE') {
    if (document.activeElement?.matches('input,select,textarea,button')) return;
    event.preventDefault();
    interactNearestBuilding();
  }
});
$('event-filter').addEventListener('change', event => { eventFilter = event.target.value; renderEvents(); });
$('range-filter').addEventListener('change', event => { viewRange = event.target.value; objectPage = 0; selectedEntity = null; render(); });
$('object-prev').addEventListener('click', () => { objectPage = Math.max(0, objectPage - 1); renderObjectIndex(); });
$('object-next').addEventListener('click', () => { const pages = Math.max(1, Math.ceil(objectEntries(shownCity()).length / OBJECT_PAGE_SIZE)); objectPage = Math.min(pages - 1, objectPage + 1); renderObjectIndex(); });
$('plot').addEventListener('change', () => { selectedPlotId = $('plot').value; updateUseForPlot(); });
$('property-plot').addEventListener('change', renderPropertySummary);
$('property-purchase').addEventListener('click', () => {
  if (historicalView) { notify($('property-status'), '历史视图只读，请先返回当前城市。'); return; }
  const property = selectedProperty();
  const actor = $('property-actor').value.trim() || 'player-demo';
  const budget = Math.floor(Number($('property-budget').value));
  if (!property) return;
  const result = purchaseLand(propertyRegistry, { requestId: `ui-purchase-${city.lastWorldMs}-${property.plotId}-${actor}`, plotId: property.plotId, buyerId: actor, budget, worldMs: city.lastWorldMs });
  propertyRegistry = result.state;
  render();
  notify($('property-status'), result.accepted ? `已登记 ${property.plotId} 的土地购买权。` : `购买未通过：${result.reason}。`);
});
$('property-lease').addEventListener('click', () => {
  if (historicalView) { notify($('property-status'), '历史视图只读，请先返回当前城市。'); return; }
  const property = selectedProperty();
  const actor = $('property-actor').value.trim() || 'player-demo';
  const budget = Math.floor(Number($('property-budget').value));
  if (!property) return;
  const result = leaseProperty(propertyRegistry, { requestId: `ui-lease-${city.lastWorldMs}-${property.plotId}-${actor}`, plotId: property.plotId, tenantId: actor, budget, durationWorldDays: 90, worldMs: city.lastWorldMs, developmentAllowed: true });
  propertyRegistry = result.state;
  render();
  notify($('property-status'), result.accepted ? `已建立 90 天租赁权。` : `租赁未通过：${result.reason}。`);
});
$('property-authorize').addEventListener('click', () => {
  if (historicalView) { notify($('property-status'), '历史视图只读，请先返回当前城市。'); return; }
  const property = selectedProperty();
  const actor = $('property-actor').value.trim() || 'player-demo';
  const budget = Math.floor(Number($('property-budget').value));
  const floors = Math.floor(Number($('property-floors').value));
  if (!property) return;
  const input = { requestId: `ui-build-${city.lastWorldMs}-${property.plotId}-${actor}`, plotId: property.plotId, developerId: actor, use: property.landUse, floors, budget, worldMs: city.lastWorldMs };
  const authorized = authorizeConstruction(propertyRegistry, city, input);
  if (!authorized.accepted) { propertyRegistry = authorized.state; render(); notify($('property-status'), `建设授权未通过：${authorized.reason}。`); return; }
  const proposal = authorized.proposal;
  const engineResult = requestConstruction(city, { requestId: proposal.proposalId, plotId: proposal.plotId, use: proposal.use, ownerId: actor, worldMs: city.lastWorldMs, budget: proposal.estimatedCost });
  if (!engineResult.project) { notify($('property-status'), '建设引擎未接受提案，产权状态保持不变。'); return; }
  city = engineResult.state;
  propertyRegistry = authorized.state;
  settleProperties(city);
  recordCurrent('玩家物业建设');
  render();
  notify($('property-status'), `已提交 ${engineResult.project.projectId}，开始进入施工阶段。`);
});
$('transport-station').addEventListener('change', () => { const status = $('transport-status'); if (status) { status.dataset.sticky = ''; status.textContent = ''; } renderTransportPanel(); });
$('transport-board').addEventListener('click', () => {
  if (historicalView) { notify($('transport-status'), '历史视图只读，请先返回当前城市。'); return; }
  const result = boardHighSpeedTrain(transportNetwork, { requestId: `ui-ride-${city.lastWorldMs}-${$('transport-station').value}-${$('transport-destination').value}`, passengerId: $('transport-passenger').value.trim() || 'player-demo', originStationId: $('transport-station').value, destinationStationId: $('transport-destination').value, worldMs: city.lastWorldMs, class: $('transport-class').value });
  transportNetwork = result.network;
  const status = $('transport-status');
  status.dataset.sticky = 'true';
  status.textContent = result.trip ? `已购票 ${result.trip.tripId} · ${fmtDate(result.trip.departureWorldMs)} 发车 · 费用交给正式账本接口 ¥${fmtNumber(result.trip.fare)}` : '当前路线不可用，请选择下一班高铁。';
});
$('interact-building').addEventListener('click', () => {
  const building = selectedEntity?.kind === 'building' ? selectedEntity.value : null;
  if (!building) return;
  const profile = createBuildingInteractionProfile(building);
  const interaction = profile.interactions.find(item => item.access === 'public') || profile.interactions[0];
  const result = interactWithBuilding(profile, { requestId: `ui-interaction-${city.lastWorldMs}-${building.buildingId}`, interactionId: interaction.interactionId, actorId: 'player-demo', role: 'public' });
  const status = $('interaction-status');
  status.textContent = result.accepted ? `${interaction.label} · 室内空间按需加载（${profile.interiorId}）` : `互动未通过：${result.reason}`;
});
$('project-form').addEventListener('submit', event => { event.preventDefault(); if (historicalView) { notify($('project-status'), '历史视图只读，请先返回当前城市。'); return; } selectedEntity = null; const plotId = $('plot').value; const use = $('use').value; const result = requestConstruction(city, { requestId: `player-${city.lastWorldMs}-${plotId}-${use}`, plotId, use, ownerId: $('owner').value.trim() || 'city-development-fund', worldMs: city.lastWorldMs, budget: city.metrics.publicBudget }); city = result.state; settleProperties(city); recordCurrent('建设申请'); render(); notify($('project-status'), result.project ? `已建立 ${result.project.projectId}，开始阶段为规划。` : `申请未通过：${city.requests[Object.keys(city.requests).at(-1)]?.reason || '地块不可用'}。`); });
document.querySelectorAll('[data-days]').forEach(button => button.addEventListener('click', () => advance(Number(button.dataset.days))));
$('save').addEventListener('click', save); $('reset').addEventListener('click', () => { historicalView = null; selectedEntity = null; city = generateCity({ seed, cityId: 'ginkgo-lab', startWorldMs: Date.UTC(2026, 0, 1) }); resetPlayer(); syncTransport(city); history = createHistory(city, { maxSnapshots: 128 }); propertyRegistry = createPropertyRegistry(city); clearSavedState(); render(); notify($('save-status'), '已重置为稳定种子。'); });
$('load-mega').addEventListener('click', () => { historicalView = null; selectedEntity = null; city = generateCity({ seed, cityId: 'ginkgo-lab-mega', startWorldMs: Date.UTC(2026, 0, 1), scope: 'mega' }); resetPlayer(); syncTransport(city); history = createHistory(city, { maxSnapshots: 24 }); propertyRegistry = createPropertyRegistry(city); clearSavedState(); render(); notify($('save-status'), `已加载 10 倍超大区域：${fmtNumber(city.plots.length)} 个地块。`); });
$('run-scenario').addEventListener('click', () => {
  const policy = $('scenario-policy').value;
  const years = Number($('scenario-years').value);
  const result = runScenario({ seed, cityId: 'ginkgo-lab', startWorldMs: Date.UTC(2026, 0, 1), years, policy, scope: 'region' });
  historicalView = null;
  selectedEntity = null;
  city = result.city;
  resetPlayer();
  syncTransport(city);
  history = result.history;
  propertyRegistry = createPropertyRegistry(city);
  render();
  notify($('scenario-status'), `${result.policy.name} 已完成 ${years} 年实验，人口 ${fmtNumber(city.metrics.population)}，道路 ${city.roads.length} 条。`);
});
$('compare-scenarios').addEventListener('click', () => {
  const years = Number($('scenario-years').value);
  const rows = compareScenarios({ seed, years, scope: 'region' });
  const summary = rows.map(row => `${row.policy} 人口${fmtNumber(row.population)} / 岗位${fmtNumber(row.jobs)} / 拥堵${pct(row.congestion)}`).join('；');
  notify($('scenario-status'), `${years} 年政策比较：${summary}`);
});
window.addEventListener('resize', resizeCanvas);
$('three-toggle').addEventListener('click', () => {
  if (!threeRenderer) return;
  threeVisible = !threeVisible;
  canvas.hidden = threeVisible;
  threeCanvas.hidden = !threeVisible;
  $('three-toggle').textContent = threeVisible ? '返回 Canvas 视图' : '启用 Three.js 视图';
  $('renderer-status').textContent = threeVisible ? 'Three.js 视图 · 拖动旋转 · 滚轮缩放' : 'Canvas 视图';
  if (threeVisible) threeRenderer.resize();
});
async function setupThreeRenderer() {
  try {
    const module = await import('./city-lab-three.js?v=city-v1');
    threeRenderer = module.createCityThreeRenderer({ canvas: threeCanvas, onUnavailable: () => { $('renderer-status').textContent = 'Three.js 不可用，已保留 Canvas 视图'; } });
    if (!threeRenderer) return;
    $('three-toggle').hidden = false;
    $('renderer-status').textContent = 'Canvas 视图 · Three.js 可用';
    threeRenderer.render(shownCity(), threeRenderOptions(shownCity()));
  } catch (error) {
    $('renderer-status').textContent = 'Three.js 加载失败，已保留 Canvas 视图';
    console.warn('city-lab-three unavailable', error);
  }
}
if (!restore()) render();
requestAnimationFrame(resizeCanvas);
setupThreeRenderer();
