import {metre} from './city2d-grid.js';

const finite = Number.isFinite;
const overlap = ([x,y,w,h], [u,v,a,b]) =>
  x < u+a && u < x+w && y < v+b && v < y+h;

// Union of walls and solid furniture clipped to the floor's inset rectangle.
// A square actor inset is conservative at obstacle corners and also accounts
// for the floor perimeter where an exterior doorway interrupts its wall.
function clearArea(width, depth, obstacles, radius) {
  if (2*radius >= Math.min(width, depth)) return 0;
  const events = [];
  for (const [x,y,w,h] of obstacles) {
    const left = Math.max(radius, x-radius);
    const right = Math.min(width-radius, x+w+radius);
    const span = [Math.max(radius, y-radius), Math.min(depth-radius, y+h+radius)];
    if (left >= right || span[0] >= span[1]) continue;
    events.push([left, span, true], [right, span, false]);
  }
  events.sort((a,b) => a[0]-b[0]);
  const active = new Set();
  let last = radius, available = 0;
  for (const [x, span, start] of events) {
    if (x > last) {
      let covered = 0, high = radius;
      for (const [top,bottom] of [...active].sort((a,b) => a[0]-b[0])) {
        covered += Math.max(0, bottom-Math.max(top, high));
        high = Math.max(high, bottom);
      }
      available += (x-last)*(depth-2*radius-covered);
      last = x;
    }
    if (start) active.add(span);
    else active.delete(span);
  }
  return Math.max(0, available + (width-radius-last)*(depth-2*radius));
}

// Measure in world units before converting to m². Net room area includes
// movable furniture. Free area and actor-centre area include common circulation
// and openings. Connectivity is checked separately, not inferred from area.
export function measureFloor({frontage,depth}, {rooms,walls,fixtures}, radius=8) {
  if (![frontage,depth,radius].every(finite) || frontage<=0 || depth<=0 || radius<0 ||
      ![rooms,walls,fixtures].every(Array.isArray)) throw Error('invalid floor dimensions');
  const obstacles = [...walls, ...fixtures.map(f => f.rect)];
  const dimensions = rect => {
    if (!Array.isArray(rect) || rect.length!==4 || !rect.every(finite))
      throw Error('invalid floor rectangle');
    const [x,y,w,h] = rect;
    if (w<=0 || h<=0 || x<0 || y<0 || x+w>frontage+1e-8 || y+h>depth+1e-8)
      throw Error('rectangle outside floor');
  };
  obstacles.forEach(dimensions);
  const net = [];
  let area = 0;
  for (const {rect,common} of rooms) {
    dimensions(rect);
    if (common) continue;
    if (net.some(r => overlap(rect,r)) || walls.some(r => overlap(rect,r)))
      throw Error('room overlaps wall or another room');
    net.push(rect);
    area += rect[2]*rect[3];
  }
  return {
    grossM2: frontage*depth / metre**2,
    usableM2: area / metre**2,
    freeM2: clearArea(frontage,depth,obstacles,0) / metre**2,
    walkableM2: clearArea(frontage,depth,obstacles,radius) / metre**2
  };
}
