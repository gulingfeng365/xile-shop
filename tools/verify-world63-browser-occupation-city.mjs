// Test real transformed R467 society DOM with the #444 backend's own
// bounded readCityOccupationSummary function against normalized in-memory SQL.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {create,view} from '../development/society/model.mjs';
import {byCity} from '../site/city2d-employment.js';
import {readCityOccupationSummary} from '../development/society/world63-occupation-city-summary.mjs';
import {patchOccupationCitySociety} from './world63-occupation-city-ui-patch.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
if(process.env.CITY_NATIONAL!=='1'||!process.env.XILE_PUBLIC_R467_SOCIETY)throw Error('runtime flags missing');
const site=fileURLToPath(new URL('../site/',import.meta.url));
const exact=patchOccupationCitySociety(readFileSync(process.env.XILE_PUBLIC_R467_SOCIETY,'utf8'));
const html=readFileSync(resolve(site,'city2d.html'),'utf8').replace('<html ','<html data-nation="63" ')
 .replace('<body>','<body data-world63-owner-play>')
 .replace(/<script type="module" src="\/city2d\.js[^"]*"><\/script>/,'<script type="module" src="/fixture-init.js"></script>');
const init=`import {connect} from '/city2d-society.js';
const cab={observe(){},active(){return false},error(message){console.error('fixture society: '+message)}};
window.popFixture=connect(()=>{},()=>{},()=>{},true,()=>{},cab,()=>{},()=>0,()=>{},()=>null);`;
const me=view(create(1802479753842),'fixture-city-pop-legacy',[0,22]);
const snapshot={...me,paused:false,visualReturnScope:'a'.repeat(64),account:{deposit:0},ledger:[]};
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
  CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
  INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,500);
  CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));`);
const district=byCity[22].find(r=>r.sector===0);
db.prepare('INSERT INTO society_world VALUES(1,9,?)').run(JSON.stringify({format:2,labour:{[district.key]:[0,-5]},seeking:{[district.id]:5}}));
const entity=(kind,id,body={})=>db.prepare('INSERT INTO society_entities VALUES(?,?,9,?)').run(kind,String(id),JSON.stringify(body));
const firm=(id,city,sector)=>{entity('firms',id,{city,sector});for(let i=0;i<5;i++)entity('npcs',id*5+i)};
for(const city of [0,22])for(let i=0;i<12;i++)firm(city*12+i,city,i);
firm(756,22,8);
const baselineRows=db.prepare('SELECT COUNT(*) AS n FROM society_entities').get().n;
let actualReads=0;
const api={prepare(sql){actualReads++;return {bind(a,b,c){return {all:async()=>({results:db.prepare(sql).all({'1':a,'2':b,'3':c})})}}}}};
const runtime=process.env.XILE_POP_CITY_OWNER_ENTRY;
let owner=null;
if(runtime){
 const local=name=>import(pathToFileURL(resolve(runtime,name)).href);
 const [{guest,sandbox},{writeState},{act},{world63OwnerEntry}]=await Promise.all(
  ['preview.mjs','storage.mjs','model.mjs','world63-owner-entry.mjs'].map(local));
 const env=sandbox(),{db:official}=env,{id,token}=await guest(official),now=1802479753842;
 official.prepare('INSERT INTO society_world VALUES (1,1,?)').run(JSON.stringify({now,format:2}));
 official.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,now-1000);
 const state=create(now);state.labour={[district.key]:[0,-5]};state.seeking={[district.id]:5};
 act(state,id,{type:'shop',firm:6,price:18});env.XILE_DB.batch(writeState(env.XILE_DB,state,9));
 official.prepare('INSERT INTO society_entities VALUES(?,?,9,?)').run('firms','756',JSON.stringify({city:22,sector:8}));
 for(let i=0;i<5;i++)official.prepare('INSERT INTO society_entities VALUES(?,?,9,?)').run('npcs',String(3780+i),'{}');
 const prepare=env.XILE_DB.prepare;
 env.XILE_DB.prepare=q=>{
  assert.doesNotMatch(q,/\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/i);
  if(q.startsWith('WITH h AS MATERIALIZED')){
   actualReads++;
   return {bind(a,b,c){return{all:()=>({results:official.prepare(q).all({'1':a,'2':b,'3':c})})}}}
  }
  return prepare(q);
 };
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 owner={env,app:world63OwnerEntry({}),token,before:official.prepare('SELECT total_changes() AS n').get().n};
}
let feeds=[],writes=0,legacy=false,wrongCity=false;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)};
 if(req.method!=='GET'){writes++;return send(405,'text/plain','GET only')}
 if(url.pathname==='/')return send(200,'text/html; charset=utf-8',html);
 if(url.pathname==='/fixture-init.js')return send(200,'text/javascript',init);
 if(url.pathname==='/city2d-society.js')return send(200,'text/javascript',exact);
 if(url.pathname==='/api/world/world63/society'){
  assert.equal(req.headers['x-xile-map-mode'],'national-63');
  const feed=url.searchParams.get('feed'),city=Number(url.searchParams.get('city'));
  if(feed)feeds.push([feed,city]);
  if(owner&&feed){
   if(feed==='occupation-city'&&legacy)return send(404,'application/json','{}');
   const params=new URLSearchParams(url.search);
   if(wrongCity&&feed==='occupation-city')params.set('city','0');
   const result=await owner.app.fetch(new Request('https://fixture.invalid/api/world/world63/society?'+params,{headers:{
    Cookie:'__Host-xile_session='+owner.token,'X-Xile-Map-Mode':'national-63'}}),owner.env);
   return send(result.status,result.headers.get('content-type')||'application/json',Buffer.from(await result.arrayBuffer()));
  }
  if(feed==='occupation-city'){
   if(legacy)return send(404,'application/json','{}');
   const result=await readCityOccupationSummary(api,{epochId:'national-initial-world.formal.v2',expectedVersion:9,city:wrongCity?0:city});
   return send(result.ok?200:503,'application/json',JSON.stringify({occupationCitySummary:result}));
  }
  if(feed==='occupation')return send(404,'application/json','{}');
  return send(200,'application/json',JSON.stringify(snapshot));
 }
 const path=resolve(site,'.'+url.pathname);
 if(!path.startsWith(site.endsWith(sep)?site:site+sep))return send(404,'text/plain','');
 try{return send(200,/\.m?js$/.test(path)?'text/javascript':path.endsWith('.css')?'text/css':'text/plain',readFileSync(path))}
 catch{return send(404,'text/plain','')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const metric=(q,k)=>q.locator('[data-occupation-metric="'+k+'"]');
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 for(const [width,height] of [[320,568],[390,844],[1280,800]]){
  feeds=[];legacy=false;wrongCity=false;
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.popFixture?.tradeSnapshot()?.me,{},{timeout:12000});
  await page.locator('#civic').click();
  assert.deepEqual(feeds,[]);
  await page.locator('#society [aria-label=城市]').selectOption('22');
  await page.locator('details[data-occupation-directory] summary').first().click();
  const box=page.locator('details[data-occupation-directory]');
  const detail=box.locator('details[data-occupation-city-detail]');
  await detail.locator('summary').first().waitFor();
  assert.equal(feeds.filter(([name])=>name==='occupation-city').length,0);
  await detail.locator('summary').first().click();
  await metric(detail,'seeking').filter({hasText:/^5 人$/}).waitFor();
  assert.deepEqual(feeds.filter(([name])=>name==='occupation-city'),[['occupation-city',22]]);
  assert.equal(await metric(detail.locator('[data-city-roster=fixed]'),'storedRecords').textContent(),'60 条');
  assert.equal(await metric(detail.locator('[data-city-roster=extended]'),'storedRecords').textContent(),'5 条');
  assert.match(await detail.innerText(),/未分类可包含/);
  assert.match(await detail.innerText(),/正式就业、实名失业、真实到岗均未知/);
  assert.match(await detail.innerText(),/civic-32/);
  const size=await detail.evaluate(el=>({w:el.scrollWidth,c:el.clientWidth,dialog:el.closest('dialog').getBoundingClientRect().width,width:innerWidth}));
  assert.ok(size.w<=size.c+3&&size.dialog<=size.width,JSON.stringify(size));
  await detail.getByText('按行业查看模型与单位记录',{exact:true}).click();
  assert.equal(await detail.locator('h4').filter({hasText:'交通物流'}).count(),1);
  await box.getByRole('searchbox').fill('医生');
  assert.equal(await metric(box,'rosterCount').textContent(),'未知');
  // Change scope: the previous city's details are never reused.
  wrongCity=true;
  await page.locator('#society [aria-label=城市]').selectOption('22'); // same option: re-open to test a new independent mount below
  await page.locator('#society form').getByRole('button',{name:'关闭'}).click();
  await page.evaluate(()=>window.popFixture.open(22,4,22*12+4,1));
  await page.locator('details[data-occupation-directory] summary').first().click();
  await detail.locator('summary').first().click();
  await detail.getByText('城市明细暂不可核验；模型求职、未分类和经济名册均未知。原职业目录可继续查看。',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  await page.locator('#society form').getByRole('button',{name:'关闭'}).click();
  assert.equal(await page.locator('#society').evaluate(e=>e.open),false);
  assert.equal(db.prepare('SELECT version FROM society_world').get().version,9);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM society_entities').get().n,baselineRows);
  assert.equal(writes,0);
  if(owner){
   assert.equal(owner.env.db.prepare('SELECT total_changes() AS n').get().n,owner.before);
   assert.equal(owner.env.db.prepare('SELECT version FROM society_world').get().version,9);
  }
  console.log(JSON.stringify({backend:owner?'actual owner entry and SQLite':'direct city summary SQLite',viewport:[width,height],feeds,realSQLiteReads:actualReads,writes,scope:'isolated',version:9}));
  await context.close();
 }
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));db.close();
}
