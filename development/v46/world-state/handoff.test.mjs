import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../site/world-handoff.js', import.meta.url), 'utf8');

function boot(path = '/three-walk/?transfer=street') {
  const storage = new Map();
  const sessionStorage = {
    getItem(key) { return storage.get(key) ?? null; },
    setItem(key, value) { storage.set(key, String(value)); },
    removeItem(key) { storage.delete(key); }
  };
  const window = {
    sessionStorage,
    location: {href: `https://xile.test${path}`},
    history: {replaceState() {}}
  };
  vm.runInNewContext(source, {window, sessionStorage, location: window.location,
    history: window.history, URL, Math, Date, JSON, Number});
  return {handoff: window.XileWorldHandoff, storage};
}

test('the two walkers share the south district and reject out-of-world coordinates', () => {
  const {handoff, storage} = boot();
  assert.equal(handoff.save('legacy', 'three', {x: 0, z: -60, a: 0, pitch: 0}), true);
  assert.equal(handoff.save('three', 'legacy', {x: 0, z: -60, a: 0, pitch: 0}), true);
  assert.equal(storage.size, 1);
  assert.equal(handoff.inThreeZone({x: 0, z: -60, a: 0, pitch: 0}), true);
  for(const z of [-76,-75,45,46]){
    const point={x:0,z,a:0,pitch:0};
    assert.equal(handoff.inThreeZone(point),false);
    assert.equal(handoff.save('three','legacy',point),false);
    assert.equal(handoff.save('legacy','three',point),false);
  }
  assert.equal(handoff.take('legacy').z,-60);
});

test('transfer payload is consumed once and clamps the camera pitch', () => {
  const first = boot();
  assert.equal(first.handoff.save('legacy', 'three', {x: 2, z: -12, a: 8, pitch: .769}), true);
  const second = boot();
  // A separate boot gets its own session store, so seed the payload explicitly.
  second.storage.set('xile-world-handoff-v1', first.storage.get('xile-world-handoff-v1'));
  const state = second.handoff.take('three');
  assert.equal(state.x, 2);
  assert.equal(state.z, -12);
  assert.equal(state.pitch, .76);
  assert.equal(second.handoff.take('three'), null);
});
