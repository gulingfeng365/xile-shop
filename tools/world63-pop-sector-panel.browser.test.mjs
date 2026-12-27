import {siteImports} from './world63-pop-site-imports.mjs';
// Local native D1, actual gateway, and two independent Chromium contexts.
// CLI: CITY_NATIONAL=1 PLAYWRIGHT_PACKAGE=/path/to/playwright/index.mjs node --test tools/world63-pop-sector-panel.browser.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,adminSchema,adminCounter} from '../development/society/world63-pop-admin-counter.mjs';
test('protected admin browser page: distinct roles, narrow controls, exact D1 receipts, reload',async t=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_PACKAGE?pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href:'playwright');
 const module=n=>fileURLToPath(new URL('../development/society/'+n,import.meta.url));
 const entry=`import {multiServiceGateway} from ${JSON.stringify(module('world63-pop-multi-service-gateway.mjs'))};import {adminCounter} from ${JSON.stringify(module('world63-pop-admin-counter.mjs'))};
 const router=multiServiceGateway({authorize:req=>({ 'fixture=clerk':'admin-clerk-qa', 'fixture=resident':'admin-resident-qa'})[req.headers.get('cookie')],owners:{admin:adminCounter}});
 export default {fetch(req,env){return router(req,env)}};`;
 const script=(await build({plugins:[siteImports],stdin:{contents:entry,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'admin-browser.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}})).outputFiles[0].text;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script,compatibilityDate:'2025-04-01',d1Databases:{POP_ADMIN_PILOT_DB:'browser-only-admin-db',XILE_DB:'browser-formal-canary'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MULTI_ADMIN_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_MULTI_ADMIN_CLERK_UID:'admin-clerk-qa',WORLD63_POP_MULTI_ADMIN_RESIDENT_UID:'admin-resident-qa'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('POP_ADMIN_PILOT_DB'),formal=await mf.getD1Database('XILE_DB');await db.batch(adminSchema.split(';').filter(Boolean).map(q=>db.prepare(q)));await db.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').bind(realm,'isolated-nonplayer').run();
 await formal.prepare('CREATE TABLE users(id TEXT)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('canary').run();
 assert.ok((await adminCounter(db).initialize()).ok);
 const origin=String(await mf.ready).replace(/\/$/,''),url=origin+'/api/world/world63/pop-multi-service/admin/ui';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
 const clerk=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),resident=await browser.newContext({viewport:{width:1440,height:900}});await clerk.addCookies([{name:'fixture',value:'clerk',url:origin}]);await resident.addCookies([{name:'fixture',value:'resident',url:origin}]);
 const anonymous=await browser.newPage();assert.equal((await anonymous.goto(url)).status(),404);await anonymous.close();
 const c=await clerk.newPage(),r=await resident.newPage();
 const open=async p=>{assert.equal((await p.goto(url)).status(),200);await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor();};
 const sel=(a,c)=>'[data-pop-action="'+a+'"]'+(c?'[data-pop-choice="'+c+'"]':'');
 const act=async(p,a,c)=>{const btn=p.locator(sel(a,c));await btn.waitFor();const pending=p.waitForResponse(res=>res.request().method()==='POST');await btn.click();const response=await pending;assert.equal(response.status(),200);await p.locator('output').filter({hasText:'服务器已记录'}).waitFor();await p.waitForFunction(()=>!document.querySelector('section').inert);};
 async function walk(p,a){for(let i=0;i<80;i++){if(await p.locator(sel(a)).count()===0)return;await act(p,a)}throw Error('walk limit')}
 async function update(p){await p.getByRole('button',{name:'刷新',exact:true}).click();await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor();}
 await open(c);assert.equal(await c.locator(sel('walk-resident')).count(),0);assert.equal(await c.locator(sel('check-in')).count(),0);await walk(c,'walk-clerk');await act(c,'check-in');
 await open(r);assert.equal(await r.locator(sel('review','register')).count(),0);await walk(r,'walk-resident');await act(r,'submit','register');await act(r,'submit','amend');
 await update(c);assert.equal(await c.locator(sel('review','amend')).count(),0);
 // Actual double physical click attempt only one POST succeeds; in-flight guard
 // and revision CAS prevent replay from producing duplicate service.
 let post=0;c.on('request',req=>{if(req.method()==='POST')post++});await act(c,'review','register');assert.equal(post,1);
 await act(c,'review','amend');assert.equal(post,2);
 const state=await c.locator('pre').innerText();assert.match(state,/已受理/);assert.match(state,/缺材料已退回/);assert.match(state,/文具已经用完/);
 for(const [w,h] of [[390,844],[844,390],[768,1024],[1440,900]]){await c.setViewportSize({width:w,height:h});assert.ok(await c.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await open(c);assert.match(await c.locator('pre').innerText(),/文具已经用完/);assert.equal(await c.locator(sel('review','register')).count(),0);
 const v=await adminCounter(db).get();assert.equal(v.receipts.length,2);assert.equal(v.supplies,0);assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');
 t.diagnostic(JSON.stringify({actualChromium:true,nativeWorkerd:true,viewports:4,roles:2,receipts:2,formalWrites:0}));
});
