import {blockKey} from './city2d-grid.js';
import {blocker} from './city2d-geometry.js';
import {byDoor} from './city2d-development.js';
import {makeBlock, originY, width} from './city2d-region.js';
import {publicInfillCandidates} from './city2d-g07-public-infill-assets.js';

const byPlot = new Map(publicInfillCandidates.map(entry => [entry.id, entry]));
const byBlock = new Map(publicInfillCandidates.map(entry => [blockKey(entry.i, entry.j), entry]));
const overlaps = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] &&
  a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const contains = (box, x, y, margin = 0) => x >= box[0] - margin && x <= box[0] + box[2] + margin &&
  y >= box[1] - margin && y <= box[1] + box[3] + margin;
const cityOf = tile => tile.place?.area?.city ?? tile.place?.city ?? tile.urbanCity;

export function publicInfillAt(plotId) {
  return byPlot.get(plotId) ?? null;
}

export function publicInfillFixtures(plotId) {
  const candidate = publicInfillAt(plotId);
  if (!candidate) return null;
  const counts = {bed: 0, seat: 0, equipment: 0, 'training-bench': 0};
  for (const fixture of candidate.fixtures) counts[fixture.kind]++;
  return counts;
}

export function publicInfillObstructs(plotId, x, y) {
  return Boolean(publicInfillAt(plotId)?.fixtures.some(({box}) => contains(box, x, y, 8)));
}

/** Compose one isolated building on a specific empty plot using the existing map generator. */
export function preparePublicInfill(tile, candidate) {
  const {id, city, slot, i, j, name, use} = candidate;
  const lot = tile?.lots?.[slot];
  if (!lot || tile.key !== blockKey(i, j) || tile.x !== i * width || tile.y !== originY(j) ||
      cityOf(tile) !== city || tile.rural || tile.lake || tile.water || tile.scenery ||
      tile.avenue || tile.network?.spine || tile.network?.closed || tile.network?.tunnel ||
      tile.place?.canal || tile.place?.portBasin || lot.terrain !== 'urban' || lot.id !== tile.key * 4 + slot ||
      lot.plotId !== id || tile.plotIds?.[slot] !== id || lot.name || lot.use || lot.site || lot.rebuilt ||
      lot.firm != null || lot.branch != null || lot.sector != null || lot.schoolIndex != null ||
      tile.stops[id] || byDoor.has(id)) return null;

  const plots = tile.lots.map((existing, index) => ({
    id: existing.id, variant: existing.variant, plot: {plotId: existing.plotId, terrain: existing.terrain},
    b: index === slot ? {name, use, floors: 1} : undefined
  }));
  const generated = makeBlock(i, j, tile.key, plots, new Map(), tile.place, false);
  const building = generated.lots[slot];
  const generatedStop = generated.stops[id];
  if (!building || !generatedStop || building.w < 160 || building.footprint < 120) return null;
  const [boxX, boxY, boxWidth, boxHeight] = generatedStop[4];
  const footprint = [boxX - tile.x, boxY - tile.y, boxWidth, boxHeight];
  if (tile.boxes.some(box => overlaps(box, footprint))) return null;
  // makeBlock derives the surveyed frontage and door together. Never
  // override them independently of the collision box or street layout.
  const {facing} = building;
  if (!['N', 'S', 'E', 'W'].includes(facing) || !generatedStop.slice(0, 2).every(Number.isFinite)) return null;
  const stop = [...generatedStop];
  stop[4] = [...generatedStop[4]];
  const newLot = {...building, city, g07PublicInfill: true};
  const adjusted = Object.create(Object.getPrototypeOf(tile), Object.getOwnPropertyDescriptors(tile));
  adjusted.lots = [...tile.lots];
  adjusted.lots[slot] = newLot;
  adjusted.stops = {...tile.stops, [id]: stop};
  adjusted.boxes = [...tile.boxes, footprint];
  adjusted.trees = tile.trees.filter(([x, y]) => !contains(footprint, x, y));
  return {tile: adjusted, lot: newLot, door: stop, facing};
}

export function mountPublicInfill(map, {register, streetEntry}) {
  const oldAt = map.at;
  const current = new Map();
  map.at = (x, y) => {
    const base = oldAt(x, y);
    const candidate = byBlock.get(base?.key);
    if (!candidate) return base;
    const previous = current.get(candidate.id);
    // Reusing an old tile after a rebuild must also restore its current
    // venue and door registration. Never return an orphaned cached tile.
    if (previous?.source === base && map.venues.get(candidate.id) === previous.lot &&
        base.lots[candidate.slot] === previous.sourceLot && !previous.sourceLot.site &&
        !previous.sourceLot.use && !previous.sourceLot.name && !base.stops[candidate.id]) return previous.tile;
    if (previous) {
      if (map.venues.get(candidate.id) === previous.lot) map.venues.delete(candidate.id);
      const originalDoor = base.stops[candidate.id];
      register({key: base.key, stops: {[candidate.id]: originalDoor ?? previous.door}}, Boolean(originalDoor));
      current.delete(candidate.id);
    }
    const prepared = preparePublicInfill(base, candidate);
    let result = base;
    if (prepared && !map.venues.has(candidate.id)) {
      const view = Object.assign(Object.create(map), {
        at(a, b) {
          const tile = oldAt(a, b);
          return tile === base ? prepared.tile : tile;
        }
      });
      const gate = streetEntry(view, prepared);
      if (gate?.facing === prepared.facing && gate.position?.[0] === prepared.door[0] &&
          gate.position?.[1] === prepared.door[1]) {
        result = prepared.tile;
        map.venues.set(candidate.id, prepared.lot);
        current.set(candidate.id, {...prepared, source: base, sourceLot: base.lots[candidate.slot]});
        register({key: base.key, stops: {[candidate.id]: prepared.door}}, true);
      }
    }
    return result;
  };
}

export function publicInfillVenue(map, id) {
  const candidate = publicInfillAt(id);
  if (!candidate) return null;
  const tile = map.at(candidate.i * width, originY(candidate.j));
  const lot = tile?.lots?.[candidate.slot];
  return lot?.g07PublicInfill === true && lot.plotId === id && map.venues.get(id) === lot ? lot : null;
}

export function restorePublicInfillRoom(map, saved, walkable) {
  const id = saved?.locationId;
  const candidate = publicInfillAt(id);
  if (!candidate) return undefined;
  const lot = publicInfillVenue(map, id);
  const point = map.at(candidate.i * width, originY(candidate.j))?.stops?.[id];
  if (!lot || !point || saved.floor !== 1 || ![saved.streetX, saved.streetY, saved.x, saved.y].every(Number.isFinite) ||
      Math.hypot(point[0] - saved.streetX, point[1] - saved.streetY) >= 29 ||
      !walkable(saved.streetX, saved.streetY, 0) || blocker(id + ':1', saved.x, saved.y, map, true) ||
      publicInfillObstructs(id, saved.x, saved.y)) return null;
  return lot;
}

export function paintPublicInfillRoom(canvas, candidate) {
  const context = canvas.getContext('2d');
  context.save();
  context.setTransform(2, 0, 0, 2, 0, 0);
  // Keep the existing lobby and cover its unused upstairs marker.
  context.fillStyle = '#ecd8b4';
  context.fillRect(570, 472, 128, 58);
  for (const {kind, box: [x, y, width, height]} of candidate.fixtures) {
    context.fillStyle = '#2c3b3440';
    context.fillRect(x + 4, y + 4, width, height);
    context.strokeStyle = '#315a52';
    context.fillStyle = {bed: '#6b9d96', seat: '#ecd07c', equipment: '#3a716b', 'training-bench': '#af7951'}[kind];
    context.fillRect(x, y, width, height);
    context.strokeRect(x, y, width, height);
    if (kind === 'bed') {
      context.fillStyle = '#f9f1da';
      context.fillRect(x + 4, y + 5, width - 8, 18);
      context.fillStyle = '#b9d2b5';
      context.fillRect(x + 4, y + 32, width - 8, height - 40);
    } else if (kind === 'equipment') {
      context.fillStyle = '#e4e6bd';
      context.fillRect(x + 8, y + 9, width - 16, 5);
    }
  }
  context.restore();
}
