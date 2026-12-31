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
const env=sandbox(),a=await guest(env.db,500000),victim=await guest(env.db,500000),city=Number(process.env.TEST_CITY??'1'),base=3*3600000;let start=Date.now(),formal=false;
env.WORLD63_DUAL_PHASE='isolated-v1';
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:base+Math.floor((Date.now()-start)*1.5),rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:Date.now()-start});
for(const who of [a,victim])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.firm',?,'$.role',0) WHERE kind='people' AND entity_id=?").run(city*12+8,a.id).changes,1);
assert.equal(env.db.prepare("UPDATE society_entities SET body=json_insert(body,'$.staff[#]',?) WHERE kind='firms' AND entity_id=?").run(a.id,String(city*12+8)).changes,1);
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
const api='/api/world/world63/society',model=fleet.findIndex(q=>q[4]==='v-tow'),price=quoteCar(model).daily;
assert.ok(process.env.LOCAL_TEST_TLS_KEY&&process.env.LOCAL_TEST_TLS_CERT,'Provide loopback-only test TLS files');
let origin;const operations=[];const server=createServer({key:readFileSync(process.env.LOCAL_TEST_TLS_KEY),cert:readFileSync(process.env.LOCAL_TEST_TLS_CERT)},async(req,res)=>{try{
 const url=new URL(req.url,origin);assert.equal(url.origin,origin);
 if(url.pathname==='/__fixture-login'){res.writeHead(200,{'Set-Cookie':'__Host-xile_session='+a.token+'; Secure; HttpOnly; Path=/; SameSite=Strict','Cache-Control':'no-store'});res.end('fixture only');return}
 const chunks=[];for await(const c of req)chunks.push(c);
 const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
 const out=await edge.fetch(request,env);if(req.method==='POST')try{const q=JSON.parse(Buffer.concat(chunks).toString());if(q.type==='vehicleWater')operations.push({op:q.op,status:out.status,revision:q.revision,...(out.status>=400?{error:(await out.clone().json()).error}:{})})}catch{}res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
}catch(e){console.error(e.message);res.writeHead(500);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='https://127.0.0.1:'+server.address().port;
const auth={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',cookie:'__Host-xile_session='+a.token,origin};
let browser;
try{
 const rented=await edge.fetch(new Request(origin+api,{method:'POST',headers:auth,body:JSON.stringify({type:'rentCar',model,price,city,request:'browser-auto-rescue-tow-rent'})}),env);
 assert.equal(rented.status,200,await rented.clone().text());const title=await rented.json();
 const view=await(await edge.fetch(new Request(origin+api,{headers:auth}),env)).json();
 assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
 const world=expand(region(simulate(0)),0,()=>{}),choice=chooseRegisteredDepotBay(world,{city,model});
 assert.ok(choice.ok);const bay=choice.pickup;console.log('fixture signed rental and verified actual bay',bay);assert.equal(bay.source,'heavy-freight-apron');
 const otherModel=fleet.findIndex(x=>x[4]==='v-bean'),otherAuth={...auth,cookie:'__Host-xile_session='+victim.token};
 const other=await edge.fetch(new Request(origin+api,{method:'POST',headers:otherAuth,body:JSON.stringify({type:'rentCar',model:otherModel,price:quoteCar(otherModel).daily,city,request:'browser-auto-rescue-victim-rent'})}),env);assert.equal(other.status,200,await other.clone().text());const targetTitle=(await other.json()).me.caravan;
 const target={x:Math.round(bay.x-Math.cos(bay.heading)*Number(process.env.HAUL_GAP??124)),y:Math.round(bay.y-Math.sin(bay.heading)*Number(process.env.HAUL_GAP??124)),angle:bay.heading};
 // This disposable fixture begins with an existing dry-shore rescue request;
 // not a claim to have submerged or recovered a vehicle during this test.
 const incident={stage:'rescue-requested',revision:4,entry:target,pose:target,shoreRecoveredAt:base};
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',78,'$.caravan.waterIncident',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify(incident),victim.id).changes,1);
 const extra=process.env.CHROMIUM_ARGS_MODULE?(await import(pathToFileURL(process.env.CHROMIUM_ARGS_MODULE).href)).default.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--single-process'].includes(x)):[];
 browser=await chromium.launch({executablePath:chrome,headless:true,args:[...extra,'--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-proxy-server','--disable-gpu']});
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

 // Explicit actual claim, not a checkpoint button. The existing UI
 // synchronizes true current driving presence before its signed claim.
 const tap=async(selector,label)=>{await page.waitForFunction(({selector,label})=>[...document.querySelectorAll(selector)].some(b=>b.textContent.includes(label)&&!b.disabled&&b.getBoundingClientRect().width>0),{selector,label},{timeout:90000});assert.equal(await page.evaluate(({selector,label})=>{const b=[...document.querySelectorAll(selector)].find(b=>b.textContent.includes(label)&&!b.disabled&&b.getBoundingClientRect().width>0);if(!b)return false;b.click();return true},{selector,label}),true)};
 await tap('#civic','城市生活');await tap('#society nav button','车队');await tap('#society section button','驾驶清障车认领');
 const read=async(who=auth)=>await(await edge.fetch(new Request(origin+api,{headers:who}),env)).json();
 let assigned;for(let i=0;i<80;i++){await page.waitForTimeout(500);const view=await read();assigned=view.vehicleRescueBoard?.find(q=>q.plate===targetTitle.plate);if(assigned?.stage==='claimed')break;}
 assert.equal(assigned?.stage,'claimed','real UI claim not accepted');assert.ok(assigned.dispatch.last);assert.equal(assigned.dispatch.checkpoints,0);
 console.log('actual UI claimed',JSON.stringify({stage:assigned.stage,revision:assigned.revision,last:assigned.dispatch.last,operations}));
 await tap('#society section button','确认实际到达干岸');let arrived;for(let i=0;i<80;i++){await page.waitForTimeout(500);const view=await read();arrived=view.vehicleRescueBoard?.find(q=>q.plate===targetTitle.plate);if(arrived?.stage==='arrived')break;}
 assert.equal(arrived?.stage,'arrived','actual same-location arrival not accepted');
 await tap('#society section button','核验登记车库并开始拖运');let hauling;for(let i=0;i<80;i++){await page.waitForTimeout(500);const view=await read();hauling=view.vehicleRescueBoard?.find(q=>q.plate===targetTitle.plate);if(hauling?.stage==='hauling')break;}
 assert.equal(hauling?.stage,'hauling','actual initial coupling not accepted');assert.deepEqual(hauling.pose,target);assert.ok(hauling.depot.key);console.log('actual UI hauling',JSON.stringify({stage:hauling.stage,revision:hauling.revision,last:hauling.dispatch.last,target,operations}));
 await page.waitForFunction(()=>document.querySelector('#society form button[aria-label="关闭"]')?.getBoundingClientRect().width>0,{},{timeout:90000});
 await page.locator('#society form button[aria-label="关闭"]').click({timeout:90000});
 await page.evaluate(()=>{document.activeElement?.blur();window.__hf=0;const f=()=>{window.__hf++;requestAnimationFrame(f)};requestAnimationFrame(f)});
 await page.keyboard.down('w');
 const turnTest=process.env.TURN_TEST==='1';let success=false,last,stalls=0,obstruction='',turning=false;
 try{for(let i=0;i<180;i++){await page.waitForTimeout(1000);last=await snapshot();if(turnTest&&!turning&&Math.hypot(last.x-boarded.x,last.y-boarded.y)>=12){turning=true;await page.keyboard.down('a')}if(i%3===0)console.log('actual drive',i,last,operations,await page.evaluate(()=>window.__hf));if(operations.some(q=>q.op==='haulCheckpoint'&&q.status===200)){success=true;break}if(operations.some(q=>q.op==='haulCheckpoint'&&q.status!==200))break;if(last.status?.includes('接触到行人')||last.status?.includes('与另一辆车接触')){const key=last.x+':'+last.y;if(key===obstruction)stalls++;else{obstruction=key;stalls=1}if(stalls>=3)break;await page.keyboard.up('w');await page.waitForTimeout(2500);await page.keyboard.down('w')}if(last.status?.includes('碰到固定障碍'))break}}
 finally{await page.keyboard.up('w');if(turning)await page.keyboard.up('a')}
 assert.ok(success,'No automatic accepted actual haul checkpoint from physical W');
 const final=await read(),q=final.vehicleRescueBoard.find(q=>q.plate===targetTitle.plate),otherView=await read(otherAuth);
 assert.equal(q.stage,'hauling');const moved=Math.hypot(q.pose.x-target.x,q.pose.y-target.y);assert.ok(moved>0&&moved<=480);assert.deepEqual(otherView.me.caravan.waterIncident.pose,q.pose);assert.equal(otherView.me.caravan.condition,78);assert.equal(otherView.me.caravan.waterIncident.depotRecoveredAt,undefined);
 assert.equal(final.me.caravan.plate,title.me.caravan.plate);assert.equal(final.account.deposit,title.account.deposit);assert.deepEqual(errors,[]);
 assert.deepEqual(operations.map(x=>x.op),['claimRescue','arriveRescue','beginHaul','haulCheckpoint']);console.log('ACTUAL_AUTO_CHECKPOINT_PASS',JSON.stringify({city,initial:[boarded.x,boarded.y],claimed:assigned.dispatch.last,actual:last,checkpoint:q.dispatch.last,travelledTow:Math.hypot(q.dispatch.last.x-hauling.dispatch.last.x,q.dispatch.last.y-hauling.dispatch.last.y),victimMoved:moved,victimPose:q.pose,stage:q.stage,operations,victimCondition:otherView.me.caravan.condition,errors}));
}finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));env.db.close()}
