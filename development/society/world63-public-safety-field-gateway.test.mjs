import test from 'node:test';
import assert from 'node:assert/strict';
import {sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {admitField, initializeField} from '../../tools/xl32-g07-field-store.mjs';
import {fieldJobs, fieldScope} from './world63-public-safety-field-authority.mjs';
import {fieldBinding, fieldPage, fieldPath, createProtectedField} from './world63-public-safety-field-gateway.mjs';
import {mountFieldPanel} from './world63-public-safety-field-panel.mjs';

test('field host requires a distinct, approved, role-bound store, exact session and explicit opt-in', async t => {
  const db = sqliteD1(':memory:'), auth = sqliteD1(':memory:');
  t.after(() => { db.close(); auth.close(); });
  auth.exec("CREATE TABLE users(id TEXT); INSERT INTO users VALUES('test-resident')");
  await assert.rejects(initializeField(auth), /empty disposable/);
  assert.equal(await auth.prepare("SELECT 1 FROM sqlite_master WHERE name GLOB 'pop_pilot*'").first(), null);
  await initializeField(db);
  await assert.rejects(initializeField(db), /empty disposable/);
  assert.ok((await admitField(db, 'traffic')).ok);
  const uid = crypto.randomUUID(), session = crypto.randomUUID();
  const env = {WORLD63_OWNER_ROLLOUT: 'owner-approved-v1', SOCIETY: 'enabled',
    WORLD63_POP_SAFETY_FIELD_ACTIVE: fieldScope.mode, WORLD63_POP_SAFETY_FIELD_ID: fieldScope.pilotId,
    WORLD63_POP_SAFETY_FIELD_EPOCH: fieldScope.epoch, WORLD63_POP_SAFETY_FIELD_ROLE: fieldJobs[0].roleKey,
    WORLD63_POP_SAFETY_FIELD_UID: uid, XILE_DB: auth, POP_SAFETY_FIELD_DB: db};
  for (const key of Object.keys(env)) assert.equal(fieldBinding({...env, [key]: undefined}), null, key);
  for (const alias of ['XILE_DB', 'POP_SAFETY_PILOT_DB', 'POP_SAFETY_SHIFTS_DB', 'POP_PILOT_DB'])
    assert.equal(fieldBinding({...env, [alias]: db}), null, alias);
  assert.equal(fieldBinding({...env, WORLD63_POP_SAFETY_FIELD_ROLE: 'base:0'}),null);
  assert.equal(mountFieldPanel(null), null);
  const origin = 'https://trial.invalid', path = origin + '/open-world?pop-safety-field=1';
  assert.ok(fieldPage(new URL(path),env,uid));
  for (const suffix of ['&pop-safety-pilot=1', '&pop-safety-field=1', '&uid=other'])
    assert.equal(fieldPage(new URL(path + suffix),env,uid), false);
  assert.equal(fieldPage(new URL(path),env,undefined), false);
  const gate = createProtectedField({authorize: r => r.headers.get('cookie') === 'trial=' + session ? uid : null});
  const req = (body, headers = {}, route = fieldPath) => new Request(origin + route, {
    method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
    headers: {origin, cookie: 'trial=' + session,'X-Xile-Map-Mode': 'national-63','Content-Type': 'application/json', ...headers}});
  assert.equal((await createProtectedField()(req(),env)).status,404);
  assert.equal((await gate(req(null,{cookie: ''}),env)).status,404);
  assert.equal((await gate(req(null,{'X-Xile-Map-Mode': 'legacy'}),env)).status,403);
  assert.equal((await gate(req(null,{},fieldPath+'?uid=1'),env)).status,400);
  assert.equal((await gate(req(null,{},'/api/world/world63/pop-safety-pilot'),env)).status,404);
  const action = {action:'seek-work', requestId: crypto.randomUUID(), selection:'field-traffic-1-0'};
  for (const patch of [{stock:1},{position:[420,250]},{roleKey:fieldJobs[0].roleKey},{action:'sign-and-pay'},
      {actor:uid},{worldMs:0},{city:2},{action:'dispatch-call'}])
    assert.equal((await gate(req({...action,...patch}),env)).status,400);
  assert.equal((await gate(req(action,{origin:'https://other.invalid'}),env)).status,403);
  assert.equal((await gate(req({...action, extra: 'a'.repeat(2048)}),env)).status,413);
  const mismatch = await gate(req(),{...env,WORLD63_POP_SAFETY_FIELD_ROLE:fieldJobs[2].roleKey});
  assert.equal((await mismatch.json()).pilot.ok,false);
  const start = await gate(req(),env);
  assert.equal(start.status,200);
  assert.equal(start.headers.get('cache-control'),'private, no-store');
  const {pilot} = await start.json();
  assert.deepEqual(pilot.capabilities,['seek-work']);
  assert.equal(pilot.hired,false);
  const hired = (await (await gate(req({...action,selection:pilot.selection}),env)).json()).pilot;
  assert.ok(hired.ok && hired.hired && !hired.checkedInAt && !hired.wagesPaid);
  assert.equal((await auth.prepare('SELECT id FROM users').first()).id,'test-resident');
});
