// Local only. A new Workerd and native D1 per synthetic post. No external
// account, production binding, world-write call or shared Worker patch.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {buildFieldRuntime} from './xl32-g07-field-runtime.mjs';
import {admitField, initializeField} from './xl32-g07-field-store.mjs';
import {fieldScope, fieldJobs} from '../development/society/world63-public-safety-field-authority.mjs';
import {fieldPath} from '../development/society/world63-public-safety-field-gateway.mjs';

const {Miniflare} = await import(process.env.MINIFLARE_PACKAGE ?? 'miniflare');
const {code, panel, manifest} = await buildFieldRuntime({g09: process.env.XILE_G07_WORKPLACES === '1'});
const esa = contents => ({type: 'esm', contents}), text = value => ({type: 'text', value});
const d1 = () => ({type: 'd1', id: crypto.randomUUID(), dev: {remote: false}});
const script = `import {mountFieldPanel} from './field-panel.js';
if (document.body.dataset.authorized === '1') mountFieldPanel(document.querySelector('main'), {admitted:true});`;
const fixture = `import {protectedOwner,fieldPage} from './field-runtime.mjs';
async function authorize(request,env) {
  const token = request.headers.get('cookie')?.match(/(?:^|; )trial=([a-z0-9-]+)/)?.[1];
  if (!token) return null;
  return (await env.XILE_DB.prepare('SELECT uid FROM trial_sessions WHERE id=?').bind(token).first())?.uid;
}
const api = protectedOwner({authorize});
const js = body => new Response(body,{headers:{'Content-Type':'text/javascript;charset=utf-8'}});
export default {async fetch(r,env){
  const u = new URL(r.url);
  if (u.pathname === '/field-panel.js') return js(${JSON.stringify(panel)});
  if (u.pathname === '/fixture.js') return js(${JSON.stringify(script)});
  if (u.pathname !== '/open-world') return api(r,env);
  const ok = fieldPage(u,env,await authorize(r,env));
  const html = '<!doctype html><html lang="zh"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<style>body{background:#f1f3ef;color:#173435;margin:16px;font:15px/1.5 system-ui}main{background:white;border:1px solid #ccd8d6;'+
    'border-radius:16px;padding:18px}h3{font-size:20px;margin:5px 0}small{color:#516367}p{margin:6px 0}article>p{padding:8px 10px;'+
    'background:#e4f4ef;margin:10px 0;border-radius:6px}article>div:nth-of-type(2){border-top:1px solid #d6e0dc;padding:10px 0}'+
    'button{width:100%;font:inherit;color:white;background:#125a51;border:0;padding:8px 10px;border-radius:8px;margin:3px 0}'+
    'article>button{background:#e6efea;color:#11463f}button:disabled{opacity:.5}</style>'+
    '<body data-authorized="'+(ok?1:0)+'"><main></main><script type=module src="/fixture.js"></script></body></html>';
  return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store'}});
}};`;
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless:true});
console.log(JSON.stringify({manifest, chromium: browser.version()}));
async function exercise(job) {
  const owner = crypto.randomUUID(), session = crypto.randomUUID(), other = crypto.randomUUID();
  const env = {WORLD63_OWNER_ROLLOUT: text('owner-approved-v1'), SOCIETY: text('enabled'),
    WORLD63_POP_SAFETY_FIELD_ACTIVE: text(fieldScope.mode), WORLD63_POP_SAFETY_FIELD_ID: text(fieldScope.pilotId),
    WORLD63_POP_SAFETY_FIELD_EPOCH: text(fieldScope.epoch), WORLD63_POP_SAFETY_FIELD_UID: text(owner),
    WORLD63_POP_SAFETY_FIELD_ROLE: text(job.roleKey), XILE_DB: d1(), POP_SAFETY_FIELD_DB: d1(),
    POP_SAFETY_PILOT_DB: d1()};
  const mf = new Miniflare({host: '127.0.0.1', port: 0, telemetry: {enabled:false}, workers:[{config:{
    name: 'isolated-safety-field', compatibilityDate:'2025-04-01', env, manifest:{mainModule:'fixture.mjs',
      modules:{'fixture.mjs':esa(fixture), 'field-runtime.mjs':esa(code)}}}}]});
  const context = await browser.newContext({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
  try {
    const url = new URL(await mf.ready).origin, endpoint = url + fieldPath;
    const [db, auth, previous] = await Promise.all(['POP_SAFETY_FIELD_DB','XILE_DB','POP_SAFETY_PILOT_DB']
      .map(k => mf.getD1Database(k)));
    await auth.batch([auth.prepare('CREATE TABLE trial_sessions(id TEXT PRIMARY KEY,uid TEXT)'),
      auth.prepare('INSERT INTO trial_sessions VALUES(?,?),(?,?)').bind(session, owner, other, crypto.randomUUID())]);
    await previous.batch([previous.prepare('CREATE TABLE canary(n INTEGER)'),previous.prepare('INSERT INTO canary VALUES(7)')]);
    const sessions = () => auth.prepare('SELECT * FROM trial_sessions ORDER BY id').all().then(r => r.results);
    const before = await sessions();
    await initializeField(db);
    const admitted = await admitField(db, job.kind);
    assert.ok(admitted.ok && !admitted.formal && !admitted.placements, admitted.reason);
    const headers = {cookie:'trial=' + session, 'X-Xile-Map-Mode':'national-63', 'Content-Type':'application/json',origin:url};
    const post = (body, h = {}) => mf.dispatchFetch(endpoint,{method:'POST',headers:{...headers, ...h},body:JSON.stringify(body)});
    const forged = {action:'seek-work',selection:'field',requestId:crypto.randomUUID()};
    assert.equal((await post(forged,{cookie:'trial=' + other})).status,404);
    assert.equal((await post(forged,{origin:'https://invalid.invalid'})).status,403);
    assert.equal((await post({...forged, roleKey:job.roleKey})).status,400);
    assert.equal((await post({...forged, stock:2})).status,400);
    assert.equal((await post({...forged, action:'bootstrap'})).status,400);
    const page = await context.newPage();
    const http = {GET:0, POST:0}, errors = [];
    page.setDefaultTimeout(20000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', r => { if (r.url() === endpoint) http[r.method()]++; });
    const path = url + '/open-world?pop-safety-field=1';
    await page.goto(path);
    assert.equal(await page.locator('article').count(),0);
    await context.addCookies([{name:'trial',value:session,url}]);
    await page.goto(path + '&pop-safety-pilot=1');
    assert.equal(await page.locator('article').count(),0);
    assert.equal(http.GET,0);
    async function observe(fn) {
      const wait = page.waitForResponse(r => r.url() === endpoint);
      await fn();
      const r = await wait;
      assert.equal(r.status(),200);
      assert.match(r.headers()['cache-control'], /no-store/);
      const data = await r.text();
      assert.ok(!data.includes(owner) && !data.includes(session) && !/npc-pilot:|assignmentId|local-106/.test(data));
      const s = JSON.parse(data).pilot;
      assert.ok(s.ok && s.synthetic && !s.formal && !s.wagesPaid, job.kind + ' ' + s.reason);
      await page.locator('[data-field-snapshot="' + s.selection + '"][aria-busy=false]').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      return s;
    }
    let s = await observe(() => page.goto(path));
    const seen = new Set();
    while (s.capabilities.length) {
      const op = s.capabilities[0], button = page.locator('[data-field-action="' + op + '"]');
      assert.ok((await button.boundingBox()).height >= 44);
      s = await observe(() => button.tap());
      if (!seen.has(op) && ['advance-commute','direct-traffic','leave-item','complete-session','sign-return'].includes(op)) {
        assert.deepEqual(await observe(() => page.reload()),s);
        if (process.env.FIELD_SCREENSHOT && op === 'sign-return')
          await page.screenshot({path:process.env.FIELD_SCREENSHOT + '-' + job.kind + '.png'});
      }
      seen.add(op);
      assert.ok(http.POST <= 160);
    }
    assert.equal(s.stage,'done');
    assert.equal(s.stock,1);
    assert.equal(http.GET,4);
    assert.equal(s.worker.crossedDoors,job.kind === 'inspection' ? 4 : 2);
    assert.ok(!s.service.payable && !s.service.completedShift && s.event.returnedAt > s.service.performedAt);
    assert.deepEqual(errors,[]);
    const receipts = (await db.prepare('SELECT kind,role_key FROM pop_pilot_duty_receipt ORDER BY performed_at').all()).results;
    assert.deepEqual(receipts,['checkin','service'].map(kind => ({kind,role_key:job.roleKey})));
    assert.deepEqual(await sessions(),before);
    assert.equal((await previous.prepare('SELECT n FROM canary').first()).n,7);
    console.log(JSON.stringify({role:s.role, viewport:page.viewportSize(), nativeD1:true, http, receipts,
      service:s.service.service, stock:s.stock, fieldMetres:s.worker.walkedMetres, wages:s.wagesPaid, formal:s.formal}));
  } finally {
    try { await context.close(); } finally { await mf.dispose(); }
  }
}
try {
  const jobs = fieldJobs.filter(j => !process.env.FIELD_CASE || process.env.FIELD_CASE === j.kind);
  assert.ok(jobs.length > 0);
  for (const job of jobs) await exercise(job);
} finally { await browser.close(); }
