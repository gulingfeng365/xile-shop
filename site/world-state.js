/*
 * Client-side continuity bridge for the fictional world.
 *
 * This is deliberately a small, non-authoritative simulation cache. Account,
 * inventory, money and permissions remain server-owned. The bridge only keeps
 * stable building identity and semantic NPC interaction state between the
 * three-walk page, interiors and the NPC desk.
 */
(() => {
  'use strict';
  if (window.XileWorldState) return;

  const STORAGE_KEY = 'xile-world-state-v1';
  const SCHEMA = 1;
  const MAX_EVENTS = 80;
  const MAX_MEMORIES = 12;
  const BUILDING_STATUSES = new Set(['open', 'closed', 'maintenance', 'construction']);
  const MOODS = new Set(['calm', 'curious', 'tired', 'busy', 'worried', 'cheerful']);
  const TOPICS = new Set(['directions', 'work', 'home', 'shopping', 'transit', 'weather', 'community', 'personal']);
  const OUTCOMES = new Set(['helped', 'declined', 'scheduled', 'greeting', 'farewell', 'observed']);

  const baseBuildings = [
    ['ginkgo-mart', '喜乐超市', 'shop'],
    ['ginkgo-bank', '原耽银行', 'bank'],
    ['ginkgo-post', '街区邮局', 'public'],
    ['ginkgo-telecom', '电信营业厅', 'service'],
    ['ginkgo-archive', '文学档案馆', 'culture'],
    ['ginkgo-civic', '市民服务处', 'civic']
  ];
  const baseNpcs = [
    ['NPC-147', '林葭', '档案志愿者'],
    ['NPC-148', '周栗', '值班店长'],
    ['NPC-149', '方澄', '原耽银行柜员'],
    ['NPC-150', '乔粒', '集市理货员']
  ];

  const listeners = new Set();
  let memoryState = null;
  let persisted = true;
  let nextEvent = 1;
  const tabId = Math.random().toString(36).slice(2, 9);

  const finiteInt = (value, fallback) => Number.isSafeInteger(value) ? value : fallback;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, Number(value) || 0));
  const text = (value, fallback, max = 64) => {
    if (typeof value !== 'string') return fallback;
    const result = [...value].slice(0, max).join('').trim();
    return result || fallback;
  };
  const token = (value, fallback) => text(value, fallback, 48).replace(/[^\p{L}\p{N}_:-]/gu, '');
  const clone = value => JSON.parse(JSON.stringify(value));
  const freeze = value => {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.freeze(value);
    Object.values(value).forEach(freeze);
    return value;
  };
  const worldNow = () => {
    const value = window.XileWorldTime?.state?.()?.worldMs;
    return Number.isSafeInteger(value) ? value : Date.now();
  };
  const defaultBuilding = ([id, name, type]) => ({
    id, name, type, district: 'ginkgo-road', interior: `${id}-interior`,
    status: 'open', condition: 1, occupants: 0, lastEnteredWorldMs: null,
    lastChangedWorldMs: null, flags: {}
  });
  const defaultNpc = ([id, name, role]) => ({
    id, name, role, district: 'ginkgo-road', mood: 'calm', trust: 0,
    energy: 1, hunger: 0, interactions: 0, lastInteractionWorldMs: null,
    memories: [], flags: {}
  });

  function emptyState() {
    const buildings = Object.fromEntries(baseBuildings.map(item => {
      const building = defaultBuilding(item); return [building.id, building];
    }));
    const npcs = Object.fromEntries(baseNpcs.map(item => {
      const npc = defaultNpc(item); return [npc.id, npc];
    }));
    return {schema: SCHEMA, revision: 0, updatedWorldMs: worldNow(),
      buildings, npcs, events: []};
  }

  function normalizeBuilding(value, fallback) {
    const result = {...fallback, ...(value && typeof value === 'object' ? value : {})};
    result.id = token(result.id, fallback.id);
    result.name = text(result.name, fallback.name, 80);
    result.type = token(result.type, fallback.type);
    result.district = token(result.district, fallback.district);
    result.interior = token(result.interior, fallback.interior);
    result.status = BUILDING_STATUSES.has(result.status) ? result.status : fallback.status;
    result.condition = clamp(result.condition, 0, 1);
    result.occupants = Math.round(clamp(result.occupants, 0, 100000));
    result.lastEnteredWorldMs = Number.isSafeInteger(result.lastEnteredWorldMs) ? result.lastEnteredWorldMs : null;
    result.lastChangedWorldMs = Number.isSafeInteger(result.lastChangedWorldMs) ? result.lastChangedWorldMs : null;
    result.flags = result.flags && typeof result.flags === 'object' ? clone(result.flags) : {};
    return result;
  }

  function normalizeNpc(value, fallback) {
    const result = {...fallback, ...(value && typeof value === 'object' ? value : {})};
    result.id = token(result.id, fallback.id);
    result.name = text(result.name, fallback.name, 80);
    result.role = text(result.role, fallback.role, 80);
    result.district = token(result.district, fallback.district);
    result.mood = MOODS.has(result.mood) ? result.mood : fallback.mood;
    result.trust = Math.round(clamp(result.trust, -100, 100));
    result.energy = clamp(result.energy, 0, 1);
    result.hunger = clamp(result.hunger, 0, 1);
    result.interactions = Math.round(clamp(result.interactions, 0, 100000));
    result.lastInteractionWorldMs = Number.isSafeInteger(result.lastInteractionWorldMs) ? result.lastInteractionWorldMs : null;
    result.memories = Array.isArray(result.memories) ? result.memories.slice(-MAX_MEMORIES).map(memory => ({
      topic: TOPICS.has(memory?.topic) ? memory.topic : 'community',
      outcome: OUTCOMES.has(memory?.outcome) ? memory.outcome : 'observed',
      at: finiteInt(memory?.at, 0)
    })) : [];
    result.flags = result.flags && typeof result.flags === 'object' ? clone(result.flags) : {};
    return result;
  }

  function normalize(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const result = emptyState();
    result.revision = Math.max(0, finiteInt(source.revision, 0));
    result.updatedWorldMs = finiteInt(source.updatedWorldMs, result.updatedWorldMs);
    for (const [id, value] of Object.entries(source.buildings || {})) {
      const safeId = token(id, 'building');
      const fallback = defaultBuilding([safeId, text(value?.name, safeId), token(value?.type, 'public')]);
      result.buildings[safeId] = normalizeBuilding(value, fallback);
    }
    for (const [id, value] of Object.entries(source.npcs || {})) {
      const safeId = token(id, 'NPC-unknown');
      const fallback = defaultNpc([safeId, text(value?.name, safeId), text(value?.role, '街坊')]);
      result.npcs[safeId] = normalizeNpc(value, fallback);
    }
    result.events = Array.isArray(source.events) ? source.events.slice(-MAX_EVENTS).map(event => ({
      id: token(event?.id, `evt-${nextEvent++}`),
      kind: token(event?.kind, 'observed'),
      at: finiteInt(event?.at, result.updatedWorldMs),
      buildingId: event?.buildingId ? token(event.buildingId, '') : null,
      npcId: event?.npcId ? token(event.npcId, '') : null,
      topic: TOPICS.has(event?.topic) ? event.topic : null,
      outcome: OUTCOMES.has(event?.outcome) ? event.outcome : null,
      delta: Number.isFinite(event?.delta) ? clamp(event.delta, -5, 5) : null
    })) : [];
    for (const event of result.events) {
      const match = /^evt-(\d+)$/.exec(event.id);
      if (match) nextEvent = Math.max(nextEvent, Number(match[1]) + 1);
    }
    return result;
  }

  function load() {
    try {
      const raw = JSON.parse(window.localStorage?.getItem(STORAGE_KEY) || 'null');
      return normalize(raw);
    } catch (_) {
      try { window.localStorage?.removeItem(STORAGE_KEY); }
      catch (_) { persisted = false; }
      return emptyState();
    }
  }

  function snapshot() { return freeze(clone(memoryState)); }
  function notify() {
    const current = snapshot();
    for (const listener of listeners) {
      try { listener(current); } catch (_) { /* One subscriber cannot stop the world. */ }
    }
    window.dispatchEvent(new CustomEvent('xile:world-state', {detail: current}));
    return current;
  }
  function save() {
    memoryState.revision += 1;
    memoryState.updatedWorldMs = worldNow();
    if (persisted) {
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState)); }
      catch (_) { persisted = false; }
    }
    return notify();
  }
  function ensureBuilding(input) {
    const source = typeof input === 'string' ? {id: input} : input || {};
    const id = token(source.id, 'building');
    const existing = memoryState.buildings[id];
    if (existing) return clone(existing);
    const building = normalizeBuilding(source, defaultBuilding([id, text(source.name, id), token(source.type, 'public')]));
    memoryState.buildings[id] = building;
    save();
    return clone(building);
  }
  function ensureNpc(input) {
    const source = typeof input === 'string' ? {id: input} : input || {};
    const id = token(source.id, 'NPC-unknown');
    const existing = memoryState.npcs[id];
    if (existing) return clone(existing);
    const npc = normalizeNpc(source, defaultNpc([id, text(source.name, id), text(source.role, '街坊')]));
    memoryState.npcs[id] = npc;
    save();
    return clone(npc);
  }
  function recordEvent(kind, detail = {}) {
    const event = {
      id: `evt-${nextEvent++}`, kind: token(kind, 'observed'), at: worldNow(),
      buildingId: detail.buildingId ? token(detail.buildingId, '') : null,
      npcId: detail.npcId ? token(detail.npcId, '') : null,
      topic: TOPICS.has(detail.topic) ? detail.topic : null,
      outcome: OUTCOMES.has(detail.outcome) ? detail.outcome : null,
      delta: Number.isFinite(detail.delta) ? clamp(detail.delta, -5, 5) : null
    };
    memoryState.events.push(event);
    memoryState.events = memoryState.events.slice(-MAX_EVENTS);
    return save();
  }
  function enterBuilding(id) {
    const building = ensureBuilding(id);
    memoryState.buildings[building.id].lastEnteredWorldMs = worldNow();
    memoryState.buildings[building.id].occupants = Math.round(clamp(building.occupants + 1, 0, 100000));
    return recordEvent('building-entered', {buildingId: building.id});
  }
  function updateBuilding(id, patch = {}) {
    const building = ensureBuilding(id);
    const current = memoryState.buildings[building.id];
    if (BUILDING_STATUSES.has(patch.status)) current.status = patch.status;
    if (Number.isFinite(patch.condition)) current.condition = clamp(patch.condition, 0, 1);
    if (patch.name) current.name = text(patch.name, current.name, 80);
    current.lastChangedWorldMs = worldNow();
    const result = save();
    return result.buildings[building.id];
  }
  function recordNpcInteraction(id, detail = {}) {
    const npc = ensureNpc(id);
    const current = memoryState.npcs[npc.id];
    const topic = TOPICS.has(detail.topic) ? detail.topic : 'community';
    const outcome = OUTCOMES.has(detail.outcome) ? detail.outcome : 'observed';
    const delta = Math.round(clamp(detail.delta, -5, 5));
    current.trust = Math.round(clamp(current.trust + delta, -100, 100));
    current.interactions += 1;
    current.lastInteractionWorldMs = worldNow();
    if (MOODS.has(detail.mood)) current.mood = detail.mood;
    if (Number.isFinite(detail.energy)) current.energy = clamp(detail.energy, 0, 1);
    current.memories.push({topic, outcome, at: current.lastInteractionWorldMs});
    current.memories = current.memories.slice(-MAX_MEMORIES);
    return recordEvent('npc-interaction', {npcId: npc.id, topic, outcome, delta});
  }
  function reset() {
    memoryState = emptyState();
    return save();
  }

  memoryState = load();
  // Pages that use the continuity bridge should share the authoritative clock
  // when the clock module is present. The modern street page may already have
  // started it, and its start method is idempotent.
  window.XileWorldTime?.start?.();
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      const incoming = normalize(JSON.parse(event.newValue));
      if (incoming.revision < memoryState.revision) return;
      memoryState = incoming;
      notify();
    } catch (_) { /* Ignore malformed state from another tab. */ }
  });

  window.XileWorldState = Object.freeze({
    schema: SCHEMA,
    tabId,
    persistent: () => persisted,
    snapshot,
    building: id => clone(memoryState.buildings[token(id, '')] || null),
    npc: id => clone(memoryState.npcs[token(id, '')] || null),
    ensureBuilding,
    ensureNpc,
    enterBuilding,
    updateBuilding,
    recordEvent,
    recordNpcInteraction,
    subscribe(listener) { if (typeof listener !== 'function') return () => {}; listeners.add(listener); return () => listeners.delete(listener); },
    reset
  });
})();
