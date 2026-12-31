// Local HTTP service verification. No listener, deployment, bindings or external account.
import assert from 'node:assert/strict';
import {test} from 'node:test';

const baseline = process.argv.includes('--baseline');
process.env.CITY_NATIONAL = '1';
globalThis.fetch = () => assert.fail('external fetch disabled');
const {world63OwnerEntry} = await import('../development/society/world63-owner-entry.mjs');
const {create, act} = await import('../development/society/model.mjs');
const {newBlankPlayer} = await import('../development/society/player-shape.mjs');
const {sandbox, guest} = await import('../development/society/preview.mjs');
const {writeState, readState} = await import('../development/society/storage.mjs');

const firm = 5 * 12 + 4;
const origin = 'https://clinic-qa.invalid', api = '/api/world/world63/society';
const waiting = {room: 'district-5-4:1', x: 420, y: 290};
const care = {type: 'clinic', firm, request: 'g08-care-v1'};

async function hospital(t, {deposit = 100, stock = 2} = {}) {
  const {db, XILE_DB} = sandbox(':memory:');
  t.after(() => db.close());
  const patient = await guest(db, deposit);
  const clock = {worldMs: 1700000000000, rate: 50, paused: false};
  const s = create(clock.worldMs);
  assert.equal(s.firms.length, 63 * 12);
  // Legacy CID with no generation. All rows, including the authenticated
  // session, belong solely to this in-memory fixture.
  s.people[patient.id] = {...newBlankPlayer(), cid: 'synthetic-g08-legacy', health: 50, energy: 40};
  Object.assign(s.firms[firm], {cash: 0, stock});
  XILE_DB.batch([
    XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
      .bind('', 'national-initial-world.formal.v1', 'initial-national-world', 0, 1, s.now),
    ...writeState(XILE_DB, s, 1)
  ]);
  const env = {SOCIETY: 'enabled', WORLD63_OWNER_ROLLOUT: 'owner-approved-v1', XILE_DB,
    WORLD_CLOCK: {fetch: () => Response.json(clock)}};
  const headers = {Origin: origin, 'Content-Type': 'application/json', 'X-Xile-Map-Mode': 'national-63',
    Cookie: '__Host-xile_session=' + patient.token};
  let app = world63OwnerEntry({});
  async function post(body, path = api) {
    const response = await app.fetch(new Request(origin + path, {
      method: 'POST', headers, body: JSON.stringify(body)
    }), env);
    return {status: response.status, data: await response.json()};
  }
  async function presence(point) {
    assert.equal((await post(point, api + '/presence')).status, 200);
  }
  async function snapshot() {
    const {state, version} = await readState(XILE_DB);
    const p = state.people[patient.id], h = state.firms[firm];
    assert.equal(Object.hasOwn(p, 'generation'), false);
    return {
      version, health: p.health, energy: p.energy,
      deposit: db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(patient.id).deposit,
      stock: h.stock, cash: h.cash, visits: h.formalSanitation?.visits ?? 0,
      completed: h.formalSanitation?.completed ?? 0,
      claims: Number(!!h.formalSanitation?.claim),
      careCount: p.formalClinicReceipts?.length ?? 0,
      deltas: db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version')
        .all(patient.id).map(r => r.delta)
    };
  }
  await presence(waiting);
  return {post, snapshot, clock, presence, reload() { app = world63OwnerEntry({}); }};
}

const start = {version: 1, health: 50, energy: 40, deposit: 100, stock: 2, cash: 0,
  visits: 0, completed: 0, claims: 0, careCount: 0, deltas: []};
const once = {...start, version: 2, health: 85, energy: 80, deposit: 88, stock: 1,
  cash: 12, visits: 1, careCount: 1, deltas: [-12]};

if (baseline) {
  test('unpatched source only: a queue op is incorrectly billed as care', async t => {
    const {post, snapshot} = await hospital(t);
    assert.deepEqual(await snapshot(), start);
    const result=await post({...care, op:'queue'});
    assert.equal(result.status,200);
    const after=await snapshot();
    assert.deepEqual(after,once);
    t.diagnostic(JSON.stringify({synthetic:true,http:result.status,before:start,after}));
  });
} else {
  test('the model rejects ambiguous commands before looking up a firm or creating a player', () => {
    const state=create(0);
    const who='isolated-missing-player';
    for(const invalid of [
      {...care,op:undefined},{...care,op:'clean-start',requestId:'trial'},{...care,action:'submit'},
      {...care,firm:null},{...care,firm:'64'},{...care,firm:1.5},{...care,request:''},
      {type:'clinic',firm},{type:'clinic',request:'no-firm-id'},
      Object.assign(Object.create({op:'queue'}),care),
      Object.assign(Object.create({op:'clean-start'}),care)
    ]){
      assert.throws(()=>act(state,who,invalid,null,waiting,[],null,null,null,true),/医院操作不匹配/);
      assert.equal(Object.hasOwn(state.people,who),false);
    }
  });

  test('intake, referral, transport, research and ambiguous messages cannot book care', async t => {
    const {post, snapshot, reload} = await hospital(t);
    const refused = [
      ...['queue', 'refer', 'depart'].flatMap(op => [{op}, {op, requestId: 'intake-' + op}]),
      {op: 'clean-strat'}, {op: 'care'}, {op: null}, {op: ''}, {op: false}, {op: ['queue']},
      {action: 'submit', answer: 1}, {requestId: 'trial'}, {formal: false}, {op: 'clean-start', action: 'queue'},
      {op:'register'}, {op:'navigate'}, {op:'guide'}, {op:'waiting'}, {op:'cancel'}, {op:'check-in'},
      {op:'clean-finish',action:'refer'}, {op:'clean-cancel',requestId:'pilot'},
      {firm:null}, {firm:'64'}, {firm:1.5}, {firm:undefined}
    ];
    for (const [index, extra] of refused.entries()) {
      const {status, data} = await post({...care, ...extra, request: 'intake-rejected-' + index});
      assert.equal(status, 409, JSON.stringify(extra));
      assert.match(data.error, /医院操作不匹配/);
    }
    reload();
    const after=await snapshot();
    assert.deepEqual(after, start);
    t.diagnostic(JSON.stringify({synthetic:true,refused:refused.length,http:409,after}));
  });

  test('an old client can pay once amid concurrent intake and retries; sanitation remains independent', async t => {
    const {post, snapshot, clock, presence, reload} = await hospital(t);
    const [intake, a, b] = await Promise.all([
      post({...care, op: 'queue', request: 'queue-concurrent'}), post(care), post(care)
    ]);
    assert.equal(intake.status, 409);
    assert.deepEqual([a.status, b.status], [200, 200]);
    assert.deepEqual([a.data.replay, b.data.replay].sort(), [false, true]);
    assert.deepEqual(await snapshot(), once);
    reload();
    const retry = await post(care);
    assert.equal(retry.status, 200);
    assert.equal(retry.data.replay, true);
    const collision = await post({...care, op: 'refer'});
    assert.equal(collision.status, 409);
    assert.match(collision.data.error, /请求编号已被使用/);
    assert.deepEqual(await snapshot(), once);

    const clean = async (op, request) => {
      const result = await post({...care, op, request});
      assert.equal(result.status, 200, result.data.error);
    };
    await clean('clean-start', 'g08-clean-start');
    assert.equal((await snapshot()).claims, 1);
    await clean('clean-cancel', 'g08-clean-cancel');
    assert.equal((await snapshot()).claims, 0);
    await clean('clean-start', 'g08-clean-restart');
    clock.worldMs += 120000;
    await presence({...waiting, x: 380});
    await clean('clean-finish', 'g08-clean-finish');
    assert.deepEqual(await snapshot(), {...once, version: 6, energy: 75,
      completed: 1, deltas: [-12, 0, 0, 0, 0]});
  });

  test('a refused intake creates no receipt, cleaning claim, or hidden charge', async t => {
    const {post,snapshot,reload}=await hospital(t);
    for(const op of ['queue','clean-start','clean-finish','clean-cancel']){
      assert.equal((await post({...care,op})).status,409);
      assert.deepEqual(await snapshot(),start);
    }
    reload();
    const paid=await post(care);
    assert.equal(paid.status,200);
    assert.equal(paid.data.replay,false);
    assert.deepEqual(await snapshot(),once);
    const claim={...care,op:'clean-start',request:'claimed-cleaning'};
    assert.equal((await post(claim)).status,200);
    const claimed=await snapshot();
    assert.equal(claimed.claims,1);
    assert.equal((await post({...claim,request:'mixed-cancel',op:'clean-cancel',action:'queue'})).status,409);
    assert.deepEqual(await snapshot(),claimed);
    const replay=await post(claim);
    assert.equal(replay.status,200);
    assert.equal(replay.data.replay,true);
    assert.deepEqual(await snapshot(),claimed);
  });

  test('care still requires hospital presence, stock and sufficient bank funds', async t => {
    const {presence, post, snapshot} = await hospital(t, {deposit: 11});
    await presence({...waiting, room: 'district-4-4:1'});
    const outside = await post(care);
    assert.equal(outside.status, 409);
    assert.match(outside.data.error, /到达医院/);
    await presence(waiting);
    const denied = await post(care);
    assert.equal(denied.status, 409);
    assert.match(denied.data.error, /银行/);
    assert.deepEqual(await snapshot(), {...start, deposit: 11});

    const empty = await hospital(t, {stock: 0});
    const refused = await empty.post(care);
    assert.equal(refused.status, 409);
    assert.match(refused.data.error, /库存不足/);
    assert.deepEqual(await empty.snapshot(), {...start, stock: 0});
  });
}
