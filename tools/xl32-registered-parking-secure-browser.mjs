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
import {readAuthority} from '../development/society/authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from '../development/society/world63-pop-formal-local-scene-feed.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from '../development/society/world63-formal-motion-encounter.mjs';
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
assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','local-browser-parking-cid','$.generation',1) WHERE kind='people' AND entity_id=?").run(a.id).changes,1);
for(const name of ['world63-pop-formal-durable-candidate','world63-pop-formal-generated-admission-candidate','world63-c38-formal-allocation-candidate','world63-formal-motion-encounter-candidate'])env.db.exec(readFileSync(new URL('../development/society/'+name+'.sql',import.meta.url),'utf8'));
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
const api='/api/world/world63/society',model=fleet.findIndex(q=>q[4]==='v-bean'),price=quoteCar(model).daily;
assert.ok(process.env.LOCAL_TEST_TLS_KEY&&process.env.LOCAL_TEST_TLS_CERT,'Provide loopback-only test TLS files');
let origin,refreshApprovedLocalDoor;const server=createServer({key:readFileSync(process.env.LOCAL_TEST_TLS_KEY),cert:readFileSync(process.env.LOCAL_TEST_TLS_CERT)},async(req,res)=>{try{
 const url=new URL(req.url,origin);assert.equal(url.origin,origin);
 if(url.pathname==='/__fixture-login'){res.writeHead(200,{'Set-Cookie':'__Host-xile_session='+a.token+'; Secure; HttpOnly; Path=/; SameSite=Strict','Cache-Control':'no-store'});res.end('fixture only');return}
 const chunks=[];for await(const c of req)chunks.push(c);
 const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
 let command;
 if(req.method==='POST'&&url.pathname===api){try{command=JSON.parse(Buffer.concat(chunks).toString())}catch{}}
 if(command?.type==='vehicleParking'&&command.op==='preparePickup'&&refreshApprovedLocalDoor){const refresh=refreshApprovedLocalDoor;refreshApprovedLocalDoor=null;await refresh()}
 const out=await edge.fetch(request,env);
 if(command?.type==='vehicleParking'){const data=await out.clone().json();console.log('browser actual parking response',JSON.stringify({op:command.op,status:out.status,error:data.error,parking:data.me?.caravan?.vehicleParking?.status}))}
 res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
}catch(e){console.error(e.message);res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='https://127.0.0.1:'+server.address().port;
const auth={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',cookie:'__Host-xile_session='+a.token,origin};
let browser;
try{
 const rented=await edge.fetch(new Request(origin+api,{method:'POST',headers:auth,body:JSON.stringify({type:'rentCar',model,price,city:0,request:'browser-parking-rent'})}),env);
 assert.equal(rented.status,200,await rented.clone().text());const title=await rented.json();
 const view=await(await edge.fetch(new Request(origin+api,{headers:auth}),env)).json();
 assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
 const world=expand(region(simulate(0)),0,()=>{}),choice=chooseRegisteredDepotBay(world,{city:0,model});
 assert.ok(choice.ok);const bay=choice.pickup;console.log('fixture signed rental and verified actual bay',bay);assert.equal(bay.source,'freight-apron');
 const getContext=async()=>readFormalMotionContext(env,a.id,await readAuthority(env,a.id),formalMotionContextAuthority);
 const ctx=await getContext(),door=[Math.round(bay.door.x),Math.round(bay.door.y)];assert.ok(ctx);
 env.WORLD63_FORMAL_ENCOUNTER_ACTIVE='owner-approved-formal-encounter-v1';
 env.WORLD63_FORMAL_ENCOUNTER_SCOPE=JSON.stringify({approvalId:'local-actual-browser-only',uid:a.id,cid:ctx.actorCid,generation:ctx.actorGeneration,epochId:ctx.epochId,epochAt:ctx.epochAt,anchorPosition:door,topologyHash:ctx.topologyHash,targetOrdinal:1});
 let head=await initializeFormalPlayerMotion(env,{uid:a.id,requestId:'fixture-browser-actual-legal-door'},ctx,{readApprovedAnchor:async subject=>({...subject,topologyHash:ctx.topologyHash,kind:'approved-test-anchor',receiptId:'isolated-browser-actual-door',position:door})},formalMotionEncounterAuthority);assert.equal(head.ok,true,JSON.stringify(head));
 const extra=process.env.CHROMIUM_ARGS_MODULE?(await import(pathToFileURL(process.env.CHROMIUM_ARGS_MODULE).href)).default.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--single-process'].includes(x)):[];
 browser=await chromium.launch({executablePath:chrome,headless:true,args:[...extra,'--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-proxy-server','--disable-gpu']});
 const context=await browser.newContext({viewport:{width:1280,height:820},ignoreHTTPSErrors:true}); // loopback self-signed fixture only
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 const saved={version:1,mode:'national-63',scene:'street',x:Math.round(bay.door.x),y:Math.round(bay.door.y)};
 // Only an isolated known legal, pre-walked door start; not a navigation claim.
 await context.addInitScript(({key,saved})=>{if(!sessionStorage.getItem('fixture-started')){localStorage.setItem(key,JSON.stringify(saved));sessionStorage.setItem('fixture-started','1')}},{key,saved});
 const page=await context.newPage(),errors=[];
 assert.ok((await page.goto(origin+'/__fixture-login')).ok());
 page.on('pageerror',e=>errors.push(e.message));
 const snapshot=()=>page.evaluate(()=>{const d=document.querySelector('#game')?.dataset;return d&&{x:+d.x,y:+d.y,car:d.car==='true',model:d.model,ground:d.driveSurface,heading:+d.heading,speed:d.speed,status:document.querySelector('#status')?.textContent}});
 await page.goto(origin+'/open-world',{waitUntil:'commit',timeout:120000});
 await page.waitForFunction(({x,y})=>{const d=document.querySelector('#game')?.dataset;return document.body?.hasAttribute('data-world63-owner-play')&&d&&+d.x===x&&+d.y===y},{x:saved.x,y:saved.y},{timeout:180000});
 console.log('actual map/door',await snapshot());
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#civic');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#society nav button')].some(b=>b.textContent.includes('车队')&&!b.disabled&&b.getBoundingClientRect().width>0),{},{timeout:90000});
 assert.equal(await page.evaluate(()=>{const b=[...document.querySelectorAll('#society nav button')].find(b=>b.textContent.includes('车队')&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true}),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#society section button')].some(b=>b.textContent==='导航去提车'&&!b.disabled&&b.getBoundingClientRect().width>0));
 assert.equal(await page.evaluate(()=>{const b=[...document.querySelectorAll('#society section button')].find(b=>b.textContent==='导航去提车'&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true}),true);
 const active=await getContext();head=await stepFormalPlayerMotion(env,a.id,{requestId:crypto.randomUUID(),expectedSeq:head.head.seq,direction:'hold'},active,formalMotionEncounterAuthority);assert.equal(head.ok,true,JSON.stringify(head));
 console.log('actual fixture authoritative foot receipt issued');
 refreshApprovedLocalDoor=async()=>{const p=env.db.prepare('SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=?').get(a.id);assert.equal(p.room,'street');assert.equal(p.vehicle,0);assert.ok(Math.hypot(p.x-door[0],p.y-door[1])<=2);const q=await getContext();head=await stepFormalPlayerMotion(env,a.id,{requestId:crypto.randomUUID(),expectedSeq:head.head.seq,direction:'hold'},q,formalMotionEncounterAuthority);assert.equal(head.ok,true,JSON.stringify(head));console.log('local test only: real current authorized door hold refreshed immediately at UI request')};
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#vehicle');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.car==='true'&&document.querySelector('#game')?.dataset.model==='v-bean',{},{timeout:90000});
 const boarded=await snapshot();console.log('actual boarded',boarded);assert.deepEqual([boarded.x,boarded.y],[bay.x,bay.y]);assert.equal(boarded.car,true);

 const get=async()=>await(await edge.fetch(new Request(origin+api,{headers:auth}),env)).json();
 for(let i=0;i<60&&(await get()).me.caravan.vehicleParking?.status!=='driving';i++)await page.waitForTimeout(1000);
 assert.equal((await get()).me.caravan.vehicleParking?.status,'driving');
 await page.waitForTimeout(1500);await page.evaluate(()=>document.activeElement?.blur());
 let reversing=false;for(let i=0;i<45;i++){
   const current=await snapshot(),offset=current.x-bay.x,wantReverse=offset>19;
   if(wantReverse!==reversing){await page.keyboard.press('r');reversing=wantReverse}
   await page.keyboard.press('w',{delay:30});await page.keyboard.press('Space',{delay:100});await page.waitForTimeout(300);
   const q=await snapshot();console.log('physical drive',i,q);
   if(Math.hypot(q.x-bay.x,q.y-bay.y)>=5&&Math.hypot(q.x-bay.x,q.y-bay.y)<=19)break;
   assert.ok(Math.hypot(q.x-bay.x,q.y-bay.y)<=120,'candidate drifted beyond test apron approach')
 }
 const parkedAt=await snapshot();assert.ok(Math.hypot(parkedAt.x-bay.x,parkedAt.y-bay.y)>=5&&Math.hypot(parkedAt.x-bay.x,parkedAt.y-bay.y)<=19);
 await page.waitForTimeout(1200);
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#vehicle');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.car==='false',{},{timeout:90000});
 const left=await snapshot(),stored=await get();assert.equal(stored.me.caravan.vehicleParking?.status,'parked');
 assert.deepEqual([stored.me.caravan.vehicleParking.pose.x,stored.me.caravan.vehicleParking.pose.y],[parkedAt.x,parkedAt.y]);
 assert.equal(stored.me.caravan.plate,title.me.caravan.plate);assert.equal(stored.account.deposit,title.account.deposit);
 console.log('actual persisted parked',parkedAt,left,stored.me.caravan.vehicleParking);
 console.log('before reload actual visual pose',await page.evaluate(key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}},key));
 let reloadNetwork=[];page.on('response',r=>{if(r.url().includes('/api/world/world63/society')&&reloadNetwork.length<20)reloadNetwork.push({status:r.status(),method:r.request().method(),path:new URL(r.url()).pathname})});
 await page.reload({waitUntil:'commit',timeout:120000});console.log('reload committed');
 try{await page.waitForFunction(({x,y})=>{const d=document.querySelector('#game')?.dataset;return d&&d.car!=='true'&&+d.x===x&&+d.y===y&&document.querySelector('#dashboard')?.hidden&&!document.body.hasAttribute('data-world63-map-loading')},{x:left.x,y:left.y},{timeout:180000});}catch(e){console.log('reload first failure',await page.evaluate(()=>({dataset:document.querySelector('#game')?.dataset&&({...document.querySelector('#game').dataset}),loading:document.body.hasAttribute('data-world63-map-loading'),body:document.body.innerText.slice(0,900),url:location.pathname})),errors,reloadNetwork);throw e}
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#civic');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#society nav button')].some(b=>b.textContent.includes('车队')&&!b.disabled&&b.getBoundingClientRect().width>0));
 assert.equal(await page.evaluate(()=>{const b=[...document.querySelectorAll('#society nav button')].find(b=>b.textContent.includes('车队')&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true}),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#society section button')].some(b=>b.textContent==='导航去提车'&&!b.disabled&&b.getBoundingClientRect().width>0));
 assert.equal(await page.evaluate(()=>{const b=[...document.querySelectorAll('#society section button')].find(b=>b.textContent==='导航去提车'&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true}),true);
 assert.equal(await page.evaluate(()=>{const b=document.querySelector('#vehicle');if(!b||b.disabled||!b.getBoundingClientRect().width)return false;b.click();return true}),true);
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.car==='true',{},{timeout:90000});
 const reboard=await snapshot();assert.deepEqual([reboard.x,reboard.y],[parkedAt.x,parkedAt.y]);for(let i=0;i<60&&(await get()).me.caravan.vehicleParking?.status!=='driving';i++)await page.waitForTimeout(1000);const end=await get();assert.equal(end.me.caravan.vehicleParking?.status,'driving');assert.equal(end.me.caravan.vehicleParking?.revision,4);
 assert.equal(end.me.caravan.plate,title.me.caravan.plate);assert.equal(end.account.deposit,title.account.deposit);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({candidate:'isolated source; signed actual browser',first:[bay.x,bay.y],parked:[parkedAt.x,parkedAt.y],reboard:[reboard.x,reboard.y],sameTitle:true,unchangedBalance:true,errors}));
}finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close()}
