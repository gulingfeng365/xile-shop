import {blocker} from './city2d-geometry.js';
import {metre} from './city2d-grid.js';
import {residence, residentialCapacity} from './city2d-residential-units.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {urbanModelHomeLayout} from './city2d-urban-model-home-layout.js?v=urban-model-home-01';

const buildingId = 'road-301700409';
const district = 'YD-CG-01-D02';
const settlement = 'YD-CG-01/satellite/0003';
const exterior = [11863196, 2606668];
const approach = [11863196, 2606692];
const reach = 29;
const prefix = 'urban-model-home/';
const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
const equalPoint = (a, b) => Array.isArray(a) && distance(a, b) === 0;

function clearApproach(map, tile, foot, walkable) {
  if (!Array.isArray(foot) || !foot.slice(0, 2).every(Number.isFinite) || !(distance(foot, exterior) < reach)) return false;
  const steps = Math.max(1, Math.ceil(distance(foot, exterior) / 2));
  for (let i = 0; i <= steps; i++) {
    const x = foot[0] + (exterior[0] - foot[0]) * i / steps;
    const y = foot[1] + (exterior[1] - foot[1]) * i / steps;
    if (map.at(x, y) !== tile || blocker('street', x, y, map, true) ||
        pedestrianRoadPlace(tile, x, y) !== null || (walkable && !walkable(x, y))) return false;
  }
  return true;
}

function modelBuilding(map, id) {
  if (id !== buildingId || !map?.at) return null;
  const tile = map.at(...exterior);
  if (tile?.districtSettlement?.id !== settlement || tile.districtSettlement.district !== district ||
      tile.districtSettlement.rightsAssigned !== false || tile.lake || tile.water) return null;
  const lots = tile.lots.filter(q => q.plotId === id);
  const lot = lots[0];
  if (lots.length !== 1 || lot !== map.venues?.get(id) || lot.closed || lot.site || lot.rebuilt ||
      lot.firm != null || lot.branch != null || lot.use !== 'residential' ||
      lot.w !== 188 || lot.footprint !== 180 || lot.levels !== 2 || lot.units !== 0 ||
      lot.districtSettlement !== settlement || residentialCapacity(lot) !== 0 ||
      !equalPoint(tile.stops?.[id], exterior) || !equalPoint(lot.verifiedApproach, approach) ||
      !clearApproach(map, tile, approach)) return null;
  return {lot, tile};
}

export function readUrbanModelHome(map, id) {
  const floor = [1, 2].find(n => residence(buildingId, n, 1).home === id);
  const building = floor && modelBuilding(map, buildingId);
  if (!building) return null;
  const address = residence(buildingId, floor, 1);
  const layout = urbanModelHomeLayout(floor, 'flat');
  const floorArea = building.lot.w * building.lot.footprint / (metre * metre);
  const areaPerCanvasUnit = floorArea / (layout.bounds[2] * layout.bounds[3]);
  return {...address, buildingId, district, settlement, category: layout.category, displayName: layout.name,
    exterior: exterior.slice(), approach: approach.slice(), access: floor === 1 ? 'lobby' : 'stairs',
    unitDoor: [420, 390], areaM2: layout.area[2] * layout.area[3] * areaPerCanvasUnit,
    bedPlaces: layout.fixtures.filter(f => f[2] === 'bed').length, physicalOnly: true,
    rooms: layout.rooms.map(([key, name, kind, rect]) => ({id: `${id}/room/${key}`, name, kind,
      grossAreaM2: rect[2] * rect[3] * areaPerCanvasUnit}))};
}

export function urbanModelHomeDoor(map, id, foot, walkable) {
  const building = modelBuilding(map, id);
  if (!building || !clearApproach(map, building.tile, foot, walkable)) return null;
  if (Object.entries(building.tile.stops).some(([key, point]) => key !== id &&
      distance(foot, point) <= distance(foot, exterior))) return null;
  return {lot: building.lot, streetFoot: foot.slice(0, 2)};
}

export function urbanModelHomePose({floor, space, feet, streetFoot, lot}) {
  const locationId = prefix + lot.plotId + '/' + space;
  return {scene: 'indoor', locationId, floor, x: feet[0], y: feet[1], streetX: streetFoot[0], streetY: streetFoot[1]};
}

export function restoreUrbanModelHome(map, saved, walkable) {
  if (saved?.scene !== 'indoor' || typeof saved.locationId !== 'string' || !saved.locationId.startsWith(prefix)) return null;
  const [id, space, remainder] = saved.locationId.slice(prefix.length).split('/');
  if (remainder !== undefined) return null;
  const feet = [saved.x, saved.y];
  const layout = urbanModelHomeLayout(saved.floor, space);
  if (!layout?.canWalk(...feet)) return null;
  const entrance = urbanModelHomeDoor(map, id, [saved.streetX, saved.streetY], walkable);
  return entrance && {...entrance, floor: saved.floor, space, feet};
}

const floors = {bedroom: '#e5d9c9', living: '#d6c8b6', hall: '#c9cece', kitchen: '#d8dfd9', bath: '#c0d2d9'};
const colors = {bed: '#88aebb', wardrobe: '#9c7f64', sofa: '#7f8f8d', tv: '#344342', table: '#ad9273',
  chair: '#a28c74', sink: '#edeae5', toilet: '#edeae5', kitchen: '#9eaca7'};

export function makeUrbanModelHomeView(floor, space, doc = globalThis.document) {
  const layout = urbanModelHomeLayout(floor, space);
  if (!layout || !doc) return null;
  const canvas = doc.createElement('canvas');
  canvas.width = 840;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  const {stops, canWalk} = layout;
  const switches = new Set();

  const rect = (bounds, fill) => { ctx.fillStyle = fill; ctx.fillRect(...bounds); };
  const label = (text, x, y, fill = '#374444', font = '14px sans-serif') => {
    ctx.fillStyle = fill;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
  };

  function draw() {
    rect([0, 0, 840, 560], '#3e5254');
    const [x, y, w, h] = layout.area;
    rect([x - 8, y - 8, w + 16, h + 16], '#657275');
    rect(layout.area, '#d9d9d2');
    if (space === 'landing') {
      for (let u = x + 30; u < x + w; u += 30) rect([u, y, 1, h], '#a9b1ac');
      for (let v = y + 30; v < y + h; v += 30) rect([x, v, w, 1], '#a9b1ac');
      const [sx, sy, sw, sh] = stops['model-home-stairs'][4];
      rect([sx, sy, sw, sh], '#6e7d7e');
      for (let offset = 7; offset < sh; offset += 7) rect([sx + 4, sy + offset, sw - 8, 2], '#d1d9d9');
      rect(stops['model-home-door'][4], '#9e7b59');
      label(`${floor}01 室`, 420, 437);
      if (floor === 1) rect(stops['model-home-street'][4], '#9e7b59');
    } else {
      for (const [, name, kind, box, point] of layout.rooms) {
        rect(box, floors[kind]);
        label(name, ...point);
      }
      for (const wall of layout.walls) rect(wall, '#6e7d7e');
      rect(stops['model-home-hall'][4], '#9e7b59');
      for (const [id, name, kind, [fx, fy, fw, fh]] of layout.fixtures) {
        rect([fx, fy, fw, fh], '#6d6a62');
        const color = switches.has(id) ? (id === 'tv' ? '#83bfd2' : '#533f34') : colors[kind];
        rect([fx + 3, fy + 3, fw - 6, fh - 6], color);
        if (kind === 'bed') rect([fx + 6, fy + 6, fw - 12, 16], '#f3ece1');
        label(name, fx + fw / 2, fy + fh + 13, '#374444', '12px sans-serif');
      }
    }
    label(space === 'landing' ? `共享楼道 · ${floor}F` : `${floor}01室 · ${layout.name}`, 420, 50, '#faf5e7', '19px sans-serif');
  }

  function near(x, y) {
    if (!canWalk(x, y)) return;
    let selected;
    let best = reach;
    for (const [key, [u, v]] of Object.entries(stops)) {
      const gap = distance([x, y], [u, v]);
      if (gap >= best) continue;
      const steps = Math.max(1, Math.ceil(gap / 3));
      let clear = true;
      for (let i = 1; i <= steps && clear; i++) clear = canWalk(x + (u - x) * i / steps, y + (v - y) * i / steps);
      if (clear) { selected = key; best = gap; }
    }
    return selected;
  }

  draw();
  return {art: canvas, stops, canWalk, near, entry: layout.entry, floor, space,
    use(id, x, y) {
      if (!id || near(x, y) !== id) return null;
      if (id === 'model-home-door') return {floor, space: 'flat'};
      if (id === 'model-home-hall') return {floor, space: 'landing', returnTo: 'model-home-door'};
      if (id === 'model-home-stairs') return {floor: floor === 1 ? 2 : 1, space: 'landing', returnTo: id};
      if (id === 'model-home-street') return {street: true};
      const fixture = id.replace(/^model-fixture-/, '');
      if (fixture === 'tv' || fixture === 'wardrobe') {
        if (switches.has(fixture)) switches.delete(fixture); else switches.add(fixture);
        draw();
        return {message: stops[id][2].replace(/^开关/, '') + (switches.has(fixture) ? '已打开' : '已关闭')};
      }
      return {message: stops[id][2]};
    }};
}
