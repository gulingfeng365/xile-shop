// Artist coordinates for the 188 × 180 map-unit model apartment building.
// Both storeys share a stair landing, with a distinct enclosed flat on each.
const bounds = [200, 90, 440, 420];
const flat = [200, 90, 440, 300];
const landing = [200, 390, 440, 120];
const margin = 8;
const flatDoor = [387, 385, 66, 10];
const stairs = [544, 435, 76, 55];

const bed = [216, 108, 53, 103];
const bath = [470, 260, 170, 130];
const hall = [370, 90, 100, 300];
const living = [200, 260, 170, 130];
const west = [200, 90, 170, 170];
const east = [470, 90, 170, 170];

const inside = ([x, y], [left, top, w, h], pad = 0) =>
  x >= left + pad && x <= left + w - pad && y >= top + pad && y <= top + h - pad;

const walls = [
  [366, 90, 8, 111], [366, 251, 8, 68], [366, 371, 8, 19],
  [466, 90, 8, 111], [466, 251, 8, 68], [466, 371, 8, 19],
  [200, 256, 170, 8], [470, 256, 170, 8],
  [200, 385, 187, 8], [453, 385, 187, 8],
];

const rooms = [
  ['bedroom', '卧室', 'bedroom', west, [280, 220]],
  ['hallway', '入户走廊', 'hall', hall, [420, 250]],
  ['bathroom', '卫生间', 'bath', bath, [550, 340]],
];

const furnished = [
  ['bed', '单人床', 'bed', bed, [280, 170]],
  ['wardrobe', '衣柜', 'wardrobe', [287, 108, 54, 48], [310, 170]],
  ['sofa', '沙发', 'sofa', [216, 283, 34, 65], [260, 320]],
  ['tv', '电视', 'tv', [267, 275, 56, 18], [290, 310]],
  ['basin', '洗手台', 'sink', [571, 276, 51, 29], [590, 320]],
  ['toilet', '坐便器', 'toilet', [580, 349, 40, 26], [570, 360]],
];

const units = [
  {
    category: 'ordinary-apartment', name: '普通公寓',
    rooms: [...rooms, ['living', '客厅', 'living', living, [330, 340]],
      ['kitchen', '厨房', 'kitchen', east, [530, 220]]],
    fixtures: [...furnished, ['table', '餐桌', 'table', [272, 345, 40, 25], [290, 330]],
      ['chair', '椅子', 'chair', [326, 365, 26, 15], [340, 350]],
      ['kitchen', '灶台与水槽', 'kitchen', [553, 119, 63, 57], [570, 190]]],
  },
  {
    category: 'family-apartment', name: '家庭公寓',
    rooms: [...rooms, ['living', '起居及厨房', 'living', living, [340, 330]],
      ['second-bedroom', '次卧', 'bedroom', east, [540, 220]]],
    fixtures: [...furnished, ['second-bed', '次卧单人床', 'bed', [547, 105, 53, 103], [530, 160]],
      ['kitchen', '灶台与水槽', 'kitchen', [273, 347, 58, 31], [300, 330]]],
  },
];

export function urbanModelHomeLayout(floor, space) {
  if (floor !== 1 && floor !== 2) return null;
  const unit = units[floor - 1];
  if (space === 'landing') {
    const obstacles = [stairs];
    const canWalk = (x, y) => inside([x, y], landing, 10) &&
      !obstacles.some(b => inside([x, y], b, -margin));
    const stops = {
      'model-home-door': [420, 410, `${floor}01室`, '打开本户房门', flatDoor],
      'model-home-stairs': [530, 460, floor === 1 ? '上二楼' : '下一楼', '走楼梯', stairs],
    };
    if (floor === 1) stops['model-home-street'] = [420, 490, '大门', '返回街道', [385, 503, 70, 7]];
    return {bounds, space, area: landing, walls: [], canWalk, stops, entry: [420, 490]};
  }
  if (space !== 'flat') return null;

  const obstacles = [...walls, ...unit.fixtures.map(([, , , rect]) => rect)];
  const canWalk = (x, y) => inside([x, y], flat, 10) &&
    !obstacles.some(b => inside([x, y], b, -margin));
  const stops = {'model-home-hall': [420, 370, '本户房门', '返回楼道', flatDoor]};
  for (const [id, name, , , point] of unit.rooms) stops['model-room-' + id] = [...point, name, '查看' + name];
  for (const [id, name, , rect, point] of unit.fixtures) {
    const action = id === 'tv' ? '开关电视' : id === 'wardrobe' ? '开关衣柜' : '查看' + name;
    stops['model-fixture-' + id] = [...point, name, action, rect];
  }
  return {bounds, space, area: flat, walls, canWalk, stops, entry: [420, 370], ...unit};
}
