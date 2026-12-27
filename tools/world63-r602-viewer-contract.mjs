// Public browser module only. Requests are intercepted by the synthetic reader.
import assert from 'node:assert/strict';
import test from 'node:test';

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

// The caller supplies only the public overlay after the composer verifies
// the pinned renderer, the approved source and the exact resulting client.
export function registerR602ViewerTests(createFormalLocalSceneOverlay) {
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
}
