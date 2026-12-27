import test from 'node:test';
import assert from 'node:assert/strict';
import {admit, initializeStore, sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {safetyScope} from './world63-public-safety-authority.mjs';
import {createProtectedSafetyPilot, safetyBinding, safetyPage, safetyPilotPath}
  from './world63-public-safety-gateway.mjs';

test('owner switch, unique binding, exact page, session, origin and strict command on the shared pilot guard', async t => {
  const db = sqliteD1(':memory:');
  t.after(() => db.close());
  const env = {WORLD63_OWNER_ROLLOUT: 'owner-approved-v1', SOCIETY: 'enabled',
    WORLD63_POP_SAFETY_ID: safetyScope.pilotId, WORLD63_POP_SAFETY_EPOCH: safetyScope.epoch,
    WORLD63_POP_SAFETY_ACTIVE: safetyScope.mode, WORLD63_POP_SAFETY_UID: 'approved',
    POP_SAFETY_PILOT_DB: db, XILE_DB: {prepare() { throw Error('no production access'); }}};
  const origin = 'https://isolated.test', endpoint = origin + safetyPilotPath;
  const page = q => new URL(origin + '/open-world?' + q);
  const q = 'pop-safety-pilot=1';
  assert.equal(safetyPage(page(q), env, 'approved'), true);
  assert.equal(safetyPage(page(q), env, 'guest'), false);
  for (const extra of ['&' + q, '&pop-retail-pilot=1', '&pop-pilot=1', '&source=external']) {
    assert.equal(safetyPage(page(q + extra), env, 'approved'), false);
  }
  for (const k of Object.keys(env)) assert.equal(safetyBinding({...env, [k]: undefined}), null);
  assert.equal(safetyBinding({...env, XILE_DB: db}), null);
  assert.equal(safetyBinding({...env, POP_OTHER_DB: db}), null);
  const api = createProtectedSafetyPilot({authorize: r => r.headers.get('cookie') === 'fixture=on' ? 'approved' : null});
  const req = (body, override, path = endpoint) => new Request(path, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: {cookie: 'fixture=on', 'x-xile-map-mode': 'national-63', 'Content-Type': 'application/json',
      origin, ...override}
  });
  assert.equal((await api(req(), env)).status, 404);
  await initializeStore(db);
  assert.equal((await admit(db)).ok, true);
  assert.equal((await api(req(null, {cookie: 'fixture=ordinary'}), env)).status, 404);
  assert.equal((await api(req(null, {'x-xile-map-mode': 'legacy'}), env)).status, 403);
  assert.equal((await api(req(null, {}, endpoint + '?x=1'), env)).status, 400);
  const res = await api(req(), env);
  assert.match(res.headers.get('cache-control'), /no-store/);
  assert.equal(res.headers.get('vary'), 'Cookie');
  const s = (await res.json()).pilot;
  const command = {action: 'reporter-walk', requestId: crypto.randomUUID(), selection: s.selection};
  for (const forgery of [{actor: 'other'}, {amount: 5}, {x: 0}, {epoch: 'other'}, {city: 2}, {action: 'bootstrap'}])
    assert.equal((await api(req({...command, ...forgery}), env)).status, 400);
  assert.equal((await api(req(command, {origin: 'https://elsewhere.test'}), env)).status, 403);
  assert.equal((await api(req(command, {'content-type': 'text/plain'}), env)).status, 403);
  const run = async body => (await (await api(req(body), env)).json()).pilot;
  const walked = await run(command);
  assert.ok(walked.ok && walked.synthetic && !walked.formal && !walked.replayed);
  assert.ok((await run(command)).replayed);
  assert.equal((await run({...command, requestId: crypto.randomUUID()})).reason, 'snapshot-changed');
  assert.doesNotMatch(JSON.stringify(walked), /fixture|approved|local-|npc-pilot:|epoch/);
  db.exec('CREATE TABLE users(id text)');
  assert.equal((await api(req(), env)).status, 404);
});
