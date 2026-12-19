import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {openManagedStreetCleanup,streetCleanupPath} from './cleaner-public-street-preview.mjs';
import {streetCleanupMenu} from '../site/city2d-everyday.js';
import {national} from '../site/city2d-grid.js';
const client=readFileSync(new URL('../site/city2d-everyday.js',import.meta.url),'utf8');
const host=readFileSync(new URL('../development/society/preview.mjs',import.meta.url),'utf8');
(national?test:test.skip)('the managed preview original scene menu starts and completes street work without a role or ledger write',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [a,b]=await Promise.all([guest(env.db,157),guest(env.db,95)]);
 const config={CITY_NATIONAL:'1',TRIAL_MANAGED:'1',TRIAL_DB:':memory:',TRIAL_PUBLIC_STREET_CLEANUP:'managed-memory-v1'};
 assert.equal(openManagedStreetCleanup(env,{},true),null);
 assert.throws(()=>openManagedStreetCleanup(env,config,false),/parent-controlled memory-only/);
 assert.throws(()=>openManagedStreetCleanup(env,{...config,TRIAL_DB:'production.sqlite'},true),/parent-controlled memory-only/);
 let real=0;
 const app=openManagedStreetCleanup(env,config,true,{clock:()=>real});
 const totals=()=>env.db.prepare("SELECT total_changes() n, (SELECT count(*) FROM society_receipts) receipts, (SELECT count(*) FROM society_world) world").get();
 const before=totals(),origin='http://127.0.0.1:7777';
 const req=(who,op,extra={})=>app.fetch(new Request(origin+streetCleanupPath+(extra.query??''),{
  ...(op?{method:'POST',body:JSON.stringify(typeof op==='string'?{op}:op)}:{}),
  headers:{origin:extra.origin??origin,'Content-Type':'application/json',...(who?{Cookie:'trial_id='+who.token}:{})}
 }));
 const control={type:'street-cleanup-supervision',op:'authorize',actor:a.id};
 assert.equal(app.drive(control).ok,false);
 assert.equal(app.registerGuest(a.id),true);assert.equal(app.registerGuest(b.id),false);
 assert.equal(app.drive({...control,actor:b.id}).ok,false);
 assert.equal(app.drive(control).ok,true);
 assert.equal((await req()).status,401);assert.equal((await req(b)).status,403);
 assert.equal((await req(a,'start',{origin:'https://not-the-preview.invalid'})).status,403);
 assert.equal((await req(a,{op:'start',position:{x:7895830,y:8350020}})).status,400);
 assert.equal((await req(a,null,{query:'?actor='+b.id})).status,404);
 assert.equal((await req(a,'start')).status,409);
 const spot={room:'street',x:7895830,y:8350020,vehicle:0},sample=(worldMs,extra={})=>app.drive({
  ...control,op:'sample',position:{...spot,worldMs,paused:false,...extra}});
 assert.equal(sample(0).ok,true);
 const body={},title={},modal={open:true},nodes=[];
 const choices={append(b){nodes.push(b)},contains(b){return nodes.includes(b)}};
 function menu(name,text){title.textContent=name;body.textContent=text;nodes.length=0}
 const sends=[],button=(label,handler)=>({label,handler});
 let responseCode=null;
 const request=async op=>{sends.push(op||'GET');const response=await req(a,op);responseCode=response.status;return response};
 assert.match(client,/data\?\.preview===true&&group===groups\[2\].*data-cleaner-street-memory-preview/);
 assert.match(host,/if\(streetPath&&!streetCleanup\).*404/);
 assert.match(host,/street-cleanup-preview-guest/);
 let back=0;
 await streetCleanupMenu({menu,choices,body,modal,button,request,back:()=>back++});
 assert.match(title.textContent,/街面保洁（隔离）/);
 assert.match(body.textContent,/营造社.*原正门侧人行落脚点/);
 const waitFor=async condition=>{for(let i=0;i<100&&!condition();i++)await new Promise(r=>setTimeout(r,1));assert.ok(condition())};
 async function click(text,next,status){
  responseCode=null;nodes.find(x=>x.label===text).handler();
  await waitFor(()=>responseCode!==null&&next());
  if(status!==undefined)assert.equal(responseCode,status)
 }
 await click('现场接班',()=>nodes.some(x=>x.label==='领取清扫任务'));
 await click('领取清扫任务',()=>nodes.some(x=>x.label==='确认完成清扫'));
 await click('确认完成清扫',()=>/继续留在安全落脚点/.test(body.textContent),409);
 for(const ms of [5000,10000,15000,20000])assert.equal(sample(ms).ok,true);
 real=6000;
 await click('确认完成清扫',()=>/请步行到原营造社/.test(body.textContent));
 assert.equal(sample(21000).ok,true);
 await click('刷新现场状态',()=>nodes.some(x=>x.label==='确认完成清扫'));
 // A late fresh sample can recover the position and the claim, not
 // the previous period's progress. Even a paused bridge cannot hide silence.
 const staleProgress=await req(a,'complete');
 assert.equal(staleProgress.status,409,'one reconnected sample cannot prove previous on-site work');
 assert.equal((await staleProgress.json()).error,'cleaning-in-progress');
 await click('确认完成清扫',()=>/继续留在安全落脚点/.test(body.textContent),409);
 assert.equal(sample(21000,{paused:true}).ok,true);
 assert.equal(sample(22000).ok,true);
 const resumed=await req(a,'complete');
 assert.equal(resumed.status,409);assert.equal((await resumed.json()).error,'world-paused');
 for(const ms of [27000,32000,37000,42000]){real+=100;assert.equal(sample(ms).ok,true)}
 await click('确认完成清扫',()=>/继续留在安全落脚点/.test(body.textContent),409);
 real+=100;assert.equal(sample(47000).ok,true);
 await click('确认完成清扫',()=>/已完成清扫.*没有工资、物品或职位变动/.test(body.textContent),200);
 assert.deepEqual(nodes.map(x=>x.label),['返回场景行动']);
 const reload=await (await req(a)).json();
 assert.deepEqual([reload.phase,reload.shift,reload.visible],['completed','started',false]);
 real+=6000;
 assert.equal(sample(48000).ok,true);
 assert.equal((await req(a,'complete')).status,200);
 assert.equal((await (await req(a)).json()).phase,'completed');
 assert.doesNotMatch(JSON.stringify(reload),new RegExp(a.id));
 assert.equal((await req(b,'complete')).status,403);
 assert.ok(sends.every(x=>['GET','start','claim','complete'].includes(x)));
 nodes[0].handler();assert.equal(back,1);
 assert.deepEqual(totals(),before);
});
