// Chromium preflight: actual society connect()/render()/legacy registry and
// exact patched R466 assets with a synthetic, GET-only local authority.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {create,view} from '../development/society/model.mjs';
import {patchOccupationSociety} from './world63-occupation-ui-patch.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
if(!process.env.XILE_PUBLIC_R466_SOCIETY||process.env.CITY_NATIONAL!=='1')throw Error('Set CITY_NATIONAL=1 and the exact local XILE_PUBLIC_R466_SOCIETY path');
const staticRoot=fileURLToPath(new URL('../site/',import.meta.url));
const exact=patchOccupationSociety(readFileSync(process.env.XILE_PUBLIC_R466_SOCIETY,'utf8'));
const html=readFileSync(resolve(staticRoot,'city2d.html'),'utf8').replace('<html ','<html data-nation="63" ')
 .replace('<body>','<body data-world63-owner-play>')
 .replace(/<script type="module" src="\/city2d\.js[^"]*"><\/script>/,'<script type="module" src="/fixture-init.js"></script>');
assert.match(html,/fixture-init\.js/);
const init=`import {connect} from '/city2d-society.js';
const cab={observe(){},active(){return false},error(message){console.error('fixture society: '+message)}};
window.popFixture=connect(()=>{},()=>{},()=>{},true,()=>{},cab,()=>{},()=>0,()=>{},()=>null);`;
const model=create(1802479753842);
const runtimeDir=process.env.XILE_OCCUPATION_AUTH_ENTRY;
let real=null;
if(runtimeDir){
 const local=name=>import(pathToFileURL(resolve(runtimeDir,name)).href);
 const [{guest,sandbox},{writeState},{act},{world63AuthEntry}]=await Promise.all(
  ['preview.mjs','storage.mjs','model.mjs','world63-auth-entry.mjs'].map(local));
 const {db,XILE_DB}=sandbox(),session=await guest(db);
 act(model,session.id,{type:'shop',firm:6,price:18});
 for(const stmt of writeState(XILE_DB,model,7))stmt.run();
 real={db,session,app:world63AuthEntry({}),env:{XILE_DB,SOCIETY:'enabled',WORLD_CLOCK:{fetch:()=>Response.json({
  worldMs:model.now,rate:0,paused:true,revision:2
 })}},before:db.prepare('SELECT count(*) n FROM society_entities').get().n};
}
const me=view(model,'fixture-only-legacy-viewer',[0,1]);
const snapshot={...me,paused:false,visualReturnScope:'a'.repeat(64),account:{deposit:0},ledger:[]};
const row=(sector,occupation,values={})=>({sector,occupation,source:'local-fixture/fixed-roster-only',revision:3,verified:true,...values});
const readout=city=>({occupationReadout:{schema:'world63-occupation-readout-v1',city,scope:'official',
 asOfWorldMs:model.now,worldVersion:3,verified:true,rows:[
  row(0,null,{rosterCount:4}),row(4,'医生',{rosterCount:6,employedCount:5,scheduledCount:3,onDutyCount:2,unemployedCount:0}),
  row(5,'教师',{rosterCount:4,scheduledCount:0}),row(8,null,{rosterCount:3})
 ]}});
let mode='ready',feeds=[],writes=0,rejected=false;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)};
 if(req.method!=='GET'){writes++;return send(405,'text/plain','The fixture is GET-only.')}
 if(url.pathname==='/')return send(200,'text/html; charset=utf-8',html);
 if(url.pathname==='/fixture-init.js')return send(200,'text/javascript',init);
 if(url.pathname==='/api/world/world63/society'){
  assert.equal(req.headers['x-xile-map-mode'],'national-63');
  if(mode==='sqlite'&&real){
   if(url.searchParams.get('feed')==='occupation')feeds.push(Number(url.searchParams.get('city')));
   try{
    const options={headers:rejected?{}:{cookie:'__Host-xile_session='+real.session.token}};
    const reply=await real.app.fetch(new Request('https://fixture.invalid/api/world/society'+url.search,options),real.env);
    return send(reply.status,reply.headers.get('content-type')||'application/json',Buffer.from(await reply.arrayBuffer()));
   }catch(err){return send(500,'text/plain','isolated SQLite fixture unavailable')}
  }
  if(rejected)return send(401,'application/json','{}');
  if(url.searchParams.get('feed')==='occupation'){
   const city=Number(url.searchParams.get('city'));feeds.push(city);
   if(mode==='legacy')return send(404,'application/json','{}');
   return send(200,'application/json',JSON.stringify(readout(city===1?0:city)));
  }
  return send(200,'application/json',JSON.stringify(snapshot));
 }
 if(url.pathname==='/city2d-society.js')return send(200,'text/javascript',exact);
 if(mode==='missing-module'&&url.pathname==='/city2d-occupation-panel.js')return send(404,'text/plain','');
 const path=resolve(staticRoot,'.'+url.pathname);
 if(!path.startsWith(staticRoot.endsWith(sep)?staticRoot:staticRoot+sep))return send(404,'text/plain','');
 try{return send(200,/\.m?js$/.test(path)?'text/javascript':path.endsWith('.css')?'text/css':'text/plain',readFileSync(path))}
 catch{return send(404,'text/plain','')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const summary='summary:has-text("全职业与用工统计")';
const metric=(q,k)=>q.locator('[data-occupation-metric="'+k+'"]');
const getReady=async(page)=>{
 page.on('pageerror',e=>console.error('browser page error:',e.message));
 page.on('console',m=>{if(m.type()==='error'&&!/\b(?:401|404)\b/.test(m.text()))console.error('browser console:',m.text())});
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.popFixture?.tradeSnapshot()?.me,{},{timeout:12_000});
 assert.equal(await page.locator('details[data-occupation-directory]').count(),0,'no new HUD overlay');
 await page.locator('#civic').click();
 await page.locator(summary).waitFor();
};
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 for(const [width,height] of [[320,568],[390,844],[1280,800]]){
  mode='ready';feeds=[];rejected=false;
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await getReady(page);assert.equal(feeds.length,0,'collapsed directory must not fetch occupation data');
  await page.locator(summary).click();
  let box=page.locator('details[data-occupation-directory]');
  const search=box.getByRole('searchbox',{name:'搜索行业或职业'});
  await search.fill('医生');
  await metric(box,'onDutyCount').filter({hasText:/^2 人$/}).waitFor();
  assert.equal(await metric(box,'scheduledCount').textContent(),'3 人');
  assert.equal(await metric(box,'unemployedCount').textContent(),'0 人');
  assert.equal(await metric(box,'modelJobs').textContent(),'未知');
  assert.deepEqual(feeds,[0]);
  const sizes=await box.evaluate(e=>({w:e.scrollWidth,c:e.clientWidth,dialog:e.closest('dialog').getBoundingClientRect().width,width:innerWidth}));
  assert.ok(sizes.w<=sizes.c+3&&sizes.dialog<=sizes.width,JSON.stringify(sizes));
  for(const [value,expected] of [['教师','教师'],['司机','司机'],['保洁员','候选目录']]){
   await search.fill(value);await box.locator('h4').filter({hasText:expected}).waitFor();
  }
  await box.getByRole('button',{name:'查看该行业的现有招聘'}).click();
  await page.locator('#society nav').getByRole('button',{name:'招聘',exact:true}).and(page.locator('[aria-pressed=true]')).waitFor();
  await page.locator('#society summary').filter({hasText:'按区查单位'}).waitFor();
  await page.locator('#society form').getByRole('button',{name:'关闭'}).click();
  assert.equal(await page.locator('#society').evaluate(el=>el.open),false);
  await page.evaluate(()=>window.popFixture.open(0,8,8,1));
  await page.locator(summary).click();
  box=page.locator('details[data-occupation-directory]');
  await box.locator('h4').filter({hasText:'交通物流'}).waitFor();
  assert.match(await box.innerText(),/下列数字是全市行业或职业口径，不是该单位人数/);
  await page.locator('#society [aria-label=城市]').selectOption('1');
  await page.locator(summary).click();
  await metric(box,'rosterCount').filter({hasText:/^未知$/}).waitFor();
  await page.waitForFunction(()=>window.popFixture?.tradeSnapshot()?.me);
  assert.equal(await metric(box,'onDutyCount').textContent(),'未知');
  rejected=true;
  await page.evaluate(()=>window.popFixture.refreshResidents());
  assert.equal(await page.locator('details[data-occupation-directory]').count(),0,'sign-out clears open data outputs');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({viewport:[width,height],occupationReads:feeds,legacyRecruitment:true,mismatchedCityRejected:true,signoutCleared:true}));
  await context.close();
 }
 for(const variant of ['legacy','missing-module']){
  mode=variant;feeds=[];rejected=false;
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await getReady(page);
  await page.locator(summary).click();
  if(variant==='legacy')await metric(page.locator('details[data-occupation-directory]'),'rosterCount').filter({hasText:/^未知$/}).waitFor();
  else await page.getByText('职业目录暂时无法读取；现有招聘仍可使用。').waitFor();
  await page.locator('#society nav').getByRole('button',{name:'招聘',exact:true}).click();
  await page.locator('#society summary').filter({hasText:'按区查单位'}).waitFor();
  await page.locator('#society nav').getByRole('button',{name:'我的',exact:true}).click();
  await page.getByText('银行往来',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  assert.equal(writes,0);
  console.log(JSON.stringify({variant,writes,legacyRecruitment:true,legacyProfile:true}));
  await context.close();
 }
 if(real){
  for(const [width,height] of [[320,568],[390,844],[1280,800]]){
   mode='sqlite';feeds=[];rejected=false;
   const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   await getReady(page);
   assert.equal(feeds.length,0);
   await page.locator(summary).click();
   const box=page.locator('details[data-occupation-directory]');
   await metric(box,'rosterCount').filter({hasText:/^5 人$/}).waitFor();
   assert.equal(await metric(box,'employedCount').textContent(),'未知');
   assert.equal(await metric(box,'onDutyCount').textContent(),'未知');
   assert.match(await box.textContent(),/official-world-snapshot\+market-model\/fixed-roster-only/);
   assert.match(await box.textContent(),/服务端快照版本 7/);
   assert.doesNotMatch(await box.textContent(),/游戏时间/);
   assert.deepEqual(feeds,[0]);
   await box.getByRole('searchbox').fill('医生');
   assert.equal(await metric(box,'rosterCount').textContent(),'未知');
   // Change city on the live-shaped page and independently query its real scoped read.
   await page.locator('#society [aria-label=城市]').selectOption('62');
   await page.locator(summary).click();
   await metric(box,'rosterCount').filter({hasText:/^5 人$/}).waitFor();
   assert.deepEqual(feeds,[0,62]);
   assert.equal(real.db.prepare('SELECT count(*) n FROM society_entities').get().n,real.before);
   assert.equal(real.db.prepare('SELECT version FROM society_world').get().version,7);
   assert.equal(writes,0);
   console.log(JSON.stringify({viewport:[width,height],source:'real isolated SQLite auth route',occupationReads:feeds,writes,worldVersion:7,officialCoverageClaim:false}));
   await context.close();
  }
 }
}finally{
 await browser?.close();
 real?.db.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}
