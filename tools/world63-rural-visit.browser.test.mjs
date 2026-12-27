import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:https';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {test} from 'node:test';
import {act, create} from '../development/society/model.mjs';
import {guest, sandbox} from '../development/society/preview.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';

const fixtures = [
  {home: 'road-203880457#101', doorPoint: [10399916, 1761388], width: 1280, height: 800, floors: 2},
  {home: 'road-597308753#101', doorPoint: [12530156, 5161228], width: 390, height: 844, floors: 2},
  {home: 'road-128954805#101', doorPoint: [5240636, 1114108], width: 1280, height: 800, floors: 1, beds: 4},
  {home: 'road-1433848788#101', doorPoint: [4986364, 12390588], width: 390, height: 844, floors: 1, beds: 1},
  {home: 'road-1433848789#101', doorPoint: [4986956, 12390588], width: 390, height: 844, floors: 1, beds: 2},
];

test('owner map walks into each rural home, restores its floor, and exits to the same door', async () => {
  assert.equal(process.env.CITY_NATIONAL, '1');
  const playwright = process.env.PLAYWRIGHT_MODULE;
  assert.ok(process.env.LOCAL_TEST_TLS_KEY && process.env.LOCAL_TEST_TLS_CERT, 'Supply loopback-only TLS test files');
  const {chromium} = await import(playwright ? pathToFileURL(playwright).href : 'playwright-core');
  const compiler = fileURLToPath(new URL('./build-city2d-worker.py', import.meta.url));
  const ownerEntry = new URL('../development/society/world63-owner-entry.mjs', import.meta.url);
  let output;
  try {
    output = execFileSync('python', [compiler, '--world63-owner-rollout'],
      {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024});
  } catch (error) {
    throw new Error(`Owner asset build failed (${error.code ?? error.status})`);
  }
  const code = output.replace("'./world63-owner-entry.mjs'", JSON.stringify(ownerEntry.href));
  const {default: app} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  const env = sandbox();
  const now = 1700000000000;
  const started = Date.now();
  Object.assign(env, {SOCIETY: 'enabled', WORLD63_OWNER_ROLLOUT: 'owner-approved-v1', WORLD63_DUAL_PHASE: 'cutover-v1',
    WORLD_CLOCK: {fetch: () => Response.json({protocol: 'world63-dual-phase-v1', paused: false,
      worldMs: now + Math.floor((Date.now() - started) * 1.5), motionMs: Date.now() - started, rate: 1.5, revision: 1})}});
  const state = create(now);
  const accounts = [];
  for (const fixture of fixtures) {
    const account = await guest(env.db);
    act(state, account.id, {type: 'stride', run: false});
    Object.assign(state.people[account.id], {cid: `local-browser-${fixture.home}`, generation: 1});
    accounts.push(account);
  }
  env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
  env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
    .bind('', 'national-initial-world.formal.v2', 'initial-national-world', 0, 2, now),
  ...writeState(env.XILE_DB, state, 2)]);

  const requests = [];
  let origin;
  const server = createServer({key: readFileSync(process.env.LOCAL_TEST_TLS_KEY),
    cert: readFileSync(process.env.LOCAL_TEST_TLS_CERT)}, async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.origin !== origin) { res.writeHead(404).end(); return; }
      const login = /^\/fixture-login\/([0-4])$/.exec(url.pathname);
      if (login && req.method === 'GET') {
        res.writeHead(200, {'Content-Type': 'text/plain', 'Cache-Control': 'no-store',
          'Set-Cookie': `__Host-xile_session=${accounts[Number(login[1])].token}; Secure; HttpOnly; SameSite=Lax; Path=/`});
        res.end('Isolated browser fixture');
        return;
      }
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const response = await app.fetch(new Request(url, {method: req.method, headers: req.headers, body}), env);
      requests.push({method: req.method, path: url.pathname, status: response.status});
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      res.writeHead(500).end(error.message);
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `https://127.0.0.1:${server.address().port}`;

  let browser;
  try {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
      headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking']});
    for (const [i, {home, doorPoint, width, height, floors, beds}] of fixtures.entries()) {
      const account = accounts[i];
      const scope = await world63VisualReturnScope(env.XILE_DB, account.id, state.people[account.id]);
      assert.match(scope, /^[a-f0-9]{64}$/);
      const context = await browser.newContext({viewport: {width, height}, isMobile: width < 500, hasTouch: width < 500,
        ignoreHTTPSErrors: true});
      await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      // Start on a surveyed pedestrian strip 50 units to the side of the door.
      // A separate marker prevents replaying this seed on a cold reload.
      const [startX, startY] = [doorPoint[0] - 50, doorPoint[1] + 18];
      const storageKey = 'xile.world63.visual-return.v1:' + scope;
      await context.addInitScript(({storageKey, startX, startY}) => {
        if (localStorage.getItem(storageKey)) return;
        localStorage.setItem(storageKey, JSON.stringify({version: 1, mode: 'national-63', scene: 'street', x: startX, y: startY}));
      }, {storageKey, startX, startY});
      const page = await context.newPage();
      const errors = [];
      let gatedEncounterMessages = 0;
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', msg => {
        const message = msg.text();
        if (!message.includes('Content Security Policy')) return;
        // The owner package already attempts this optional pilot request for
        // ordinary accounts. Keep its CSP restriction and count this signal.
        if (message.includes(origin + '/api/world/world63/society/formal-encounter')) gatedEncounterMessages++;
        else errors.push(message);
      });
      const dataset = () => page.locator('#game').evaluate(element => ({...element.dataset}));
      const waitFor = (expected, timeout = 15000) => page.waitForFunction(expected => {
        const game = document.querySelector('#game');
        return game && !game.parentElement.hasAttribute('aria-busy') &&
          Object.entries(expected).every(([key, value]) => game.dataset[key] === value);
      }, expected, {timeout});
      const walkTo = async id => {
        await page.locator(`#places [data-place="${id}"]`).click();
        await waitFor({near: id, route: 'idle'});
      };
      const use = () => page.locator('#action').click();

      assert.equal((await page.goto(origin + '/fixture-login/' + i)).status(), 200);
      assert.ok((await context.cookies(origin)).some(c => c.name === '__Host-xile_session'));
      assert.equal((await page.goto(origin + '/open-world')).status(), 200);
      await waitFor({location: 'street', x: String(startX), y: String(startY)}, 45000);
      assert.notEqual((await dataset()).near, home.slice(0, -4));
      await page.locator('#game').focus();
      await page.keyboard.down('ArrowRight');
      try { await waitFor({near: home.slice(0, -4)}); }
      finally { await page.keyboard.up('ArrowRight'); }
      const outside = await dataset();
      assert.ok(Number(outside.x) > startX);
      await use();
      await waitFor({ruralHome: home, floor: '1', ruralRooms: '6'});
      if (floors === 2 || beds === 4) await walkTo('rural-room-west-bedroom');
      else await walkTo('rural-room-bedroom');
      await walkTo('rural-fixture-tv');
      await use();
      assert.equal(await page.locator('#status').textContent(), '电视已打开');
      const targetRoom = floors === 2 ? 'rural-room-balcony' : 'rural-room-kitchen';
      if (floors === 2) {
        await walkTo('rural-stairs-up');
        await use();
        await waitFor({ruralHome: home, floor: '2', ruralRooms: '5'});
      } else {
        assert.equal(await page.locator('#places [data-place="rural-stairs-up"]').count(), 0);
        assert.equal(await page.locator('#places [data-place^="rural-fixture-bed-"]').count(), beds);
      }
      await walkTo(targetRoom);
      const inside = await dataset();
      await page.reload();
      await waitFor({ruralHome: home, floor: String(floors), near: targetRoom, x: inside.x, y: inside.y}, 45000);
      if (floors === 2) {
        await walkTo('rural-stairs-down');
        await use();
        await waitFor({ruralHome: home, floor: '1'});
      }
      await walkTo('exit');
      await use();
      await waitFor({location: 'street', x: outside.x, y: outside.y});
      assert.equal((await dataset()).ruralHome, undefined);
      await page.reload();
      await waitFor({location: 'street', x: outside.x, y: outside.y}, 45000);
      assert.deepEqual(errors, []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await context.close();
      console.log(JSON.stringify({home, width, height, walkedToDoor: true, restoredFloor: floors, streetReload: true,
        gatedEncounterMessages}));
    }
    assert.ok(requests.some(r => r.path === '/world63-assets/city2d-rural-visit.js' && r.status === 200));
    assert.ok(requests.some(r => r.path === '/world63-assets/city2d-rural-visit-layout.js' && r.status === 200));
    assert.deepEqual(requests.filter(r => r.method === 'POST' && !r.path.endsWith('/presence')), []);
    assert.equal(env.db.prepare("SELECT count(*) AS n FROM society_receipts WHERE actor<>''").get().n, 0);
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    env.db.close();
  }
});
