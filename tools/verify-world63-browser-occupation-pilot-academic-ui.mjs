// UI-only preflight using real Chromium, real protected gateway and
// explicit synthetic payroll/academic responses; not actual #463 or D1 wages.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {occupationPilotGateway} from '../development/society/world63-occupation-pilot-gateway.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const code=readFileSync(new URL('../site/city2d-occupation-pilot.js',import.meta.url),'utf8');
const html=`<!doctype html><html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:10px;font:16px sans-serif}button{min-height:40px;margin:2px;max-width:100%;overflow-wrap:anywhere}#host{min-width:0}</style>
 <main id="host"></main><script type="module">import {createOccupationPilotPanel} from '/pilot.js';createOccupationPilotPanel().mount(document.getElementById('host'))</script></html>`;
const db=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE pop_pilot_meta(pilot_id TEXT,epoch TEXT,mode TEXT);INSERT INTO pop_pilot_meta VALUES('fixture','epoch','isolated-nonplayer-v1');
 CREATE TABLE ui_fixture(work_steps INTEGER,paid INTEGER);INSERT INTO ui_fixture VALUES(0,0);`);
const wrapper=n=>({prepare:q=>({bind:(...args)=>({first:()=>n.prepare(q).get(...args)})})});
const pilotDb=wrapper(db),formalDb=wrapper(formal),id='local-8350-10885-0';
let calls=[],methods=[];
const read=()=>db.prepare('SELECT * FROM ui_fixture').get();
const view=()=>{
 const row=read(),stage=row.paid?'paid':row.work_steps>=18?'ready':'work',caps=stage==='work'?['advance-work']:stage==='ready'?['settle-wage']:[];
 const academic=stage==='work'?{ok:true,formal:false,clock:'private-discrete-test-clock',worldMs:1000000,motionMs:10000,sceneRevision:1,
  teacher:{localId:id,phase:'arrived',room:'district-2-5:1',x:420,y:250,walkedMetres:73,visitedRooms:['home','street','district-2-5:1']},
  student:null,lesson:null,payable:false,completedShift:false,capabilities:{}}:stage==='paid'?{ok:true,formal:false,clock:'private-discrete-test-clock',worldMs:12000000,motionMs:2100000,sceneRevision:99,
  historicalOnly:true,currentDuty:false,teacher:{localId:id,phase:'teaching',room:'district-2-5:2',x:420,y:250,walkedMetres:77,visitedRooms:['home','street','district-2-5:1','district-2-5:2']},
  student:{localId:'local-8355-10888-21',phase:'arrived',room:'district-2-5:2',x:193,y:248,walkedMetres:109,visitedRooms:['home','street','district-2-5:1','district-2-5:2']},
  lesson:{service:'授课',teacherRole:'instructor',studentRole:'attendee',startedAt:9000000,endsAt:12600000,phase:'active',completed:false,payable:false},payable:false,completedShift:false,capabilities:{}}
  :{ok:false,formal:false,code:'academic-owner-unavailable'};
 const payroll=stage==='work'?{ok:true,formal:false,stage:'funded-test-shift',remainingMs:Math.max(0,10800000-row.work_steps*600000),
  workedMs:row.work_steps*600000,verifiedIntervals:row.work_steps,capabilities:caps}:stage==='ready'?
  {ok:true,formal:false,stage:'eligible-for-isolated-wage',workedMs:14400000,verifiedIntervals:72,capabilities:caps}:
  {ok:true,formal:false,stage:'test-wage-paid',paid:12,capabilities:caps};
 return {scope:'isolated-nonplayer-v1',ok:true,formal:false,synthetic:true,capabilities:caps,
  actors:[{ok:true,formal:false,localId:id,name:'隔离教师（UI预检）',state:'employed-in-pilot',jobLabel:'教师',
   actualWagesPaid:0,capabilities:caps,academic,payroll,
   scene:{localId:id,phase:'arrived',room:'district-2-5:1',position:[420,250],walkedMetres:73,routeMetres:73,waitMs:0,seq:8,crossedDoors:2,sceneRevision:1,confirmedOnDuty:true,scheduledNow:true,waitingForShift:false,formal:false,clock:'private-discrete-test-clock',externalTrafficSimulated:false}}]};
};
const gateway=occupationPilotGateway({authorize:()=> 'fixture-uid',readView:()=>view(),
 actions:{'advance-work':async(d,s,input)=>{
  assert.equal(d,pilotDb);assert.equal(input.selection,id);calls.push(['advance-work',input.requestId]);
  const state=read();if(state.work_steps>=18||state.paid)return {ok:false,formal:false,reason:'not-eligible'};
  await new Promise(r=>setTimeout(r,35));
  db.exec('UPDATE ui_fixture SET work_steps=work_steps+1');return {ok:true,formal:false};
 },'settle-wage':async(d,s,input)=>{
  calls.push(['settle-wage',input.requestId]);
  const state=read();if(state.work_steps!==18||state.paid)return {ok:false,formal:false,reason:'not-eligible'};
  db.exec('UPDATE ui_fixture SET paid=12');return {ok:true,formal:false};
 }}});
const env={WORLD63_POP_PILOT_ACTIVE:'isolated-nonplayer-v1',POP_PILOT_DB:pilotDb,XILE_DB:formalDb,
 WORLD63_POP_PILOT_ID:'fixture',WORLD63_POP_PILOT_EPOCH:'epoch',WORLD63_POP_PILOT_UID:'fixture-uid'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1:'+server.address().port);
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)};
 if(url.pathname==='/')return send(200,'text/html; charset=utf-8',html);
 if(url.pathname==='/pilot.js')return send(200,'text/javascript; charset=utf-8',code);
 if(url.pathname==='/api/world/world63/pop-pilot'){
  methods.push(req.method);
  const parts=[];for await(const chunk of req)parts.push(chunk);
  const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
  const r=await gateway(new Request(url,{method:req.method,headers,...(req.method==='POST'?{body:Buffer.concat(parts)}:{})}),env);
  return send(r.status,'application/json',Buffer.from(await r.arrayBuffer()));
 }
 return send(404,'text/plain','');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]){
  db.exec('UPDATE ui_fixture SET work_steps=0,paid=0');calls=[];methods=[];
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await page.goto(origin+'/?pop-pilot=1');
  const panel=page.locator('[data-occupation-pilot]');await panel.locator('summary').click();
  const advance=panel.getByRole('button',{name:/连续推进本阶段：推进真实隔离工作/});
  const stop=panel.getByRole('button',{name:/停止连续推进/});
  assert.equal(calls.length,0);
  await advance.click();await stop.waitFor();
  const stableStop=await stop.elementHandle();
  await panel.getByRole('status').filter({hasText:/已核验 [1-9]/}).waitFor();
  assert.equal(await stableStop.evaluate(el=>el.isConnected),true,'stop not detached during real step re-render');
  // Explicit stop while at least one request can be in flight. Do not assert
  // exact stop step: the issued request is allowed to settle.
  await stop.click();
  await advance.and(page.locator(':enabled')).waitFor();
  const stopped=read().work_steps;
  assert.ok(stopped>0&&stopped<18);assert.equal(read().paid,0);
  await page.waitForTimeout(120);assert.equal(read().work_steps,stopped,'no hidden request after stop');
  await advance.click();
  const settle=panel.getByRole('button',{name:'结算隔离工资（单次确认）'});
  await settle.waitFor();
  assert.equal(read().work_steps,18);assert.equal(read().paid,0);
  assert.equal(await panel.locator('[data-pilot-academic]').count(),0);
  await panel.getByText('课堂记录当前未能核验；独立工资状态仍以服务器回读为准。',{exact:true}).waitFor();
  assert.equal(await panel.locator('[data-pilot-payroll]').count(),1);
  assert.match(await panel.locator('[data-pilot-payroll]').innerText(),/已具备隔离工资结算证据/);
  const size=await panel.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
  assert.ok(size.scroll<=size.client+3,JSON.stringify(size));
  assert.equal(calls.filter(x=>x[0]==='settle-wage').length,0);
  await settle.click();
  await panel.getByText('隔离账本已实际结算 12 联邦币（非玩家余额）',{exact:true}).waitFor();
  assert.equal(await panel.getByText('试点已实际结算：0 联邦币（隔离记录，不是玩家余额）',{exact:true}).count(),0);
  assert.equal(await settle.count(),0);assert.equal(read().paid,12);
  await panel.getByText('历史课堂记录；班次已结束，不代表当前在岗。',{exact:true}).waitFor();
  await panel.getByText('课程仍在进行，不能称已完整结束',{exact:true}).waitFor();
  assert.match(await panel.locator('[data-pilot-academic]').innerText(),/教师：正在授课/);
  assert.match(await panel.locator('[data-pilot-scene]').innerText(),/通勤记录位置/);
  await page.reload();await panel.locator('summary').click();
  await panel.getByText('隔离账本已实际结算 12 联邦币（非玩家余额）',{exact:true}).waitFor();
  assert.equal(calls.filter(x=>x[0]==='settle-wage').length,1);
  assert.equal(new Set(calls.map(c=>c[1])).size,calls.length);
  assert.ok(methods.every((m,i)=>m!=='POST'||methods[i+1]==='GET'),'every POST immediately followed by GET');
  assert.deepEqual(errors,[]);assert.equal(formal.prepare('SELECT total_changes() n').get().n,0);
  console.log(JSON.stringify({viewport:[width,height],stopped,workCalls:calls.filter(x=>x[0]==='advance-work').length,settlements:1,paid:12,formalWrites:0,academicExpired:true,source:'real protected gateway plus synthetic UI fixture'}));
  await context.close();
 }
}finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));db.close();formal.close();}
