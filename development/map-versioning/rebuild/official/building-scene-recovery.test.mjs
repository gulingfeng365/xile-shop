// Real public multi-storey signed building and original ground CAS, isolated.
// Network faults alter the browser reply only, never the owner data.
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
const hospital=await view.locate('district-0-4',pin);assert.equal(hospital.spec.type,'hospital-outpatient-and-ward');
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-building.invalid',user='isolated-building-visitor';
async function setup(t,operation,error){
 const {db,d1,set}=database(t);set(user);const env={XILE_DB:d1};
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[hospital.district,[null,null,null,hospital.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:hospital.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:hospital.point[0],y:hospital.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 async function call(action='pose',body=null,extra={}){
   const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
   for(const [k,v] of Object.entries(extra))h.set(k,v);
   return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async()=>{const r=await call();assert.equal(r.status,200);return r.json()};
 let posts=0,reads=0,lost=false,before=null,inject=false,override=null,lateCommit=null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,match=inject&&action==='pose'&&body?.action===operation;
  if(match){posts++;if(error==='auth')return new Response(null,{status:403});
    if(error==='late-owner'){
      const originalHeaders=Object.fromEntries(new Headers(options.headers));
      lateCommit=async()=>{assert.ok(lateCommit);lateCommit=null;const r=await call(action,body,originalHeaders);assert.equal(r.status,200);const q=await r.json();assert.ok(q.ok,q.reason);return q};
      lost=true;return new Response(null,{status:504})
    }
    if(error==='uncommitted'||error==='dual-read-uncommitted'){lost=true;return new Response(null,{status:503})}}
  if(match&&error==='competing-page'){
    // A second legitimate page commits the original scene action before
    // the stale page's request reaches the same real owner CAS.
    const other=await call(action,body,Object.fromEntries(new Headers(options.headers)));
    assert.equal(other.status,200);assert.ok((await other.json()).ok);
  }
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(match&&['competing-page','explicit-reject'].includes(error)){
    assert.equal(r.status,200);const q=await r.clone().json();assert.equal(q.ok,false);
    if(error==='competing-page')assert.equal(q.reason,'stale-pose');
    return r;
  }
  if(match){assert.equal(r.status,200);assert.ok((await r.clone().json()).ok);lost=true;if(!['normal','dual-read-ack-received'].includes(error))return new Response(null,{status:503})}
  if(lost&&action==='pose'&&!body){reads++;
    if(error.startsWith('dual-read-')&&reads<=2)return new Response(null,{status:503});
    if(override)return override(r);
    if(error==='dual-read-auth')return new Response(null,{status:403});
    if(error==='dual-read-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
    if(error==='dual-read-wrong-door'){const q=await r.json();return Response.json({...q,pose:{...q.pose,door:'plot-ginkgo-008'}})}
    if(error==='dual-read-wrong-level'){const q=await r.json();return Response.json({...q,pose:{...q.pose,level:q.pose.level+1}})}
    if(error==='dual-read-partial-seq'){const q=await r.json();return Response.json({...q,pose:{...q.pose,seq:q.pose.seq-1}})}
    if(error==='first-read-503'&&reads===1)return new Response(null,{status:503});
    if(error==='stale-first'&&reads===1)return Response.json(before);
    if(error==='wrong-foot'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:[q.pose.point[0]+100,q.pose.point[1]]}})}
    if(error==='wrong-level'){const q=await r.json();return Response.json({...q,pose:{...q.pose,level:q.pose.level+1}})}
    if(error==='wrong-door'){const q=await r.json();return Response.json({...q,pose:{...q.pose,door:'plot-ginkgo-008'}})}
    if(error==='partial-seq'){const q=await r.json();return Response.json({...q,pose:{...q.pose,seq:q.pose.seq-1}})}
    if(error==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
  }
  return r;
 });
 let session=await openRebuildSession(binding);
 assert.deepEqual(session.street(),hospital.point);
 if(operation!=='enter'){
  assert.ok(await session.transition('enter',{door:hospital.id}));
  assert.equal(session.floor().near().kind,'exit');
  if(operation==='level'){
   const visit=session.floor(),core=visit.pose().plan.core,path=visit.planTo(...core);assert.ok(path?.length);
   for(const end of path){
    let p=visit.pose(),n=Math.max(1,Math.ceil(Math.hypot(end[0]-p.x,end[1]-p.y)/16)),x=p.x,y=p.y;
    for(let j=1;j<=n;j++){const nx=x+(end[0]-x)*j/n,ny=y+(end[1]-y)*j/n;p=visit.pose();
     const dx=nx-p.x,dy=ny-p.y;advance(clock.motionMs+Math.ceil(Math.hypot(dx,dy)*1000/120)+10);
     if(Math.hypot(dx,dy)>1e-6){assert.ok(visit.move(dx,dy));const current=visit.pose();assert.ok(Math.hypot(current.x-nx,current.y-ny)<.001);
      session.mark([current.x,current.y]);}
    }
   }
   assert.equal(visit.near().kind,'stairs');assert.ok(await session.flush());
   assert.deepEqual(session.saved().point,core);
  }
 }
 before=await actual();inject=true;
 advance(clock.motionMs+100);
 const fields=operation==='enter'?{door:hospital.id}:operation==='level'?{level:2}:{};
 return {session,before,db,actual,fields,setOverride:value=>override=value,lateCommit:()=>lateCommit(),counts:()=>({posts,reads})};
}
for(const [action,error] of [['enter','normal'],['enter','lost'],['enter','stale-first'],['exit','lost'],['level','lost'],['level','first-read-503']])
test('actual original public hospital '+action+' recovered after '+error+' without resetting the confirmed scene',async t=>{
 const {session,before,db,actual,fields,counts}=await setup(t,action,error),events=[];session.listen(x=>events.push(x));
 assert.ok(await session.transition(action,fields));
 const after=await actual();assert.equal(after.pose.seq,before.pose.seq+1);
 assert.deepEqual(session.saved().point,after.pose.point);assert.equal(session.saved().scene,after.pose.scene);
 if(action==='exit'){assert.deepEqual(session.street(),hospital.point);assert.equal(session.floor(),null)}
 else {assert.equal(session.saved().door,hospital.id);assert.equal(session.saved().level,action==='enter'?1:2);assert.ok(session.floor())}
 assert.equal(session.locked(),false);assert.equal(session.fault(),null);assert.deepEqual(events,['scene']);
 assert.equal(counts().posts,1);assert.equal(counts().reads,error==='normal'?0:['stale-first','first-read-503'].includes(error)?2:1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
for(const error of ['auth','uncommitted','wrong-foot','wrong-level','wrong-door','partial-seq','wrong-scope'])
test('original building entry refuses '+error+' with no unverified floor or repeated original POST',async t=>{
 const {session,before,actual,fields,counts}=await setup(t,'enter',error);
 assert.equal(await session.transition('enter',fields),false);assert.ok(session.fault());assert.equal(session.locked(),true);
 assert.equal(session.floor(),null);assert.deepEqual(session.street(),before.pose.point);
 assert.equal(await session.transition('enter',fields),false);assert.equal(counts().posts,1);
 assert.equal(counts().reads,error==='auth'?0:error==='uncommitted'?2:1);
 assert.equal((await actual()).pose.scene==='indoor',!['auth','uncommitted'].includes(error));
});

for(const action of ['enter','exit','level'])test('actual public hospital '+action+' committed once but both reads unavailable; explicit retains original scene until verified',async t=>{
 const {session,before,db,actual,fields,counts}=await setup(t,action,'dual-read-503'),events=[];
 session.listen(x=>events.push(x));assert.equal(await session.transition(action,fields),false);
 const after=await actual();assert.equal(after.pose.seq,before.pose.seq+1);assert.deepEqual(session.saved(),before.pose);
 assert.ok(session.locked());assert.equal(session.canRecoverBuilding(),true);assert.deepEqual(counts(),{posts:1,reads:2});
 assert.equal(await session.transition(action,fields),false);assert.deepEqual(counts(),{posts:1,reads:2});
 assert(await session.recoverBuildingFault());assert.deepEqual(session.saved(),after.pose);assert.equal(session.fault(),null);assert.equal(session.locked(),false);
 assert.equal(session.scene(),action==='exit'?'street':'floor');assert.equal(session.canRecoverBuilding(),false);assert.deepEqual(events,['scene']);
 assert.deepEqual(counts(),{posts:1,reads:3});assert.equal((await actual()).pose.seq,after.pose.seq);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
for(const [action,error] of [['enter','dual-read-auth'],['enter','dual-read-scope'],['enter','dual-read-wrong-door'],['level','dual-read-wrong-level'],['exit','dual-read-partial-seq'],['enter','dual-read-uncommitted']])
test('actual original '+action+' held scene refuses '+error+' without relocating or replay',async t=>{
 const {session,before,fields,counts}=await setup(t,action,error);
 assert.equal(await session.transition(action,fields),false);assert(session.canRecoverBuilding());
 assert.equal(await session.recoverBuildingFault(),false);
 // A genuinely unchanged original owner after an unknown write is
 // unresolved, not a definitive refusal. Only that same-old case retains
 // the read-only candidate; invalid identity/room/seq still retires it.
 assert.equal(session.canRecoverBuilding(),error==='dual-read-uncommitted');
 assert.deepEqual(session.saved(),before.pose);assert.ok(session.locked());
 assert.deepEqual(counts(),{posts:1,reads:error==='dual-read-uncommitted'?4:3});
});
test('actual original floor switch repeated temporary read and hidden response never replace old verified floor',async t=>{
 const {session,before,fields,counts,actual,setOverride}=await setup(t,'level','dual-read-repeat');
 assert.equal(await session.transition('level',fields),false);assert(session.canRecoverBuilding());
 setOverride(()=>new Response(null,{status:503}));assert.equal(await session.recoverBuildingFault(),false);assert(session.canRecoverBuilding());
 assert.deepEqual(counts(),{posts:1,reads:4});assert.equal(session.saved().level,before.pose.level);
 let visible=true;setOverride(r=>{visible=false;return r});assert.equal(await session.recoverBuildingFault(()=>visible),false);
 assert(session.canRecoverBuilding());assert.equal(session.saved().level,before.pose.level);
 visible=true;setOverride(null);assert(await session.recoverBuildingFault(()=>visible));assert.equal(session.saved().level,2);
 assert.deepEqual(session.saved(),(await actual()).pose);assert.deepEqual(counts(),{posts:1,reads:6});
});

test('actual building read interrupted by a background transition performs no second read until explicit foreground retry',async t=>{
 const {session,before,fields,counts,actual,setOverride}=await setup(t,'enter','dual-read-repeat');
 assert.equal(await session.transition('enter',fields),false);assert(session.canRecoverBuilding());
 let visible=true;setOverride(()=>{visible=false;return new Response(null,{status:503})});
 assert.equal(await session.recoverBuildingFault(()=>visible),false);
 assert.deepEqual(counts(),{posts:1,reads:3});assert(session.canRecoverBuilding());assert.deepEqual(session.saved(),before.pose);
 visible=true;setOverride(null);assert(await session.recoverBuildingFault(()=>visible));assert.deepEqual(session.saved(),(await actual()).pose);
 assert.deepEqual(counts(),{posts:1,reads:4});
});


for(const operation of ['enter','exit','level'])test('actual second page '+operation+' must not silently install another page’s rejected scene',async t=>{
 const {session,before,fields,counts,actual}=await setup(t,operation,'competing-page'),events=[];
 session.listen((...args)=>events.push(args));const beforeScene=session.scene();
 assert.equal(await session.transition(operation,fields),false);
 const after=await actual();assert.equal(after.pose.seq,before.pose.seq+1);
 assert.notDeepEqual(after.pose,before.pose);assert.deepEqual(session.saved(),before.pose);
 assert.equal(session.scene(),beforeScene);assert.ok(session.fault());assert.equal(session.locked(),true);
 assert.deepEqual(events,[]);assert.equal(session.canRecoverBuilding(),false);
 assert.equal(await session.transition(operation,fields),false);assert.deepEqual(counts(),{posts:1,reads:0});
});
test('actual same-page invalid floor with unchanged original owner checkpoint still releases the normal explicit refusal',async t=>{
 const {session,before,counts,actual}=await setup(t,'level','explicit-reject'),events=[];
 session.listen((...args)=>events.push(args));
 assert.equal(await session.transition('level',{level:999}),false);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);
 assert.equal(session.fault(),null);assert.equal(session.locked(),false);assert.equal(session.floor().pose().level,before.pose.level);
 assert.equal(events.length,1);assert.equal(events[0][0],'rejected');assert.deepEqual(counts(),{posts:1,reads:0});
});

for(const operation of ['enter','exit','level'])test('actual public hospital '+operation+' two unchanged owner reads before late original commit preserve recoverable scene',async t=>{
 const {session,before,fields,counts,actual,lateCommit}=await setup(t,operation,'late-owner'),events=[];
 const oldScene=session.scene();session.listen((...args)=>events.push(args));
 assert.equal(await session.transition(operation,fields),false);assert.ok(session.fault());assert.ok(session.locked());assert.ok(session.canRecoverBuilding());
 assert.deepEqual(session.saved(),before.pose);assert.equal(session.scene(),oldScene);assert.deepEqual((await actual()).pose,before.pose);assert.deepEqual(events,[]);
 assert.deepEqual(counts(),{posts:1,reads:2});
 assert.equal(await session.recoverBuildingFault(),false);assert.ok(session.canRecoverBuilding());assert.deepEqual(events,[]);
 assert.deepEqual(counts(),{posts:1,reads:4});assert.deepEqual(session.saved(),before.pose);assert.equal(session.scene(),oldScene);
 const committed=await lateCommit();assert.equal(committed.pose.seq,before.pose.seq+1);assert.ok(await session.recoverBuildingFault());
 assert.deepEqual(session.saved(),committed.pose);assert.deepEqual((await actual()).pose,committed.pose);
 assert.equal(session.scene(),operation==='exit'?'street':'floor');assert.equal(session.fault(),null);assert.equal(session.locked(),false);
 assert.deepEqual(counts(),{posts:1,reads:5});assert.deepEqual(events,[['scene']]);
});
