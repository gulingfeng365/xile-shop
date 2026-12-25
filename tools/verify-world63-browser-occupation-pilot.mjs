// Actual #450 gateway and isolated SQLite boundary, browser fixture uses a
// deliberate test-only actor action; never interpreted as production hiring.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {create,view} from '../development/society/model.mjs';
import {occupationPilotGateway} from '../development/society/world63-occupation-pilot-gateway.mjs';
import {patchOccupationPilotSociety} from './world63-occupation-pilot-ui-patch.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
if(process.env.CITY_NATIONAL!=='1'||!process.env.XILE_PUBLIC_R468_SOCIETY)throw Error('runtime flags missing');
const site=fileURLToPath(new URL('../site/',import.meta.url)),exact=patchOccupationPilotSociety(readFileSync(process.env.XILE_PUBLIC_R468_SOCIETY,'utf8'));
const html=readFileSync(resolve(site,'city2d.html'),'utf8').replace('<html ','<html data-nation="63" ')
 .replace('<body>','<body data-world63-owner-play>')
 .replace(/<script type="module" src="\/city2d\.js[^"]*"><\/script>/,'<script type="module" src="/fixture-init.js"></script>');
const init=`import {connect} from '/city2d-society.js';
const cab={observe(){},active(){return false},error(message){console.error('fixture society: '+message)}};
window.popFixture=connect(()=>{},()=>{},()=>{},true,()=>{},cab,()=>{},()=>0,()=>{},()=>null);`;
const me=view(create(1802479753842),'fixture-pop-pilot-view',[0]);
const snapshot={...me,paused:false,visualReturnScope:'a'.repeat(64),account:{deposit:0},ledger:[]};
const db=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE pop_pilot_meta(pilot_id TEXT,epoch TEXT,mode TEXT);
 INSERT INTO pop_pilot_meta VALUES ('fixture','epoch','isolated-nonplayer-v1');
 CREATE TABLE actor(local_id TEXT PRIMARY KEY,state TEXT);
 INSERT INTO actor VALUES('local-123-456-7','eligible-offer'),('local-123-456-8','eligible-offer');`);
const wrap=n=>({prepare:q=>({bind:(...args)=>({first:()=>n.prepare(q).get(...args)})})});
const pilotDb=wrap(db),formalDb=wrap(formal);
let mode='ordinary',attempts=[],requests=[],failFirst=false;
const state=(id='local-123-456-7')=>db.prepare('SELECT state FROM actor WHERE local_id=?').get(id).state;
const viewPilot=()=>{
 const actors=['local-123-456-7','local-123-456-8'].map((id,i)=>{
  const s=state(id);
  return {ok:true,formal:false,localId:id,name:'隔离测试居民 '+(i+1),state:s,
   occupation:s==='employed-in-pilot'?'教师':null,jobLabel:s==='employed-in-pilot'?'教师':null,
   offer:s==='eligible-offer'?{role:'教师',wagePerShift:30,currency:'联邦币'}:null,actualWagesPaid:0};
 });
 return {scope:'isolated-nonplayer-v1',ok:true,formal:false,synthetic:true,
  capabilities:actors.some(a=>a.state==='eligible-offer')?['seek-work']:[],actors};
};
const gateway=occupationPilotGateway({authorize:()=>mode==='ordinary'?'ordinary-uid':'fixture-uid',readView:()=>viewPilot(),
 actions:{'seek-work':async(dbArg,scope,input)=>{
  assert.equal(dbArg,pilotDb);assert.equal(scope.mode,'isolated-nonplayer-v1');
  attempts.push(input);
  if(failFirst){failFirst=false;throw Error('local ambiguous transport fixture')}
  db.prepare("UPDATE actor SET state='employed-in-pilot' WHERE local_id=?").run(input.selection);
  db.prepare("UPDATE actor SET state='no-eligible-offer' WHERE local_id<>?").run(input.selection);
  return {ok:true,formal:false,state:'employed-in-pilot'}; // UI must independently GET.
 }}});
const env={WORLD63_POP_PILOT_ACTIVE:'isolated-nonplayer-v1',POP_PILOT_DB:pilotDb,XILE_DB:formalDb,
 WORLD63_POP_PILOT_ID:'fixture',WORLD63_POP_PILOT_EPOCH:'epoch',WORLD63_POP_PILOT_UID:'fixture-uid'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)};
 if(url.pathname==='/')return send(200,'text/html; charset=utf-8',html);
 if(url.pathname==='/fixture-init.js')return send(200,'text/javascript',init);
 if(url.pathname==='/city2d-society.js')return send(200,'text/javascript',exact);
 if(url.pathname==='/api/world/world63/pop-pilot'){
  requests.push(req.method);
  const chunks=[];for await(const c of req)chunks.push(c);
  const body=Buffer.concat(chunks),headers=new Headers();
  for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
  const response=await gateway(new Request(url,{method:req.method,headers,...(req.method==='POST'?{body}:{} )}),env);
  return send(response.status,'application/json',Buffer.from(await response.arrayBuffer()));
 }
 if(url.pathname==='/api/world/world63/society')return send(200,'application/json',JSON.stringify(snapshot));
 const path=resolve(site,'.'+url.pathname);
 if(!path.startsWith(site.endsWith(sep)?site:site+sep))return send(404,'text/plain','');
 try{return send(200,/\.m?js$/.test(path)?'text/javascript':path.endsWith('.css')?'text/css':'text/plain',readFileSync(path))}
 catch{return send(404,'text/plain','')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const ready=async(page,query='')=>{
 await page.goto(origin+'/'+query,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.popFixture?.tradeSnapshot()?.me,{},{timeout:12000});
 await page.locator('#civic').click();
};
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 for(const [width,height] of [[320,568],[390,844],[1280,800]]){
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  requests=[];attempts=[];mode='ordinary';
  db.prepare("UPDATE actor SET state='eligible-offer'").run();
  await ready(page);
  await page.locator('#society article').first().waitFor();
  assert.deepEqual(requests,[],'normal map cannot preload the pilot');
  assert.equal(await page.locator('[data-occupation-pilot]').count(),0);
  await Promise.all([page.waitForResponse(r=>r.url().endsWith('/pop-pilot')&&r.status()===404),ready(page,'?pop-pilot=1')]);
  assert.deepEqual(requests,['GET']);
  assert.equal(await page.locator('[data-occupation-pilot]').count(),0,'ordinary account cannot learn a visible pilot entry');
  mode='authorized';requests=[];
  await ready(page,'?pop-pilot=1');
  const panel=page.locator('[data-occupation-pilot]');
  await panel.locator('summary').waitFor();
  assert.deepEqual(requests,['GET']);assert.equal(attempts.length,0);
  assert.equal(await panel.evaluate(e=>e.open),false);
  await panel.locator('summary').click();
  assert.match(await panel.innerText(),/隔离测试居民/);
  assert.match(await panel.innerText(),/教师/);
  assert.match(await panel.innerText(),/不是正式工资/);
  const size=await panel.evaluate(e=>({w:e.scrollWidth,c:e.clientWidth,visible:e.closest('dialog').getBoundingClientRect().width}));
  assert.ok(size.w<=size.c+3&&size.visible<=width,JSON.stringify(size));
  failFirst=true;
  const first=panel.locator('[data-occupation-pilot-actor=local-123-456-7]'),second=panel.locator('[data-occupation-pilot-actor=local-123-456-8]');
  assert.equal(await panel.locator('[data-occupation-pilot-actor]').count(),2);
  await first.getByRole('button',{name:'找工作（仅隔离试点）'}).click();
  await first.getByRole('button',{name:'重试同一找工作请求'}).waitFor();
  assert.equal(await second.getByRole('button',{name:'找工作（仅隔离试点）'}).isDisabled(),true);
  assert.equal(state(),'eligible-offer');
  await first.getByRole('button',{name:'重试同一找工作请求'}).click();
  await panel.getByText('服务器状态：试点已就业',{exact:true}).waitFor();
  assert.equal(attempts.length,2);
  assert.deepEqual(attempts[0],attempts[1]);assert.equal(attempts[1].selection,'local-123-456-7');
  assert.equal(state(),'employed-in-pilot');assert.equal(state('local-123-456-8'),'no-eligible-offer');
  await second.getByText('服务器状态：暂无可申请岗位',{exact:true}).waitFor();
  assert.deepEqual(requests,['GET','POST','GET','POST','GET']);
  assert.equal(await panel.getByRole('button',{name:'找工作（仅隔离试点）'}).count(),0);
  await ready(page,'?pop-pilot=1');
  await panel.locator('summary').click();
  await panel.getByText('服务器状态：试点已就业',{exact:true}).waitFor();
  assert.equal(attempts.length,2,'reload is read only');
  assert.equal(requests.filter(m=>m==='POST').length,2);
  assert.equal(formal.prepare('SELECT total_changes() AS n').get().n,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({viewport:[width,height],requests,attempts:attempts.length,formalWrites:0,source:'actual #450 gateway, synthetic isolated action'}));
  await context.close();
 }
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));db.close();formal.close();
}
