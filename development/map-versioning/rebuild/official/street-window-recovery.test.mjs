// Actual signed same-world pavement, delayed immutable district read and
// original isolated SQLite movement owner. No production calls or writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {districtWindow,combineRebuildDistricts} from '../../../../site/city2d-rebuild-world.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const root=process.env.XILE_REAL_WINDOW_MAP;
const live={skip:!root};
const A=[8114343,8514472],B=[8114583,8514472],P=[8114363,8514472];
const oldDoor='xlb-yd-xl-xlc-dispersed-0001-y',YX='YD-XL-XLC-YX',NW='YD-XL-XLC-NW';
const digest='83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee';
const origin='https://isolated-street-window.invalid',user='isolated-street-window',releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64);
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve}};
async function setup(t,{failed=false,move=true,competingRestore=false,failures=[],stall=null}={}){
 const read=p=>readFileSync(join(root,p)),pin=JSON.parse(read('pin.json'));assert.equal(pin.manifestDigest,digest);
 const view=await openMapSnapshot({pin,read,acceptCandidate:true}),original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
 const door=await view.locate(oldDoor,pin);assert.ok([door.point,door.sidewalk].some(p=>p[0]===A[0]&&p[1]===A[1]));
 assert.deepEqual(districtWindow(...A),[YX]);assert.deepEqual(districtWindow(...P),[YX]);assert.deepEqual(districtWindow(...B),[NW,YX]);
 const area=combineRebuildDistricts(await Promise.all([YX,NW].map(id=>view.district(id,pin))));
 const g=streetGround(area,original);assert.ok(g.clear(A,B));assert.ok(g.clear(A,P));
 const {db,d1,set}=database(t);set(user);const env={XILE_DB:d1};
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[door.district,[null,null,null,door.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:door.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:A[0],y:A[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action='pose',body=null,extra={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v]of Object.entries(extra))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async()=>{const r=await call();assert.equal(r.status,200);return r.json()};
 const fetchStarted=deferred(),releaseFetch=deferred(),moveStarted=deferred(),releaseMove=deferred();
 let nwReads=0,posts=0,session,firstSignal=null;const raceFinished=deferred();
 const base='/world63-map/'+pin.revision+'/';
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/')){
   if(part==='districts/'+NW+'.json'){
    nwReads++;
    if(nwReads===1){
     firstSignal=options.signal??null;fetchStarted.resolve();
     if(stall==='body')return new Response(new ReadableStream({start(controller){releaseFetch.promise.then(()=>{controller.enqueue(read(part));controller.close()})}}));
     await releaseFetch.promise;if(failed)return new Response(null,{status:503})
    }
    const failure=failures[nwReads-1];
    if(failure==='network')throw new TypeError('temporary transport failure');
    if(failure==='digest'){const bad=Buffer.from(read(part));bad[0]^=1;return new Response(bad)}
    if(failure)return new Response(null,{status:failure})
   }
   return new Response(read(part));
  }
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null;
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(action==='pose'&&body?.action==='move'){
   posts++;if(move&&posts===1){const reply=await r.clone().json();assert.equal(reply.reason,'too-fast');moveStarted.resolve();await releaseMove.promise}
   if(competingRestore&&posts===1){
    const originalJSON=r.json.bind(r);
    r.json=async()=>{
     const receipt=await originalJSON();assert.equal(receipt.reason,'too-fast');
     let ticks=0;
     const race=()=>{
      if(session.world.busy()&&session.world.ready(...B)){
       session.world.ensure(...B).then(()=>raceFinished.resolve(true),()=>raceFinished.resolve(false));return
      }
      if(++ticks<30)queueMicrotask(race);else raceFinished.resolve(false)
     };
     queueMicrotask(race);return receipt
    };
   }
  }
  return r;
 });
 const s=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest}),before=await actual(),events=[];session=s;
 s.listen((...args)=>events.push(args));assert.deepEqual(s.street(),A);assert.equal(s.world.ready(...A),true);
 if(move){s.mark(P);s.advance(1000);await moveStarted.promise}
 if(stall)t.mock.timers.enable({apis:['setTimeout']});
 assert.equal(s.ready(...B),false);await fetchStarted.promise;assert.equal(nwReads,1);
 return {s,clock,actual,before,events,fetchStarted,releaseFetch,releaseMove,raceFinished,nwReads:()=>nwReads,posts:()=>posts,firstSignal:()=>firstSignal};
}
for(const failed of [false,true])test('actual signed YX return to last confirmed A ignores superseded NW+YX window '+(failed?'failed':'late success'),live,async t=>{
 const q=await setup(t,{failed});const {s,before,actual,events,nwReads,posts,clock}=q;
 const superseded=s.world.ensure(...B);
 q.releaseMove.resolve();assert.equal(await s.flush(),false);assert.deepEqual(s.saved().point,A);assert.deepEqual(s.street(),A);
 assert.equal((await actual()).pose.seq,before.pose.seq);assert.deepEqual(events,[['rejected','too-fast']]);assert.equal(s.fault(),null);
 q.releaseFetch.resolve();
 // Wait on the already pending immutable district read, not a new move or
 // a second district download. The accepted window must remain A.
 assert.equal(await superseded,false);
 await new Promise(r=>setTimeout(r,0));
 assert.equal(s.world.ready(...A),true);assert.deepEqual(s.world.districtIds(),[YX]);assert.equal(s.fault(),null);
 assert.deepEqual(events,[['rejected','too-fast']]);assert.equal(posts(),1);assert.equal(nwReads(),1);
 // The original real route into B remains legal. A successful old read is
 // reused. A failed read may be re-requested only for this new actual focus.
 clock.motionMs+=3000;clock.worldMs+=4500;
 assert.ok(await s.world.ensure(...B));assert.equal(s.world.ready(...B),true);assert.equal(nwReads(),failed?2:1);
 s.mark(B);assert.ok(await s.flush());assert.deepEqual((await actual()).pose.point,B);
});
test('actual signed turn back to ready A while B is loading cancels only obsolete scene, not loaded immutable shard',live,async t=>{
 const q=await setup(t,{move:false}),{s,events,nwReads,posts}=q;const superseded=s.world.ensure(...B);assert.equal(s.ready(...A),true);
 q.releaseFetch.resolve();assert.equal(await superseded,false);await new Promise(r=>setTimeout(r,0));
 assert.equal(s.world.ready(...A),true);assert.deepEqual(s.world.districtIds(),[YX]);assert.deepEqual(events,[]);assert.equal(posts(),0);
 assert.ok(await s.world.ensure(...B));assert.equal(nwReads(),1);
});

test('actual original rejected walk cannot install a ground scene until its signed map window really becomes ready',live,async t=>{
 const q=await setup(t,{move:false,competingRestore:true}),{s,actual,before,nwReads,posts}=q;
 q.releaseFetch.resolve();assert.ok(await s.world.ensure(...B));assert.ok(s.world.ready(...B));
 // A genuine newer scene demand arrives while the verified rejection is
 // preparing its original old district. The obsolete ensure is false,
 // so the actor cannot emit a false ready scene before the owner reread.
 const places=[];s.listen((type,reason)=>{if(type==='rejected')places.push({reason,ready:s.world.ready(...s.street())})});
 s.mark(P);assert.equal(await s.flush(),false);assert.equal(await q.raceFinished.promise,true);
 assert.deepEqual(places,[{reason:'movement-uncertain',ready:true}]);assert.deepEqual(s.street(),A);
 assert.equal((await actual()).pose.seq,before.pose.seq);assert.equal(posts(),1);assert.equal(nwReads(),1);
});

test('actual still-needed NW+YX signed window can recover a one-time 503 without returning the player to the origin',live,async t=>{
 const q=await setup(t,{move:false,failures:[503]}),{s,clock,actual,before,events,nwReads,posts}=q;
 const first=s.world.ensure(...B);q.releaseFetch.resolve();await assert.rejects(first);await new Promise(r=>setTimeout(r,0));
 assert.equal(s.fault(),null);assert.equal(s.world.ready(...B),false);assert.deepEqual(s.street(),A);assert.deepEqual(s.saved(),before.pose);
 for(let i=0;i<20;i++)assert.equal(s.ready(...B),false);assert.equal(nwReads(),1);assert.equal(posts(),0);
 await new Promise(r=>setTimeout(r,800));assert.equal(s.ready(...B),false);assert.ok(await s.world.ensure(...B));await new Promise(r=>setTimeout(r,0));
 assert.equal(nwReads(),2);assert.equal(s.world.ready(...B),true);assert.deepEqual(events,[['district']]);assert.equal(s.fault(),null);assert.equal(posts(),0);
 clock.motionMs+=3000;clock.worldMs+=4500;s.mark(B);assert.ok(await s.flush());const after=await actual();
 assert.deepEqual(after.pose.point,B);assert.equal(after.pose.seq,before.pose.seq+1);assert.equal(posts(),1);
});

for(const failure of [403,404,'digest'])test('actual needed signed district '+failure+' remains terminal and never retries',live,async t=>{
 const q=await setup(t,{move:false,failures:[failure]}),{s,actual,before,events,nwReads,posts}=q;
 const first=s.world.ensure(...B);q.releaseFetch.resolve();await assert.rejects(first);await new Promise(r=>setTimeout(r,0));
 assert.ok(s.fault());assert.equal(s.world.ready(...B),false);assert.deepEqual(s.saved(),before.pose);assert.deepEqual(s.street(),A);
 for(let i=0;i<20;i++)assert.equal(s.ready(...B),false);
 assert.equal(nwReads(),1);assert.equal(posts(),0);assert.deepEqual(events,[]);assert.deepEqual((await actual()).pose,before.pose);
});
test('actual repeated 503 and transport failures exhaust three bounded signed window attempts without moving',live,async t=>{
 const q=await setup(t,{move:false,failures:[503,'network',503]}),{s,actual,before,events,nwReads,posts}=q;
 const first=s.world.ensure(...B);q.releaseFetch.resolve();await assert.rejects(first);await new Promise(r=>setTimeout(r,0));assert.equal(s.fault(),null);
 for(let i=0;i<20;i++)assert.equal(s.ready(...B),false);assert.equal(nwReads(),1);
 await new Promise(r=>setTimeout(r,800));assert.equal(s.ready(...B),false);await assert.rejects(s.world.ensure(...B));await new Promise(r=>setTimeout(r,0));assert.equal(s.fault(),null);
 for(let i=0;i<20;i++)assert.equal(s.ready(...B),false);assert.equal(nwReads(),2);
 await new Promise(r=>setTimeout(r,1550));assert.equal(s.ready(...B),false);await assert.rejects(s.world.ensure(...B));await new Promise(r=>setTimeout(r,0));assert.ok(s.fault());
 for(let i=0;i<20;i++)assert.equal(s.ready(...B),false);assert.equal(nwReads(),3);
 assert.equal(posts(),0);assert.deepEqual(events,[]);assert.deepEqual(s.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);
});

for(const stall of ['headers','body'])test('actual needed signed window hung '+stall+' must stop waiting under fixed runtime read deadline',live,async t=>{
 const q=await setup(t,{move:false,stall}),{s,actual,before,events,nwReads,posts,firstSignal}=q;
 t.after(()=>q.releaseFetch.resolve());const first=s.world.ensure(...B);const handled=first.then(()=>false,()=>true);
 assert.equal(s.world.busy(),true);t.mock.timers.tick(30000);
 await new Promise(setImmediate);assert.equal(s.world.busy(),false);assert.equal(await handled,true);
 assert.equal(firstSignal()?.aborted,true);assert.equal(s.fault(),null);assert.deepEqual(s.saved(),before.pose);assert.deepEqual(s.street(),A);
 assert.equal(nwReads(),1);assert.equal(posts(),0);assert.deepEqual(events,[]);
 t.mock.timers.reset();await new Promise(r=>setTimeout(r,800));
 assert.equal(s.ready(...B),false);assert.ok(await s.world.ensure(...B));await new Promise(r=>setTimeout(r,0));
 assert.equal(nwReads(),2);assert.equal(s.world.ready(...B),true);assert.deepEqual(events,[['district']]);
 q.releaseFetch.resolve();await new Promise(setImmediate);
 assert.equal(s.world.ready(...B),true);assert.deepEqual(events,[['district']]);
 assert.equal(posts(),0);assert.deepEqual((await actual()).pose,before.pose);
});
