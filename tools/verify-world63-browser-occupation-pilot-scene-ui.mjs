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
import {patchOccupationPilotSceneUI} from './world63-occupation-pilot-scene-ui-patch.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
if(process.env.CITY_NATIONAL!=='1'||!process.env.XILE_POP_PILOT_UI_V1)throw Error('runtime flags missing');
const site=fileURLToPath(new URL('../site/',import.meta.url)),exact=patchOccupationPilotSceneUI(readFileSync(process.env.XILE_POP_PILOT_UI_V1,'utf8'));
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
 CREATE TABLE actor(local_id TEXT PRIMARY KEY,state TEXT,scene TEXT);
 INSERT INTO actor VALUES('local-123-456-7','eligible-offer',NULL),('local-123-456-8','eligible-offer',NULL);`);
const wrap=n=>({prepare:q=>({bind:(...args)=>({first:()=>n.prepare(q).get(...args)})})});
const pilotDb=wrap(db),formalDb=wrap(formal);
let mode='ordinary',attempts=[],requests=[],failFirst=false;
const record=id=>db.prepare('SELECT state,scene FROM actor WHERE local_id=?').get(id);
const ids=['local-123-456-7','local-123-456-8'];
const readScene=id=>record(id).scene?JSON.parse(record(id).scene):null;
const viewPilot=()=>{
 const actors=ids.map((id,i)=>{
  const r=record(id),scene=readScene(id),s=r.state;
  const caps=s==='eligible-offer'?['seek-work']:s!=='employed-in-pilot'?[]:scene===null?['start-commute']:scene.phase!=='arrived'?['advance-commute']:!scene.confirmedOnDuty?['check-in']:[];
  return {ok:true,formal:false,localId:id,name:'隔离测试居民 '+(i+1),state:s,
   occupation:s==='employed-in-pilot'?'教师':null,jobLabel:s==='employed-in-pilot'?'教师':null,
   offer:s==='eligible-offer'?{role:'教师',wagePerShift:30,currency:'联邦币'}:null,actualWagesPaid:0,capabilities:caps,scene};
 });
 return {scope:'isolated-nonplayer-v1',ok:true,formal:false,synthetic:true,capabilities:[...new Set(actors.flatMap(a=>a.capabilities))],actors};
};
const act=op=>async(dbArg,scope,input)=>{
 assert.equal(dbArg,pilotDb);attempts.push({...input,op});
 if(op==='seek-work'){
  db.prepare("UPDATE actor SET state='employed-in-pilot' WHERE local_id=?").run(input.selection);
  db.prepare("UPDATE actor SET state='no-eligible-offer' WHERE local_id<>?").run(input.selection);
 }else{
  if(op==='advance-commute'&&failFirst){failFirst=false;throw Error('isolated simulated ambiguous step')}
  const previous=readScene(input.selection);
  let scene=previous;
  if(op==='start-commute')scene={localId:input.selection,phase:'home-interior',room:'synthetic-home:1',position:[420,250],
   walkedMetres:0,routeMetres:16,waitMs:0,seq:0,crossedDoors:0,sceneRevision:1,confirmedOnDuty:false,
   clock:'private-discrete-test-clock',formal:false,externalTrafficSimulated:false,waitingForShift:false,scheduledNow:true};
  if(op==='advance-commute')scene={...scene,seq:previous.seq+1,sceneRevision:previous.sceneRevision+1,
   walkedMetres:previous.seq===0?8:16,waitMs:previous.seq===0?500:1000,phase:previous.seq===0?'street':'arrived',
   room:previous.seq===0?'street':'synthetic-work:1',crossedDoors:previous.seq===0?1:2};
  if(op==='check-in')scene={...scene,confirmedOnDuty:true};
  db.prepare('UPDATE actor SET scene=? WHERE local_id=?').run(JSON.stringify(scene),input.selection);
 }
 return {ok:true,formal:false};
};
const gateway=occupationPilotGateway({authorize:()=>mode==='ordinary'?'ordinary-uid':'fixture-uid',readView:()=>viewPilot(),
 actions:Object.fromEntries(['seek-work','start-commute','advance-commute','check-in'].map(op=>[op,act(op)]))});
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
  db.prepare("UPDATE actor SET state='eligible-offer',scene=NULL").run();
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
  const first=panel.locator('[data-occupation-pilot-actor=local-123-456-7]'),second=panel.locator('[data-occupation-pilot-actor=local-123-456-8]');
  await first.getByRole('button',{name:'找工作（仅隔离试点）'}).click();
  await first.getByRole('button',{name:'开始隔离通勤'}).waitFor();
  await second.getByText('服务器状态：暂无可申请岗位',{exact:true}).waitFor();
  assert.equal(await second.getByRole('button').count(),0);
  await first.getByRole('button',{name:'开始隔离通勤'}).click();
  await first.getByText('隔离通勤阶段：住宅内',{exact:true}).waitFor();
  assert.equal(await first.getByRole('button',{name:'工作点签到（隔离）'}).count(),0);
  failFirst=true;
  await first.getByRole('button',{name:'推进通勤（模拟 8 秒）'}).click();
  await first.getByRole('button',{name:'重试同一推进通勤请求'}).waitFor();
  assert.equal(readScene(ids[0]).seq,0);
  await first.getByRole('button',{name:'重试同一推进通勤请求'}).click();
  await first.getByText('隔离通勤阶段：街道步行',{exact:true}).waitFor();
  assert.deepEqual(attempts[2],attempts[3]);
  await first.getByRole('button',{name:'推进通勤（模拟 8 秒）'}).click();
  await first.getByText('隔离通勤阶段：已到工作点',{exact:true}).waitFor();
  assert.notEqual(attempts[3].requestId,attempts[4].requestId);
  await first.getByRole('button',{name:'工作点签到（隔离）'}).click();
  await first.getByText('隔离场景已核验实际到岗',{exact:true}).waitFor();
  assert.equal(await first.getByRole('button').count(),0);
  assert.equal(attempts.length,6);
  assert.equal(readScene(ids[0]).confirmedOnDuty,true);
  assert.equal(formal.prepare('SELECT total_changes() AS n').get().n,0);
  await ready(page,'?pop-pilot=1');await panel.locator('summary').click();
  await first.getByText('隔离场景已核验实际到岗',{exact:true}).waitFor();
  assert.equal(requests.filter(x=>x==='POST').length,6);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({viewport:[width,height],requests,attempts:attempts.length,formalWrites:0,source:'actual gateway, mocked scene phases (UI regression only)'}));
  await context.close();
 }
}finally{
 await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));db.close();formal.close();
}
