import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,judicialSchema,judicialPilot} from '../development/society/world63-pop-judicial-case.mjs';
test('protected judicial browser panel actual gateway and D1',async t=>{
const {chromium}=await import(process.env.PLAYWRIGHT_PACKAGE?pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href:'playwright');
const module=n=>fileURLToPath(new URL('../development/society/'+n,import.meta.url));
const entry=`import {multiServiceGateway} from ${JSON.stringify(module('world63-pop-multi-service-gateway.mjs'))};import {judicialPilot} from ${JSON.stringify(module('world63-pop-judicial-case.mjs'))};const handler=multiServiceGateway({authorize:req=>({'fixture=clerk':'judicial-clerk-qa','fixture=reviewer':'judicial-reviewer-qa','fixture=visitor':'judicial-visitor-qa'})[req.headers.get('cookie')],owners:{judicial:judicialPilot}});export default {fetch(req,env){return handler(req,env)}};`;
const script=(await build({stdin:{contents:entry,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'judicial-browser.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}})).outputFiles[0].text;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script,compatibilityDate:'2025-04-01',d1Databases:{POP_JUDICIAL_PILOT_DB:'browser-only-judicial',XILE_DB:'formal-canary'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MULTI_JUDICIAL_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_MULTI_JUDICIAL_CLERK_UID:'judicial-clerk-qa',WORLD63_POP_MULTI_JUDICIAL_REVIEWER_UID:'judicial-reviewer-qa',WORLD63_POP_MULTI_JUDICIAL_VISITOR_UID:'judicial-visitor-qa'}});t.after(()=>mf.dispose());
const db=await mf.getD1Database('POP_JUDICIAL_PILOT_DB'),formal=await mf.getD1Database('XILE_DB');await db.batch(judicialSchema.split(';').filter(Boolean).map(q=>db.prepare(q)));await db.prepare('INSERT INTO judicial_seed VALUES(?,?)').bind(realm,'isolated-nonplayer').run();await formal.prepare('CREATE TABLE users(id TEXT)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('canary').run();assert.ok((await judicialPilot(db).initialize()).ok);
const origin=String(await mf.ready).replace(/\/$/,'');const url=origin+'/api/world/world63/pop-multi-service/judicial/ui',browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
const p={};for(const k of ["clerk","reviewer","visitor"]){const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await ctx.addCookies([{name:'fixture',value:k,url:origin}]);p[k]=await ctx.newPage()}
 const open=async p=>{assert.equal((await p.goto(url)).status(),200);await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor();};
 const sel=(a,c)=>'[data-pop-action="'+a+'"]'+(c?'[data-pop-choice="'+c+'"]':'');
 const act=async(p,a,c)=>{const btn=p.locator(sel(a,c));await btn.waitFor();const pending=p.waitForResponse(res=>res.request().method()==='POST');await btn.click();const response=await pending;assert.equal(response.status(),200);await p.locator('output').filter({hasText:'服务器已记录'}).waitFor();await p.waitForFunction(()=>!document.querySelector('section').inert);};
 async function walk(p,a){for(let i=0;i<80;i++){if(await p.locator(sel(a)).count()===0)return;await act(p,a)}throw Error('walk limit')}
 async function update(p){await p.getByRole('button',{name:'刷新',exact:true}).click();await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor();}

await open(p.clerk);await walk(p.clerk,'walk');await act(p.clerk,'sign-in');await open(p.reviewer);await walk(p.reviewer,'walk');await act(p.reviewer,'sign-in');await open(p.visitor);await walk(p.visitor,'walk');await update(p.clerk);
for(const c of ['complete','incomplete','mismatch'])await act(p.clerk,'lodge',c);
await update(p.reviewer);for(const c of ['complete','incomplete','mismatch'])await act(p.reviewer,'review',c);
await update(p.clerk);await act(p.clerk,'archive','complete');await open(p.clerk);assert.match(await p.clerk.locator('pre').innerText(),/训练文书已归档/);assert.match(await p.clerk.locator('pre').innerText(),/已退补/);
for(const page of Object.values(p)){for(const [w,h] of [[390,844],[844,390],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}}
const v=await judicialPilot(db).get();assert.equal(v.events.length,7);assert.equal(v.docket.complete.state,'archived-training-transcript');assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');t.diagnostic(JSON.stringify({actualChromium:true,nativeWorkerd:true,sector:'judicial',roles:3,formalWrites:0}));
});

