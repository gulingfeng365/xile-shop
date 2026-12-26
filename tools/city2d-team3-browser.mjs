// CITY_NATIONAL=1 node tools/city2d-team3-browser.mjs /absolute/local-worker.mjs
// The input is a locally built Worker containing the integration patches.
// No listener, saved browser context, production requests or real account.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {clearDriveHull,vehicleDoor} from '../site/city2d-drive-ground.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';

assert.ok(process.env.CITY_NATIONAL==='1'&&process.argv[2]?.endsWith('.mjs'));
const {chromium}=createRequire(import.meta.url)('playwright');
globalThis.fetch=()=>assert.fail('offline test');
const {default:edge}=await import(pathToFileURL(resolve(process.argv[2])).href);
const env=sandbox(),raw=1802479753842;
let paused=true,epoch=performance.now();
function clock(){
 const elapsed=paused?0:Math.floor(performance.now()-epoch);
 return {protocol:'world63-dual-phase-v1',motionMs:100000+elapsed,worldMs:raw+Math.floor(1.5*elapsed),
  paused,rate:paused?0:1.5,revision:1};
}
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
 WORLD_CLOCK:{fetch:()=>Response.json(clock())}});
const a=await guest(env.db,100000);
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:raw,revision:1})).ok,true);
for(const migration of ['nutrition','practice-rounds'])env.db.exec(readFileSync(new URL('../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
const origin='https://traffic-test.invalid',api='/api/world/world63/society';
const headers={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+a.token,Origin:origin};
const model=fleet.findIndex(q=>q[4]==='compact'),price=quoteCar(model).daily;
paused=false;epoch=performance.now();
const leased=await edge.fetch(new Request(origin+api,{method:'POST',headers,
 body:JSON.stringify({type:'rentCar',city:0,model,price,request:'team3-registered-vehicle'})}),env);
assert.equal(leased.status,200,(await leased.clone().text()).slice(0,120));
const view=await (await edge.fetch(new Request(origin+api,{headers}),env)).json();
assert.equal(view.me.caravan.model,model);
assert.match(view.visualReturnScope,/^[a-f0-9]{64}$/);
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});world.syncSites({});
const {pickup:spot}=chooseRegisteredDepotBay(world,{city:0,model});
assert.equal(spot?.source,'freight-apron');
assert.equal(spot.heading,0);
const {x,y}=spot,walkable=(u,v)=>!blocker('street',u,v,world,true);
const door=(u,v)=>vehicleDoor(spot,u,v,{halfWidth:models.compact[1],walkable,
 clear:(px,py,a)=>clearDriveHull(world,models.compact,px,py,a)});
const feet={version:1,mode:'national-63',scene:'street',x:Math.round(spot.door.x)-40,y:Math.round(spot.door.y)};
assert.ok(!door(feet.x,feet.y)&&door(feet.x+40,feet.y));
for(let k=0;k<=40;k+=2)assert.ok(walkable(feet.x+k,feet.y));
console.log('登记租车、取车点及门前通道通过',x,y,feet.x,feet.y);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
 args:['--disable-dev-shm-usage','--disable-background-networking','--disable-gpu']});
const page=await browser.newPage({viewport:{width:1024,height:740},serviceWorkers:'block'});
const errors=[],commands=[],cache=new Map();
const shot=async name=>{if(process.env.TEAM3_SHOTS)await page.screenshot({path:join(process.env.TEAM3_SHOTS,name+'.png')})};
const status=()=>page.evaluate(()=>{
 const d=document.querySelector('#game')?.dataset;
 return {x:+d?.x,y:+d?.y,speed:+d?.speed,heading:+d?.heading,model:d?.model,
  surface:d?.driveSurface,car:d?.car==='true',message:document.querySelector('#status')?.textContent}
});
try{
 page.setDefaultTimeout(45000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),body=req.postData()??undefined;
  const path=url.pathname;
  if(url.origin!==origin||method!=='GET'&&!(method==='POST'&&[api,api+'/presence'].includes(path))){
   errors.push(method+' '+path);return route.abort()
  }
  if(method==='POST'&&path===api){
   const type=JSON.parse(body).type;
   if(!['stride','pulse'].includes(type)){errors.push(type);return route.abort()}
   commands.push(type)
  }
  if(cache.has(req.url()))return route.fulfill(cache.get(req.url()));
  const res=await edge.fetch(new Request(url,{method,headers:{...req.headers(),Cookie:headers.Cookie},body}),env);
  if(!res.ok)errors.push(path+' '+res.status);
  const reply={status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())};
  if(path.startsWith('/world63-assets/')&&res.ok)cache.set(req.url(),reply);
  return route.fulfill(reply)
 });
 const until=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:45000});
 const open=async()=>{
  await page.goto(origin+'/open-world',{timeout:120000});
  await until(()=>document.querySelector('#game')?.dataset.x&&!document.body.hasAttribute('data-world63-map-loading'));
  await page.waitForSelector('#trip:visible')
 };
 const locate=async()=>{
  await page.click('#trip');
  await page.click('#findOwnedVehicle');
  await page.waitForSelector('#bearing:visible');
  assert.match(await page.locator('#bearing').textContent(),/营运车辆/);
 };
 const drive=page.locator('#vehicle');
 await open();
 const start=await status();
 assert.equal(await page.locator('#cycleButton').count(),0);
 assert.equal(await drive.isVisible(),false);
 await locate();
 const marked=await status();
 assert.deepEqual([marked.x,marked.y,marked.car],[start.x,start.y,false]);
 assert.equal(await drive.isVisible(),false);
 console.log('远处仅可定位');
 // Restore a legal, previously walked street location, then take the final
 // steps and operate the real vehicle control. Never inject a vehicle pose.
 await page.addInitScript(({key,feet})=>localStorage.setItem(key,JSON.stringify(feet)),
  {key:'xile.world63.visual-return.v1:'+view.visualReturnScope,feet});
 await open();
 await until(p=>+document.querySelector('#game').dataset.x===p.x&&+document.querySelector('#game').dataset.y===p.y,feet);
 await locate();
 assert.equal(await drive.isVisible(),false);
 await page.keyboard.down('ArrowRight');
 try{await drive.waitFor({state:'visible'})}finally{await page.keyboard.up('ArrowRight')}
 const near=await status();
 assert.ok(door(near.x,near.y),JSON.stringify(near));
 assert.doesNotMatch(near.message,/「上车」上车|喜乐城.*喜乐城/);
 await shot('pickup');
 await drive.click();
 await until(()=>document.querySelector('#game').dataset.car==='true');
 const boarded=await status();
 assert.deepEqual([boarded.x,boarded.y,boarded.model],[x,y,'compact']);
 console.log('步行到实际侧门并上车',near.x,near.y);
 await shot('boarded');
 const throttleThenBrake=async target=>{
  await page.keyboard.down('w');
  try{
   await until(target=>{
    const d=document.querySelector('#game').dataset;
    return +d.x>target&&+d.speed>0
   },target);
   await page.keyboard.down('s');
  }finally{await page.keyboard.up('w')}
  try{
   await until(()=>+document.querySelector('#game').dataset.speed===0);
  }finally{await page.keyboard.up('s')}
  const stopped=await status();
  assert.doesNotMatch(stopped.message,/接触|碰到|碰撞|受阻/);
  return stopped
 };
 // Leave room to stop before the turning lane. An automatic collision
 // stop is valid physics but cannot prove that the manual brake worked.
 const moved=await throttleThenBrake(x+9);
 assert.ok(moved.car&&moved.x>x+9&&Math.abs(moved.y-y)<2,JSON.stringify(moved));
 assert.ok(clearDriveHull(world,models.compact,moved.x,moved.y,moved.heading));
 await shot('drove');
 await drive.click();
 await until(()=>document.querySelector('#game').dataset.car==='false');
 const parked=await status(),gap=Math.hypot(moved.x-parked.x,moved.y-parked.y);
 assert.ok(gap>models.compact[1]&&gap<=54&&walkable(parked.x,parked.y),JSON.stringify(parked));
 console.log('驾驶后在车门外停稳',moved.x,moved.y,parked.x,parked.y);
 await shot('landed');
 // The driver is still at the door, but the previous waypoint was
 // cleared when boarding. A single click should operate the same car.
 await drive.waitFor({state:'visible'});
 await drive.click();
 await page.waitForFunction(()=>document.querySelector('#game').dataset.car==='true',null,{timeout:8000});
 const again=await status();
 assert.deepEqual([again.x,again.y,again.model],[moved.x,moved.y,'compact']);
 console.log('原地单击再次上车通过');
 const lamp=page.locator('#headlamp'),gear=page.locator('#reverse');
 for(const label of ['近光灯','远光灯','关闭车灯','自动灯']){
  await lamp.click();assert.equal(await lamp.textContent(),label);
  if(label==='远光灯')await shot('high-beam');
 }
 // Locate the actual first fixed contact west of the parking rectangle.
 // Derive the limit from the model and site, never set the live car pose.
 let west=x;
 while(west>x-400&&clearDriveHull(world,models.compact,west,y,0))west--;
 assert.ok(west>x-400&&west<x-60);
 await gear.click();
 assert.equal(await gear.getAttribute('aria-pressed'),'true');
 await page.keyboard.down('w');
 try{
  await page.waitForFunction(west=>{
   const d=document.querySelector('#game').dataset;
   return +d.x<=west+2&&+d.speed===0&&document.querySelector('#status').textContent.includes('固定障碍');
  },west,{timeout:90000});
 }finally{await page.keyboard.up('w')}
 const contact=await status();
 assert.ok(contact.car&&contact.x>=west&&contact.y===y,JSON.stringify(contact));
 await shot('reverse-stop');
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 assert.equal((await status()).x,contact.x);
 await gear.click();
 assert.equal(await gear.getAttribute('aria-pressed'),'false');
 const recovered=await throttleThenBrake(contact.x+36);
 assert.ok(recovered.car&&recovered.x>contact.x+36&&recovered.y===y);
 assert.ok(clearDriveHull(world,models.compact,recovered.x,recovered.y,recovered.heading));
 console.log('车灯切换、倒车接触固定障碍与前进脱离通过',{west,stop:contact.x,recovered:recovered.x});
 await drive.click();
 await until(()=>document.querySelector('#game').dataset.car==='false');
 assert.deepEqual(errors,[]);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?").get(a.id,'team3-registered-vehicle').n,1);
 console.log('驶出车位、制动、侧门下车通过',{distance:moved.x-x,gap,commands,errors});
}catch(e){
 console.error(await status(),errors);
 await shot('interrupted');
 throw e
}finally{
 await browser.close();env.db.close()
}
