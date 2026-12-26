// Disposable local Workerd + native D1 + mobile Chromium. Optional pinned
// host exercises the actual session reader, page flag, CSP and asset router.
// Only the life dialog is mounted in an isolated DOM. No live page/account.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {safetyScope} from '../development/society/world63-public-safety-authority.mjs';
import {safetyPilotPath} from '../development/society/world63-public-safety-gateway.mjs';
import {buildSafety, moduleName, panelName, safetyHostPatch, districtHostPatch, sha} from './xl32-g07-build.mjs';
import {safetyHostHook} from './xl32-g07-host-hook.mjs';
import {admit, initializeStore} from './xl32-g07-store.mjs';

const {Miniflare} = await import(process.env.MINIFLARE_PACKAGE ?? 'miniflare');
const [base, mainHash, societyHash, runtimeHash] = process.argv.slice(2);
const district = process.env.SAFETY_DISTRICT === '1';
if (runtimeHash && !district) throw Error('district upgrade expected');
const {code, panel, manifest} = await buildSafety({district});
const owner = crypto.randomUUID(), guest = crypto.randomUUID();
const session = crypto.randomUUID(), other = crypto.randomUUID();
const text = value => ({type: 'text', value}), esm = contents => ({type: 'esm', contents});
const d1 = () => ({type: 'd1', id: crypto.randomUUID(), dev: {remote: false}});
const bindings = {WORLD63_OWNER_ROLLOUT: text('owner-approved-v1'), SOCIETY: text('enabled'),
  WORLD63_POP_SAFETY_ACTIVE: text(safetyScope.mode), WORLD63_POP_SAFETY_ID: text(safetyScope.pilotId),
  WORLD63_POP_SAFETY_EPOCH: text(safetyScope.epoch), WORLD63_POP_SAFETY_UID: text(owner),
  XILE_DB: d1(), POP_SAFETY_PILOT_DB: d1()};
const modules = {[moduleName]: esm(code)};
let patched;
if (base) {
  const prior = readFileSync(join(base, 'worker.mjs'), 'utf8');
  patched = runtimeHash ? districtHostPatch(prior,mainHash,societyHash,panel,
    readFileSync(join(base,moduleName),'utf8'),runtimeHash) : safetyHostPatch(prior,mainHash,societyHash,panel);
  modules['worker.mjs'] = esm(patched.body);
  for (const k of readdirSync(base).filter(k => /^pop-[-a-z]+-runtime\.mjs$/.test(k))) {
    if (runtimeHash && k === moduleName) continue;
    assert.ok(!(k in modules));
    modules[k] = esm(readFileSync(join(base, k), 'utf8'));
  }
}
const harness = `
const world63OwnerPlay = document.body.hasAttribute('data-world63-owner-play');
const popPilotQuery = new URLSearchParams(location.search), dialog = document.querySelector('#society');
dialog.showModal();
let sessionRejected = false;
${runtimeHash ? safetyHostHook.replace('world63-safety-v1','world63-safety-v1-district-v1') : safetyHostHook}
window.renderSafety = () => {
  const host = document.createElement('article');
  document.querySelector('#root').replaceChildren(host);
  appendOccupationSafetyPilot(host);
};
renderSafety();
`;
const host = base ? `
import app from './worker.mjs';
const runtime = (r,e) => app.fetch(r,{...e, WORLD_CLOCK:{
  fetch:()=>Response.json({worldMs:1798155000000,rate:50,paused:false})
}});
` : `
import {createProtectedSafetyPilot, safetyPage} from './${moduleName}';
const uid = r => r.headers.get('cookie') === '__Host-xile_session=${session}' ? '${owner}' : '${guest}';
const api = createProtectedSafetyPilot({authorize:uid});
const runtime = (r,e) => {
 const url = new URL(r.url);
 if(url.pathname === '/world63-assets/${panelName}') return js(${JSON.stringify(panel)});
 if(url.pathname === '/open-world') return new Response('<body data-world63-owner-play' +
   (safetyPage(url,e,uid(r)) ? ' data-world63-pop-safety-pilot="1"' : '') + '>',
   {headers:{'Content-Type':'text/html;charset=utf-8'}});
 return api(r,e);
};
`;
modules['fixture.mjs'] = esm(host + `
const js = s => new Response(s,{headers:{'Content-Type':'text/javascript;charset=utf-8'}});
export default {async fetch(r,e) {
  const url = new URL(r.url);
  if(url.pathname==='/world63-assets/life-dialog-fixture.js') return js(${JSON.stringify(harness)});
  // All identities and random sessions exist in this disposable process only.
  const req = new Request(r);
  const token = r.headers.get('cookie')?.split(/;\\s*/).find(k=>k.startsWith('trial='))?.slice(6);
  if(token) req.headers.set('Cookie','__Host-xile_session='+token);
  const result = await runtime(req,e);
  if(url.pathname !== '/open-world' || !result.ok) return result;
  const source = await result.text();
  const css = source.match(/<link rel="stylesheet" href="\\/world63-assets\\/city2d\\.css[^"]*">/)?.[0] || '';
  const body = source.match(/<body [^>]+>/)?.[0];
  if(!body) throw Error('missing host marker');
  const html = '<!doctype html><html lang="zh"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    css+body+'<dialog id="society" aria-label="城市生活"><section id="root"></section></dialog><script type="module" src="/world63-assets/life-dialog-fixture.js"></script></body></html>';
  return new Response(html,{headers:result.headers});
}};
`);
const mf = new Miniflare({host: '127.0.0.1', port: 0, telemetry: {enabled: false}, workers: [{config: {
  name: 'isolated-safety-test', compatibilityDate: '2025-04-01',
  manifest: {mainModule: 'fixture.mjs', modules}, env: bindings
}}]});
let browser;
try {
  const db = await mf.getD1Database('POP_SAFETY_PILOT_DB'), sessionDb = await mf.getD1Database('XILE_DB');
  const origin = new URL(await mf.ready).origin;
  await sessionDb.batch([
    sessionDb.prepare('CREATE TABLE users(id TEXT PRIMARY KEY)'),
    sessionDb.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)'),
    sessionDb.prepare('INSERT INTO users VALUES(?),(?)').bind(owner, guest),
    sessionDb.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01'),(?,?,'2099-01-01')")
      .bind(sha(session), owner, sha(other), guest)
  ]);
  await initializeStore(db);
  const joint = process.env.SAFETY_CASE === 'joint';
  const boot = await admit(db, joint ? {roleKey: 'extra:firefighter', fireKits: 1, rescueKits: 1} : undefined);
  assert.equal(boot.ok, true, boot.reason);
  const headers = token => ({cookie: 'trial=' + token, 'X-Xile-Map-Mode': 'national-63'});
  const get = (path, token = session) => mf.dispatchFetch(origin + path, {headers: headers(token)});
  assert.equal((await get(safetyPilotPath, other)).status, 404);
  const start = await get(safetyPilotPath);
  assert.equal(start.status, 200);
  assert.ok((await start.json()).pilot?.ok);
  const asset = await get('/world63-assets/' + panelName);
  assert.equal(sha(await asset.text()), manifest.panel.sha256);
  if (base) {
    const society = await get('/world63-assets/city2d-society.js');
    assert.equal(sha(await society.text()), patched.report.changed['/city2d-society.js']);
  }
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless: true});
  const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const http = {GET: 0, POST: 0}, errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url() === origin + safetyPilotPath) http[r.method()]++; });
  const path = origin + '/open-world?pop-safety-pilot=1';
  const user = value => context.addCookies([{name: 'trial', value, url: origin}]);
  await user(other);
  for (const suffix of ['', '&pop-retail-pilot=1', '&pop-safety-pilot=1']) {
    if (suffix) await user(session);
    const res = await page.goto(path + suffix);
    assert.equal(res.status(), 200);
    if (base) assert.ok(!res.headers()['content-security-policy'].includes(safetyPilotPath));
    assert.equal(await page.locator('[aria-label="云埠市公共安全试点"]').count(), 0);
    assert.equal(http.GET, 0);
  }
  const isPilot = r => r.url() === origin + safetyPilotPath;
  const fetchState = async done => {
    const response = await done;
    assert.equal(response.status(), 200);
    const pilot = (await response.json()).pilot;
    assert.ok(pilot.ok && !pilot.formal && pilot.synthetic, pilot.reason);
    await page.locator('[data-safety-stage="' + pilot.stage + '"][aria-busy=false]').waitFor();
    return pilot;
  };
  const after = page.waitForResponse(isPilot);
  const res = await page.goto(path);
  if (base) assert.ok(res.headers()['content-security-policy'].includes(safetyPilotPath));
  let s = await fetchState(after);
  assert.equal(http.GET, 1);
  assert.ok(!s.hired && !s.call);
  const count = {};
  if (district) {
    assert.equal(s.coverage.name,'望江区');
    assert.ok(s.coverage.units.every(u=>!u.signed && !u.registered && !u.dispatchEligible));
    assert.ok(await page.locator('[data-safety-coverage="望江区"]').isVisible());
  }
  async function refresh() {
    const done = page.waitForResponse(isPilot);
    await page.reload();
    assert.deepEqual(await fetchState(done), s);
  }
  async function tap(op) {
    assert.ok(s.capabilities.includes(op), op);
    if (district && ['dispatch-call','crew-dispatch'].includes(op)) {
      const target = op === 'dispatch-call' ? 'police' : 'fire';
      assert.ok(s.coverage.jurisdictionVerified);
      assert.deepEqual(s.coverage.units.filter(u=>u.dispatchEligible).map(u=>u.kind),[target]);
      assert.ok(s.coverage.units.some(u=>u.kind===target && u.signed===1 && u.onSite===1));
      assert.match(await page.locator('[data-safety-coverage]').innerText(),/已具备出勤条件/);
    }
    const done = page.waitForResponse(isPilot);
    const b = page.locator('[data-safety-action="' + op + '"]');
    assert.ok((await b.boundingBox()).height >= 44);
    await b.tap();
    if (op === 'dispatch-call') await page.evaluate(() => { renderSafety(); renderSafety(); });
    s = await fetchState(done);
    count[op] = (count[op] ?? 0) + 1;
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await tap('reporter-walk');
  const cases = joint ? ['call-fire', 'call-flood'] : ['call-help'];
  for (const [index, action] of cases.entries()) {
    await tap(action);
    assert.equal(s.shortStaffed, index === 0);
    while (!s.returnedAt && http.POST < 160) {
      const op = s.capabilities[0];
      await tap(op);
      if ((op === 'walk-field' || op === 'crew-walk-field') && count[op] === 2) await refresh();
    }
    assert.ok(s.returnedAt > s.call.resolvedAt && s.call.resolvedAt > s.call.arrivedAt);
    assert.equal(s.serviceCount, index + 1);
    assert.equal(s.wagesPaid, 0);
    if (joint) {
      assert.equal(s.response.serviceCount, index + 1);
      assert.ok(s.response.incident.returnedAt > s.response.incident.completedAt);
      assert.ok(!s.response.service.payable && !s.response.service.careProvided);
      assert.equal(s.response.stock[index ? 'flood' : 'fire'], 0);
    }
    await refresh();
    if (district) assert.ok(s.coverage.units.every(u=>u.signed===1 && u.onSite===1 && !u.dispatchEligible));
  }
  assert.equal(count['dispatch-call'], cases.length);
  assert.equal(count['resolve-call'], cases.length);
  assert.equal(http.GET, joint ? 5 : 3);
  assert.equal(http.POST, Object.values(count).reduce((a,b) => a + b));
  assert.deepEqual(errors, []);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM pop_pilot_duty_receipt WHERE kind='service'").first()).n, joint ? 4 : 1);
  assert.equal((await sessionDb.prepare('SELECT count(*) AS n FROM users').first()).n, 2);
  if (process.env.SAFETY_SCREENSHOT) await page.screenshot({path: process.env.SAFETY_SCREENSHOT});
  console.log(JSON.stringify({runtime: manifest.runtime, district: s.coverage, prior: patched?.report.prior, host: patched?.report.worker,
    nativeD1: true, browser: browser.version(), viewport: page.viewportSize(), http, commands: count,
    physicalMetres: s.officer.walkedMetres, services: s.serviceCount, responseServices: s.response?.serviceCount, wagesPaid: s.wagesPaid, formal: false}));
} finally {
  try { await browser?.close(); } finally { await mf.dispose(); }
}
