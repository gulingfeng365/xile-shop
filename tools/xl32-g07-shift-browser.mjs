// Disposable Workerd + D1 + 390x844 touch test for the new #534 pilot only.
// Does not boot, edit or connect to the original two-person pilot.
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildShiftRuntime, initializeShiftTestStore} from './xl32-g07-shift-runtime.mjs';
const {Miniflare} = await import(process.env.MINIFLARE_PACKAGE ?? 'miniflare');
const runtime = await buildShiftRuntime(), provision = await buildShiftRuntime({operator: true});
const panel = readFileSync(new URL('../development/society/world63-public-safety-shift-panel.mjs',import.meta.url),'utf8');
const endpoint = '/api/world/world63/pop-safety-shifts';
const script = `import {mountShiftPanel} from './panel.mjs';
if (document.body.dataset.authorized === '1') mountShiftPanel(document.querySelector('main'),{admitted:true});`;
const fixture = `import {protectedOwner,shiftPage} from './runtime.mjs';
const uid = r => r.headers.get('cookie')==='fixture=allowed'?'synthetic-operator':'ordinary';
const guard = protectedOwner({authorize:uid});
const js = s => new Response(s, {headers:{'Content-Type':'text/javascript;charset=utf-8'}});
export default {async fetch(r,env){
 const u = new URL(r.url);
 if (u.pathname==='/host.mjs') return js(${JSON.stringify(script)});
 if (u.pathname==='/panel.mjs') return js(${JSON.stringify(panel)});
 if (u.pathname==='/open-world') {
   const ok = shiftPage(u,env,uid(r));
   return new Response('<!doctype html><html lang=zh><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<style>body{background:#e9eee5;color:#143e38;font:15px system-ui}main{background:#fffaf0;border-radius:16px;padding:16px}'+
    'h3{margin:0 0 5px}p{margin:6px 0 13px}button{background:#114f45;border:0;border-radius:10px;padding:8px 14px;'+
    'font-size:15px;margin:2px;color:white}button:disabled{opacity:.5}</style>'+
    '<body data-authorized="'+(ok?1:0)+'"><main></main><script type=module src="/host.mjs"></script></body></html>',
    {headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store'}});
 }
 return guard(r,env);
}};`;
const esm = contents => ({type: 'esm', contents}), text = value => ({type: 'text', value});
const d1 = () => ({type: 'd1', id: crypto.randomUUID(), dev: {remote: false}});
const dir = mkdtempSync(join(tmpdir(),'safety-native-rotation-'));
let browser, mf;
try {
  const seed = join(dir,'seed.mjs');
  writeFileSync(seed,provision.code);
  const {boot,shiftScope: scope} = await import(pathToFileURL(seed));
  const env = {WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'), SOCIETY:text('enabled'),
    WORLD63_POP_SAFETY_SHIFTS_ID:text(scope.pilotId), WORLD63_POP_SAFETY_SHIFTS_EPOCH:text(scope.epoch),
    WORLD63_POP_SAFETY_SHIFTS_ACTIVE:text(scope.mode), WORLD63_POP_SAFETY_SHIFTS_SCENE:text(scope.sceneVersion),
    WORLD63_POP_SAFETY_SHIFTS_UID:text('synthetic-operator'), POP_SAFETY_SHIFTS_DB:d1(), POP_SAFETY_PILOT_DB:d1(),
    XILE_DB:d1()};
  mf = new Miniflare({host:'127.0.0.1', port:0, telemetry:{enabled:false}, workers:[{config:{
    name:'isolated-safety-shifts', compatibilityDate:'2025-04-01', env, manifest:{mainModule:'fixture.mjs',
      modules:{'fixture.mjs':esm(fixture),'runtime.mjs':esm(runtime.code)}}}}]});
  const db = await mf.getD1Database('POP_SAFETY_SHIFTS_DB'), origin = new URL(await mf.ready).origin;
  const canaries = await Promise.all(['XILE_DB','POP_SAFETY_PILOT_DB'].map(k => mf.getD1Database(k)));
  for (const x of canaries) await x.batch([x.prepare('CREATE TABLE canary(n INTEGER)'), x.prepare('INSERT INTO canary VALUES(7)')]);
  await initializeShiftTestStore(db);
  const started = await boot(db,{...scope,approved:true,proofId:'local-isolated-synthetic-fixture'});
  assert.ok(started.ok && !started.formal && started.placements===0,started.reason);
  const headers = {'X-Xile-Map-Mode':'national-63',origin,'Content-Type':'application/json'};
  assert.equal((await mf.dispatchFetch(origin+endpoint,{headers})).status,404);
  const forged = {action:'intake-call',selection:'watch-1',requestId:crypto.randomUUID(),actor:'invented'};
  assert.equal((await mf.dispatchFetch(origin+endpoint,{method:'POST',headers:{...headers,cookie:'fixture=allowed'},
    body:JSON.stringify(forged)})).status,400);
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const path = origin+'/open-world?pop-safety-shifts=1';
  const http = {GET:0,POST:0}, errors = [];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',r=>{if(r.url()===origin+endpoint)http[r.method()]++;});
  await page.goto(path);
  assert.equal(await page.locator('article').count(),0);
  await context.addCookies([{name:'fixture',value:'allowed',url:origin}]);
  await page.goto(path+'&pop-safety-pilot=1');
  assert.equal(await page.locator('article').count(),0);
  assert.equal(http.GET,0);
  async function observe(callback) {
    const wait = page.waitForResponse(r=>r.url()===origin+endpoint);
    await callback();
    const response = await wait;
    assert.equal(response.status(),200);
    const s = (await response.json()).pilot;
    assert.ok(s.ok && s.synthetic && !s.formal && !s.wagesPaid,s.reason);
    await page.locator('[data-shift-snapshot="'+s.selection+'"][aria-busy=false]').waitFor();
    return s;
  }
  let s = await observe(()=>page.goto(path));
  const actions = {};
  async function tap(op) {
    assert.ok(s.capabilities.includes(op),String(op)+' during '+s.stage);
    const button = page.locator('[data-shift-action="'+op+'"]');
    assert.ok((await button.boundingBox()).height>=44);
    s = await observe(()=>button.tap());
    actions[op] = (actions[op] ?? 0)+1;
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(http.POST < 320);
  }
  async function until(op) {
    while (!s.capabilities.includes(op)) await tap(s.capabilities[0]);
  }
  async function reload() {
    assert.deepEqual(await observe(()=>page.reload()),s);
  }
  await until('start-patrol');
  assert.deepEqual(s.staff.map(p=>p.active),[true,false,true,false]);
  await tap('start-patrol');
  await until('sign-return');
  await tap('sign-return');
  assert.deepEqual(s.patrols,[1,0]);
  while (s.capabilities.includes('advance-watch')) await tap('advance-watch');
  await until('offer-handover');
  assert.ok(s.staff.every(p=>p.active&&p.commuteDoors===2));
  assert.equal(new Set(s.staff.map(p=>p.location.position.join(','))).size,4);
  await tap('reporter-walk');
  await tap('call-property');
  await tap('intake-call');
  await tap('offer-handover');
  await reload();
  if (process.env.SHIFT_SCREENSHOT) await page.screenshot({path:process.env.SHIFT_SCREENSHOT});
  await tap('accept-handover');
  assert.equal(s.handover.pendingNumber,s.call.number);
  assert.equal(s.team,1);
  await until('walk-field');
  await tap('walk-field');
  await reload();
  await until('sign-return');
  await tap('sign-return');
  assert.ok(s.returnedAt>s.call.resolvedAt);
  assert.ok(s.staff[3].location.walkedMetres>150);
  assert.equal(s.serviceCount,1);
  assert.equal(s.intakeCount,1);
  assert.equal(actions['intake-call'],1);
  assert.equal(actions['dispatch-call'],1);
  assert.equal(actions['accept-handover'],1);
  await reload();
  assert.equal(http.GET,4);
  assert.equal(http.POST,Object.values(actions).reduce((a,b)=>a+b));
  assert.deepEqual(errors,[]);
  const proof = await db.prepare("SELECT actor_index AS actor FROM pop_pilot_duty_receipt WHERE kind='service'").all();
  assert.deepEqual(proof.results,[{actor:4803}]);
  for (const x of canaries) assert.equal((await x.prepare('SELECT n FROM canary').first()).n,7);
  console.log(JSON.stringify({sceneRevision:runtime.sceneRevision,runtime:runtime.sha256,
    panel:createHash('sha256').update(panel).digest('hex'),nativeD1:true,browser:browser.version(),
    viewport:page.viewportSize(),http,staff:s.staff.map(p=>p.role),handover:s.handover,patrols:s.patrols,
    intake:s.intakeCount,services:s.serviceCount,wages:s.wagesPaid,formal:s.formal}));
} finally {
  try { await browser?.close(); } finally {
    try { await mf?.dispose(); } finally { rmSync(dir,{recursive:true,force:true}); }
  }
}
