import { RATE, WORLD_DAY_MS, advanceCity, generateCity, requestConstruction, restoreCity, serializeCity } from './city-lab-engine.mjs';
import { createHistory, developmentReport, recordSnapshot, restoreHistory, serializeHistory } from './city-lab-history.mjs';
import { compareScenarios, runScenario } from './city-lab-scenario.mjs';
import { authorizeConstruction, createPropertyRegistry, leaseProperty, purchaseLand, restorePropertyRegistry, serializePropertyRegistry, settlePropertyRegistry } from './city-lab-property.mjs';

const $ = id => document.getElementById(id);
const STORAGE_KEY = 'xile-city-lab-v1';
const HISTORY_KEY = 'xile-city-lab-history-v1';
const PROPERTY_KEY = 'xile-city-lab-property-v1';
const seed = 'ginkgo-lab-v1';
let city = generateCity({ seed, cityId: 'ginkgo-lab', startWorldMs: Date.UTC(2026, 0, 1) });
let history = createHistory(city, { maxSnapshots: 128 });
let propertyRegistry = createPropertyRegistry(city);
let historicalView = null;
let selectedPlotId = null;
let selectedEntity = null;
let eventFilter = 'all';
const canvas = $('city');
const threeCanvas = $('city-three');
const ctx = canvas.getContext('2d');
let threeRenderer = null;
let threeVisible = false;
const plotColors = { residential: '#c3d8cf', office: '#c8d8e1', retail: '#e6d5b7', education: '#d7c6da', healthcare: '#d9c5bd', industrial: '#c9c7bb', civic: '#c7d6bb', park: '#b8d4b4' };
const stageColors = { planned: '#a49a77', entitled: '#9a8c70', 'site-prep': '#b77943', structure: '#bc6b38', fitout: '#bc8c3d', completed: '#23634e', active: '#347b8a', maintenance: '#5f6f75' };

function fmtDate(worldMs) { return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeZone: 'Asia/Shanghai' }).format(new Date(worldMs)); }
function fmtNumber(value) { return new Intl.NumberFormat('zh-CN').format(Math.round(value)); }
function pct(value) { return `${Math.round(value * 100)}%`; }
function notify(element, message) { element.textContent = message; window.clearTimeout(element._timer); element._timer = window.setTimeout(() => { element.textContent = ''; }, 4500); }
function shownCity() { return historicalView || city; }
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
function projectByPlot(plotId) { return city.projects.find(project => project.plotId === plotId && !['completed', 'retired'].includes(project.status)); }
function availablePlots() { return city.plots.filter(plot => plot.developmentState === 'available' && plot.landUse !== 'park'); }
function fillPlotOptions() {
  const select = $('plot');
  const plots = availablePlots();
  select.replaceChildren();
  plots.forEach(plot => { const option = document.createElement('option'); option.value = plot.plotId; option.textContent = `${plot.plotId} · ${plot.landUse === 'residential' ? '住宅' : plot.landUse === 'office' ? '办公' : '商业'} · ${plot.area}㎡`; select.append(option); });
  selectedPlotId = plots[0]?.plotId || null;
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
  select.replaceChildren();
  propertyRegistry.properties.forEach(property => {
    const option = document.createElement('option');
    option.value = property.plotId;
    option.textContent = propertyLabel(property);
    select.append(option);
  });
  if (propertyRegistry.properties.some(property => property.plotId === selected)) select.value = selected;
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
function updateUseForPlot() {
  const plot = city.plots.find(item => item.plotId === $('plot').value);
  if (plot) $('use').value = ['residential', 'office', 'retail'].includes(plot.landUse) ? plot.landUse : 'residential';
}
function resizeCanvas() { const box = canvas.getBoundingClientRect(); const ratio = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.max(1, Math.floor(box.width * ratio)); canvas.height = Math.max(1, Math.floor(box.height * ratio)); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); threeRenderer?.resize(); }
function project(x, z, width, height) { const w = canvas.clientWidth, h = canvas.clientHeight; const scale = Math.min(w / 122, h / 142); return { x: w / 2 + (x - z) * scale * .67, y: h * .18 + (x + z) * scale * .31, sx: width * scale * .67, sy: height * scale * .31 }; }
function poly(points, fill, stroke = '') { ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } }
function drawRoads(current = shownCity()) { ctx.save(); ctx.lineCap = 'round'; current.roads.forEach(road => { const points = road.points.map(([x, z]) => project(x, z, 0, 0)); ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.strokeStyle = road.kind === 'arterial' ? '#f8f4df' : '#eee9d7'; ctx.lineWidth = road.width * (canvas.clientWidth / 122) * .67; ctx.stroke(); ctx.strokeStyle = '#c1c9b9'; ctx.lineWidth = 1; ctx.setLineDash([4, 5]); ctx.stroke(); ctx.setLineDash([]); }); ctx.restore(); }
function drawPlot(plot) { const b = plot.bounds; const p = project(b.x, b.z, b.width, b.depth); const corners = [[p.x, p.y], [p.x + p.sx, p.y + p.sy], [p.x, p.y + 2 * p.sy], [p.x - p.sx, p.y + p.sy]]; poly(corners, plotColors[plot.landUse] || '#cbd5c5', '#a0b7a5'); if (plot.developmentState === 'available') { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#8aa18c'; ctx.stroke(); ctx.setLineDash([]); } }
function drawBuilding(building, plot) { const f = building.footprint || { x: plot.bounds.x + 1, z: plot.bounds.z + 1, width: plot.bounds.width - 2, depth: plot.bounds.depth - 2 }; const p = project(f.x, f.z, f.width, f.depth); const base = [[p.x, p.y], [p.x + p.sx, p.y + p.sy], [p.x, p.y + 2 * p.sy], [p.x - p.sx, p.y + p.sy]]; const height = Math.max(4, (building.height || 5) * (canvas.clientWidth / 122) * .11); const top = base.map(([x, y]) => [x, y - height]); poly([[...base[0]], [...base[1]], [...top[1]], [...top[0]]], '#4c7d7e'); poly([[...base[1]], [...base[2]], [...top[2]], [...top[1]]], '#2f5e5c'); poly(top, stageColors[building.status] || '#347b8a', '#174941'); ctx.fillStyle = '#f8f2d4'; ctx.font = '10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(building.buildingId.replace('building-ginkgo-', 'B'), p.x, top[2][1] - 3); }
function drawProject(item, plot) { const f = { x: plot.bounds.x + 1, z: plot.bounds.z + 1, width: plot.bounds.width - 2, depth: plot.bounds.depth - 2 }; const p = project(f.x, f.z, f.width, f.depth); const base = [[p.x, p.y], [p.x + p.sx, p.y + p.sy], [p.x, p.y + 2 * p.sy], [p.x - p.sx, p.y + p.sy]]; const height = Math.max(2, item.floors * (canvas.clientWidth / 122) * .11 * Math.max(.12, item.stageIndex / 5)); poly(base, stageColors[item.stage] || '#a49a77', '#785d3a'); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#785d3a'; ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#543e2d'; ctx.font = '10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(item.projectId.replace('project-ginkgo-lab-', 'P'), p.x, p.y + p.sy + 4); }
function draw() { const current = shownCity(); const started = performance.now(); const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; ctx.save(); ctx.clearRect(0, 0, w, h); const gradient = ctx.createLinearGradient(0, 0, w, h); gradient.addColorStop(0, '#dae8d8'); gradient.addColorStop(1, '#b6d0c9'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h); current.plots.forEach(drawPlot); drawRoads(current); const plotMap = new Map(current.plots.map(plot => [plot.plotId, plot])); current.buildings.slice().sort((a, b) => (a.footprint?.z || 0) - (b.footprint?.z || 0)).forEach(building => drawBuilding(building, plotMap.get(building.plotId))); current.projects.filter(project => !['completed', 'retired'].includes(project.status)).forEach(project => { const plot = plotMap.get(project.plotId); if (plot) drawProject(project, plot); }); ctx.restore(); $('performance-status').textContent = `Canvas ${Math.round(performance.now() - started)} ms · ${current.roads.length + current.plots.length + current.buildings.length + current.projects.length} 个对象`; }
function canvasWorldPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 122, rect.height / 142);
  const dx = (event.clientX - rect.left - rect.width / 2) / (scale * .67);
  const dz = (event.clientY - rect.top - rect.height * .18) / (scale * .31);
  return { x: (dx + dz) / 2, z: (dz - dx) / 2 };
}
function contains(point, box, padding = 0) { return point.x >= box.x - padding && point.x <= box.x + box.width + padding && point.z >= box.z - padding && point.z <= box.z + box.depth + padding; }
function findEntityAt(event) {
  const current = shownCity();
  const point = canvasWorldPoint(event);
  const plots = new Map(current.plots.map(plot => [plot.plotId, plot]));
  for (const building of current.buildings.slice().reverse()) if (contains(point, building.footprint || plots.get(building.plotId)?.bounds || {})) return { kind: 'building', value: building, plot: plots.get(building.plotId) };
  for (const project of current.projects.slice().reverse()) { const plot = plots.get(project.plotId); if (plot && contains(point, { ...plot.bounds, x: plot.bounds.x + 1, z: plot.bounds.z + 1, width: plot.bounds.width - 2, depth: plot.bounds.depth - 2 })) return { kind: 'project', value: project, plot }; }
  for (const plot of current.plots.slice().reverse()) if (contains(point, plot.bounds)) return { kind: 'plot', value: plot };
  return null;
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
  $('inspector-meta').textContent = isBuilding ? `${value.floors} 层 · ${value.units || 0} 套单元 · ${value.jobs || 0} 个岗位` : isProject ? `${value.floors} 层 · ${Math.round(value.stageIndex / 5 * 100)}% 阶段进度 · 预算 ¥${fmtNumber(value.budget)}` : `土地价值 ¥${fmtNumber(value.landValue)} · ${value.accessRoadId || '无道路接口'}`;
}
function inspectCanvas(event) { selectedEntity = findEntityAt(event); renderInspector(); }
function updateMetrics() { const current = shownCity(); const m = current.metrics; $('clock').textContent = `世界时间 ${fmtDate(current.lastWorldMs)} · ${RATE}×`; $('population').textContent = fmtNumber(m.population); $('housing-demand').textContent = pct(m.housingDemand); $('office-demand').textContent = pct(m.officeDemand); $('jobs').textContent = fmtNumber(m.jobs); $('traffic').textContent = fmtNumber(m.trafficDemand); $('congestion').textContent = pct(m.congestion); $('budget').textContent = `¥${fmtNumber(m.publicBudget)}`; $('entity-count').textContent = `${current.roads.length} 条道路 · ${current.plots.length} 个地块 · ${current.buildings.length} 座建筑 · ${current.projects.filter(p => !['completed', 'retired'].includes(p.status)).length} 个在建项目`; }
function renderEvents() { const current = shownCity(); const list = $('events'); list.replaceChildren(); const matches = item => eventFilter === 'all' || (eventFilter === 'construction' && (item.type.startsWith('construction-') || item.type.startsWith('project-'))) || (eventFilter === 'roads' && item.type === 'road-opened') || (eventFilter === 'buildings' && (item.type.startsWith('building-') || item.type === 'building-in-use')); const events = current.events.filter(matches).slice(-9).reverse(); if (!events.length) { const empty = document.createElement('li'); empty.className = 'empty'; empty.textContent = '当前筛选没有城市事件。'; list.append(empty); return; } events.forEach(item => { const li = document.createElement('li'); const time = document.createElement('time'); time.textContent = fmtDate(item.worldMs); const strong = document.createElement('strong'); strong.textContent = ({ 'city-created': '城市实验创建', 'construction-planned': '建设项目获准', 'construction-rejected': '建设申请未通过', 'project-site-prep': '施工准备开始', 'project-structure': '主体施工开始', 'project-fitout': '内部装修开始', 'project-completed': '项目竣工', 'building-completed': '建筑竣工入册', 'building-in-use': '建筑投入使用', 'building-maintenance': '建筑进入维护', 'road-opened': '道路正式开通' }[item.type] || item.type); li.append(time, strong); list.append(li); }); }
function render() { updateMetrics(); fillPlotOptions(); fillPropertyOptions(); renderEvents(); renderHistory(); renderInspector(); draw(); threeRenderer?.render(shownCity()); }
function advance(days) { historicalView = null; selectedEntity = null; const result = advanceCity(city, { worldMs: city.lastWorldMs + days * WORLD_DAY_MS, rate: RATE }); city = result.state; settleProperties(city); recordCurrent(`推进 ${days} 天`); render(); notify($('save-status'), `城市已推进 ${days >= 365 ? `${Math.round(days / 365)} 年` : `${days} 天`}。`); }
function save() { try { localStorage.setItem(STORAGE_KEY, serializeCity(city)); localStorage.setItem(HISTORY_KEY, serializeHistory(history)); localStorage.setItem(PROPERTY_KEY, serializePropertyRegistry(propertyRegistry)); notify($('save-status'), '实验存档已保存。'); } catch { notify($('save-status'), '浏览器拒绝了本地存档。'); } }
function restore() { try { selectedEntity = null; const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return false; city = restoreCity(raw); const historyRaw = localStorage.getItem(HISTORY_KEY); if (historyRaw) history = restoreHistory(historyRaw); else { history = createHistory(city, { maxSnapshots: 128 }); recordCurrent('恢复存档'); } const propertyRaw = localStorage.getItem(PROPERTY_KEY); propertyRegistry = propertyRaw ? restorePropertyRegistry(propertyRaw) : createPropertyRegistry(city); settleProperties(city); render(); notify($('save-status'), '已恢复上次实验存档。'); return true; } catch { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(HISTORY_KEY); localStorage.removeItem(PROPERTY_KEY); return false; } }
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
$('event-filter').addEventListener('change', event => { eventFilter = event.target.value; renderEvents(); });
$('plot').addEventListener('change', updateUseForPlot);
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
$('project-form').addEventListener('submit', event => { event.preventDefault(); if (historicalView) { notify($('project-status'), '历史视图只读，请先返回当前城市。'); return; } selectedEntity = null; const plotId = $('plot').value; const use = $('use').value; const result = requestConstruction(city, { requestId: `player-${city.lastWorldMs}-${plotId}-${use}`, plotId, use, ownerId: $('owner').value.trim() || 'city-development-fund', worldMs: city.lastWorldMs, budget: city.metrics.publicBudget }); city = result.state; settleProperties(city); recordCurrent('建设申请'); render(); notify($('project-status'), result.project ? `已建立 ${result.project.projectId}，开始阶段为规划。` : `申请未通过：${city.requests[Object.keys(city.requests).at(-1)]?.reason || '地块不可用'}。`); });
document.querySelectorAll('[data-days]').forEach(button => button.addEventListener('click', () => advance(Number(button.dataset.days))));
$('save').addEventListener('click', save); $('reset').addEventListener('click', () => { historicalView = null; selectedEntity = null; city = generateCity({ seed, cityId: 'ginkgo-lab', startWorldMs: Date.UTC(2026, 0, 1) }); history = createHistory(city, { maxSnapshots: 128 }); propertyRegistry = createPropertyRegistry(city); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(HISTORY_KEY); localStorage.removeItem(PROPERTY_KEY); render(); notify($('save-status'), '已重置为稳定种子。'); });
$('run-scenario').addEventListener('click', () => {
  const policy = $('scenario-policy').value;
  const years = Number($('scenario-years').value);
  const result = runScenario({ seed, cityId: 'ginkgo-lab', startWorldMs: Date.UTC(2026, 0, 1), years, policy });
  historicalView = null;
  selectedEntity = null;
  city = result.city;
  history = result.history;
  propertyRegistry = createPropertyRegistry(city);
  render();
  notify($('scenario-status'), `${result.policy.name} 已完成 ${years} 年实验，人口 ${fmtNumber(city.metrics.population)}，道路 ${city.roads.length} 条。`);
});
$('compare-scenarios').addEventListener('click', () => {
  const years = Number($('scenario-years').value);
  const rows = compareScenarios({ seed, years });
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
    threeRenderer.render(shownCity());
  } catch (error) {
    $('renderer-status').textContent = 'Three.js 加载失败，已保留 Canvas 视图';
    console.warn('city-lab-three unavailable', error);
  }
}
if (!restore()) render();
requestAnimationFrame(resizeCanvas);
setupThreeRenderer();
