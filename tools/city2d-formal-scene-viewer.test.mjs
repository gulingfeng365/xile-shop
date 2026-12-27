// Public browser module only. Requests are intercepted by the synthetic reader.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFormalLocalSceneOverlay } from '../site/city2d-formal-local-scene-overlay.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
const scene = { epochId: 'fixture', epochAt: 0, worldVersion: 5, sceneRevision: 1, topologyRevision: 1 };
const viewer = {
  active: true, actorScope: 'viewer', readScope: 'viewer', cid: 'player', generation: 1,
  worldVersion: 5, worldMs: 86400000 - 28800000 + 600500, topology: 1, x: 0, y: 0
};
const post = { ...viewer, worldVersion: undefined, readScope: undefined };
function packet() {
  return {
    ok: true, available: true, source: 'formal-npc-visual-viewport-v1',
    formalPresence: false, writes: 0, actualAttendanceAdded: 0, addedPopulation: 0,
    viewerScope: 'viewer', viewerCid: 'player', viewerGeneration: 1,
    viewport: { x: 0, y: 0 }, scope: { ...scene, worldMs: viewer.worldMs },
    modelPlans: [{
      ...scene, source: 'admitted-npc-model-scene-v1', ordinal: 1, registeredCid: 'npc-sample',
      registeredGeneration: 1, admissionRange: 'first-batch', calendarDay: 1,
      departureLocalMs: 600000, returnLocalMs: 900000, travelMs: 1000, publicWaitMs: 120000,
      routeUnits: 20, pace: 20, pathPoints: [[0, 0], [20, 0]],
      originAnchor: { type: '街区公共步行点' }, destination: { type: 'public', name: '公共入口' },
      formalPresence: false, formalResidence: false, formalAssignment: false, formalPurchase: false
    }]
  };
}
function fixture(t, reply = () => Response.json(packet())) {
  const requests = [];
  let now = 0;
  const overlay = createFormalLocalSceneOverlay({
    now: () => now,
    fetcher: async (url, options) => {
      requests.push({ url, options });
      return reply(requests.length);
    }
  });
  t.after(() => {
    overlay.clear();
    for (const { url, options } of requests) {
      assert.equal(url, '/api/world/world63/society?feed=formal-local-scene');
      assert.equal(options.method, 'GET');
      assert.equal(options.credentials, 'same-origin');
      assert.equal(options.cache, 'no-store');
    }
  });
  const read = async c => {
    assert.deepEqual(overlay.update(c), []);
    await tick();
    const actors = overlay.update(c);
    assert.equal(actors.length, 1);
    assert.equal(actors[0].registeredCid, 'npc-sample');
  };
  return { ...overlay, read, requests, at: t => { now = t; } };
}

test('POST can retain an authenticated view but cannot establish or recover a cleared one', async t => {
  const h = fixture(t);
  assert.deepEqual(h.update(post), []);
  await h.read(viewer);
  assert.equal(h.update(post).length, 1);
  assert.equal(h.requests.length, 1);
  h.clear();
  assert.deepEqual(h.update(post), []);
  await tick();
  assert.equal(h.requests.length, 1);
  assert.equal(h.status().active, false);
});

for (const [name, fields] of [
  ['older version', { worldVersion: 4 }], ['wrong scope', { readScope: 'other' }],
  ['missing scope', { readScope: undefined }], ['missing version', { worldVersion: undefined }],
  ['zero version', { worldVersion: 0 }], ['inactive view', { active: false }]
]) {
  test('discard the scene immediately on ' + name + ' and require a matching read', async t => {
    const h = fixture(t);
    await h.read(viewer);
    const invalid = { ...viewer, ...fields };
    for (const context of [invalid, invalid, post]) {
      assert.equal(h.update(context).length, 0);
      assert.equal(h.status().ready, false);
      assert.equal(h.status().active, false);
    }
    await tick();
    assert.equal(h.requests.length, 1);
    await h.read(viewer);
    assert.equal(h.requests.length, 2);
  });
}

for (const stage of ['fetch', 'json']) {
  test('a stalled ' + stage + ' cannot outlive the deadline or replace a newer response', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const slow = Promise.withResolvers();
    const h = fixture(t, n => n > 1 ? Response.json(packet()) :
      stage === 'fetch' ? slow.promise : { ok: true, json: () => slow.promise });
    h.update(viewer);
    await tick();
    assert.equal(h.status().pending, true);
    h.at(7000);
    t.mock.timers.tick(7000);
    await tick();
    assert.equal(h.requests[0].options.signal.aborted, true);
    assert.equal(h.status().pending, false);
    h.at(8000);
    await h.read(viewer);
    const bad = { ...packet(), viewerScope: 'another' };
    slow.resolve(stage === 'fetch' ? Response.json(bad) : bad);
    await tick();
    assert.equal(h.update(viewer).length, 1);
    assert.equal(h.requests.length, 2);
  });
}

test('a role change aborts an outstanding read and discards a late result', async t => {
  const slow = Promise.withResolvers();
  const h = fixture(t, n => n === 1 ? slow.promise : Response.json(packet()));
  h.update(viewer);
  await tick();
  for (const context of [{ ...post, cid: 'another' }, { ...post, generation: 2 }, post]) {
    assert.deepEqual(h.update(context), []);
    assert.equal(h.status().active, false);
  }
  assert.equal(h.requests[0].options.signal.aborted, true);
  await h.read(viewer);
  slow.resolve(Response.json({ ...packet(), modelPlans: [] }));
  await tick();
  assert.equal(h.update(viewer).length, 1);
  assert.equal(h.requests.length, 2);
});

test('a hidden view cannot establish a new viewer and a POST cannot renew an expired scene', async t => {
  const h = fixture(t, n => n === 1 ? Response.json(packet()) : new Response(null, { status: 503 }));
  h.update({ ...viewer, active: false });
  h.update(post);
  await tick();
  assert.equal(h.requests.length, 0);
  await h.read(viewer);
  h.at(8000);
  assert.equal(h.update(post).length, 1);
  await tick();
  assert.equal(h.update(post).length, 1);
  h.at(12000);
  assert.equal(h.update(post).length, 0);
  assert.equal(h.status().ready, false);
  assert.equal(h.requests.length, 2);
});

test('one incomplete street plan cannot hide a neighboring verified walk', async t => {
  const reply = packet();
  const plan = reply.modelPlans[0];
  reply.modelPlans.unshift(
    null,
    { ...plan, destination: null },
    { ...plan, destination: { type: 'public' } },
    { ...plan, committedRoutine: { source: 'formal-committed-routine-visual-v1',
      simulationOnly: true, actualLocation: false, rightsAuthority: false,
      asOfWorldMs: viewer.worldMs, label: '例行走访', tickHash: 'a'.repeat(64) } }
  );
  const h = fixture(t, () => Response.json(reply));
  await h.read(viewer);
  const [walk] = h.update(post);
  assert.equal(walk.origin, '街区公共步行点');
  assert.equal(walk.destination, '公共入口');
  assert.equal(walk.formalPresence, false);
  assert.equal(walk.interactable, false);
  assert.equal(walk.solid, false);
  assert.equal(h.status().plans, 1);
  assert.equal(h.requests.length, 1);
});

test('missing destination alone cannot interrupt the map frame', async t => {
  const reply = packet();
  reply.modelPlans.unshift({ ...reply.modelPlans[0], destination: null, ordinal: 2, registeredCid: 'incomplete' });
  const h = fixture(t, () => Response.json(reply));
  await h.read(viewer);
  assert.equal(h.status().plans, 1);
});

test('a malformed refresh is unavailable, distinct from a verified empty street', async t => {
  const h = fixture(t, n => Response.json(n === 1 ? packet() : { ...packet(), modelPlans: n === 2 ? [null] : [] }));
  await h.read(viewer);
  h.at(8000);
  h.update(viewer);
  await tick();
  assert.deepEqual(h.update(viewer), []);
  assert.equal(h.status().ready, false);
  assert.equal(h.status().diagnostic, 'plan-shape-mismatch');
  h.at(16000);
  h.update(viewer);
  await tick();
  assert.deepEqual(h.update(viewer), []);
  assert.equal(h.status().ready, true);
  assert.equal(h.status().plans, 0);
});

test('scope, layer and raw plan limits are checked before discarding incomplete rows', async t => {
  for (const [patch, diagnostic] of [
    [{ viewerScope: 'other' }, 'viewer-scope-mismatch'],
    [{ scope: { ...scene, worldVersion: viewer.worldVersion - 1 } }, 'scene-scope-mismatch'],
    [{ writes: 1 }, 'invalid-read-reply'],
    [{ source: 'other' }, 'invalid-read-reply'],
    [{ sceneLayer: 'committed' }, 'layer-shape-mismatch'],
    [{ modelPlans: [packet().modelPlans[0], ...Array(12).fill(null)] }, 'plan-shape-mismatch'],
    [{ sceneDensityMode: 'verified-activity-balanced-v1',
      modelPlans: [packet().modelPlans[0], ...Array(12).fill(null)] }, 'plan-shape-mismatch'],
  ]) {
    const h = fixture(t, () => Response.json({ ...packet(), modelPlans: [null, packet().modelPlans[0]], ...patch }));
    h.update(viewer);
    await tick();
    assert.deepEqual(h.update(viewer), []);
    assert.equal(h.status().ready, false);
    assert.equal(h.status().diagnostic, diagnostic);
  }
});

test('extra layer validates every source before dropping any malformed destinations', async t => {
  const base = { ...packet(), sceneLayer: 'base', committedLayerAvailable: true };
  const extra = {
    ...packet().modelPlans[0], registeredCid: 'extra', ordinal: 2, phase: '街区步行',
    committedRoutine: { source: 'formal-committed-routine-visual-v1', simulationOnly: true,
      actualLocation: false, rightsAuthority: false, asOfWorldMs: viewer.worldMs,
      label: '例行走访', tickHash: 'b'.repeat(64) }
  };
  for (const trusted of [true, false]) {
    const missing = { ...extra, ordinal: 3, registeredCid: 'invalid', destination: null };
    if (!trusted) delete missing.committedRoutine;
    const layer = { ...packet(), sceneLayer: 'committed', sceneDensityMode: 'verified-activity-balanced-v1',
      modelPlans: [missing, extra] };
    const reads = [];
    const h = createFormalLocalSceneOverlay({ now: () => 0, fetcher: async (url, opts) => {
      reads.push([url, opts.method]);
      return Response.json(url.endsWith('&layer=committed-v1') ? layer : base);
    } });
    t.after(h.clear);
    h.update(viewer);
    await tick();
    assert.deepEqual(h.update(viewer).map(x => x.registeredCid), ['npc-sample']);
    await tick();
    assert.deepEqual(h.update(viewer).map(x => x.registeredCid), trusted ? ['extra', 'npc-sample'] : ['npc-sample']);
    assert.equal(h.status().committedDiagnostic, trusted ? 'ready' : 'layer-shape-mismatch');
    assert.deepEqual(reads, [
      ['/api/world/world63/society?feed=formal-local-scene', 'GET'],
      ['/api/world/world63/society?feed=formal-local-scene&layer=committed-v1', 'GET']
    ]);
  }
});
