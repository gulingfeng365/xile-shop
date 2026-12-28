import {blocker} from './city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {pedestrianRoadPlace} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {ruralVisitLayout} from './city2d-rural-visit-layout.js?v=rural-visit-scoped-r797-v1-single-visit-v1';

// Exact addresses already mounted by the verified rural feeder. Each entry
// owns one building and one #101 dwelling. Its room IDs describe subspaces.
const cottages = new Map([
  ['road-203880457#101', {district: 'YD-CG-02-D04', settlement: 'YD-CG-02/village/0153',
    doorPoint: [10399916, 1761388], style: 'coastal', profile: 'spacious', beds: 6}],
  ['road-597308753#101', {district: 'YD-BC-02-D01', settlement: 'YD-BC-02/village/0005',
    doorPoint: [12530156, 5161228], style: 'inland', profile: 'spacious', beds: 6}],
  ['road-128954805#101', {district: 'YD-HT-02-D05', settlement: 'YD-HT-02/village/0216',
    doorPoint: [5240636, 1114108], style: 'coastal', profile: 'family', beds: 4}],
  ['road-1433848788#101', {district: 'YD-XL2-05-D04', settlement: 'YD-XL2-05/village/0089',
    doorPoint: [4986364, 12390588], style: 'upland', profile: 'compact', beds: 1}],
  ['road-1433848789#101', {district: 'YD-XL2-05-D04', settlement: 'YD-XL2-05/village/0089',
    doorPoint: [4986956, 12390588], style: 'upland', profile: 'compact', beds: 2}],
]);

const physicalProfiles = {
  spacious: {floorCount: 2, width: 192, depth: 160, name: 'rural-two-storey'},
  family: {floorCount: 1, width: 192, depth: 160, name: 'rural-family'},
  compact: {floorCount: 1, width: 144, depth: 132, name: 'rural-compact'},
};

const posePrefix = 'rural-visit/';
const radius = 29;
const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
const isPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const samePoint = (a, b) => isPoint(a) && isPoint(b) && a[0] === b[0] && a[1] === b[1];

function clearApproach(map, tile, point, doorPoint, walkable) {
  if (!isPoint(point) || distance(point, doorPoint) >= radius) return false;
  const steps = Math.max(1, Math.ceil(distance(point, doorPoint)));
  for (let i = 0; i <= steps; i++) {
    const x = point[0] + (doorPoint[0] - point[0]) * i / steps;
    const y = point[1] + (doorPoint[1] - point[1]) * i / steps;
    if (map.at(x, y) !== tile || blocker('street', x, y, map, true) ||
        pedestrianRoadPlace(tile, x, y) !== null || (walkable && !walkable(x, y))) return false;
  }
  return true;
}

function resolveCottage(map, home) {
  const selected = cottages.get(home);
  if (!selected || typeof map?.at !== 'function') return null;
  const buildingId = home.slice(0, -4);
  const tile = map.at(...selected.doorPoint);
  if (!tile || tile.lake || tile.water || tile.ruralFeeder?.source !== selected.settlement) return null;
  const lots = tile.lots?.filter(lot => lot.plotId === buildingId);
  const lot = lots?.[0];
  const size = physicalProfiles[selected.profile];
  if (lots?.length !== 1 || lot !== map.venues?.get(buildingId) || lot.closed || lot.site ||
      lot.use !== 'residential' || lot.units !== 1 || lot.residentialRegistrationPending !== true ||
      lot.ruralSettlement !== selected.settlement || lot.ruralHousingProfile !== selected.profile ||
      lot.levels !== size.floorCount || lot.w !== size.width || lot.footprint !== size.depth) return null;
  const receipts = tile.ruralHousingCandidate?.receipts?.filter(r => r.home === home);
  const receipt = receipts?.[0];
  const doorPoint = tile.stops?.[buildingId]?.slice(0, 2);
  if (receipts?.length !== 1 || receipt.door !== buildingId || receipt.district !== selected.district ||
      receipt.floor !== 1 || receipt.room !== '101' || receipt.storeys !== lot.levels ||
      receipt.actualBedPlaces !== selected.beds || !samePoint(doorPoint, receipt.doorPoint) ||
      !samePoint(doorPoint, selected.doorPoint) || !clearApproach(map, tile, receipt.landing, doorPoint)) return null;
  return {selected, size, tile, lot, receipt, doorPoint, buildingId};
}

// This query reports mapped, walkable interior spaces and verified physical
// capacity only. No permission, household, vacancy, or rights are inferred.
export function readRuralVisitResidence(map, home) {
  const resolved = resolveCottage(map, home);
  if (!resolved) return null;
  const {selected, size, receipt, doorPoint, buildingId} = resolved;
  const floors = Array.from({length: size.floorCount}, (_, index) => {
    const floor = index + 1;
    const layout = ruralVisitLayout(selected.profile, floor, selected.beds);
    if (!layout) return null;
    const beds = layout.fixtures.filter(f => f.kind === 'bed');
    return {floor, access: floor === 1 ? 'exterior-entrance' : 'stairs', bedPlaces: beds.length,
      grossAreaM2: receipt.footprintM2, rooms: layout.zones.map(z => {
        const [left, top, width, height] = z.bounds;
        const floorFraction = width * height / (layout.bounds[2] * layout.bounds[3]);
        const bedPlaces = beds.filter(({bounds: [x, y]}) =>
          x >= left && x < left + width && y >= top && y < top + height).length;
        return {id: `${home}/floor/${floor}/${z.id}`, kind: z.kind, name: z.name,
          grossAreaM2: receipt.footprintM2 * floorFraction, bedPlaces};
      })};
  });
  if (floors.some(f => !f) || floors.reduce((sum, f) => sum + f.bedPlaces, 0) !== receipt.actualBedPlaces) return null;
  return {buildingId, home, room: receipt.room, addressFloor: receipt.floor, name: receipt.name,
    district: receipt.district, settlement: receipt.settlement, profile: size.name,
    entrance: {door: doorPoint.slice(), approach: receipt.landing.slice()},
    grossAreaM2: receipt.grossAreaM2, bedPlaces: receipt.actualBedPlaces, floors,
    physicalOnly: true};
}

export function ruralVisitDoor(map, home, foot, walkable) {
  const resolved = resolveCottage(map, home);
  if (!resolved) return null;
  const {tile, lot, doorPoint, buildingId} = resolved;
  if (!clearApproach(map, tile, foot, doorPoint, walkable) ||
      Object.entries(tile.stops).some(([id, point]) => id !== buildingId &&
        distance(foot, point) <= distance(foot, doorPoint))) return null;
  return {home, lot, streetFoot: foot.slice()};
}

export function ruralVisitPose(home, floor, feet, streetFoot) {
  return {scene: 'indoor', locationId: posePrefix + home, floor,
    x: feet[0], y: feet[1], streetX: streetFoot[0], streetY: streetFoot[1]};
}

export function restoreRuralVisit(map, saved, walkable) {
  if (saved?.scene !== 'indoor' || typeof saved.locationId !== 'string' ||
      !saved.locationId.startsWith(posePrefix)) return null;
  const home = saved.locationId.slice(posePrefix.length);
  const site = ruralVisitDoor(map, home, [saved.streetX, saved.streetY], walkable);
  if (!site) return null;
  const selected = cottages.get(home);
  const plan = ruralVisitLayout(selected.profile, saved.floor, selected.beds);
  const feet = [saved.x, saved.y];
  return plan?.canWalk(...feet) ? {...site, floor: saved.floor, feet} : null;
}

 // This returns only a previously recorded visual street point for the same
 // two public physical entrances. It is not proof of residence or authority.
 // A removed/relocated door, unsafe approach, or different address refuses.
export function ruralVisitReturnFoot(map,saved,walkable) {
  if (saved?.scene !== 'indoor' || typeof saved.locationId !== 'string' ||
      !saved.locationId.startsWith(posePrefix)) return null;
  const home=saved.locationId.slice(posePrefix.length), selected=cottages.get(home);
  if(!selected || typeof map?.at!=='function')return null;
  const tile=map.at(...selected.doorPoint),door=tile?.stops?.[home.slice(0,-4)]?.slice(0,2);
  const point=[saved.streetX,saved.streetY];
  if(!tile||tile.lake||tile.water||tile.ruralFeeder?.source!==selected.settlement||
     !samePoint(door,selected.doorPoint)||!clearApproach(map,tile,point,door,walkable))return null;
  return point;
}

const actions = {
  bed: ['查看床位', '床位和床铺可从本房间走到。'],
  sofa: ['查看座位', '沙发朝向客厅电视。'],
  chair: ['查看座位', '这里有可从室内走到的座位。'],
  table: ['查看餐桌', '餐桌旁有独立通道。'],
  wardrobe: ['开关柜门', ''],
  tv: ['打开或关闭电视', ''],
  kitchen: ['查看厨房设施', '灶台与洗菜池同属本户厨房。'],
  basin: ['查看洗手台', '洗手台位于本户卫生间。'],
  toilet: ['查看坐便器', '坐便器位于本户卫生间。'],
};

const surface = {bedroom: '#e6caa2', living: '#d8b28a', hall: '#d9ccb3', kitchen: '#d2ded8',
  bath: '#c2d9d7', storage: '#c7b49b', balcony: '#b9c9ad'};
const palette = {
  coastal: {ground: '#455e5d', frame: '#586969', wall: '#536b66', textile: '#769caa'},
  inland: {ground: '#505744', frame: '#69533c', wall: '#745840', textile: '#a68465'},
  upland: {ground: '#53584b', frame: '#6f625b', wall: '#6f625b', textile: '#86948a'},
};

// Only an active visit creates a canvas or mutable furniture state. Neither
// the template nor a previous visit's switches belong to a different home.
export function makeRuralVisitView(lot, floor, doc = globalThis.document) {
  const home = `${lot?.plotId}#101`;
  const selected = cottages.get(home);
  if (!selected || !doc) return null;
  const layout = ruralVisitLayout(selected.profile, floor, selected.beds);
  if (!layout) return null;
  const colors = palette[selected.style];

  const art = doc.createElement('canvas');
  art.width = 840;
  art.height = 560;
  const ctx = art.getContext('2d');
  const stops = {};
  const switches = new Set();
  const fixtures = new Map();

  if (floor === 1) stops.exit = [...layout.entry, '出口', '走回原民居门口', [388, 498, 64, 12]];
  for (const f of layout.fixtures) {
    const id = f.kind === 'stairs' ? f.id : 'rural-fixture-' + f.id;
    stops[id] = [...f.point, f.name, actions[f.kind]?.[0] ?? f.name, f.bounds.slice()];
    fixtures.set(id, f);
  }
  for (const z of layout.zones) stops['rural-room-' + z.id] = [...z.point, z.name, '查看' + z.name];

  const rect = (bounds, color) => { ctx.fillStyle = color; ctx.fillRect(...bounds); };
  const label = (text, x, y, color = '#392f26', font = '14px sans-serif') => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
  };

  function draw() {
    const [left, top, width, height] = layout.bounds;
    rect([0, 0, 840, 560], colors.ground);
    rect([left - 8, top - 8, width + 16, height + 16], colors.frame);
    for (const z of layout.zones) {
      const [x, y, width, height] = z.bounds;
      rect(z.bounds, surface[z.kind]);
      for (let off = 20; off < height; off += 20) rect([x, y + off, width, 1], '#54463429');
      label(z.name, ...z.point);
    }
    for (const wall of layout.walls) rect(wall, colors.wall);
    for (const [id, f] of fixtures) {
      const [x, y, w, h] = f.bounds;
      rect(f.bounds, '#634b3e');
      if (f.kind === 'bed') {
        rect([x + 4, y + 4, w - 8, 22], '#f3eedc');
        rect([x + 4, y + 29, w - 8, h - 34], colors.textile);
      } else if (f.kind === 'stairs') {
        for (let offset = 8; offset < h; offset += 8) rect([x + 4, y + offset, w - 8, 2], '#e5cda2');
      } else {
        const furniture = {sofa: '#8e9a75', kitchen: '#abb6af', basin: '#edeee8', toilet: '#edeee8',
          tv: switches.has(id) ? '#83c5d8' : '#2c3534', wardrobe: switches.has(id) ? '#4b392b' : '#b9885a'};
        rect([x + 4, y + 4, w - 8, h - 8], furniture[f.kind] ?? '#b9885a');
        if (f.kind === 'kitchen') {
          rect([x + 10, y + 9, 14, 22], '#394646');
          rect([x + 32, y + 10, 18, 18], '#dce5e1');
        }
      }
      label(f.name, x + w / 2, y + h + 14, '#3d3025', '12px sans-serif');
    }
    if (floor === 1) {
      rect([388, 498, 64, 12], '#af875f');
      label('出口', 420, 538, '#fff6e3');
    }
    label(`${lot.name} · ${floor}F`, 420, 48, '#fff6e3', '18px sans-serif');
  }

  function near(x, y) {
    if (!layout.canWalk(x, y)) return;
    let closest;
    let limit = radius;
    for (const [id, p] of Object.entries(stops)) {
      const gap = distance([x, y], p);
      if (gap >= limit) continue;
      const count = Math.max(1, Math.ceil(gap / 2));
      let clear = true;
      for (let i = 1; i <= count && clear; i++) {
        clear = layout.canWalk(x + (p[0] - x) * i / count, y + (p[1] - y) * i / count);
      }
      if (clear) { closest = id; limit = gap; }
    }
    return closest;
  }

  draw();
  return {art, stops, entry: layout.entry.slice(), canWalk: layout.canWalk, near,
    roomCount: layout.zones.length, sleepingCapacity: layout.fixtures.filter(f => f.kind === 'bed').length,
    use(id, x, y) {
      if (!id || near(x, y) !== id) return;
      const f = fixtures.get(id);
      if (f?.kind === 'tv' || f?.kind === 'wardrobe') {
        if (switches.has(id)) switches.delete(id); else switches.add(id);
        draw();
        return f.name + (switches.has(id) ? '已打开' : '已关闭');
      }
      return actions[f?.kind]?.[1] || (id.startsWith('rural-room-') ? stops[id][2] : undefined);
    }};
}
