// Local only. Run with CITY_NATIONAL=1 and an exact compiled Worker + SHA.
// Use the same two-sided phone and storage as verify-world63-browser-police-field,
// but obtain the job through the exam, enter from the street, reload at the
// inquiry desk and return through the station door after the field record.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {sandbox,guest} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState} from '../development/society/storage.mjs';
import {workplaceSpace} from '../development/society/world63-workplace-space.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {sha} from './xl32-g09-host.mjs';

const [file,hash,out]=process.argv.slice(2);
assert.equal(process.env.CITY_NATIONAL,'1');
const source=readFileSync(file,'utf8');
assert.equal(sha(source),hash);
const {default:edge}=await import(pathToFileURL(resolve(file)));
const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)]
  .map(([,k,v])=>[k,gunzipSync(Buffer.from(v,'base64'))]));
assert.ok(assets.get('/city2d.js').includes('function policeInquiry('));
const env=sandbox(),base=1700000000000;
assert.equal(env.db.prepare('PRAGMA database_list').get().file,'');
let start;
function clock(){
  const elapsed=start?Date.now()-start:0;
  return {worldMs:base+Math.floor(elapsed*1.5),motionMs:1000+elapsed,paused:!start,
    rate:start?1.5:0,protocol:'world63-dual-phase-v1',revision:start?2:1};
}
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock())}});
const caller=await guest(env.db,100),officer=await guest(env.db,100),other=await guest(env.db,100);
for(const u of [caller,officer,other])
  env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(u.id,JSON.stringify(newBlankPlayer()));
assert.equal((await initializePausedNationalWorld(env,{worldMs:base,revision:1})).ok,true);
const origin='https://inquiry.invalid',api='/api/world/world63/society',feed='?feed=police';
const send=(u,url,body,headers={})=>edge.fetch(new Request(url,{method:body?'POST':'GET',
  headers:{origin,'content-type':'application/json','x-xile-map-mode':'national-63',...headers,
    cookie:'__Host-xile_session='+u.token},...(body?{body}:{})}),env);
async function command(u,a,ok=true){
  const result=await send(u,origin+api,a&&JSON.stringify({request:crypto.randomUUID(),...a}));
  const data=await result.json();
  if(ok)assert.equal(result.status,200,String(data.error??data.code??a?.op));
  else assert.ok(result.status>=400&&result.status<500,'expected rejection: '+a.type);
  return data;
}
const read=async u=>await (await send(u,origin+api+feed)).json();
const job={firm:1,role:0},application={type:'apply',...job};
async function qualify(u){
  const exam={type:'exam',...job};
  let step=await command(u,{...exam,op:'begin'});
  for(const choice of ['一次告知缺项','申报并回避','按职权和必要范围处理','核验凭据和用途']){
    const {ticket,choices}=step.me.exam.question,answer=choices.indexOf(choice);
    assert.ok(answer>=0);
    step=await command(u,{...exam,op:'answer',ticket,answer});
  }
  assert.equal(step.me.certificates?.['1-0'],true);
}
start=Date.now();
await command(officer,application,false);
await qualify(officer);
await qualify(other);
const hire=await command(officer,application);
assert.equal(hire.me.firm,1);
assert.equal(hire.me.role,0);
await command(other,application,false);
const state=async()=>(await readState(env.XILE_DB)).state;
const hired=await state();
assert.deepEqual(hired.firms[1].staff.filter(id=>[officer.id,other.id].includes(id)),[officer.id]);
const plot='district-0-1',map=expand(region(simulate(0)),0,()=>{});
const station=workplaceSpace(map,plot);
const [east,north]=station.entrance.position;
const target=[east+364,north],entry=station.entrance.approach;
for(const p of [entry,target]){
  assert.ok(!blocker('street',...p,map,true));
  assert.notEqual(pedestrianRoadPlace(map.at(...p),...p),'road');
}
console.log(JSON.stringify({phase:'hired',qualifications:2,filled:1,entry,target}));

mkdirSync(out,{recursive:true,mode:0o700});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
const writes=[],failures=[],reads=[];
const launch=async(u,position,width)=>{
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  page.setDefaultTimeout(35000);
  const key='xile.world63.visual-return.v1:'+(await command(u)).visualReturnScope;
  assert.match(key,/:[a-f0-9]{64}$/);
  page.on('pageerror',e=>failures.push(e.message.slice(0,120)));
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    const name=url.pathname==='/open-world'?'/open-world.html':url.pathname.replace('/world63-assets','');
    if(assets.has(name))return route.fulfill({body:assets.get(name),contentType:name.endsWith('html')?
      'text/html;charset=utf-8':name.endsWith('css')?'text/css':'application/javascript;charset=utf-8'});
    if(!url.pathname.startsWith(api))return route.fulfill({status:404,body:'{}'});
    const result=await send(u,req.url(),req.postData(),req.headers());
    if(page.isClosed())return;
    if(url.pathname===api && req.method()==='POST'){
      const {type,op}=req.postDataJSON();
      if(type==='legal')writes.push([op,result.status]);
    }
    if(url.pathname===api && req.method()==='GET' && url.searchParams.get('feed')==='police')reads.push(result.status);
    return route.fulfill({status:result.status,body:await result.text(),contentType:'application/json'});
  });
  await page.addInitScript(({position:[x,y],key})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,mode:'national-63',scene:'street',x,y}));
  },{position,key});
  await page.goto(origin+'/open-world',{waitUntil:'commit'});
  await page.waitForFunction(([x,y])=>Math.hypot(+game.dataset.x-x,+game.dataset.y-y)<8&&
    document.getElementById('world63PhoneLink')?.getAttribute('aria-haspopup')==='dialog',
    position,{timeout:75000});
  return page;
};
const asOfficer=()=>env.db.prepare('SELECT room,x,y FROM society_presence WHERE actor=? AND vehicle=0').get(officer.id);
const tap=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'}).tap();
const action=p=>p.locator('#action');
const phoneReady=p=>p.waitForFunction(()=>document.querySelector('#streetPhoneDialog[open] #world63PoliceReasons button:enabled'));
async function phone(p){
  await p.locator('#world63PhoneLink').tap();
  await phoneReady(p);
}
const snapshot=(p,name)=>p.screenshot({path:join(out,name+'.png')});
const field=(p,text)=>p.locator('#world63PoliceFieldAssignment').getByText(text,{exact:false}).waitFor();
const route=async(p,name,actionName)=>{
  await tap(p,'查看本层工作点');
  await tap(p,'走到'+name);
  await p.getByRole('button',{name:actionName,exact:true}).waitFor();
  await p.waitForFunction(()=>document.querySelector('#guide').textContent!=='停下');
};
async function inquiry(p){
  const before=writes.length;
  await tap(p,'查看问询处');
  const box=p.locator('#placeNote[open]');
  await box.getByText('喜乐城警察局 · 问询处',{exact:true}).waitFor();
  assert.ok((await box.innerText()).includes('打开接警台不会提交请求'));
  for(const name of ['联合勤务','岗位与企业','上楼帮忙'])
    assert.equal(await box.getByRole('button',{name,exact:true}).count(),1);
  await snapshot(p,'inquiry');
  await tap(p,'打开游戏接警台');
  await phoneReady(p);
  assert.equal(await box.count(),0);
  assert.equal(writes.length,before);
}
let phase='caller',p;
try{
  const c=await launch(caller,target,390);
  await phone(c);
  assert.equal(writes.length,0);
  await c.locator('#world63PoliceReasons').getByRole('button',{name:'请求协助'}).tap();
  await c.locator('#world63PoliceReceipt').getByText(/待核实/).waitFor();
  const callerBefore=await read(caller);
  assert.equal(callerBefore.call.status,'awaiting-review');
  assert.equal(callerBefore.call.locationAttached,true);
  assert.equal(callerBefore.reviewQueue,undefined);
  assert.equal(callerBefore.fieldAssignment,undefined);
  await command(caller,{type:'legal',op:'call',kind:'help'},false);
  await c.close();
  phase='walk-in';
  p=await launch(officer,entry,390);
  await tap(p,'进入喜乐城警察局');
  await route(p,'问询处','查看问询处');
  await inquiry(p);
  assert.equal(await p.locator('#world63OnDutyReview:visible').count(),0);
  await tap(p,'关闭手机');
  await p.waitForFunction(()=>document.querySelector('#action').textContent==='查看问询处');
  phase='check-in';
  await p.waitForFunction(()=>document.querySelector('#game').dataset.location==='district-0-1');
  const at=asOfficer();
  assert.ok(at?.room===plot+':1'&&Math.hypot(at.x-420,at.y-250)<=30,JSON.stringify(at));
  const shift=await command(officer,{type:'start'});
  assert.equal(shift.me.work.offSite,false);
  await p.reload({waitUntil:'commit'});
  await p.getByRole('button',{name:'查看问询处',exact:true}).waitFor({timeout:60000});
  await inquiry(p);
  phase='queue';
  const q=await read(officer);
  assert.equal(q.reviewQueue.length,1);
  const number=q.reviewQueue[0].number;
  await snapshot(p,'queue');
  await tap(p,/接手核实 #/);
  await tap(p,/派警并领取现场任务 #/);
  await field(p,'待确认出发');
  phase='duplicate/early';
  for(const op of ['dispatchCall','departCall','arriveCall','resolveCall'])
    await command(officer,{type:'legal',op,number},false);
  await command(other,{type:'legal',op:'dispatchCall',number},false);
  await tap(p,'关闭手机');
  await route(p,'出口','走出喜乐城警察局');
  await tap(p,'走出喜乐城警察局');
  await p.getByRole('button',{name:'进入喜乐城警察局',exact:true}).waitFor();
  phase='depart';
  await phone(p);
  await tap(p,'确认已在室外，开始出发');
  await field(p,'待确认到场');
  await command(officer,{type:'legal',op:'arriveCall',number},false);
  await tap(p,/导航至现场/);
  phase='walk-to-call';
  // An intermediate segment can pass close to the target while the route
  // still owns movement. Wait for a stopped character before confirming.
  await p.waitForFunction(([x,y])=>Math.hypot(+game.dataset.x-x,+game.dataset.y-y)<30&&
    document.querySelector('#guide').textContent!=='停下'&&
    !document.querySelector('#action').textContent.includes('步行中'),target,{timeout:120000});
  await phone(p);
  await tap(p,'确认已到达现场');
  await field(p,'待记录现场处置');
  const arrival=asOfficer();
  assert.equal(arrival.room,'street');
  assert.ok(Math.hypot(arrival.x-target[0],arrival.y-target[1])<32);
  await snapshot(p,'scene');
  phase='resolve';
  await tap(p,'完成现场处置记录');
  await p.locator('#world63PoliceFieldAssignment').waitFor({state:'hidden'});
  await command(officer,{type:'legal',op:'resolveCall',number},false);
  const response=await read(caller);
  assert.equal(response.call.status,'dispatch-completed');
  assert.equal(response.call.x,undefined);
  assert.equal(response.fieldAssignment,undefined);
  await tap(p,'关闭手机');
  phase='return';
  await tap(p,'找地点');
  await p.locator('#walkTrip').tap();
  await p.getByRole('searchbox',{name:'搜索目的地'}).fill(station.name);
  await p.locator('[data-destination="door:'+plot+'"]').first().tap();
  await p.getByRole('button',{name:'进入喜乐城警察局',exact:true}).tap({timeout:95000});
  await route(p,'问询处','查看问询处');
  await inquiry(p);
  await tap(p,'刷新接警记录');
  await phoneReady(p);
  assert.deepEqual((await read(officer)).reviewQueue,[]);
  const final=await state(),d=final.people[caller.id].policeCall.dispatch;
  assert.ok(d.dispatchAt<=d.departedAt && d.departedAt<=d.arrivedAt && d.arrivedAt<=d.resolvedAt);
  assert.equal(final.people[caller.id].armory?.case??null,null);
  assert.equal(final.people[officer.id].work.policeDispatch,undefined);
  assert.equal(final.people[officer.id].work.offSite,false);
  assert.equal(asOfficer().room,plot+':1');
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
  assert.deepEqual(failures,[]);
  assert.ok(reads.length>0&&reads.every(code=>code===200));
  assert.equal(writes.length,6);
  assert.ok(writes.every(([,status])=>status===200));
  await snapshot(p,'returned');
  console.log(JSON.stringify({sha:hash,phoneReads:reads.length,writes,arrival,returned:asOfficer(),
    event:response.call.status,shiftActive:!final.people[officer.id].work.done,transfers:0}));
}catch(e){
  if(p&&!p.isClosed())await snapshot(p,'failed').catch(()=>{});
  console.error({phase,failures,writes,reads,at:asOfficer(),action:p&&await action(p).textContent({timeout:500}).catch(()=>null),
    status:p&&await p.locator('#guide').textContent({timeout:500}).catch(()=>null)});
  throw e;
}finally{await browser.close();env.db.close()}
