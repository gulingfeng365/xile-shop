import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../site/world-state.js', import.meta.url), 'utf8');
const bridgeSource = fs.readFileSync(new URL('../../../site/world-state-bridge.js', import.meta.url), 'utf8');

function boot(store = new Map(), worldMs = 1800000000000) {
  const listeners = new Map();
  const events = [];
  const window = {
    localStorage: {
      getItem(key) { return store.get(key) ?? null; },
      setItem(key, value) { store.set(key, String(value)); },
      removeItem(key) { store.delete(key); }
    },
    XileWorldTime: {state: () => ({worldMs})},
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    dispatchEvent(event) {
      events.push(event);
      for (const listener of listeners.get(event.type) || []) listener(event);
    }
  };
  class CustomEvent {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  }
  vm.runInNewContext(source, {window, CustomEvent, Math, JSON, Object, Number, String, Set, Map, Date});
  return {api: window.XileWorldState, store, events, window};
}

test('stable buildings and semantic NPC interactions persist between pages', () => {
  const first = boot();
  assert.equal(first.api.schema, 1);
  assert.equal(first.api.building('ginkgo-mart').interior, 'ginkgo-mart-interior');
  first.api.ensureBuilding({id: 'south-residence-01', name: '银杏南路一号楼', type: 'residential'});
  first.api.enterBuilding('south-residence-01');
  first.api.recordNpcInteraction('NPC-148', {topic: 'work', outcome: 'helped', delta: 4, mood: 'cheerful'});
  const state = first.api.snapshot();
  assert.equal(state.buildings['south-residence-01'].lastEnteredWorldMs, 1800000000000);
  assert.equal(state.npcs['NPC-148'].trust, 4);
  assert.equal(state.npcs['NPC-148'].interactions, 1);
  assert.equal(state.events.length, 2);

  const second = boot(first.store, 1800000005000);
  assert.equal(second.api.building('south-residence-01').name, '银杏南路一号楼');
  assert.equal(second.api.npc('NPC-148').memories[0].topic, 'work');
  assert.equal(second.api.npc('NPC-148').lastInteractionWorldMs, 1800000000000);
});

test('interaction and building updates are bounded and cannot store free-form payloads', () => {
  const {api} = boot();
  api.recordNpcInteraction('NPC-147', {topic: 'unknown', outcome: 'unknown', delta: 100, mood: 'worried'});
  api.updateBuilding('ginkgo-bank', {status: 'maintenance', condition: -5});
  const state = api.snapshot();
  assert.equal(state.npcs['NPC-147'].trust, 5);
  assert.equal(state.npcs['NPC-147'].memories[0].topic, 'community');
  assert.equal(state.npcs['NPC-147'].memories[0].outcome, 'observed');
  assert.equal(state.buildings['ginkgo-bank'].status, 'maintenance');
  assert.equal(state.buildings['ginkgo-bank'].condition, 0);
  assert.equal('message' in state.events[0], false);
});

test('corrupt storage fails closed to the fictional baseline', () => {
  const store = new Map([['xile-world-state-v1', '{bad json']]);
  const {api} = boot(store);
  assert.equal(api.persistent(), true);
  assert.equal(api.building('ginkgo-mart').status, 'open');
  assert.equal(api.snapshot().events.length, 0);
});

test('NPC and building events bridge into the shared continuity state', () => {
  const {api, window} = boot();
  vm.runInNewContext(bridgeSource, {window});
  window.dispatchEvent({type: 'xile:npc-interaction', detail: {
    uid: 'NPC-148', event: 'conversation', intent: 'help'
  }});
  window.dispatchEvent({type: 'xile:building-entered', detail: {
    buildingId: 'south-residence-01'
  }});
  assert.equal(api.npc('NPC-148').trust, 1);
  assert.equal(api.npc('NPC-148').memories[0].topic, 'work');
  assert.equal(api.building('south-residence-01').lastEnteredWorldMs, 1800000000000);
});
