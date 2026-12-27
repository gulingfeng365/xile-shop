import {siteImports} from './world63-pop-site-imports.mjs';
// Local test-only authentication/router; production route registration is not
// approved or implemented by this module. Actual Chromium and native D1.
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath,pathToFileURL} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,mode,insuranceSchema,socialInsurancePilot} from '../development/society/world63-pop-social-insurance-case.mjs';
import {insurancePilotEndpoint} from '../development/society/world63-pop-social-insurance-panel.mjs';
test('social insurance protected client, three browser roles, native Workerd/D1 and 4 viewports',async t=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_PACKAGE?pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href:'playwright');
 const module=n=>fileURLToPath(new URL('../development/society/'+n,import.meta.url));
 const entry=`import {socialInsurancePilot} from ${JSON.stringify(module('world63-pop-social-insurance-case.mjs'))};import {insurancePanel,insuranceActions,insuranceIntent,insurancePilotEndpoint as endpoint} from ${JSON.stringify(module('world63-pop-social-insurance-panel.mjs'))};
 export default {async fetch(req,e){const url=new URL(req.url),role=({'fixture=clerk':'clerk','fixture=reviewer':'reviewer','fixture=resident':'resident'})[req.headers.get('cookie')];if(!role||url.search||e.ISOLATED===e.FORMAL)return new Response(null,{status:404});
 const owner=socialInsurancePilot(e.ISOLATED);if(url.pathname===endpoint+'/ui'&&req.method==='GET')return insurancePanel();if(url.pathname!==endpoint||req.headers.get('X-Xile-Map-Mode')!=='national-63')return new Response(null,{status:404});let v;
 if(req.method==='GET')v=await owner.get();else if(req.method==='POST'&&req.headers.get('origin')===url.origin&&req.headers.get('content-type')==='application/json'){let q;try{q=insuranceIntent(role,await req.json())}catch{}if(!q)return Response.json({ok:false},{status:403});v=await owner.action(q);}else return Response.json({ok:false},{status:403});
 return v.ok&&v.formal===false?Response.json({ok:true,formal:false,synthetic:true,profession:'social-insurance',role,actions:insuranceActions(role),view:v}):Response.json(v,{status:409});
 }};`;
 const script=(await build({plugins:[siteImports],stdin:{contents:entry,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'utility-browser.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}})).outputFiles[0].text;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script,compatibilityDate:'2025-04-01',d1Databases:{ISOLATED:'local-utility-private',FORMAL:'local-utility-formal-canary'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('ISOLATED'),formal=await mf.getD1Database('FORMAL');await db.batch(insuranceSchema.split(';').filter(Boolean).map(q=>db.prepare(q)));await db.prepare('INSERT INTO social_insurance_pilot_marker VALUES(?,?)').bind(realm,mode).run();assert.ok((await socialInsurancePilot(db).initialize()).ok);
 await formal.prepare('CREATE TABLE users(id TEXT)').run();await formal.prepare('INSERT INTO users VALUES(?)').bind('canary').run();
 const origin=String(await mf.ready).replace(/\/$/,''),url=origin+insurancePilotEndpoint+'/ui',browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
 // Chromium may turn an empty 404 navigation into its own error page.
 // Verify the real HTTP response from a fresh, cookie-free browser context.
 const anon=await browser.newContext();
 try{
  const denied=await anon.request.get(url,{maxRedirects:0});
  assert.equal(denied.status(),404);
  assert.equal((await denied.body()).length,0);
 }finally{await anon.close()}
 const forbidden=await mf.dispatchFetch(origin+insurancePilotEndpoint,{method:'POST',headers:{cookie:'fixture=resident',origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({action:'review',revision:0,choice:'qualified'})});assert.equal(forbidden.status,403);
 const p={};for(const k of ['clerk','reviewer','resident']){const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:'fixture',value:k,url:origin}]);p[k]=await c.newPage();}
 const open=async p=>{assert.equal((await p.goto(url)).status(),200);await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor()};
 const selector=(a,f)=>'[data-insurance-action="'+a+'"]'+(f?'[data-insurance-choice="'+f+'"]':'');
 const act=async (p,a,f)=>{const b=p.locator(selector(a,f));await b.waitFor();const pending=p.waitForResponse(r=>r.request().method()==='POST');await b.click();assert.equal((await pending).status(),200);await p.locator('output').filter({hasText:'服务器已记录'}).waitFor();await p.waitForFunction(()=>!document.querySelector('section').inert);};
 const walk=async p=>{for(let i=0;i<100;i++){if(!await p.locator(selector('walk')).count())return;await act(p,'walk')}throw Error('walk limit')};
 const update=async p=>{await p.getByRole('button',{name:'刷新',exact:true}).click();await p.locator('output').filter({hasText:'服务器状态已读取'}).waitFor()};
 await open(p.clerk);await walk(p.clerk);await act(p.clerk,'sign-in');await open(p.reviewer);await walk(p.reviewer);await act(p.reviewer,'sign-in');await open(p.resident);await walk(p.resident);
 assert.equal(await p.resident.locator(selector('review','qualified')).count(),0);const cases=['qualified','missingMonths','duplicateMonth','wrongClaimant'];for(const f of cases)await act(p.resident,'file',f);
 await update(p.clerk);for(const f of cases)await act(p.clerk,'assess',f);await update(p.reviewer);for(const f of cases)await act(p.reviewer,'review',f);await update(p.resident);
 for(const f of cases.slice(1))await act(p.resident,'collect',f);
 let count=0;p.resident.on('request',r=>{if(r.method()==='POST')count++});const pending=p.resident.waitForResponse(r=>r.request().method()==='POST');await p.resident.locator(selector('collect','qualified')).evaluate(b=>{b.click();b.click()});assert.equal((await pending).status(),200);await p.resident.locator('output').filter({hasText:'服务器已记录'}).waitFor();assert.equal(count,1);
 await open(p.resident);assert.match(await p.resident.locator('pre').innerText(),/培训资格通知/);assert.match(await p.resident.locator('pre').innerText(),/重复缴费月份/);assert.match(await p.resident.locator('pre').innerText(),/行政成本 12 联邦币/);
 for(const page of Object.values(p))for(const [w,h] of [[390,844],[844,390],[768,1024],[1440,900]]){await page.setViewportSize({width:w,height:h});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 const v=await socialInsurancePilot(db).get();assert.equal(v.events.length,16);assert.equal(v.staffMinutes,20);assert.equal(v.administrativeCost,12);assert.equal(v.grantsFormalBenefit,false);assert.ok(Object.values(v.cases).every(c=>c.collected&&c.payout===0));assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');
 t.diagnostic(JSON.stringify({workerd:true,nativeD1:true,actualChromium:true,roles:3,viewports:4,cost:v.administrativeCost,events:v.events.length,formalWrites:0}));
});
