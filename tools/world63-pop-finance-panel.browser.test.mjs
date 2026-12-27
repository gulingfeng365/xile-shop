import {siteImports} from './world63-pop-site-imports.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,financeSchema,financePilot} from '../development/society/world63-pop-finance-reconcile.mjs';
test('protected finance browser panel actual gateway and D1',async t=>{
const {chromium}=await import(process.env.PLAYWRIGHT_PACKAGE?pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href:'playwright');
const module=n=>fileURLToPath(new URL('../development/society/'+n,import.meta.url));
const entry=`import {multiServiceGateway} from ${JSON.stringify(module('world63-pop-multi-service-gateway.mjs'))};import {financePilot} from ${JSON.stringify(module('world63-pop-finance-reconcile.mjs'))};const handler=multiServiceGateway({authorize:req=>({'fixture=teller':'finance-teller-qa','fixture=applicant':'finance-applicant-qa'})[req.headers.get('cookie')],owners:{finance:financePilot}});export default {fetch(req,env){return handler(req,env)}};`;
const script=(await build({plugins:[siteImports],stdin:{contents:entry,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'finance-browser.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}})).outputFiles[0].text;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script,compatibilityDate:'2025-04-01',d1Databases:{POP_FINANCE_PILOT_DB:'browser-only-finance',XILE_DB:'formal-canary'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MULTI_FINANCE_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_MULTI_FINANCE_TELLER_UID:'finance-teller-qa',WORLD63_POP_MULTI_FINANCE_APPLICANT_UID:'finance-applicant-qa'}});t.after(()=>mf.dispose());
const db=await mf.getD1Database('POP_FINANCE_PILOT_DB'),formal=await mf.getD1Database('XILE_DB');await db.batch(financeSchema.split(';').filter(Boolean).map(q=>db.prepare(q)));await db.prepare('INSERT INTO finance_pilot_marker VALUES(?,?)').bind(realm,'isolated-nonplayer-v1').run();await formal.prepare('CREATE TABLE users(id TEXT)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('canary').run();assert.ok((await financePilot(db).initialize()).ok);
const origin=String(await mf.ready).replace(/\/$/,'');const url=origin+'/api/world/world63/pop-multi-service/finance/ui',browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
const p={};for(const k of ["teller","applicant"]){const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await ctx.addCookies([{name:'fixture',value:k,url:origin}]);p[k]=await ctx.newPage()}
 const open=async p=>{assert.equal((await p.goto(url)).status(),200);await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor();};
 const sel=(a,c)=>'[data-pop-action="'+a+'"]'+(c?'[data-pop-choice="'+c+'"]':'');
 const act=async(p,a,c)=>{const btn=p.locator(sel(a,c));await btn.waitFor();const pending=p.waitForResponse(res=>res.request().method()==='POST');await btn.click();const response=await pending;assert.equal(response.status(),200);await p.locator('output').filter({hasText:'服务器已记录'}).waitFor();await p.waitForFunction(()=>!document.querySelector('section').inert);};
 async function walk(p,a){for(let i=0;i<80;i++){if(await p.locator(sel(a)).count()===0)return;await act(p,a)}throw Error('walk limit')}
 async function update(p){await p.getByRole('button',{name:'刷新',exact:true}).click();await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor();}

await open(p.teller);await walk(p.teller,'walk');await act(p.teller,'sign-in');await open(p.applicant);await walk(p.applicant,'walk');for(const c of ['match','mismatch','wrongOwner','duplicateLine'])await act(p.applicant,'submit-statement',c);
await update(p.teller);for(const c of ['match','mismatch','wrongOwner','duplicateLine'])await act(p.teller,'reconcile',c);
await open(p.teller);assert.match(await p.teller.locator('pre').innerText(),/余额 92 联邦币/);assert.match(await p.teller.locator('pre').innerText(),/单位费用收入 3 联邦币/);
for(const page of Object.values(p)){for(const [w,h] of [[390,844],[844,390],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}}
const v=await financePilot(db).get();assert.equal(v.balance,92);assert.equal(v.officeFees,3);assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');t.diagnostic(JSON.stringify({actualChromium:true,nativeWorkerd:true,sector:'finance',roles:2,formalWrites:0}));
});
