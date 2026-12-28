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
import {connections,terminals} from '../site/city2d-hubs.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {resolveParkingRailExit} from '../development/society/world63-parking-arrival-anchor.mjs';
import {expand} from '../site/city2d-roam.js';
const require=createRequire(import.meta.url),{chromium}=process.env.PLAYWRIGHT_TEST_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_TEST_MODULE).href):require('playwright');
const [,,bundle,chrome='/usr/bin/chromium']=process.argv;
assert.ok(bundle);assert.equal(process.env.CITY_NATIONAL,'1');
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env=sandbox(),a=await guest(env.db,500000),base=3600000;let start=Date.now(),formal=false,worldOffset=0,motionOffset=0;
env.WORLD63_DUAL_PHASE='isolated-v1';
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:base+worldOffset+Math.floor((Date.now()-start)*1.5),rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motionOffset+Date.now()-start});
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

 const call=async(command,suffix='')=>{const r=await edge.fetch(new Request(origin+api+suffix,{method:'POST',headers:auth,body:JSON.stringify(command)}),env);const q=await r.json();assert.equal(r.status,200,JSON.stringify(q.error));return q};
 const line=connections.find(q=>q.name==='G102'),from='松泽湖站',to='喜乐西站',dep=terminals.find(q=>q.name===from),arr=terminals.find(q=>q.name===to);
 const fromRoom='metro-'+blockKey(dep.i,dep.j)+':1',stationId='metro-'+blockKey(arr.i,arr.j);
 // Real signed ordinary local fixture: actual gate, real ticket and journey.
 // Only the authorized disposable clock is advanced to avoid waiting an intercity train.
 await call({room:fromRoom,x:metro2Gate.x,y:metro2Gate.y,vehicle:false,style:'',driving:false},'/presence');
 const boarded=await call({type:'railLife',op:'board',line:line.name,from,to,request:'actual-local-rail-board'});
 assert.ok(boarded.me.railJourney.id);
 worldOffset=Math.round(line.seconds*1500)+5000;motionOffset=boarded.me.railJourney.arriveMotion+1000;
 const arrived=await call({type:'railLife',op:'arrive',line:line.name,journey:boarded.me.railJourney.id,request:'actual-local-rail-arrive'});
 assert.equal(arrived.me.railJourney,undefined);assert.ok(arrived.me.railHistory[0].id);
 const exit=resolveParkingRailExit(world,to,line.name,from);assert.ok(exit);
 assert.equal(env.WORLD63_FORMAL_ENCOUNTER_ACTIVE,undefined);
 console.log('real normal rail receipt + isolated clock, actual station',exit);
 browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-proxy-server','--disable-gpu']});
 const context=await browser.newContext({viewport:{width:1280,height:820},ignoreHTTPSErrors:true});
 const key='xile.world63.visual-return.v1:'+view.visualReturnScope;
 // Authorized test fixture starts inside the station of the actual committed
 // arrival; this does not claim the browser itself travelled aboard that train.
 const saved={version:2,mode:'national-63',scene:'indoor',locationId:stationId,floor:1,x:420,y:470,streetX:exit.position[0],streetY:exit.position[1]};
 await context.addInitScript(({key,saved})=>{if(!sessionStorage.getItem('fixture-started')){localStorage.setItem(key,JSON.stringify(saved));sessionStorage.setItem('fixture-started','1')}},{key,saved});
 const page=await context.newPage(),errors=[];assert.ok((await page.goto(origin+'/__fixture-login')).ok());page.on('pageerror',e=>errors.push(e.message));
 const get=async()=>await(await edge.fetch(new Request(origin+api,{headers:auth}),env)).json();
 const snap=()=>page.evaluate(()=>{const d=document.querySelector('#game')?.dataset;return {x:+d.x,y:+d.y,room:d.location,near:d.near,status:document.querySelector('#status')?.textContent}});
 await page.goto(origin+'/open-world',{waitUntil:'commit',timeout:120000});
 try{await page.waitForFunction(id=>{const d=document.querySelector('#game')?.dataset;return document.body?.hasAttribute('data-world63-owner-play')&&d?.location===id&&!document.body.hasAttribute('data-world63-map-loading')},stationId,{timeout:180000})}catch(e){console.log('first failed step',await snap(),errors);throw e}
 console.log('actual browser inside arrived station',await snap());
 await page.waitForFunction(()=>[...document.querySelectorAll('#places button')].some(b=>b.textContent==='出站后正式步行提车'&&!b.disabled),{},{timeout:30000});
 for(let i=0;i<8;i++){const p=await snap();if(p.near==='exit'&&Math.hypot(p.x-420,p.y-499)<=22)break;await page.keyboard.press('ArrowDown',{delay:100});await page.waitForTimeout(100)}
 console.log('browser walked to actual exit',await snap());
 await page.getByRole('button',{name:'出站后正式步行提车',exact:true}).click();
 await page.waitForFunction(({x,y})=>{const d=document.querySelector('#game')?.dataset;return d?.location==='street'&&+d.x===x&&+d.y===y},{x:exit.position[0],y:exit.position[1]},{timeout:90000});
 const initial=await get();assert.deepEqual(initial.me.caravan.vehicleParking.footHead.position,exit.position);
 console.log('browser actual exited and authority started',await snap());
 let moved=false;for(const dir of ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']){
  await page.keyboard.down(dir);await page.waitForTimeout(1100);await page.keyboard.up(dir);await page.waitForTimeout(500);
  const data=await get(),h=data.me.caravan.vehicleParking.footHead;if(Math.hypot(h.position[0]-exit.position[0],h.position[1]-exit.position[1])>0){const p=await snap();assert.deepEqual([p.x,p.y],h.position);console.log('actual signed directional foot step',h);moved=true;break}
 }
 assert.ok(moved,'no real legal direction moved');const after=await get();
 assert.deepEqual(after.me.caravan.vehicleParking.pose,{x:bay.x,y:bay.y,angle:bay.heading});assert.equal(after.account.deposit,arrived.account.deposit);assert.equal(after.me.caravan.plate,title.me.caravan.plate);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({actualBrowserStationExit:true,actualDirectionStep:true,heldOrdinaryTitleUnmoved:true,noExtraCharge:true,noSpecialScope:true,errors}));
}finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close()}
