/**
 * Deterministic, on-demand interior generation for procedural buildings.
 *
 * The returned data is renderer-neutral. A Three.js adapter can request one
 * floor at a time and turn room bounds and navigation edges into meshes.
 */

export const INTERIOR_SCHEMA = 'xile-city-interior-v1';
export const INTERIOR_VERSION = 1;

const ROOM_TYPES = Object.freeze({
  residential: ['living-room', 'kitchen', 'bedroom', 'bathroom'],
  retail: ['sales-floor', 'cashier', 'storage', 'staff-room'],
  office: ['open-office', 'meeting-room', 'pantry', 'storage'],
  education: ['classroom', 'laboratory', 'library', 'staff-room'],
  healthcare: ['clinic', 'ward', 'nurse-station', 'pharmacy'],
  industrial: ['production', 'loading', 'warehouse', 'office'],
  civic: ['public-lobby', 'service-counter', 'records-room', 'staff-room']
});
const VALID_USES = new Set(Object.keys(ROOM_TYPES));
const clone = value => JSON.parse(JSON.stringify(value));
const finite = value => Number.isFinite(value);
const integer = value => Number.isSafeInteger(value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function hashSeed(seed) {
  let hash = 2166136261;
  for (const character of String(seed)) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function random(seed) {
  let state = hashSeed(seed) || 1;
  return () => {
    state = Math.imul(state ^ state >>> 16, 2246822519);
    state = Math.imul(state ^ state >>> 13, 3266489917);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

function roomId(buildingId, floor, index) {
  return `${buildingId}-F${String(floor).padStart(2, '0')}-R${String(index).padStart(2, '0')}`;
}

function nodeId(buildingId, floor, role, index = 0) {
  return `${buildingId}-F${String(floor).padStart(2, '0')}-${role}-${String(index).padStart(2, '0')}`;
}

function rect(x, z, width, depth, type, id) {
  return { roomId: id, type, bounds: { x, z, width, depth }, access: type === 'storage' || type === 'records-room' ? 'permissioned' : 'public' };
}

function checkBuilding(building) {
  if (!building || typeof building.buildingId !== 'string' || !building.buildingId) throw new TypeError('buildingId is required');
  if (!VALID_USES.has(building.use)) throw new RangeError(`unsupported interior use: ${building.use}`);
  if (!integer(building.floors) || building.floors < 0 || building.floors > 128) throw new RangeError('building floors must be an integer between 0 and 128');
  const footprint = building.footprint;
  if (!footprint || ![footprint.x, footprint.z, footprint.width, footprint.depth].every(finite) || footprint.width <= 2 || footprint.depth <= 2) throw new RangeError('building footprint is invalid');
}

function roomLayout(building, floorNumber, rand) {
  const floorWidth = building.footprint.width - 2;
  const floorDepth = building.footprint.depth - 2;
  const originX = -floorWidth / 2;
  const originZ = -floorDepth / 2;
  const types = ROOM_TYPES[building.use];
  const rooms = [];
  if (building.use === 'residential') {
    const units = Math.max(1, Math.min(16, Math.round((building.units || building.floors * 4) / Math.max(1, building.floors))));
    const columns = units <= 4 ? 2 : 4;
    const rows = Math.ceil(units / columns);
    const cellWidth = floorWidth / columns;
    const cellDepth = floorDepth / rows;
    for (let unit = 0; unit < units; unit += 1) {
      const col = unit % columns;
      const row = Math.floor(unit / columns);
      const ux = originX + col * cellWidth;
      const uz = originZ + row * cellDepth;
      const unitId = `${building.buildingId}-F${String(floorNumber).padStart(2, '0')}-U${String(unit + 1).padStart(2, '0')}`;
      const inset = .3;
      const roomWidth = (cellWidth - inset * 3) / 2;
      const roomDepth = (cellDepth - inset * 3) / 2;
      const unitRooms = [
        rect(ux + inset, uz + inset, roomWidth, roomDepth, 'living-room', `${unitId}-living`),
        rect(ux + inset + roomWidth + inset, uz + inset, roomWidth, roomDepth, 'kitchen', `${unitId}-kitchen`),
        rect(ux + inset, uz + inset + roomDepth + inset, roomWidth, roomDepth, 'bedroom', `${unitId}-bedroom`),
        rect(ux + inset + roomWidth + inset, uz + inset + roomDepth + inset, roomWidth, roomDepth, 'bathroom', `${unitId}-bathroom`)
      ];
      rooms.push(...unitRooms.map(room => ({ ...room, unitId })));
    }
  } else {
    const columns = 2;
    const rows = 2;
    const cellWidth = floorWidth / columns;
    const cellDepth = floorDepth / rows;
    for (let index = 0; index < types.length; index += 1) {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const jitter = (rand() - .5) * .2;
      rooms.push(rect(originX + col * cellWidth + .45 + jitter, originZ + row * cellDepth + .45, cellWidth - .9, cellDepth - .9, types[index], roomId(building.buildingId, floorNumber, index + 1)));
    }
  }
  return rooms;
}

function floorFor(building, floorNumber, rand) {
  const floorWidth = building.footprint.width - 2;
  const floorDepth = building.footprint.depth - 2;
  const rooms = roomLayout(building, floorNumber, rand);
  const elevator = { nodeId: nodeId(building.buildingId, floorNumber, 'elevator'), role: 'elevator', x: -floorWidth / 2 + .9, z: 0, access: 'public' };
  const stairs = { nodeId: nodeId(building.buildingId, floorNumber, 'stairs'), role: 'stairs', x: floorWidth / 2 - .9, z: 0, access: 'public' };
  const corridor = { nodeId: nodeId(building.buildingId, floorNumber, 'corridor'), role: 'corridor', x: 0, z: 0, access: 'public' };
  const nodes = [elevator, stairs, corridor];
  rooms.forEach((room, index) => {
    const b = room.bounds;
    nodes.push({ nodeId: `${room.roomId}-door`, role: 'room-door', roomId: room.roomId, x: b.x + b.width / 2, z: b.z, access: room.access });
    nodes.push({ nodeId: `${room.roomId}-center`, role: 'room-center', roomId: room.roomId, x: b.x + b.width / 2, z: b.z + b.depth / 2, access: room.access });
  });
  const edges = [];
  const connect = (from, to, kind = 'walk') => edges.push({ edgeId: `${from}>${to}`, from, to, kind, accessible: true });
  connect(elevator.nodeId, corridor.nodeId, 'lift-lobby');
  connect(stairs.nodeId, corridor.nodeId, 'stairs-lobby');
  rooms.forEach(room => {
    const door = `${room.roomId}-door`;
    const center = `${room.roomId}-center`;
    connect(corridor.nodeId, door);
    connect(door, corridor.nodeId);
    connect(door, center, 'room-entry');
  });
  if (floorNumber > 1) connect(elevator.nodeId, nodeId(building.buildingId, floorNumber - 1, 'elevator'), 'lift');
  if (floorNumber > 1) connect(stairs.nodeId, nodeId(building.buildingId, floorNumber - 1, 'stairs'), 'stairs');
  return {
    floorNumber,
    elevation: (floorNumber - 1) * 3.2,
    height: 3.2,
    rooms,
    nodes,
    edges,
    verticalCirculation: { elevatorNodeId: elevator.nodeId, stairsNodeId: stairs.nodeId }
  };
}

export function generateInterior(building, options = {}) {
  checkBuilding(building);
  const seed = options.seed || building.buildingId;
  const rand = random(`${seed}:interior:${building.use}`);
  const entrances = (building.entrances || []).map((entrance, index) => ({
    entranceId: entrance.entranceId || `${building.buildingId}-entrance-${index + 1}`,
    buildingId: building.buildingId,
    x: entrance.x,
    z: entrance.z,
    access: entrance.access || 'public',
    nodeId: nodeId(building.buildingId, 1, 'entrance', index + 1)
  }));
  const floors = [];
  for (let floor = 1; floor <= building.floors; floor += 1) floors.push(floorFor(building, floor, rand));
  if (entrances.length && floors.length) {
    const lobby = floors[0].nodes.find(node => node.role === 'corridor');
    entrances.forEach(entrance => floors[0].edges.push({ edgeId: `${entrance.nodeId}>${lobby.nodeId}`, from: entrance.nodeId, to: lobby.nodeId, kind: 'building-entry', accessible: entrance.access !== 'permissioned' }));
    floors[0].nodes.push(...entrances.map(entrance => ({ nodeId: entrance.nodeId, role: 'entrance', x: 0, z: -floorForDepth(building), access: entrance.access })));
  }
  return {
    schema: INTERIOR_SCHEMA,
    version: INTERIOR_VERSION,
    interiorId: `${building.buildingId}-interior-v${INTERIOR_VERSION}`,
    buildingId: building.buildingId,
    use: building.use,
    coordinateSpace: 'building-local',
    footprint: clone(building.footprint),
    floors,
    entrances,
    generated: { rooms: floors.reduce((sum, floor) => sum + floor.rooms.length, 0), nodes: floors.reduce((sum, floor) => sum + floor.nodes.length, 0), edges: floors.reduce((sum, floor) => sum + floor.edges.length, 0) }
  };
}

function floorForDepth(building) {
  return Math.max(0, building.footprint.depth / 2 - 1);
}

export function loadInteriorFloor(building, floorNumber, options = {}) {
  checkBuilding(building);
  if (!integer(floorNumber) || floorNumber < 1 || floorNumber > building.floors) throw new RangeError('floorNumber is outside the building');
  const rand = random(`${options.seed || building.buildingId}:interior:${building.use}`);
  for (let floor = 1; floor <= floorNumber; floor += 1) {
    const result = floorFor(building, floor, rand);
    if (floor === floorNumber) return result;
  }
  return null;
}

export function validateInterior(interior, building = null) {
  const errors = [];
  if (!interior || interior.schema !== INTERIOR_SCHEMA || interior.version !== INTERIOR_VERSION) errors.push('schema');
  if (!interior?.buildingId || !VALID_USES.has(interior?.use)) errors.push('identity');
  if (!Array.isArray(interior?.floors)) errors.push('floors');
  const floorNumbers = new Set();
  const nodeIds = new Set();
  const edgeIds = new Set();
  for (const floor of interior?.floors || []) {
    if (!integer(floor.floorNumber) || floor.floorNumber < 1 || floorNumbers.has(floor.floorNumber)) errors.push(`floor:${floor.floorNumber}`);
    floorNumbers.add(floor.floorNumber);
    const roomIds = new Set();
    for (const room of floor.rooms || []) {
      if (!room.roomId || roomIds.has(room.roomId)) errors.push(`room:${room.roomId}`);
      roomIds.add(room.roomId);
      const b = room.bounds;
      if (!b || ![b.x, b.z, b.width, b.depth].every(finite) || b.width <= 0 || b.depth <= 0) errors.push(`room-bounds:${room.roomId}`);
      if (!ROOM_TYPES[interior.use]?.includes(room.type)) errors.push(`room-type:${room.roomId}`);
    }
    for (const node of floor.nodes || []) {
      if (!node.nodeId || nodeIds.has(node.nodeId)) errors.push(`node:${node.nodeId}`);
      nodeIds.add(node.nodeId);
    }
    for (const edge of floor.edges || []) {
      if (!edge.edgeId || edgeIds.has(edge.edgeId)) errors.push(`edge:${edge.edgeId}`);
      edgeIds.add(edge.edgeId);
      if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) errors.push(`edge-node:${edge.edgeId}`);
    }
  }
  if (building) {
    try {
      checkBuilding(building);
      if (interior.buildingId !== building.buildingId || interior.use !== building.use) errors.push('building-mismatch');
      if (interior.floors.length !== building.floors) errors.push('floor-count-mismatch');
      if (interior.footprint.width !== building.footprint.width || interior.footprint.depth !== building.footprint.depth) errors.push('footprint-mismatch');
      if (building.floors > 0 && !interior.entrances?.length) errors.push('entrance-missing');
    } catch (error) {
      errors.push(`building:${error.message}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function serializeInterior(interior) {
  const checked = validateInterior(interior);
  if (!checked.ok) throw new Error(`invalid interior: ${checked.errors.join(',')}`);
  return JSON.stringify(interior);
}

export function restoreInterior(serialized, building = null) {
  const interior = typeof serialized === 'string' ? JSON.parse(serialized) : clone(serialized);
  const checked = validateInterior(interior, building);
  if (!checked.ok) throw new Error(`invalid interior: ${checked.errors.join(',')}`);
  return interior;
}
