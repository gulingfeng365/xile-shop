// Offline end-to-end regression: actual #397 UI, actual protected gateway and
// full isolated DurableObject entry, real on-disk SQLite dual databases and
// real independent writer-time physical receipts. The browser DOM, same-origin
// transport/cookie jar and Cloudflare DurableObject host are test adapters only.
// Requires the #394 integrated backend; no Cloudflare or website requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {withIsolatedMotionGateway} from './world63-isolated-motion-gateway.mjs';
import {hash} from './worker.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {installPrivateMotionUI,isolatedMotionPath,isolatedContinuousWalkPath,isolatedMotionDomain} from '../../site/city2d-private-motion-ui.js';

const host=registerHooks({resolve(specifier,context,next){
 if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export%20class%20DurableObject%20%7B%7D',shortCircuit:true};
 return next(specifier,context)
}});
const {World63ExclusiveIsolatedMotionOwner}=await import('./world63-independent-clock-isolated-entry.mjs');
host.deregister();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ddl=n=>readFileSync(new URL(n,import.meta.url),'utf8');
class Element extends EventTarget{
 constructor(tag='div'){super();this.tag=tag;this.children=[];this.style={};this.dataset={};this.open=false;this.value=''}
 setAttribute(){}
 append(...els){this.children.push(...els);if(this.tag==='select'&&!this.value)this.value=els[0].value}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
async function until(predicate,what,limit=5000){
 const end=Date.now()+limit;while(!predicate()&&Date.now()<end)await sleep(10);assert.ok(predicate(),what)
}
const cfg={domain:'qa-isolated-continuous-walk-ui-real-writer',uid:'qa-isolated-walk-ui-user',cid:'qa-isolated-walk-ui-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const phase=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;

test('offline real UI → signed gateway → actual owner → SQLite: four physical commits while the hidden client sends nothing, foreground reads same cursor',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const dir=mkdtempSync(join(tmpdir(),'continuous-ui-real-writer-'));
 const db=new DatabaseSync(join(dir,'sim.sqlite')),reg=new DatabaseSync(join(dir,'reg.sqlite'));
 const tasks=[];
 t.after(async()=>{await Promise.allSettled(tasks);db.close();reg.close();rmSync(dir,{recursive:true,force:true})});
 const seed=await buildIsolatedBootstrap(cfg);db.exec(seed.simulation);reg.exec(seed.registry);
 for(const f of ['./world63-exclusive-latency-step.sql','./world63-isolated-independent-clock.sql','./world63-isolated-continuous-walk.sql'])db.exec(ddl(f));
 const token=crypto.randomUUID(),secret=crypto.randomUUID()+crypto.randomUUID();
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),cfg.uid,'2099-01-01','');
 const sim=fixtureDB(db),registry=fixtureDB(reg);
 const clockSeed={fetch:async()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:cfg.worldMs+Math.floor(seedTime*1.5),
  motionMs:seedTime,serverMs:Date.now(),paused:false,rate:1.5,revision:3})};
 let seedTime=phase-500;
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,WORLD63_ISOLATED_SCENE_DB:registry,
  WORLD63_ISOLATED_SCENE_DOMAIN:cfg.domain,WORLD_CLOCK:clockSeed,WORLD63_ISOLATED_SCOPE_KEY:secret};
 const ctx={waitUntil:p=>tasks.push(p),storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 // The existing legitimate isolated birth operation initializes the cursor.
 const place=await new LatencyFencedExclusiveOwner(ctx,raw).fetch(new Request('https://isolated-motion.internal/api/world/world63/society/private-motion-pilot',{
  method:'POST',headers:{cookie:'__Host-xile_session='+token,origin:'https://isolated-motion.internal','content-type':'application/json','X-Xile-Map-Mode':'national-63'},
  body:JSON.stringify({op:'place'})}));
 assert.equal((await place.json()).ok,true);
 const birth=db.prepare('SELECT seq,x,y FROM world63_bus_motion').get();assert.deepEqual({...birth},{seq:0,x:7948180,y:8328836});
 seedTime=phase;
 Object.assign(raw,{WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_CONTINUOUS_WALK:'bounded-writer-walk-v1'});
 const actualOwner=new World63ExclusiveIsolatedMotionOwner(ctx,raw),site='https://isolated-qa.invalid';
 const env={WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_GATEWAY_ORIGIN:site,
  WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_SCENE_DOMAIN:cfg.domain,WORLD63_GATEWAY_ISOLATED_DB:sim,
  WORLD63_ISOLATED_MOTION:{fetch:r=>actualOwner.fetch(r)}};
 const gateway=withIsolatedMotionGateway({fetch:()=>{throw Error('unexpected normal-map request')}});
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new Element(),hidden:false});
 doc.createElement=tag=>Object.assign(new Element(tag),{ownerDocument:doc});
 const hostElement=new Element();hostElement.ownerDocument=doc;
 const calls=[],responses=[],paints=[],transportErrors=[];let scope;
 const request=async(path,opts)=>{
  try{
   assert.equal(doc.hidden,false,'the hidden browser must send no requests');
   assert.ok([isolatedMotionPath,isolatedContinuousWalkPath].includes(path));
   assert.equal(opts.credentials,'same-origin');assert.equal(opts.mode,'same-origin');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
   assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
   assert.ok(!Object.keys(opts.headers).some(k=>/cookie|authorization/i.test(k)));
   if(calls.length)assert.equal(opts.headers['X-Xile-Pilot-Scope'],scope);
   const msg=opts.body?JSON.parse(opts.body):null;
   if(msg)assert.ok(!JSON.stringify(msg).includes(token)&&!JSON.stringify(msg).includes(secret));
   calls.push({path,method:opts.method,msg});
   // A cookie jar and Origin header are injected by the browser, not UI JS.
   const headers=new Headers(opts.headers);headers.set('cookie','__Host-xile_isolated_session='+token);
   if(opts.method==='POST')headers.set('origin',site);
   const res=await gateway.fetch(new Request(site+path,{method:opts.method,headers,...(opts.body?{body:opts.body}:{}),signal:opts.signal}),env);
   const payload=await res.clone().json();responses.push({path,status:res.status,payload});
   if(res.status===200){
    assert.equal(payload.worldDomain,isolatedMotionDomain);assert.match(payload.pilotScope,/^[a-f0-9]{64}$/);
    if(scope)assert.equal(payload.pilotScope,scope);else scope=payload.pilotScope;
    assert.ok(!JSON.stringify(payload).includes(token)&&!JSON.stringify(payload).includes(secret))
   }
   return res
  }catch(e){transportErrors.push(e);throw e}
 };
 const ui=installPrivateMotionUI({host:hostElement,scope:()=>('f'.repeat(64)),canEnter:()=>true,
  paint:(_canvas,p)=>paints.push(p),request});
 t.after(()=>ui.close());
 const [entry]=hostElement.children,[dialog]=doc.body.children,[title,,canvas,,manual]=dialog.children;
 ui.refresh();await until(()=>!entry.hidden,'actual signed admission returned');assert.ok(await entry.onclick());
 const [,direction,steps,start,,,stop,,status]=manual.children[6].children;
 await until(()=>!start.disabled,'explicit scoped no-job response allowed Start');assert.match(title.textContent,/连续步行/);
 assert.equal(steps.value,'4');assert.equal(canvas.dataset.x,String(birth.x));assert.equal(responses.at(-1).status,404);
 assert.equal(responses.at(-1).payload.code,'walk-job-unavailable');
 direction.value='east';assert.ok(await start.onclick());
 assert.equal(start.disabled,true);assert.equal(manual.children[0].disabled,true);assert.equal(stop.disabled,false);
 const started=db.prepare('SELECT job_id,status,completed FROM isolated_continuous_walk_jobs').get();
 assert.equal(started.status,'active');assert.ok(started.completed<4,'hide before all actual physical commits');
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.defaultView.dispatchEvent(new Event('pagehide'));
 assert.equal(canvas.dataset.x,undefined);const hiddenAt=calls.length;
 // No synthetic frame stepping: wait for actual independent writer completion.
 await Promise.all(tasks);
 const footprint=db.prepare('SELECT seq,x,y FROM world63_bus_motion').get();
 const job=db.prepare('SELECT * FROM isolated_continuous_walk_jobs WHERE job_id=?').get(started.job_id);
 const receipts=db.prepare('SELECT * FROM isolated_fast_step_receipts ORDER BY seq').all();
 assert.deepEqual({...footprint},{seq:4,x:birth.x+48,y:birth.y});
 assert.equal(job.status,'completed');assert.equal(job.completed,4);assert.equal(job.seq,footprint.seq);
 assert.equal(receipts.length,4);assert.equal(calls.length,hiddenAt);
 assert.equal(job.session_hash,await hash(token));assert.ok(!JSON.stringify(job).includes(token));
 for(let i=0;i<receipts.length;i++){
  const r=receipts[i];assert.equal(r.seq,i+1);assert.equal(r.x,birth.x+12*(i+1));assert.equal(r.y,birth.y);
  assert.ok(r.committed_server_ms>=r.sampled_server_ms&&r.committed_server_ms-r.sampled_server_ms<=100);
  if(i)assert.ok(r.motion_ms-receipts[i-1].motion_ms>=340)
 }
 doc.hidden=false;doc.defaultView.dispatchEvent(new Event('pageshow'));doc.dispatchEvent(new Event('visibilitychange'));
 await until(()=>/已完成.*4\/4/.test(status.textContent)&&!start.disabled,'foreground job and manual cursor confirmed');
 assert.equal(canvas.dataset.x,String(footprint.x));assert.equal(canvas.dataset.y,String(footprint.y));
 assert.equal(paints.at(-1).seq,footprint.seq);assert.deepEqual(calls.slice(hiddenAt).map(c=>[c.path,c.method]),
  [[isolatedMotionPath,'GET'],[isolatedContinuousWalkPath,'GET']]);
 const posts=calls.filter(c=>c.method==='POST');assert.equal(posts.length,1);
 assert.deepEqual(posts[0].msg,{op:'walkStart',request:posts[0].msg.request,direction:'east',steps:4});
 assert.deepEqual(transportErrors,[]);
 const duration=receipts.at(-1).committed_server_ms-receipts[0].committed_server_ms;
 t.diagnostic('actual on-disk SQLite receipt count '+receipts.length+', committed x delta '+(footprint.x-birth.x)+
  ', first-to-last receipt '+duration+'ms; hidden browser requests 0, foreground GETs 2');
 ui.close();assert.equal(calls.length,hiddenAt+2)
});
