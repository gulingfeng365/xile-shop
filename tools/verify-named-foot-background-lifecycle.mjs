// Real Chromium mobile pointer/visibility event dispatch with a fixed clock
// and the exact ordinary named-path movement/browser lifecycle handlers.
// This is an isolated walking fixture, not a production role/arrival receipt.
// node tools/verify-named-foot-background-lifecycle.mjs /path/to/chromium
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const chrome=process.argv[2];assert.ok(chrome,'explicit local Chromium executable required');
const read=file=>readFileSync(new URL('../site/'+file,import.meta.url),'utf8');
const src=read('city2d.js'),progress=read('city2d-auto-nav-progress.js').replaceAll('export ','');
const guide=read('city2d-journey-guide.js');
const extract=(code,start,end)=>{const a=code.indexOf(start),b=code.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,'source changed: '+start);return code.slice(a,b)};
const named=src.includes('const NAMED_FOOT_CATCHUP_SECONDS=')?'const NAMED_FOOT_CATCHUP_SECONDS=':'const autoNavKeepsMoving=';
const lifecycle=extract(src,'let autoNavTimer=null','function cancelAutoTrip()');
const classifier=extract(src,named,'// Both the route controller');
const plan=extract(src,'function plan(k,tx,ty){','const buttons=new Map();');
const parkingGuard=extract(src,'function registeredParkAwaitingCurrent(){','function parkingArrivalOffered');
const step=extract(src,'function steerPlannedFoot(','let walkingMarch=0;');
const movement=extract(src,'function update(dt){','const [inputX,inputY]=streetMovementInput(stick,down);');
const update=extract(src,'function update(dt){','const clamp=');
const pathBody=extract(update,'}else if(path.length){','}else{phase=0;return}').replace(/^\}else if/,'if')+'}else{phase=0;return}';
const gateStart=src.indexOf('const canPlanAtFeet=()=>');assert.ok(gateStart>=0);
const canPlan=src.slice(gateStart,src.indexOf(';',gateStart)+1);
const frameAdvance=extract(src,'const mainFrames=navigationFrameSlot','function offerMisplacedRailExit');
const raf=extract(guide,'export function navigationFrameSlot','// A long diagonal').replace('export ','');
const frameMovement=extract(src,'const raw=Math.max(0,(t-last)/1000);','\n  }\n  last=t;');
const bodies={progress,lifecycle,classifier,plan,step,movement,pathBody,canPlan,frameAdvance,raf,frameMovement,parkingGuard};
const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-gpu','--disable-dev-shm-usage']});
const results=[],failures=[];
const cases=[
 ['normal hide ticks and visible resume consume each elapsed interval once',async(api)=>{
   await api.plan(200);await api.hide(1000);assert.equal((await api.state()).timer,true);
   await api.tick(1120);assert.equal((await api.state()).x,4.32);
   await api.tick(1240);assert.equal((await api.state()).x,8.64);
   await api.show(1360);assert.equal((await api.state()).x,12.96);
   await api.show(1360,true);assert.equal((await api.state()).x,12.96);
   await api.frame(1460);assert.equal((await api.state()).x,16.56);
   assert.equal((await api.state()).ownerTicks,0);assert.equal((await api.state()).pending,true);
 }],
 ['duplicate hidden pageshow retains the original interval and route identity',async(api)=>{
   await api.plan(400);await api.hide(1000);await api.hide(1500,true);
   await api.tick(1620);assert.equal((await api.state()).x,22.32);
   await api.show(1720);assert.equal((await api.state()).x,25.92);
   await api.show(1720,true);assert.equal((await api.state()).x,25.92);
 }],
 ['frozen 30-second gap restores at most two real seconds then continues rather than finishing',async(api)=>{
   await api.plan(500);await api.hide(1000);await api.show(31000);
   let s=await api.state();assert.equal(s.x,72);assert.equal(s.pending,true);assert.ok(s.largestStep<=4);
   await api.frame(31100);s=await api.state();assert.equal(s.x,75.6);assert.equal(s.ownerTicks,0);
 }],
 ['foreground callback after a missing lifecycle gap has the same two-second cap',async(api)=>{
   await api.plan(500);await api.frame(31000);const s=await api.state();assert.equal(s.x,72);assert.equal(s.pending,true);
 }],
 ['a missing foreground lifecycle interval with an unready clock cannot catch up from wall elapsed',async(api)=>{
   await api.plan(500);await api.flags({clockReady:false});await api.frame(31000);
   let s=await api.state();assert.equal(s.x,0);assert.equal(s.pending,true);
   await api.flags({clockReady:true});await api.frame(31100);s=await api.state();assert.equal(s.x,3.6);
 }],
 ['replacement named path, same destination ID, cannot replay the old path elapsed',async(api)=>{
   await api.plan(500);await api.hide(1000);await api.tick(1120);
   const pre=(await api.state()).x;
   await api.plan(500);await api.tick(2120);assert.equal((await api.state()).x,pre);
   await api.tick(2240);assert.equal((await api.state()).x,Number((pre+4.32).toFixed(2)));
 }],
 ['clock not ready, stale role and blocked geometry cannot create progress; resume only on fresh observations',async(api)=>{
   await api.plan(300);await api.hide(1000);await api.flags({clockReady:false});await api.tick(1500);
   assert.equal((await api.state()).x,0);await api.flags({clockReady:true});await api.tick(1600);assert.equal((await api.state()).x,0);
   await api.flags({role:'other'});await api.tick(1700);assert.equal((await api.state()).x,0);
   await api.flags({role:'role-v1'});await api.tick(1800);assert.equal((await api.state()).x,0);
   await api.flags({blockAt:5});await api.tick(2300);assert.ok((await api.state()).x<5);assert.equal((await api.state()).pending,true);
   const stopped=(await api.state()).x;await api.flags({blockAt:Infinity});await api.tick(2400);
   assert.ok((await api.state()).x>stopped);assert.ok((await api.state()).x<=stopped+3.61);
 }],
 ['v925 exact matching parking guard refuses a named path until parking is released',async(api)=>{
   await api.flags({parkAwaiting:true});await api.plan(200);
   let s=await api.state();assert.equal(s.pending,false);assert.equal(s.x,0);
   await api.flags({parkAwaiting:false});await api.plan(200);await api.hide(1000);await api.tick(1120);
   s=await api.state();assert.equal(s.pending,true);assert.equal(s.x,4.32);
 }],
 ['existing separately owned transit route still gets its original single owner tick',async(api)=>{
   await api.plan(500);await api.flags({transit:true});await api.hide(1000);await api.tick(1120);
   const s=await api.state();assert.equal(s.x,4.32);assert.equal(s.ownerTicks,4);
 }],
];
try{
 for(const [width,height] of [[390,844],[360,780]]){
  for(const [name,run] of cases){
   const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
   try{
    await page.route('**/*',r=>r.abort());await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="game"></canvas><button id="action"></button>');
    await page.evaluate(B=>{
     const config={now:1000,hidden:false,clockReady:true,role:'role-v1',blockAt:Infinity};let timerId=0,rafId=0;
     const timers=new Map(),rafs=new Map();
     Object.defineProperty(document,'hidden',{get:()=>config.hidden,configurable:true});
     const runtime=new Function('config','timers','rafs','document','window',`
      const performance={now:()=>config.now};
      let nextTimer=0,nextFrame=0;
      const setInterval=(cb)=>{timers.set(++nextTimer,cb);return nextTimer};
      const clearInterval=id=>timers.delete(id);
      const requestAnimationFrame=cb=>{rafs.set(++nextFrame,cb);return nextFrame};
      const cancelAnimationFrame=id=>rafs.delete(id);
      const addEventListener=(type,cb)=>window.addEventListener(type,cb);
      const world63OwnerPlay=true;let x=0,y=0,dir=1,nav='',path=[],waypoint=null,autoTrip=null,silverRide=null;
      let car=false,cycleRide=false,roadTrip=null,bridgeRide=null,cab=null,coastRide=null,trainRide=null,passage=null,streetTramRide=null;
      let registeredParkAwaiting=null,drivingRegistered='fixture-car',throttle=0;
      let viewing=0,phase=0,last=1000,watching=false,autoWalk=false,air=-1000,waterBefore=false,streetControlBrake=false;
      let destination=500,largestStep=0,marks=0,ownerTicks=0,saved=0,pedestrianRoadFramePending=false;
      const world={},mapEntryPainted=true,visualScope='role-v1',ruralTerrain=null,visualReturn={locked:()=>false},society={
       visualReturnScope:()=>config.role,sessionRejected:()=>false,visualReturnPending:()=>false,sceneClockReady:()=>config.clockReady};
      const paused=()=>false,indoor=()=>false,manualLakeFooting=()=>false,inDetention=()=>false;
      const motionModalActive=()=>false,footRoutePaused=()=>false,curr=()=>[x,y];
      const $=id=>({textContent:id}),canvas=document.getElementById('game');
      const pois=()=>({door:[destination,0]}),street={door:[destination,0,'door']};
      const refresh=()=>{},tell=()=>{},rememberStreetView=()=>{saved++},near=()=>null,noteStep=()=>{};
      const rotate=(a,b)=>[a,b],angle=()=>0,walkable=(u,v)=>u>=0&&u<=3000&&Math.abs(v)<10;
      const roadBodies=[],pedestrianVehicleBlocked=(bodies,x0,y0,x1,y1)=>x1>=config.blockAt&&x1>x0;
      const rebuilt={world:{door:()=>true,walk:(from,to)=>({points:[[to[0],to[1]]],distanceM:1})},
       crossing:{follow:points=>points,wait:()=>true},session:{mark(){marks++}}};
      const renderedBuses={clear(){}},coastService=false;
      const transitGuide={cancel(){waypoint=null;return false},tick(){ownerTicks++},obstruct(){return false}};
      const updateAutoTrip=()=>ownerTicks++,updateSilverBus=()=>ownerTicks++,updateMetro2=()=>ownerTicks++,updateCoastRide=()=>ownerTicks++;
      const stop=()=>{path=[];nav='';},vehicleDoor=()=>false,clearInput=()=>{};
      const fast={active:false,navigation:36},damagePace=1,curbEgressPath=null,roadWalkers=[];
      ${B.parkingGuard}\n${B.progress}\n${B.canPlan}\n${B.classifier}\n${B.plan}\n${B.step}
      function updateFrame(dt){
       ${B.movement.slice('function update(dt){'.length)}
       const prevX=x,prevY=y;
       function stepBody(){${B.pathBody}}
       stepBody();largestStep=Math.max(largestStep,Math.hypot(x-prevX,y-prevY))
      }
      function update(dt){updateFrame(dt)}
      ${B.lifecycle}
      ${B.raf}
      let manual=false,staggerUntil=-1;
      function frame(t){if(!document.hidden&&path.length){${B.frameMovement}}last=t;queueMainFrame()}
      ${B.frameAdvance}
      queueMainFrame();
      return {planTo:d=>{destination=d;plan('door')},flags:q=>{if(q.transit)waypoint={transit:true,mode:'步行'};if(Object.hasOwn(q,'parkAwaiting')){car=q.parkAwaiting;registeredParkAwaiting=q.parkAwaiting?{key:drivingRegistered,scope:config.role}:null}Object.assign(config,q)},
       state:()=>({x:Number(x.toFixed(2)),pending:!!path.length,nav,largestStep,marks,saved,ownerTicks,timer:timers.size>0})};
     `)(config,timers,rafs,document,window);
     window.fixture={plan:d=>runtime.planTo(d),
      hide(t,persisted){config.now=t;config.hidden=true;document.dispatchEvent(new Event('visibilitychange'));if(persisted)window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))},
      show(t,persisted){config.now=t;config.hidden=false;document.dispatchEvent(new Event('visibilitychange'));if(persisted)window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))},
      tick(t){config.now=t;for(const cb of [...timers.values()])cb()},
      frame(t){config.now=t;if(!rafs.size){window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));}const c=rafs.values().next().value;if(c){rafs.clear();c(t)}},
      flags:q=>runtime.flags(q),state:()=>runtime.state()};
    },bodies);
    // The initial main frame also runs when no visibility transition occurs.
    const api=new Proxy({}, {get:(_,k)=>(...args)=>page.evaluate(({k,args})=>window.fixture[k](...args),{k,args})});
    await run(api);results.push([width,height,name,'PASS']);
   }catch(error){results.push([width,height,name,'FAIL',String(error.message)]);failures.push([width,height,name]);}
   finally{await page.close()}
  }
 }
 console.log(JSON.stringify({browser:browser.version(),mobile:true,touch:true,clock:'controlled fixed elapsed',results,failures}));
 assert.deepEqual(failures,[]);
}finally{await browser.close()}
