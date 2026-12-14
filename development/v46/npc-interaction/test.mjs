import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../site/npc-interaction.js', import.meta.url), 'utf8');
const storage = new Map();
const events = [];
const context = {
  window: { dispatchEvent: event => events.push(event) },
  localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
  Date, Number, Math, console
};
vm.createContext(context);
vm.runInContext(source, context);
const api = context.window.XileNpcInteractions;
const start = Date.UTC(2026, 11, 15, 8);

const first = api.open('NPC-148', { worldMs: start, place: 'shop' });
assert.equal(first.uid, 'NPC-148');
assert.equal(first.state.activeQuests.length, 1);

const memory = api.say('NPC-148', '你还记得我们上次聊的货架吗？', { worldMs: start + 360000, place: 'shop' });
assert.equal(memory.intent, 'memory');
assert.ok(memory.state.familiarity > 0);

const quest = first.state.activeQuests[0];
const completed = api.complete('NPC-148', quest.id, 'done', { worldMs: start + 720000 });
assert.equal(completed.ok, true);
assert.equal(completed.quest.status, 'completed');
assert.equal(api.get('NPC-148', start + 720000).activeQuests.length, 0);
assert.equal(events.length, 3);
assert.deepEqual(events.map(event => event.detail.type), ['begin', 'conversation', 'quest']);

console.log('npc interaction tests passed');
