// Static exact source seams only; no game runtime, browser, formal writes or user data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base=new URL('../../../../site/',import.meta.url);
const session=readFileSync(new URL('city2d-rebuild-session.js',base),'utf8'),world=readFileSync(new URL('city2d-rebuild-world.js',base),'utf8'),game=readFileSync(new URL('city2d-rebuild-game.js',base),'utf8'),city=readFileSync(new URL('city2d.js',base),'utf8');
const a=session.indexOf('  let streetWindowRetry=null;'),b=session.indexOf('  return Object.freeze({\n    pin,map,world,scope,advance,ready',a);assert(a>=0&&b>a);
const readyCode=session.slice(a,b);
const shift=async()=>{for(let i=0;i<4;i++)await Promise.resolve()};
function fixture(opts={}){
 let now=0,pin={id:1},pending=null,readyAt=new Set(),seq=0;
 const globalThis={navigator:{onLine:true}},calls=[],settled=[],events=[],cancelled=[];
 const sameRevision=(a,b)=>a?.id===b?.id,map={pin:()=>pin},districtWindow=x=>['window-'+x],performance={now:()=>now};
 const world={
   ready:x=>readyAt.has(x),busy:()=>!!pending,windowOwnerToken:()=>pending?.token??null,
   supersedeWindow:token=>{if(pending?.token!==token)return false;cancelled.push(token);pending=null;return true},
   ensure:(x,y)=>{if(readyAt.has(x))return Promise.resolve(true);const token={id:++seq};let resolve,reject;
      const promise=new Promise((a,b)=>{resolve=a;reject=b}),job={token,x,resolve:ok=>{if(pending===job)pending=null;settled.push([x,ok]);resolve(ok)},reject:e=>{if(pending===job)pending=null;reject(e)}};
      pending=job;calls.push(job);return promise;}
 };
 const made=Function('world','map','sameRevision','districtWindow','performance','globalThis','events','opts',
 "let fault=opts.fault??null,locked=!!opts.locked,sending=!!opts.sending,nativePending=opts.native?{}:null,floor=opts.floor?{}:null,ridingNow=!!opts.ride,metroNow=!!opts.metro;"+
 "const riding=()=>ridingNow,metro={pose:()=>metroNow,pending:()=>false},localMovementAllowed=()=>opts.local!==false,temporaryMapFailure=e=>e?.mapTransport===true,onChange=v=>events.push(v);"+
 readyCode+";return {ready,read:()=>({fault,attempt:streetWindowRetry}),setLocked:v=>locked=v,setNative:v=>nativePending=v};")(world,map,sameRevision,districtWindow,performance,globalThis,events,opts);
 return {...made,calls,events,cancelled,settled,globalThis,readyAt,time:t=>now=t,setPin:p=>pin=p,foreign:()=>world.ensure(99,0)};
}
{
 const f=fixture();assert(!f.ready(1,0));f.calls[0].reject(Error('digest failed'));await shift();
 assert.equal(f.read().fault,null);assert.equal(f.read().attempt.nextAt,5000);f.time(4999);assert(!f.ready(1,0));assert.equal(f.calls.length,1);
 f.time(5000);f.ready(1,0);assert.equal(f.calls.length,2);f.calls[1].resolve(true);await shift();assert.deepEqual(f.events,['district']);
}
{
 const f=fixture();f.ready(1,0);f.calls[0].reject({mapTransport:true});await shift();assert.equal(f.read().attempt.nextAt,750);
 f.globalThis.navigator.onLine=false;f.ready(1,0);f.time(1000);f.ready(1,0);assert.equal(f.calls.length,1);
 f.globalThis.navigator.onLine=true;f.ready(1,0);assert.equal(f.calls.length,2);
}
{
 const f=fixture();f.ready(1,0);const old=f.calls[0];f.ready(2,0);assert.deepEqual(f.cancelled,[old.token]);assert.equal(f.calls.length,2);
 old.resolve(true);await shift();assert.deepEqual(f.events,[]);f.calls[1].resolve(true);await shift();assert.deepEqual(f.events,['district']);
}
{
 const f=fixture({sending:true});f.ready(1,0);f.readyAt.add(2);assert(f.ready(2,0));assert.deepEqual(f.cancelled,[f.calls[0].token]);
 f.calls[0].resolve(true);await shift();assert.deepEqual(f.events,[]);
}
{
 const f=fixture();f.ready(1,0);f.setLocked(true);f.ready(2,0);assert.equal(f.cancelled.length,0);assert.equal(f.calls.length,1);
}
{
 const f=fixture();f.ready(1,0);f.setNative({});f.ready(2,0);assert.equal(f.cancelled.length,0);assert.equal(f.calls.length,1);
}
{
 const f=fixture();f.foreign();f.ready(1,0);f.ready(2,0);assert.equal(f.cancelled.length,0);assert.equal(f.calls.length,1);
}
{
 const f=fixture({fault:'existing ordinary owner fault'});f.ready(1,0);f.setPin({id:2});f.calls[0].reject({status:403});await shift();
 assert.equal(f.read().fault,'existing ordinary owner fault');f.ready(1,0);assert.equal(f.calls.length,2);
}
{
 const f=fixture();f.ready(1,0);f.calls[0].reject({status:403});await shift();assert.equal(f.read().fault,null);assert.equal(f.read().attempt.nextAt,5000);
}
assert(world.includes('requested={name:target.name,job,pin,ownerToken:Object.freeze({})}'));
assert(world.includes('if(!token||requested?.ownerToken!==token)return false;'));
const ga=game.indexOf('  function localWindowFoot('),gb=game.indexOf('  function frame(options)',ga);
const local=Function('session','world','nativeArrivalViewActive',game.slice(ga,gb)+';return localWindowFoot;');
const activeSession={scene:()=> 'street',nativeArrivalNotice:()=>null,localMovementAllowed:()=>true},point=[1,2];
assert(local(activeSession,{residentMotionSegment:()=>true},()=>false)(point,{onFoot:true,nativeTrip:false}));
for(const [s,w,own,o] of [[activeSession,{residentMotionSegment:()=>false},false,{onFoot:true}],[activeSession,{residentMotionSegment:()=>true},true,{onFoot:true}],[activeSession,{residentMotionSegment:()=>true},false,{onFoot:true,nativeTrip:true}],[{...activeSession,nativeArrivalNotice:()=>({})},{residentMotionSegment:()=>true},false,{onFoot:true}],[{...activeSession,localMovementAllowed:()=>false},{residentMotionSegment:()=>true},false,{onFoot:true}]])assert(!local(s,w,()=>own)(point,o));
assert(game.includes("if(current()==='street'&&!context.travelling?.()&&!world.ready(...context.point()))return true;"));
assert(game.includes("return local?'resident-window-view':true;"));
const ca=city.indexOf('function steer(a,b,manual=false,residentGuard=null)'),cb=city.indexOf('\n}\n',ca)+3,cc=city.indexOf('function steerPlannedFoot(a,b,residentGuard=null)'),cd=city.indexOf('let walkingMarch=',cc);assert(ca>=0&&cb>ca&&cc>=0&&cd>cc);
const moveFixture=Function('guards','physics','marks',
 "let x=10,y=10,dir=0,roadBodies=[],car=false,coastService=null;const world63OwnerPlay=false,world63ScopedPlay=false,world={},canvas={dataset:{}},rebuilt={session:{mark:p=>marks.push(p)}};const rotate=(a,b)=>[a,b],angle=()=>0,indoor=()=>false,walkable=(u,v)=>{physics.calls++;return physics.allowed},pedestrianVehicleBlocked=()=>false;"+
 city.slice(ca,cb)+city.slice(cc,cd)+";return {manual:(a,b)=>steer(a,b,true,guards),planned:(a,b)=>steerPlannedFoot(a,b,guards),point:()=>[x,y]};");
{
 const physics={calls:0,allowed:true},marks=[],m=moveFixture((a,b)=>b[0]<=10,physics,marks);m.manual(2,0);m.planned(2,0);assert.deepEqual(m.point(),[10,10]);assert.equal(physics.calls,0);assert.equal(marks.length,0);
 m.manual(-2,0);assert.deepEqual(m.point(),[8,10]);assert.deepEqual(marks,[[8,10]]);
 physics.allowed=false;m.planned(-2,0);assert.deepEqual(m.point(),[8,10]);assert.equal(marks.length,1);
}
assert(city.includes("scene==='resident-window-view'")&&city.includes("residentWindow&&!mapEntryPainted")&&city.includes("steer(a*d,b*d,true,residentGuard)"));

// Exact source ensure generation: retiring one opaque owner token never
// aborts a different owner, and stale loaded bytes cannot mount a scene.
{
 const a=world.indexOf('  async function ensure(x,y)'),b=world.indexOf("  map.subscribe('scene'",a);
 const c=world.indexOf('    windowOwnerToken:()=>requested?.ownerToken??null,'),d=world.indexOf('    districtIds:',c);
 assert(a>=0&&b>a&&c>=0&&d>c);
 const methods=world.slice(c,d).trim().replace(/,$/,'');
 const jobs=new Map(),mounted=[],pin={id:1},sameRevision=(a,b)=>a?.id===b?.id;
 const reader={pin,touch:()=>{}};const map={pin:()=>pin,view:()=>reader,district:id=>{let done;const p=new Promise(r=>done=r);jobs.set(id,done);return p}};
 const h=Function('map','pin','sameRevision','mounted',
 "let requested=null,generation=0,rev=pin,localKey='old',active=[],lastError=null,sceneView=map.view(),registrationRepair=[];const ready=()=>false,desired=x=>({ids:['d'+x],name:'d'+x});function commitSceneWindow(view,p,loaded,reuse){if(view!==map.view())return false;active=loaded;mounted.push(loaded);return true}"+
 world.slice(a,b)+";return {ensure,"+methods+"};")(map,pin,sameRevision,mounted);
 const old=h.ensure(1,0),token=h.windowOwnerToken();assert(token&&!h.supersedeWindow({}));
 assert(h.supersedeWindow(token));const next=h.ensure(2,0),token2=h.windowOwnerToken();assert(token2!==token&&!h.supersedeWindow(token));
 jobs.get('d1')({district:'d1'});assert.equal(await old,false);assert.deepEqual(mounted,[]);
 jobs.get('d2')({district:'d2'});assert.equal(await next,true);assert.deepEqual(mounted,[[{district:'d2'}]]);
}
console.log('ordinary resident-window retry/owner/foot source seams 13/13');
