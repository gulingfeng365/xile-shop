// Real Chromium operation of an isolated source-built candidate. This does
// not claim official website acceptance. All accounts/positions are disposable.
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
const require=createRequire(import.meta.url),{chromium}=process.env.PLAYWRIGHT_TEST_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_TEST_MODULE).href):require('playwright');
const [,,bundle,chrome='/usr/bin/chromium']=process.argv;
assert.ok(bundle);assert.equal(process.env.CITY_NATIONAL,'1');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),a=await guest(env.db,500000),base=3600000;let start=Date.now(),formal=false;
env.WORLD63_DUAL_PHASE='isolated-v1';
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:base+Math.floor((Date.now()-start)*1.5),rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:Date.now()-start});
await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.firm',8,'$.role',0) WHERE kind='people' AND entity_id=?").run(a.id).changes,1);
assert.equal(env.db.prepare("UPDATE society_entities SET body=json_insert(body,'$.staff[#]',?) WHERE kind='firms' AND entity_id='8'").run(a.id).changes,1);
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
const api='/api/world/world63/society',model=fleet.findIndex(q=>q[4]==='v-tow'),price=quoteCar(model).daily;
assert.ok(process.env.LOCAL_TEST_TLS_KEY&&process.env.LOCAL_TEST_TLS_CERT,'Provide loopback-only test TLS files');
let origin;const server=createServer({key:readFileSync(process.env.LOCAL_TEST_TLS_KEY),cert:readFileSync(process.env.LOCAL_TEST_TLS_CERT)},async(req,res)=>{try{
 const url=new URL(req.url,origin);assert.equal(url.origin,origin);
 if(url.pathname==='/__fixture-login'){res.writeHead(200,{'Set-Cookie':'__Host-xile_session='+a.token+'; Secure; HttpOnly; Path=/; SameSite=Strict','Cache-Control':'no-store'});res.end('fixture only');return}
 const chunks=[];for await(const c of req)chunks.push(c);
 const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
 const out=await edge.fetch(request,env);res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
}catch(e){console.error(e.message);res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='https://127.0.0.1:'+server.address().port;
const auth={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',cookie:'__Host-xile_session='+a.token,origin};
let browser;
try{
 const rented=await edge.fetch(new Request(origin+api,{method:'POST',headers:auth,body:JSON.stringify({type:'rentCar',model,price,city:0,request:'browser-heavy-yard-rent'})}),env);
 assert.equal(rented.status,200,await rented.clone().text());const title=await rented.json();
 const view=await(await edge.fetch(new Request(origin+api,{headers:auth}),env)).json();
 assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
 const world=expand(region(simulate(0)),0,()=>{}),choice=chooseRegisteredDepotBay(world,{city:0,model});
 assert.ok(choice.ok);const bay=choice.pickup;console.log('fixture signed rental and verified actual bay',bay);assert.equal(bay.source,'heavy-freight-apron');
 const extra=process.env.CHROMIUM_ARGS_MODULE?(await import(pathToFileURL(process.env.CHROMIUM_ARGS_MODULE).href)).default.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--single-process'].includes(x)):[];
 browser=await chromium.launch({executablePath:chrome,headless:true,args:[...extra,'--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-proxy-server',...(process.env.SOFTWARE_GPU_COMPARATOR==='1'?['--disable-gpu']:[])]});
 const context=await browser.newContext({viewport:{width:1280,height:820},ignoreHTTPSErrors:true}); // loopback self-signed fixture only
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const saved={version:1,mode:'national-63',scene:'street',x:Math.round(bay.door.x),y:Math.round(bay.door.y)};
 // Only an isolated known legal, pre-walked door start; not a navigation claim.
 await context.addInitScript(({key,saved})=>localStorage.setItem(key,JSON.stringify(saved)),{key,saved});
 const page=await context.newPage(),errors=[];
 assert.ok((await page.goto(origin+'/__fixture-login')).ok());
 page.on('pageerror',e=>errors.push(e.message));
 const snapshot=()=>page.evaluate(()=>{const d=document.querySelector('#game')?.dataset;return d&&{x:+d.x,y:+d.y,car:d.car==='true',model:d.model,ground:d.driveSurface,heading:+d.heading,speed:d.speed,status:document.querySelector('#status')?.textContent}});
 await page.goto(origin+'/open-world',{waitUntil:'commit',timeout:120000});
 await page.waitForFunction(({x,y})=>{const d=document.querySelector('#game')?.dataset;return document.body?.hasAttribute('data-world63-owner-play')&&d&&+d.x===x&&+d.y===y},{x:saved.x,y:saved.y},{timeout:180000});
 console.log('actual map/door',await snapshot());
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#civic');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#society nav button')].some(b=>b.textContent.includes('车队')&&!b.disabled&&b.getBoundingClientRect().width>0));
 assert.equal(await page.evaluate(()=>{const b=[...document.querySelectorAll('#society nav button')].find(b=>b.textContent.includes('车队')&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true}),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#society section button')].some(b=>b.textContent==='导航去提车'&&!b.disabled&&b.getBoundingClientRect().width>0));
 assert.equal(await page.evaluate(()=>{const b=[...document.querySelectorAll('#society section button')].find(b=>b.textContent==='导航去提车'&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true}),true);
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#vehicle');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.car==='true'&&document.querySelector('#game')?.dataset.model==='v-tow',{},{timeout:90000});
 const boarded=await snapshot();console.log('actual boarded',boarded);assert.deepEqual([boarded.x,boarded.y],[bay.x,bay.y]);assert.equal(boarded.car,true);
 await page.evaluate(()=>{window.__heavyFixtureKeys=[];window.addEventListener('keydown',e=>window.__heavyFixtureKeys.push({key:e.key,code:e.code}),{capture:true})});
 await page.evaluate(()=>{document.activeElement?.blur()});
 await page.evaluate(()=>{window.__hf=0;const frame=()=>{window.__hf++;requestAnimationFrame(frame)};requestAnimationFrame(frame)});

 // Read-only DevTools CPU sampler; do not change game time, input, or animation.
 const cdp=await context.newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Performance.enable');
 const before=await cdp.send('Performance.getMetrics'),beg=Date.now();await cdp.send('Profiler.start');
 await page.keyboard.down('w');await page.waitForTimeout(25000);await page.keyboard.up('w');
 const result=await cdp.send('Profiler.stop'),after=await cdp.send('Performance.getMetrics');
 const p=result.profile,nodes=new Map(p.nodes.map(x=>[x.id,x])),parents=new Map(),weights=new Map();for(const n of p.nodes)for(const c of n.children??[])parents.set(c,n.id);
 for(let i=0;i<(p.samples??[]).length;i++){const id=p.samples[i];weights.set(id,(weights.get(id)??0)+(p.timeDeltas?.[i]??1000));}
 const selected=[...weights.entries()].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([id,us])=>{let a=nodes.get(id),stack=[];for(let t=id;t&&stack.length<8;t=parents.get(t)){const q=nodes.get(t)?.callFrame;stack.push(q?.functionName||'(anonymous)')}return {name:a.callFrame.functionName,url:a.callFrame.url.replace(origin,''),line:a.callFrame.lineNumber+1,ms:Math.round(us/1000),stack}});
 const metrics=(before,after)=>{const b=new Map(before.metrics.map(x=>[x.name,x.value]));return Object.fromEntries(after.metrics.filter(x=>/Duration|Heap|Nodes|Frames|Count|Time/.test(x.name)).map(x=>[x.name,x.value-(b.get(x.name)??0)]))};
 console.log('ACTUAL_PROFILE',JSON.stringify({elapsed:Date.now()-beg,frames:await page.evaluate(()=>window.__hf),pose:await snapshot(),errors,metrics:metrics(before,after),selected}));
}finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close()}
