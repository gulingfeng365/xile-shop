import {createHash} from 'node:crypto';
// Offline end-to-end fixture only. No network server or production credentials.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {crops} from '../site/city2d-farm-crops.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const file=process.env.FARM_CANDIDATE;
const {default:app}=await import(pathToFileURL(file));
const assets=new Map([...readFileSync(process.env.FARM_UI_SOURCE||file,'utf8').matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64'))]));
const env=sandbox(),a=await guest(env.db,100);
let now=3600000;
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_FARM_PILOT_SHA256:createHash('sha256').update('xile-farm-v1:'+a.id).digest('hex')});
const origin='https://farm.invalid',api='/api/world/world63/society';
async function send(url,body,extra={}){
 return app.fetch(new Request(url,{headers:{origin,'content-type':'application/json',...(Object.keys(extra).length?extra:{'x-xile-map-mode':'national-63'}),cookie:'__Host-xile_session='+a.token},...(body?{method:'POST',body}:{})}),env);
}
const scope=(await (await send(origin+api)).json()).visualReturnScope;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:Number(process.env.FARM_WIDTH||390),height:Number(process.env.FARM_HEIGHT||844)},serviceWorkers:'block'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(15000);
await page.route('**/*',async route=>{
 const req=route.request(),url=new URL(req.url());
 if(url.origin!==origin)return route.abort();
 const name=url.pathname==='/open-world'?'/open-world.html':url.pathname.replace('/world63-assets','');
 if(assets.has(name))return route.fulfill({body:assets.get(name),contentType:name.endsWith('html')?'text/html;charset=utf-8':name.endsWith('css')?'text/css':'application/javascript;charset=utf-8'});
 if(url.pathname.startsWith(api)){
  if(process.env.FARM_LATENCY&&req.method()==='GET')await new Promise(resolve=>setTimeout(resolve,1600));
  if(process.env.FARM_LATENCY&&url.pathname.endsWith('/presence'))await new Promise(resolve=>setTimeout(resolve,350));
  if(page.isClosed())return;
  const r=await send(req.url(),req.postData(),req.headers()),body=await r.text();
  if(url.pathname===api&&r.status===200){const j=JSON.parse(body);console.log('farm',j.now,j.trafficClock?.worldMs,j.me?.farmRevision,j.me?.farmBeds?.[0]?.readyAt,Boolean(j.farmAccess))}
  if(r.status!==200&&url.pathname===api)console.log(r.status,body.slice(0,100));
  return route.fulfill({body,status:r.status,contentType:'application/json'});
 }
 return route.fulfill({status:404,body:'{}'});
});
await page.addInitScript(key=>{
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:2,mode:'national-63',scene:'indoor',locationId:'district-0-10',floor:1,x:420,y:250,streetX:7895340,streetY:8350736,at:Date.now()}));
},'xile.world63.visual-return.v1:'+scope);
const button=name=>page.getByRole('button',{name,exact:true});
const field=page.locator('article').filter({hasText:'种植与收购'}).first();
const group=process.env.FARM_GROUP;
const choices=group===undefined?[crops[2]]:crops.slice(Number(group)*4,Number(group)*4+4);
assert.ok(choices.length);
const open=async()=>{
 await page.goto(origin+'/open-world');
 await page.locator('#guide:enabled').waitFor({state:'attached',timeout:25000});
 await page.locator('#quick').click();
 await button('种植与收购 · 逛菜市场').click();
 await field.waitFor();
};
try{
 await open();
 let balance=100;
 for(const [index,c] of choices.entries()){
  await page.getByLabel('选择作物').selectOption(c.name);
  if(process.env.FARM_SHOT&&index===0)await field.screenshot({path:process.env.FARM_SHOT});
  if(process.env.FARM_LATENCY){
   await button('刷新田地').click();
   await page.getByLabel('选择作物').selectOption(c.name);
  }
  await button('购种并播种 · '+c.cost+' 联邦币').click();
  await field.getByText('田块 '+(index+1)+' · '+c.name,{exact:true}).waitFor();
  balance-=c.cost;
  assert.equal((await (await send(origin+api)).json()).account.deposit,balance);
 }
 const snapshot=await (await send(origin+api)).json();
 now=Math.max(...Object.values(snapshot.me.farmBeds).map(x=>x.readyAt));
 await open();
 if(process.env.FARM_SHOT)await field.screenshot({path:process.env.FARM_SHOT+'.ripe.png'});
 for(const c of choices){
  await button('收获'+c.name).click();
  const row=field.getByRole('group',{name:c.name+'收购'});
  await row.getByRole('button',{name:'出售 '+c.yieldUnits+' 份 · +'+c.bid*c.yieldUnits+' 联邦币',exact:true}).click();
  await page.getByText('出售'+c.name+' × '+c.yieldUnits,{exact:false}).first().waitFor();
  balance+=c.bid*c.yieldUnits;
  const done=await (await send(origin+api)).json();
  assert.equal(done.account.deposit,balance);
  assert.equal(done.me.basket[c.name],0);
 }
 const final=await (await send(origin+api)).json();
 assert.deepEqual(final.me.farmBeds,{});
 assert.equal(final.me.farmRevision,choices.length*3);
 assert.deepEqual(errors,[]);
 console.log('Browser PASS',choices.map(c=>c.name),final.account.deposit);
} catch(e){
 console.log(errors.slice(0,3),(await page.locator('body').innerText()).slice(0,1000));
 throw e;
} finally{await page.unrouteAll({behavior:'wait'});await browser.close();env.db.close()}
