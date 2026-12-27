// Interior dimensions are mapped into the existing 840 × 560 walking canvas.
// The measured parcel supplies the exterior footprint and the physical area.
const canvasOrigin = [170, 90];
const bounds = [170, 90, 500, 420];
const clearance = 8;
const step = 10;
const directions = [[step, 0], [-step, 0], [0, step], [0, -step]];

const zonesByFloor = {
  1: [
    ['west-bedroom', '卧室一', 'bedroom', 0, 0, 200, 180],
    ['east-bedroom', '卧室二', 'bedroom', 300, 0, 200, 180],
    ['hall', '入户走廊', 'hall', 200, 0, 100, 420],
    ['living', '客厅', 'living', 0, 180, 200, 240],
    ['kitchen', '厨房', 'kitchen', 300, 180, 200, 130],
    ['bath', '卫生间', 'bath', 300, 310, 200, 110],
  ],
  2: [
    ['west-bedroom', '卧室三', 'bedroom', 0, 0, 200, 250],
    ['east-bedroom', '卧室四', 'bedroom', 300, 0, 200, 250],
    ['hall', '二楼走廊', 'hall', 200, 0, 100, 420],
    ['storage', '储物间', 'storage', 0, 250, 200, 170],
    ['balcony', '内凹阳台', 'balcony', 300, 250, 200, 170],
  ],
};

// Each pair is an open interval in a wall. On each floor the two room
// columns face a common hall. The stair retains the same footprint upstairs.
const wallDoors = {
  1: {west: [[90, 150], [218, 278]], east: [[90, 150], [218, 278], [340, 400]]},
  2: {west: [[169, 229], [273, 333]], east: [[169, 229], [273, 333]]},
};

const bedPositions = {
  1: [[18, 14], [425, 14]],
  2: [[18, 16], [116, 16], [319, 16], [417, 16]],
};

const floorFixtures = {
  1: [
    ['wardrobe', '衣柜', 'wardrobe', [104, 16, 42, 49]],
    ['sofa', '长椅沙发', 'sofa', [16, 230, 34, 76]],
    ['tv', '电视', 'tv', [92, 192, 62, 20]],
    ['table', '餐桌', 'table', [92, 300, 62, 34]],
    ['chair', '餐椅', 'chair', [155, 350, 27, 27]],
    ['kitchen', '灶台和洗菜池', 'kitchen', [423, 194, 60, 44]],
    ['basin', '洗手台', 'basin', [435, 331, 47, 30]],
    ['toilet', '坐便器', 'toilet', [451, 378, 31, 31]],
  ],
  2: [
    ['wardrobe', '衣柜', 'wardrobe', [90, 165, 40, 46]],
    ['storage', '储物柜', 'wardrobe', [108, 363, 56, 36]],
    ['bench', '阳台长凳', 'chair', [424, 372, 60, 27]],
  ],
};

const box = ([x, y, width, height]) => [x + canvasOrigin[0], y + canvasOrigin[1], width, height];
const within = (x, y, [a, b, w, h], pad = 0) =>
  x >= a + pad && x <= a + w - pad && y >= b + pad && y <= b + h - pad;
const key = ([x, y]) => `${x}/${y}`;

function partition(x, gaps) {
  const segments = [];
  let start = 0;
  for (const [low, high] of gaps) {
    segments.push(box([x - 4, start, 8, low - start]));
    start = high;
  }
  return [...segments, box([x - 4, start, 8, 420 - start])];
}

function connectedCells(entry, canWalk) {
  const cells = [entry];
  const visited = new Set([key(entry)]);
  for (const [x, y] of cells) {
    for (const [dx, dy] of directions) {
      const next = [x + dx, y + dy];
      if (!visited.has(key(next)) && canWalk(...next) && canWalk(x + dx / 2, y + dy / 2)) {
        visited.add(key(next));
        cells.push(next);
      }
    }
  }
  return cells;
}

function interactionPoint(cells, occupied, footprint, room = null) {
  const [left, top, width, height] = footprint;
  const cx = left + width / 2;
  const cy = top + height / 2;
  let point;
  let distance = Infinity;
  for (const p of cells) {
    const [x, y] = p;
    if (occupied.has(key(p))) continue;
    if (room) {
      if (!within(x, y, room, clearance) || !within(x, y, footprint, -24)) continue;
      if ((x < left || x > left + width) && (y < top || y > top + height)) continue;
    } else if (!within(x, y, footprint, clearance)) continue;
    const gap = Math.hypot(x - cx, y - cy);
    if (gap < distance) {
      point = p;
      distance = gap;
    }
  }
  return point;
}

const templates = new Map();

export function spaciousRuralVisitLayout(floor) {
  if (floor !== 1 && floor !== 2) return null;
  if (templates.has(floor)) return templates.get(floor);

  const zones = zonesByFloor[floor].map(([id, name, kind, ...rect]) => ({id, name, kind, bounds: box(rect)}));
  const walls = [...partition(200, wallDoors[floor].west), ...partition(300, wallDoors[floor].east),
    ...zones.filter(z => z.bounds[1] !== canvasOrigin[1] && z.kind !== 'hall').map(z => {
      const [x, y, width] = z.bounds;
      return [x, y - 4, width, 8];
    })];
  const stairId = floor === 1 ? 'rural-stairs-up' : 'rural-stairs-down';
  const fixtures = [
    ...bedPositions[floor].map(([x, y], i) => [`bed-${i + 1}`, `床位 ${i + 1}`, 'bed', [x, y, 57, 117]]),
    ...floorFixtures[floor],
    [stairId, floor === 1 ? '上二楼' : '下一楼', 'stairs', [16, 340, 54, 66]],
  ].map(([id, name, kind, rect]) => ({id, name, kind, bounds: box(rect)}));

  const obstacles = [...walls, ...fixtures.map(f => f.bounds)];
  const canWalk = (x, y) => within(x, y, bounds, 10) &&
    !obstacles.some(b => within(x, y, b, -clearance));
  const hall = [420, 490];
  const cells = connectedCells(hall, canWalk);
  const occupied = new Set([key(hall)]);
  for (const f of fixtures) {
    const [x, y, w, h] = f.bounds;
    const room = zones.find(z => within(x, y, z.bounds) && within(x + w, y + h, z.bounds));
    if (!room) return null;
    f.point = interactionPoint(cells, occupied, f.bounds, room.bounds);
    if (!f.point) return null;
    occupied.add(key(f.point));
  }
  for (const zone of zones) {
    zone.point = interactionPoint(cells, occupied, zone.bounds);
    if (!zone.point) return null;
    occupied.add(key(zone.point));
  }
  const entry = floor === 1 ? hall : fixtures.find(f => f.id === stairId).point;
  for (const feature of [...zones, ...fixtures]) {
    Object.freeze(feature.bounds);
    Object.freeze(feature.point);
    Object.freeze(feature);
  }
  const plan = Object.freeze({bounds: Object.freeze(bounds), floor, walls: Object.freeze(walls.map(Object.freeze)),
    zones: Object.freeze(zones), fixtures: Object.freeze(fixtures), stairId, entry: Object.freeze(entry), canWalk});
  templates.set(floor, plan);
  return plan;
}
