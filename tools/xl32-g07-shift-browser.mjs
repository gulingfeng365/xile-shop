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
const joint = process.env.SAFETY_JOINT === '1';
const command = joint || process.env.SAFETY_COMMAND === '1', mutualAid = command || process.env.SAFETY_AID === '1';
const runtime = await buildShiftRuntime({mutualAid,command}), provision = await buildShiftRuntime({operator:true,mutualAid,command});
const panel = readFileSync(new URL('../development/society/world63-public-safety-shift-panel.mjs',import.meta.url),'utf8');
const suffix = command ? 'command' : mutualAid ? 'aid' : 'shifts';
const endpoint = '/api/world/world63/pop-safety-' + suffix;
const script = `import {mountShiftPanel} from './panel.mjs';
if (document.body.dataset.authorized === '1') mountShiftPanel(document.querySelector('main'),{admitted:true,command:${command},mutualAid:${mutualAid}});`;
const fixture = `import {${command ? 'protectedCommand as protectedOwner,commandPage as shiftPage' : mutualAid ? 'protectedAid as protectedOwner,aidPage as shiftPage' : 'protectedOwner,shiftPage'}} from './runtime.mjs';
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
  const mode = 'WORLD63_POP_SAFETY_' + suffix.toUpperCase() + '_';
  const binding = 'POP_SAFETY_' + suffix.toUpperCase() + '_DB';
  const env = {WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'), SOCIETY:text('enabled'),
    [mode+'ID']:text(scope.pilotId), [mode+'EPOCH']:text(scope.epoch),
    [mode+'ACTIVE']:text(scope.mode), [mode+'SCENE']:text(scope.sceneVersion),
    [mode+'UID']:text('synthetic-operator'), [binding]:d1(), POP_SAFETY_PILOT_DB:d1(), XILE_DB:d1()};
  if (mutualAid) {
    env[mode+'RULE'] = text('single-entrance-mutual-aid-v1');
    env.POP_SAFETY_SHIFTS_DB = d1();
  }
  if (command) {
    env[mode+'VERSION'] = text('isolated-command-v1');
    env.POP_SAFETY_AID_DB = d1();
    env.POP_SAFETY_FIELD_DB = d1();
  }
  mf = new Miniflare({host:'127.0.0.1', port:0, telemetry:{enabled:false}, workers:[{config:{
    name:'isolated-safety-shifts', compatibilityDate:'2025-04-01', env, manifest:{mainModule:'fixture.mjs',
      modules:{'fixture.mjs':esm(fixture),'runtime.mjs':esm(runtime.code)}}}}]});
  const db = await mf.getD1Database(binding), origin = new URL(await mf.ready).origin;
  const canaries = await Promise.all(['XILE_DB','POP_SAFETY_PILOT_DB',...(mutualAid ? ['POP_SAFETY_SHIFTS_DB'] : []),
    ...(command ? ['POP_SAFETY_AID_DB','POP_SAFETY_FIELD_DB'] : [])].map(k => mf.getD1Database(k)));
  for (const x of canaries) await x.batch([x.prepare('CREATE TABLE canary(n INTEGER)'), x.prepare('INSERT INTO canary VALUES(7)')]);
  await initializeShiftTestStore(db,{mutualAid,command});
  const started = command ?
    await (await import(pathToFileURL(seed))).bootCommand(db,(await import('./xl32-g07-command-store.mjs')).commandApproval({joint})) :
    await boot(db,{...scope,approved:true,proofId:'local-isolated-synthetic-fixture'});
  assert.ok(started.ok && !started.formal && started.placements===0,started.reason);
  if (mutualAid && !command) {
    const {authorizeAid} = await import(pathToFileURL(seed));
    const {aidApproval} = await import('./xl32-g07-aid-store.mjs');
    assert.equal((await authorizeAid(db,aidApproval())).ok,true);
  }
  const headers = {'X-Xile-Map-Mode':'national-63',origin,'Content-Type':'application/json'};
  assert.equal((await mf.dispatchFetch(origin+endpoint,{headers})).status,404);
  const forged = {action:'intake-call',selection:'watch-1',requestId:crypto.randomUUID(),actor:'invented'};
  assert.equal((await mf.dispatchFetch(origin+endpoint,{method:'POST',headers:{...headers,cookie:'fixture=allowed'},
    body:JSON.stringify(forged)})).status,400);
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const page = await context.newPage();
  page.setDefaultTimeout(command ? 45000 : 15000);
  const path = origin+'/open-world?pop-safety-'+suffix+'=1';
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
    assert.ok(http.POST < (joint ? 900 : command ? 700 : 320));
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
  await until(mutualAid ? 'reporter-walk' : 'offer-handover');
  assert.ok(s.staff.every(p=>p.active&&p.commuteDoors===2));
  assert.equal(new Set(s.staff.map(p=>p.location.position.join(','))).size,4);
  await tap('reporter-walk');
  if (mutualAid) {
    await until('call-help');
    assert.ok(s.aid.doorVerified && s.aid.visit.metres > 100);
    await tap('call-help');
    await tap('intake-call');
    await tap('request-aid');
    await tap('approve-aid');
    await tap('withdraw-aid');
    assert.deepEqual(s.capabilities,['request-aid']);
    await reload();
    await tap('request-aid');
    await tap('approve-aid');
  } else {
    await tap('call-property');
    await tap('intake-call');
  }
  await tap('offer-handover');
  await reload();
  if (process.env.SHIFT_SCREENSHOT) await page.screenshot({path:process.env.SHIFT_SCREENSHOT});
  await tap('accept-handover');
  assert.equal(s.handover.pendingNumber,s.call.number);
  assert.equal(s.team,1);
  await until('walk-field');
  await tap('walk-field');
  if (mutualAid) {
    assert.equal(s.aid.retained,3);
    assert.equal(s.aid.active,1);
    assert.ok(!s.capabilities.includes('withdraw-aid'));
  }
  await reload();
  await until('sign-return');
  await tap('sign-return');
  assert.ok(s.returnedAt>s.call.resolvedAt);
  assert.ok(s.staff[3].location.walkedMetres>150);
  assert.equal(s.serviceCount,1);
  assert.equal(s.call.intakeRole,s.staff[0].role);
  assert.equal(s.call.relayRole,s.staff[1].role);
  assert.ok((await page.locator('article').innerText()).includes(
    '接警 '+s.staff[0].role+' · 转派 '+s.staff[1].role+' · 出勤 '+s.staff[3].role));
  assert.equal(s.intakeCount,1);
  assert.equal(actions['intake-call'],1);
  assert.equal(actions['dispatch-call'],1);
  assert.equal(actions['accept-handover'],1);
  await reload();
  assert.equal(http.GET,mutualAid ? 5 : 4);
  if (mutualAid) {
    assert.equal(s.aid.status,'returned');
    assert.equal(s.aid.active,0);
    assert.equal(s.aid.retained,4);
    assert.equal(s.aid.attempt,2);
    assert.equal(actions['resolve-call'],1);
    assert.equal(actions['withdraw-aid'],1);
    if (process.env.AID_RETURN_SCREENSHOT) await page.screenshot({path:process.env.AID_RETURN_SCREENSHOT});
  }
  if (command) {
    await tap('command-begin');
    await until('command-register');
    assert.deepEqual(s.released,[true,true]);
    assert.deepEqual(s.command.staff.filter(p => p.active).map(p => p.role),['接警员','警察局长']);
    assert.equal(s.command.active,4);
    assert.equal(s.command.stationCount,4);
    assert.equal(s.command.fireCount,0);
    await tap('command-register');
    await reload();
    await until('command-audit');
    assert.equal(s.serviceCount,2);
    assert.equal(s.command.localVerified,s.call.number);
    await tap('command-audit');
    assert.equal(s.command.audit.checked,10);
    assert.ok((await page.locator('article').innerText()).includes('接警 接警员 · 核单 分队长 · 出勤 调查员'));
    await reload();
    if (process.env.COMMAND_AUDIT_SCREENSHOT) await page.screenshot({fullPage:true,path:process.env.COMMAND_AUDIT_SCREENSHOT});
    await until('command-direct-traffic');
    assert.equal(s.command.vest,0);
    await tap('command-direct-traffic');
    await reload();
    await until('command-recover-item');
    assert.equal(s.command.checkouts,2);
    await reload();
    await until('command-start-session');
    assert.equal(s.command.kit,0);
    assert.equal(s.command.fireCount,0);
    await reload();
    await tap('command-start-session');
    if (process.env.COMMAND_FIELD_SCREENSHOT) await page.screenshot({fullPage:true,path:process.env.COMMAND_FIELD_SCREENSHOT});
    if (joint) for (const [index,kind] of ['fire','flood'].entries()) {
      await until('command-fire-offer');
      assert.equal(s.command.active,4);
      assert.equal(s.command.fireCount,2);
      await tap('command-fire-offer');
      await reload();
      if (!index && process.env.JOINT_WATCH_SCREENSHOT)
        await page.screenshot({fullPage:true,path:process.env.JOINT_WATCH_SCREENSHOT});
      await tap('command-fire-accept');
      await until('call-'+kind);
      assert.equal(s.command.joint.handoffs.length,index+1);
      await tap('call-'+kind);
      await until('command-crew-dispatch');
      assert.ok(s.call.arrivedAt && !s.call.resolvedAt);
      await tap('command-crew-dispatch');
      await until('command-crew-arrive');
      await tap('command-crew-arrive');
      await reload();
      assert.equal(s.command.joint.stock[kind],0);
      await until('command-crew-sign-return');
      await tap('command-crew-sign-return');
      assert.equal(s.command.joint.used[kind],1);
      assert.equal(s.command.staff[5+index].event.care.visibleInjury,false);
      await reload();
      if (index && process.env.JOINT_RETURN_SCREENSHOT)
        await page.screenshot({fullPage:true,path:process.env.JOINT_RETURN_SCREENSHOT});
    }
    while (s.capabilities.length) await tap(s.capabilities[0]);
    assert.equal(s.command.phase,'complete');
    assert.equal(s.command.active,2);
    assert.equal(s.command.recorded,joint ? 7 : 5);
    assert.equal(s.command.vest,1);
    assert.equal(s.command.kit,1);
    assert.ok(s.command.staff.every(p=>p.homeAt && !p.active && p.service?.payable===false));
    await reload();
    if (process.env.COMMAND_RETURN_SCREENSHOT) await page.screenshot({fullPage:true,path:process.env.COMMAND_RETURN_SCREENSHOT});
  }
  assert.equal(http.POST,Object.values(actions).reduce((a,b)=>a+b));
  assert.deepEqual(errors,[]);
  const proof = await db.prepare("SELECT actor_index AS actor FROM pop_pilot_duty_receipt WHERE kind='service'").all();
  assert.deepEqual(proof.results.map(r=>r.actor).sort(),joint ? [4702,4703,4803,4803,4803,4803,4900,4901,4902,4904,4905] :
    command ? [4803,4803,4900,4901,4902,4904,4905] : [4803]);
  for (const x of canaries) assert.equal((await x.prepare('SELECT n FROM canary').first()).n,7);
  console.log(JSON.stringify({sceneRevision:runtime.sceneRevision,runtime:runtime.sha256,
    panel:createHash('sha256').update(panel).digest('hex'),nativeD1:true,browser:browser.version(),
    viewport:page.viewportSize(),http,staff:s.staff.map(p=>p.role),handover:s.handover,patrols:s.patrols,
    aid:s.aid,command:command ? {phase:s.command.phase,audit:s.command.audit,staff:s.command.staff.map(p=>p.role),
      joint:s.command.joint,services:s.command.recorded,checkouts:s.command.checkouts,vest:s.command.vest,kit:s.command.kit} : undefined,intake:s.intakeCount,services:s.serviceCount,wages:s.wagesPaid,formal:s.formal}));
} finally {
  try { await browser?.close(); } finally {
    try { await mf?.dispose(); } finally { rmSync(dir,{recursive:true,force:true}); }
  }
}
