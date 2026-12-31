// Actual signed pavement and original SQLite ground owner, isolated network
// failure on the returned response; no original movement replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const {pin,view,original}=await linksFixture();
const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const lot=await view.locate('district-0-4',pin);
const next=lot.sidewalk;assert.notDeepEqual(lot.point,next);
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-walk.invalid',user='isolated-walk-reconnect';
async function setup(t,error,{keepalive=false}={}){
 const throttled=/^(408|429)-(committed|uncommitted)(?:-(read429|read403))?$/.exec(error);
 const throttleStatus=throttled?Number(throttled[1]):null;
 // The former curb test's road step became legal with #2080.
 // Use a true authored park obstacle instead: shore foot is physically
 // reached, while the second point is inside the signed native tree.
 const prefixStart=[7844562,8347863],prefixCurb=[7844550,8347863],prefixRoad=[7844655,8347850];
 const late=error.startsWith('late-owner-');
 const latePrefix=error==='late-owner-prefix';
 const start=error==='legal-prefix'||latePrefix?prefixStart:lot.point;
 const {db,d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[lot.district,[null,null,null,lot.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:lot.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:start[0],y:start[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action='pose',body=null,extra={}){
   const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
   for(const [k,v] of Object.entries(extra))h.set(k,v);
   return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async()=>{const r=await call();assert.equal(r.status,200);return r.json()};
 let posts=0,reads=0,lost=false,lateCommit=null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,move=action==='pose'&&body?.action==='move';
  if(move){posts++;
    if(late){
      const originalHeaders=Object.fromEntries(new Headers(options.headers));
      lateCommit=async()=>{
        assert.ok(lateCommit);lateCommit=null;
        const r=await call(action,body,originalHeaders);assert.equal(r.status,200);
        const q=await r.json();assert.ok(q.ok,q.reason);
        if(latePrefix)assert.equal(q.acceptedPoints,1);
        return q
      };
      lost=true;return new Response(null,{status:504})
    }
    if(error==='rejected-competing'){
      // The other same actor page moves to the actual signed sidewalk,
      // then back to the original signed door before our POST arrives.
      const first=await call(action,body,Object.fromEntries(new Headers(options.headers)));
      const a=await first.json();assert.ok(a.ok,a.reason);
      const dt=Math.ceil(Math.hypot(next[0]-lot.point[0],next[1]-lot.point[1])*1000/120)+200;
      clock.motionMs+=dt;clock.worldMs+=Math.ceil(dt*1.5);
      const back=await call(action,{...body,seq:a.pose.seq,points:[lot.point]});
      const done=await back.json();assert.ok(done.ok,done.reason);assert.deepEqual(done.pose.point,lot.point);
      const reject=await call(action,body,Object.fromEntries(new Headers(options.headers)));
      assert.equal((await reject.clone().json()).ok,false);return reject
    }
    if(error==='initial-auth')return new Response(null,{status:403});
    if(error==='uncommitted'||throttled?.[2]==='uncommitted'){lost=true;return new Response(null,{status:throttleStatus??503})}}
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(move){assert.equal(r.status,200);const a=await r.clone().json();assert.ok(a.ok);
    if(error==='legal-prefix')assert.equal(a.acceptedPoints,1);
    if(error==='auto-competing'){
      const dt=Math.ceil(Math.hypot(next[0]-lot.point[0],next[1]-lot.point[1])*1000/120)+200;
      clock.motionMs+=dt;clock.worldMs+=Math.ceil(dt*1.5);
      const back=await call(action,{...body,seq:a.pose.seq,points:[lot.point]});
      const done=await back.json();assert.ok(done.ok,done.reason);assert.deepEqual(done.pose.point,lot.point);
    }
    lost=true;return new Response(null,{status:throttleStatus??503})
  }
  if(lost&&action==='pose'&&!body){reads++;
    if(reads===1&&throttled?.[3])return new Response(null,{status:throttled[3]==='read429'?429:403});
    if(error==='read-auth')return new Response(null,{status:403});
    if(!late&&!throttled&&!['auto-competing','legal-prefix'].includes(error)&&!keepalive&&reads<=2)return new Response(null,{status:503});
    if(error==='still-unavailable'&&reads===(keepalive?1:3))return new Response(null,{status:503});
    if(error==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
    if(error==='wrong-point'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:[q.pose.point[0]+100,q.pose.point[1]]}})}
    if(error==='wrong-seq'){const q=await r.json();return Response.json({...q,pose:{...q.pose,seq:q.pose.seq+1}})}
    if(error==='competing-trip'){const q=await r.json();return Response.json({...q,link:{...q.link,held:true}})}
    if(error==='later-auth')return new Response(null,{status:403});
  }
  return r;
 });
 const session=await openRebuildSession(binding),before=await actual(),events=[];session.listen((...v)=>events.push(v));
 if(error==='legal-prefix'||latePrefix){
   assert.deepEqual(before.pose.point,prefixStart);clock.motionMs+=1000;clock.worldMs+=1500;
   session.mark(prefixCurb);session.mark(prefixRoad);assert.equal(await session.flush(),false);
   return {session,before,actual,events,db,prefixCurb,lateCommit:()=>lateCommit(),counts:()=>({posts,reads})};
 }
 const distance=Math.hypot(next[0]-lot.point[0],next[1]-lot.point[1]);
 const elapsed=Math.ceil(distance*1000/120)+200;clock.motionMs+=elapsed;clock.worldMs+=Math.ceil(elapsed*1.5);
 session.mark(next);assert.equal(await session.flush(keepalive),false);assert.ok(session.fault());assert.equal(session.locked(),true);
 assert.deepEqual(session.saved().point,before.pose.point);
 return {session,before,actual,db,events,lateCommit:()=>lateCommit(),counts:()=>({posts,reads})};
}
for(const error of ['committed','uncommitted','still-unavailable'])
test('genuine original double read outage '+error+' can be resolved from explicit later GET only',async t=>{
 const {session,before,actual,db,counts}=await setup(t,error);assert.ok(session.canRecoverMovement());
 assert.deepEqual(counts(),{posts:1,reads:2});
 const events=[];session.listen(v=>events.push(v));
 if(error==='still-unavailable'){assert.equal(await session.recoverMovementFault(),false);assert.ok(session.fault());assert.ok(session.canRecoverMovement())}
 if(error==='uncommitted'){
   // The fixture knows this 503 did not write; the live client cannot.
   // A fresh verified connection may display the owner checkpoint, but
   // an old session cannot call it a final rejection or replay its move.
   assert.equal(await session.recoverMovementFault(),false);assert.ok(session.fault());assert.ok(session.canRecoverMovement());
   assert.deepEqual(counts(),{posts:1,reads:3});assert.deepEqual(events,[]);assert.deepEqual((await actual()).pose,before.pose);
   const fresh=await openRebuildSession(binding);assert.equal(fresh.fault(),null);assert.deepEqual(fresh.street(),before.pose.point);assert.equal(counts().posts,1);return
 }
 assert.ok(await session.recoverMovementFault());assert.equal(session.fault(),null);assert.equal(session.locked(),false);
 const after=await actual(),point=error==='uncommitted'?before.pose.point:next;
 assert.deepEqual(session.saved().point,point);assert.deepEqual(session.street(),point);
 assert.deepEqual(after.pose.point,point);assert.equal(after.pose.seq,before.pose.seq+(error==='uncommitted'?0:1));
 assert.equal(counts().posts,1);assert.equal(counts().reads,error==='still-unavailable'?4:3);assert.deepEqual(events,['rejected']);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
for(const error of ['initial-auth','read-auth','wrong-scope','wrong-point','wrong-seq','competing-trip','later-auth'])
test('movement recovery refuses '+error+' and never sends another write',async t=>{
 const {session,before,counts}=await setup(t,error);
 assert.equal(session.canRecoverMovement(),!['initial-auth','read-auth'].includes(error));
 assert.equal(await session.recoverMovementFault(),false);assert.equal(session.canRecoverMovement(),false);
 assert.ok(session.fault());assert.deepEqual(session.saved().point,before.pose.point);
 assert.equal(counts().posts,1);assert.equal(counts().reads,error==='initial-auth'?0:error==='read-auth'?1:3);
});

test('same scope must remain current during read and loading; no stale UI placement',async t=>{
 const {session,before,counts}=await setup(t,'committed');const events=[];
 session.listen(v=>events.push(v));let checks=0;
 assert.equal(await session.recoverMovementFault(()=>++checks<3),false);
 assert.ok(session.canRecoverMovement());assert.deepEqual(session.saved().point,before.pose.point);assert.deepEqual(events,[]);
 assert.equal(counts().posts,1);assert.ok(await session.recoverMovementFault());assert.deepEqual(session.saved().point,next);
});

for(const error of ['committed','uncommitted'])test('background keepalive lost '+error+' does not read or replay until explicit return',async t=>{
 const {session,before,actual,counts}=await setup(t,error,{keepalive:true});
 assert.deepEqual(counts(),{posts:1,reads:0});
 assert.ok(session.canRecoverMovement());
 if(error==='uncommitted'){
   assert.equal(await session.recoverMovementFault(),false);assert.ok(session.fault());assert.ok(session.canRecoverMovement());
   assert.deepEqual(counts(),{posts:1,reads:1});assert.deepEqual((await actual()).pose,before.pose);
   const fresh=await openRebuildSession(binding);assert.equal(fresh.fault(),null);assert.deepEqual(fresh.street(),before.pose.point);assert.equal(counts().posts,1);return
 }
 assert.ok(await session.recoverMovementFault());
 const after=await actual(),point=error==='committed'?next:before.pose.point;
 assert.deepEqual(after.pose.point,point);assert.deepEqual(session.saved().point,point);
 assert.deepEqual(counts(),{posts:1,reads:1});
});
test('background keepalive authorization refusal does not permit recovery',async t=>{
 const {session,counts}=await setup(t,'initial-auth',{keepalive:true});
 assert.equal(session.canRecoverMovement(),false);
 assert.equal(await session.recoverMovementFault(),false);
 assert.deepEqual(counts(),{posts:1,reads:0});
});

for(const error of ['auto-competing','rejected-competing'])test('actual competing same-role return to original signed door cannot snap the still-visible walking client back to start '+error,async t=>{
 const {session,before,actual,events,counts}=await setup(t,error);
 const current=await actual();assert.equal(current.pose.seq,before.pose.seq+2);assert.deepEqual(current.pose.point,lot.point);
 // The other tab's legitimate official foot is not this tab's acknowledged
 // walk. Its raw local visual remains at the last attempted sidewalk while
 // an explicit reconnect, not a silent jump, is required.
 assert.equal(session.canRecoverMovement(),false);assert.ok(session.fault());assert.deepEqual(session.saved().point,before.pose.point);assert.deepEqual(session.street(),next);
 assert.deepEqual(events,[]);assert.deepEqual(counts(),{posts:1,reads:error==='auto-competing'?1:0});
 session.mark([next[0]+1,next[1]]);assert.equal(await session.flush(),false);
 assert.deepEqual(counts(),{posts:1,reads:error==='auto-competing'?1:0});
});

test('actual original negotiated signed curb partial move survives lost ACK and permits only its accepted prefix',async t=>{
 const {session,before,actual,events,prefixCurb,counts}=await setup(t,'legal-prefix');
 const current=await actual();assert.equal(current.pose.seq,before.pose.seq+1);assert.deepEqual(current.pose.point,prefixCurb);
 assert.deepEqual(session.saved().point,prefixCurb);assert.deepEqual(session.street(),prefixCurb);assert.equal(session.fault(),null);
 assert.deepEqual(counts(),{posts:1,reads:1});assert.deepEqual(events,[['rejected','movement-uncertain']]);
});

for(const status of [408,429])for(const committed of [true,false])test('actual ordinary foreground move '+status+' '+(committed?'committed':'uncommitted')+' can make one explicit original owner read without replay',async t=>{
 const {session,before,actual,events,counts}=await setup(t,status+'-'+(committed?'committed':'uncommitted'));
 assert.deepEqual(counts(),{posts:1,reads:0});assert.ok(session.canRecoverMovement());assert.deepEqual(events,[]);
 assert.equal(await session.recoverMovementFault(),committed);const after=await actual(),p=committed?next:before.pose.point;
 assert.equal(!!session.fault(),!committed);assert.equal(session.locked(),!committed);assert.deepEqual(session.street(),next);assert.deepEqual(session.saved().point,p);
 assert.equal(after.pose.seq,before.pose.seq+(committed?1:0));assert.deepEqual(after.pose.point,p);
 assert.deepEqual(counts(),{posts:1,reads:1});assert.deepEqual(events,committed?[['rejected','movement-uncertain']]:[]);
});

for(const status of [429,403])test('actual foreground rate limit explicit owner read '+status+' does not replay the movement',async t=>{
 const {session,before,actual,events,counts}=await setup(t,'429-committed-read'+status);
 assert.ok(session.canRecoverMovement());assert.deepEqual(counts(),{posts:1,reads:0});
 assert.equal(await session.recoverMovementFault(),false);assert.ok(session.fault());assert.deepEqual(session.saved(),before.pose);assert.deepEqual(events,[]);
 assert.equal(session.canRecoverMovement(),status===429);assert.deepEqual(counts(),{posts:1,reads:1});
 if(status===429){assert.ok(await session.recoverMovementFault());assert.deepEqual(session.saved().point,next);assert.deepEqual(counts(),{posts:1,reads:2})}
 else{assert.equal(await session.recoverMovementFault(),false);assert.deepEqual(counts(),{posts:1,reads:1})}
 const after=await actual();assert.equal(after.pose.seq,before.pose.seq+1);assert.deepEqual(after.pose.point,next);
});

for(const kind of ['full','prefix','never'])test('actual original foreground 504 with two real unchanged owner reads retains uncertain '+kind+' move until receipt proof',async t=>{
 const {session,before,actual,events,lateCommit,prefixCurb,counts}=await setup(t,'late-owner-'+kind);
 const attempted=session.street();assert.notDeepEqual(attempted,before.pose.point);
 assert.deepEqual(counts(),{posts:1,reads:2});assert.ok(session.canRecoverMovement());assert.ok(session.fault());assert.ok(session.locked());
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual(events,[]);assert.deepEqual((await actual()).pose,before.pose);
 assert.equal(await session.recoverMovementFault(),false);assert.ok(session.canRecoverMovement());
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual(session.street(),attempted);assert.deepEqual(events,[]);
 assert.deepEqual(counts(),{posts:1,reads:3});
 if(kind==='never'){
   // There is no known original completion. A fresh authorized page can
   // independently load the actual same still-confirmed owner point.
   const fresh=await openRebuildSession(binding);assert.deepEqual(fresh.street(),before.pose.point);
   assert.equal(fresh.fault(),null);assert.equal(counts().posts,1);assert.deepEqual((await actual()).pose,before.pose);return
 }
 const committed=await lateCommit(),point=kind==='prefix'?prefixCurb:next;
 assert.deepEqual(committed.pose.point,point);assert.equal(committed.pose.seq,before.pose.seq+1);
 assert.ok(await session.recoverMovementFault());assert.equal(session.fault(),null);assert.equal(session.locked(),false);
 assert.deepEqual(session.saved().point,point);assert.deepEqual(session.street(),point);
 assert.deepEqual(counts(),{posts:1,reads:4});assert.deepEqual(events,[['rejected','movement-uncertain']]);
 const after=await actual();assert.deepEqual(after.pose.point,point);assert.equal(after.pose.seq,before.pose.seq+1);
});

function tabStorage(t){
 const values=new Map(),descriptors=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [key,prior] of descriptors){if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key]}});
 return values;
}
test('actual unknown keepalive cold reload keeps same tab reached foot separate from authoritative head; no replay',async t=>{
 const journal=tabStorage(t),{before,actual,counts}=await setup(t,'uncommitted',{keepalive:true});
 assert.equal([...journal.keys()].filter(k=>k.startsWith('xl-ordinary-movement-v2:')).length,1);
 const cold=await openRebuildSession(binding);assert(cold.fault());assert(cold.canRecoverMovement());
 assert.deepEqual(cold.saved(),before.pose);assert.deepEqual(cold.street(),next);
 assert.equal(await cold.recoverMovementFault(),false);
 assert.deepEqual((await actual()).pose,before.pose);assert.equal(counts().posts,1);
 // Another life or a malformed location in the local storage cannot
 // inherit the old pending view or create a new original-owner POST.
 const [key,raw]=[...journal].find(([k])=>k.startsWith('xl-ordinary-movement-v2:')),bad=JSON.parse(raw);
 bad.scope='f'.repeat(64);journal.set(key,JSON.stringify(bad));
 const fresh=await openRebuildSession(binding);assert.equal(fresh.fault(),null);
 assert.deepEqual(fresh.street(),before.pose.point);assert.equal(counts().posts,1);
});
test('actual lost committed reply cold reload reconciles current exact endpoint without replay',async t=>{
 const journal=tabStorage(t),{before,actual,counts}=await setup(t,'committed',{keepalive:true});
 assert.equal([...journal.keys()].filter(k=>k.startsWith('xl-ordinary-movement-v2:')).length,1);
 const fresh=await openRebuildSession(binding);assert.equal(fresh.fault(),null);
 assert.deepEqual(fresh.street(),next);assert.deepEqual(fresh.saved().point,next);
 assert.equal(fresh.saved().seq,before.pose.seq+1);assert.equal(journal.size,0);
 assert.equal(counts().posts,1);assert.deepEqual((await actual()).pose,fresh.saved());
});
