import {siteImports} from './world63-pop-site-imports.mjs';
// Local test-only authentication/router; production route registration is not
// approved or implemented by this module. Actual Chromium and native D1.
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,mode,utilitySchema,municipalUtilityPilot} from '../development/society/world63-pop-utility-maintenance.mjs';
import {utilityPilotEndpoint} from '../development/society/world63-pop-utility-panel.mjs';
test('utility protected client, three browser roles, native Workerd/D1 and 4 viewports',async t=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_PACKAGE?pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href:'playwright');
 const module=n=>fileURLToPath(new URL('../development/society/'+n,import.meta.url));
 const entry=`import {municipalUtilityPilot} from ${JSON.stringify(module('world63-pop-utility-maintenance.mjs'))};import {utilityPanel,utilityActions,utilityIntent,utilityPilotEndpoint as endpoint} from ${JSON.stringify(module('world63-pop-utility-panel.mjs'))};
 export default {async fetch(req,e){const url=new URL(req.url),role=({'fixture=clerk':'clerk','fixture=technician':'technician','fixture=resident':'resident'})[req.headers.get('cookie')];if(!role||url.search||e.ISOLATED===e.FORMAL)return new Response(null,{status:404});
 const owner=municipalUtilityPilot(e.ISOLATED);if(url.pathname===endpoint+'/ui'&&req.method==='GET')return utilityPanel();if(url.pathname!==endpoint||req.headers.get('X-Xile-Map-Mode')!=='national-63')return new Response(null,{status:404});let v;
 if(req.method==='GET')v=await owner.get();else if(req.method==='POST'&&req.headers.get('origin')===url.origin&&req.headers.get('content-type')==='application/json'){
  const expected=req.headers.get('X-Xile-Expected-Role');
  if(expected!==null&&expected!==role)return Response.json({ok:false,code:'role-changed'},{status:409});
  let q;try{q=utilityIntent(role,await req.json())}catch{}if(!q)return Response.json({ok:false},{status:403});v=await owner.action(q);}else return Response.json({ok:false},{status:403});
 return v.ok&&v.formal===false?Response.json({ok:true,formal:false,synthetic:true,profession:'utility',role,actions:utilityActions(role),view:v}):Response.json(v,{status:409});
 }};`;
 const script=(await build({plugins:[siteImports],stdin:{contents:entry,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'utility-browser.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}})).outputFiles[0].text;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script,compatibilityDate:'2025-04-01',d1Databases:{ISOLATED:'local-utility-private',FORMAL:'local-utility-formal-canary'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('ISOLATED'),formal=await mf.getD1Database('FORMAL');await db.batch(utilitySchema.split(';').filter(Boolean).map(q=>db.prepare(q)));await db.prepare('INSERT INTO utility_pilot_marker VALUES(?,?)').bind(realm,mode).run();assert.ok((await municipalUtilityPilot(db).initialize()).ok);
 await formal.prepare('CREATE TABLE users(id TEXT)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('canary').run();
 const origin=String(await mf.ready).replace(/\/$/,''),url=origin+utilityPilotEndpoint+'/ui',browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
 // Chromium may turn an empty 404 navigation into its own error page.
 // Verify the real HTTP response from a fresh, cookie-free browser context.
 const anon=await browser.newContext();
 try{
  const denied=await anon.request.get(url,{maxRedirects:0});
  assert.equal(denied.status(),404);
  assert.equal((await denied.body()).length,0);
 }finally{await anon.close()}
 const forbidden=await mf.dispatchFetch(origin+utilityPilotEndpoint,{method:'POST',headers:{cookie:'fixture=resident',origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({action:'replace',revision:0,choice:'fixtureA'})});assert.equal(forbidden.status,403);
 const p={};for(const k of ['clerk','technician','resident']){const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:'fixture',value:k,url:origin}]);p[k]=await c.newPage();}
 const open=async p=>{assert.equal((await p.goto(url)).status(),200);await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor()};
 const selector=(a,f)=>'[data-utility-action="'+a+'"]'+(f?'[data-utility-choice="'+f+'"]':'');
 const act=async (p,a,f)=>{const b=p.locator(selector(a,f));await b.waitFor();const pending=p.waitForResponse(r=>r.request().method()==='POST');await b.click();assert.equal((await pending).status(),200);await p.locator('output').filter({hasText:'服务器已记录'}).waitFor();await p.waitForFunction(()=>!document.querySelector('section').inert);};
 const walk=async p=>{for(let i=0;i<100;i++){if(!await p.locator(selector('walk')).count())return;await act(p,'walk')}throw Error('walk limit')};
 const update=async p=>{await p.getByRole('button',{name:'刷新',exact:true}).click();await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor()};
 await open(p.clerk);
 const context=p.clerk.context(),initial=(await municipalUtilityPilot(db).get()).seq;
 const change=async value=>{await context.clearCookies();await context.addCookies([{name:'fixture',value,url:origin}])};
 await change('technician');
 const refused=p.clerk.waitForResponse(r=>r.request().method()==='POST');
 await p.clerk.locator(selector('walk')).click();
 const stale=await refused;
 assert.equal(stale.status(),409);
 assert.equal((await stale.json()).code,'role-changed');
 await p.clerk.locator('output').filter({hasText:'请刷新核对试点权限与记录'}).waitFor();
 assert.equal(await p.clerk.locator('pre').textContent(),'');
 assert.equal(await p.clerk.locator('section button').count(),0);
 assert.equal((await municipalUtilityPilot(db).get()).seq,initial);
 await change('clerk');await update(p.clerk);await walk(p.clerk);await act(p.clerk,'sign-in');await open(p.technician);await walk(p.technician);await act(p.technician,'sign-in');await open(p.resident);await walk(p.resident);
 assert.equal(await p.resident.locator(selector('replace','fixtureA')).count(),0);for(const f of ['fixtureA','fixtureB'])await act(p.resident,'report',f);
 await update(p.clerk);for(const f of ['fixtureA','fixtureB'])await act(p.clerk,'dispatch',f);await update(p.technician);for(const f of ['fixtureA','fixtureB'])await act(p.technician,'diagnose',f);await act(p.technician,'replace','fixtureA');
 assert.equal(await p.technician.locator(selector('replace','fixtureB')).count(),0);await update(p.clerk);
 let count=0;p.clerk.on('request',r=>{if(r.method()==='POST')count++});const pending=p.clerk.waitForResponse(r=>r.request().method()==='POST');await p.clerk.locator(selector('verify','fixtureA')).evaluate(b=>{b.click();b.click()});assert.equal((await pending).status(),200);await p.clerk.locator('output').filter({hasText:'服务器已记录'}).waitFor();assert.equal(count,1);
 await open(p.clerk);assert.match(await p.clerk.locator('pre').innerText(),/培训维护已确认/);assert.match(await p.clerk.locator('pre').innerText(),/缺配件/);assert.match(await p.clerk.locator('pre').innerText(),/成本 5 联邦币/);
 for(const page of Object.values(p))for(const [w,h] of [[390,844],[844,390],[768,1024],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 const v=await municipalUtilityPilot(db).get();assert.equal(v.events.length,8);assert.equal(v.staffMinutes,11);assert.equal(v.stock,0);assert.equal(v.actualUtilityNetwork,false);assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');
 t.diagnostic(JSON.stringify({workerd:true,nativeD1:true,actualChromium:true,roles:3,viewports:4,cost:v.cost,events:v.events.length,formalWrites:0}));
});
