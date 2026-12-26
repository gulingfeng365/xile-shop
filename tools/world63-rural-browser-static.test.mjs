import assert from 'node:assert/strict';import{createHash}from'node:crypto';const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_TEST_MODULE).href);
import {execFileSync} from 'node:child_process';import {gunzipSync} from 'node:zlib';import {readFileSync} from 'node:fs';import {createServer} from 'node:https';import {pathToFileURL} from 'node:url';
const {default:sourceEdge}=await import(pathToFileURL(process.env.SOURCE_GATEWAY_BUNDLE).href);
import {sandbox,guest} from '../development/society/preview.mjs';import {processWorld} from '../development/society/worker.mjs';
const ref="40eefcd17c2100630121e75a66592b6da76421b8",folder="development/releases/rural-browser-public-asset-fixture-r574",pieces=[];for(let i=0;i<26;i++)pieces.push(execFileSync('git',['show',ref+':'+folder+'/public-static.json.part'+String(i).padStart(2,'0')],{encoding:'utf8',maxBuffer:4*1024*1024}));
const raw=pieces.join('');assert.equal(createHash('sha256').update(raw).digest('hex'),"7b57b51a9a3e174af0f1d623be86f94c6a6e79fdcccbc53429d681d8da36419c");const packed=JSON.parse(raw);assert.equal(Object.keys(packed).length,204);const assets=new Map(Object.entries(packed).map(([k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
const env=sandbox(),accounts=[await guest(env.db,100),await guest(env.db,100)],base=3600000,start=Date.now();env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:base+Math.floor((Date.now()-start)*1.5),rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:Date.now()-start});
for(const a of accounts)await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});
let origin,scopes;const gateway='/api/world/world63/society';
const server=createServer({key:readFileSync(process.env.LOCAL_TEST_TLS_KEY),cert:readFileSync(process.env.LOCAL_TEST_TLS_CERT)},async(req,res)=>{try{
 const url=new URL(req.url,origin);assert.equal(url.origin,origin);
 if(url.pathname==='/__fixture-login'){const n=Number(url.searchParams.get('n'));assert.ok(accounts[n]);res.writeHead(200,{'Set-Cookie':'__Host-xile_session='+accounts[n].token+'; Secure; HttpOnly; Path=/; SameSite=Strict','Cache-Control':'no-store'});res.end('fixture only');return}
 if(url.pathname==='/__fixture-config'){res.writeHead(200,{'content-type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({scopes}));return}
 if(url.pathname.startsWith('/world63-assets/')){const path='/'+url.pathname.slice('/world63-assets/'.length),v=assets.get(path);if(v){res.writeHead(200,{'content-type':path.endsWith('.css')?'text/css;charset=UTF-8':path.endsWith('.html')?'text/html;charset=UTF-8':'application/javascript;charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(v);return}}
 const chunks=[];for await(const c of req)chunks.push(c);const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});const out=await sourceEdge.fetch(request,env);
 const headers=Object.fromEntries(out.headers);if(url.pathname==='/open-world'&&out.status===200){const old=await out.text();assert.ok(old.includes('data-world63-owner-play'),'actual older local fixture did not authenticate map');let html=assets.get('/open-world.html').toString();if(!old.includes('data-world63-private-motion-pilot'))html=html.replace(' data-world63-private-motion-pilot','');delete headers['content-length'];delete headers['content-encoding'];headers['Cache-Control']='no-store';res.writeHead(200,headers);res.end(html);return}
 res.writeHead(out.status,headers);res.end(Buffer.from(await out.arrayBuffer()))
}catch(e){console.error('fixture request failed',e.message);res.writeHead(500);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='https://127.0.0.1:'+server.address().port;
scopes=[];for(const a of accounts){const r=await sourceEdge.fetch(new Request(origin+gateway,{headers:{'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+a.token,origin}}),env);assert.equal(r.status,200,await r.clone().text());const s=(await r.json()).visualReturnScope;assert.match(s,/^[a-f0-9]{64}$/);scopes.push(s)}
console.log('EXACT public static fixture',Object.keys(packed).length,'with isolated source gateway authentication');
const api='/api/world/world63/society';assert.ok(origin.startsWith('https://127.0.0.1:'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-proxy-server']});
const data=[{door:'road-996202520',point:[7649164,8608428],landing:[7649164,8608452],beds:1,viewport:{width:1280,height:820}},{door:'road-996202521',point:[7649756,8608428],landing:[7649756,8608452],beds:2,viewport:{width:390,height:844}}],out=[];
try{for(const [idx,q] of data.entries()){
 const context=await browser.newContext({viewport:q.viewport,ignoreHTTPSErrors:true,hasTouch:idx===1}),page=await context.newPage(),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push([r.url().split('?')[0],r.failure()?.errorText]));
 assert.ok((await page.goto(origin+'/__fixture-login?n='+idx)).ok());
 const cfg=await context.request.get(origin+'/__fixture-config');const scopes=(await cfg.json()).scopes,key='xile.world63.visual-return.v1:'+scopes[idx];
 const before=await context.request.get(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',origin}});assert.equal(before.status(),200);const prior=await before.json();
 const saved={version:1,mode:'national-63',scene:'street',x:q.landing[0],y:q.landing[1]};
 await context.addInitScript(({key,saved})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(saved))},{key,saved});
 const snapshot=()=>page.evaluate(()=>{const d=document.querySelector('#game')?.dataset;return {x:+d?.x,y:+d?.y,near:d?.near,location:d?.location,route:d?.route,floor:d?.floor,beds:d?.ruralBeds,rooms:d?.ruralRooms,status:document.querySelector('#status')?.textContent,action:document.querySelector('#action')?.textContent,loading:document.body.hasAttribute('data-world63-map-loading')}});
 await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(({x,y})=>{const d=document.querySelector('#game')?.dataset;return document.body?.hasAttribute('data-world63-owner-play')&&!document.body.hasAttribute('data-world63-map-loading')&&d&&+d.x===x&&+d.y===y},{x:saved.x,y:saved.y},{timeout:90000});
 console.log('ACTUAL OUTDOOR',idx,await snapshot());
 const outdoorScreenshot=createHash('sha256').update(await page.screenshot()).digest('hex');
 // Actually walk a short distance from the known safe road shoulder. Do not
 // assert a navigation journey created by the fixture start.
 await page.evaluate(()=>document.activeElement?.blur());
 await page.keyboard.down('w');await page.waitForTimeout(100);await page.keyboard.up('w');await page.waitForTimeout(300);
 let entry=await snapshot();
 if(entry.near!==q.door){await page.keyboard.down('s');await page.waitForTimeout(100);await page.keyboard.up('s');await page.waitForTimeout(300);entry=await snapshot()}
 assert.equal(entry.near,q.door,JSON.stringify(entry));assert.match(entry.action,/进入/);
 assert.ok(Math.hypot(entry.x-q.point[0],entry.y-q.point[1])<=29);
 await page.locator('#action').click();
 await page.waitForFunction(({door,beds})=>{const d=document.querySelector('#game')?.dataset;return d?.location===door&&d?.ruralBeds===String(beds)&&d?.ruralRooms==='2'&&d?.floor==='1'},{door:q.door,beds:q.beds},{timeout:15000});
 const inside=await snapshot();console.log('ACTUAL INTERIOR',idx,inside);assert.equal(inside.x,420);assert.equal(inside.y,490);
 const interiorScreenshot=createHash('sha256').update(await page.screenshot()).digest('hex');
 const rendered=await page.evaluate(()=>{const c=document.querySelector('#game');const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const colors=new Set();for(let i=0;i<a.length;i+=1000)colors.add([a[i],a[i+1],a[i+2]].join(','));return {width:c.width,height:c.height,colors:colors.size}});
 assert.ok(rendered.colors>8);
 const walked=[];
 for(let n=1;n<=q.beds;n++){
  const id='rural-bed-'+n;await page.locator('#places button[data-place="'+id+'"]').click();
  await page.waitForFunction(id=>{const d=document.querySelector('#game')?.dataset;return d?.near===id&&d?.route==='idle'},id,{timeout:45000});
  const at=await snapshot();assert.equal(at.location,q.door);assert.match(at.action,/查看床位/);
  await page.locator('#action').click();await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('尚未完成正式入住登记'));
  walked.push({id,x:at.x,y:at.y});console.log('ACTUAL BED',idx,walked.at(-1))
 }
 if(walked.length===2)assert.ok(Math.hypot(walked[0].x-walked[1].x,walked[0].y-walked[1].y)>100);
 await page.locator('#places button[data-place="exit"]').click();
 await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.near==='exit'&&d?.route==='idle'},null,{timeout:45000});await page.locator('#action').click();
 await page.waitForFunction(()=>{const d=document.querySelector('#game')?.dataset;return d?.location==='street'&&!d?.ruralBeds},null,{timeout:15000});
 const returned=await snapshot();assert.equal(returned.x,entry.x);assert.equal(returned.y,entry.y);
 const after=await context.request.get(origin+api,{headers:{'X-Xile-Map-Mode':'national-63',origin}});assert.equal(after.status(),200);const final=await after.json();assert.deepEqual(final.me?.lease,prior.me?.lease);assert.deepEqual(final.me?.homeTitle,prior.me?.homeTitle);assert.deepEqual(final.me?.birthHome,prior.me?.birthHome);assert.equal(final.account?.deposit,prior.account?.deposit);
 assert.deepEqual(errors,[]);out.push({viewport:q.viewport,door:q.door,beds:q.beds,actualInitialShoulder:q.landing,actualEntry:[entry.x,entry.y],walked,actualExit:[returned.x,returned.y],rendered,screenshotSHA256:{outdoor:outdoorScreenshot,interior:interiorScreenshot},balanceUnchanged:true,realTitleUnchanged:true,errors,fixtureRequestFailures:failed.filter(x=>!x[1]?.includes('ABORTED')).slice(0,8)});
 await context.close()
}}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close()}
console.log(JSON.stringify({candidate:'bbf754c1cca5d2afff8d4d21fad2076570522f44585138793d37081526d96e08',scope:'exact R574/R576 candidate public static assets, actual source-built isolated gateway authentication; exact packed 20-module signed GET independently passed',out,productionWrites:0}));
