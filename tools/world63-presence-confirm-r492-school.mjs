// #554 targeted cold/warm shelf smoke; real packed map, same isolated owner
// Worker and local SQLite fixture as #554 browser harness, no server position seed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {streetStops} from '../site/city2d-geometry.js';
const [candidate,expected]=process.argv.slice(2),source=readFileSync(candidate,'utf8');
assert.equal(createHash('sha256').update(source).digest('hex'),expected);assert.equal(process.env.CITY_NATIONAL,'1');
const {default:app}=await import(pathToFileURL(candidate));
const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(([,k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
const env=sandbox(),a=await guest(env.db,100);env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'});
const origin='https://isolated-school.invalid',api='/api/world/world63/society';
const send=(url,body,headers={'x-xile-map-mode':'national-63'})=>app.fetch(new Request(url,{
  headers:{origin,'content-type':'application/json',...headers,cookie:'__Host-xile_session='+a.token},...(body?{method:'POST',body}:{})}),env);
const scope=(await(await send(origin+api)).json()).visualReturnScope;assert.match(scope,/^[0-9a-f]{64}$/);
const key='xile.world63.visual-return.v1:'+scope;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--single-process']});
const operations=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});page.setDefaultTimeout(26000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin)return route.abort();
  const name=u.pathname==='/open-world'?'/open-world.html':u.pathname.replace('/world63-assets','');
  if(assets.has(name))return route.fulfill({body:assets.get(name),contentType:name.endsWith('html')?'text/html;charset=utf-8':name.endsWith('css')?'text/css':'application/javascript;charset=utf-8'});
  if(u.pathname.startsWith(api)){
   if(req.method()==='POST'&&u.pathname===api)operations.push(req.postDataJSON()?.type??'unknown');
   const r=await send(req.url(),req.postData(),req.headers());if(!page.isClosed())return route.fulfill({status:r.status,body:await r.text(),contentType:'application/json'});
   return;
  }
  return route.fulfill({status:404,body:'{}'});
 });
 // The known shelf is the first packed city2d-reading stacks entry; this is
 // an explicitly synthetic prior local camera pose, not a server arrival.
 await page.addInitScript(({key,door})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:2,mode:'national-63',scene:'indoor',locationId:'school',floor:3,x:166,y:234,streetX:door[0],streetY:door[1],at:Date.now()}))},{key,door:streetStops.school.slice(0,2)});
 const readShelf=async()=>{
  await page.locator('body:not([data-world63-map-loading]) #guide:enabled').waitFor({state:'attached',timeout:48000});
  await page.waitForFunction(()=>document.querySelector('#game')?.dataset.floor==='3'&&document.querySelector('#game')?.dataset.location==='school'&&document.querySelector('#action')?.textContent==='阅读城市书籍',{timeout:36000});
  const p=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(p.locationId,'school');assert.equal(p.floor,3);assert.ok(Math.hypot(p.x-166,p.y-234)<2);
  const action=page.getByRole('button',{name:'阅读城市书籍',exact:true});assert.equal(await action.count(),1);assert.equal(await action.isEnabled(),true);return p;
 };
 await page.goto(origin+'/open-world',{waitUntil:'commit'});const cold=await readShelf();
 await page.reload({waitUntil:'commit'});const warm=await readShelf();
 assert.deepEqual(errors,[]);assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,100);
 console.log(JSON.stringify({actualPackedSchool3F:true,coldFloor:cold.floor,warmFloor:warm.floor,coldPosition:[cold.x,cold.y],warmPosition:[warm.x,warm.y],oneExactReadControl:true,unchangedBalance:true,operations,productionWrites:0}));
}finally{await browser.close();env.db.close()}
