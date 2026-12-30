/** Actual public compact native menu, walking guard, and lawful street transit UI in one browser page. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.COMPACT_CSS?readFileSync(process.env.COMPACT_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function actualFromRepo(){const h=read('city2d.js'),p=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return h.slice(i,j)};return{view:p('function phoneWorldPresentation(','\nlet eyeTicket='),board:p('function syncStreetActions(){','function installStreetActions(){'),install:p('function installStreetActions(){','  if(hijackedCar?.parked')+' };\n}\n',guide:p("$('guide').onclick=()=>{","\nconst benchPosture="),ordinary:p('function release(){','function clearInput(){')+p('function joystick(e){','// Follow the resident'),clear:p('function clearInput(){','function joystick(e){')}}
const exact=process.env.COMPACT_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.COMPACT_ACTUAL_FIXTURE,'utf8')):actualFromRepo();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{fallback=true}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:css});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,fallback})=>new Function('fallback',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt={};
 let inside=false,car=false,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={at:()=>({key:'isolated-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 let brakePointer=null,streetControlBrake=false,cab=null,gear=null,stickPointer=null,stick=[0,0],leverChoice='',path=[],waypoint=null,stopCount=0,autoCancelCount=0;
 const stickEl=$('stick'),down=new Set(),mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>{},cancelAutoTrip=()=>false,transitGuide={cancel(){}},stop=()=>{stopCount++;path=[];$('guide').hidden=true},near=()=>null,target=()=>null,interact=()=>{},plan=()=>{};
 const enterSilverBus=()=>{throw Error('unexpected legacy boarding')},registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
 installCompactMapSpace({main:worldViewport.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldViewport,doc:document});
 document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldViewport.dataset.mapScene='street';worldViewport.setAttribute('aria-busy','false');$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('wallet').textContent='联邦币 360';
 if(fallback)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
 `+exact.view+exact.ordinary+exact.clear+exact.guide+`
 const stickViewport=installStickViewportSync({world:worldViewport,stick:stickEl,frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),afterSync:releaseDisplacedStick});
 window.startDirect=()=>{path=[[24,62]];waypoint=null;$('guide').hidden=false;$('guide').disabled=false;$('guide').textContent='停止步行';$('action').disabled=true};
 window.routeState=()=>({path:path.length,stopCount,id:stickPointer,vector:[...stick],capture:stickPointer!==null&&stickEl.hasPointerCapture(stickPointer),layout:stickLayoutNow(),presentation:frame.dataset.mapPresentation??null,fullscreen:document.fullscreenElement===frame,menu:worldViewport.hasAttribute('data-view-tools-open'),url:location.pathname});
 window.headerClicks=[];for(const id of ['world63PhoneLink','world63HomeLink'])$(id).addEventListener('click',e=>{e.preventDefault();headerClicks.push({id,href:$(id).getAttribute('href')})});
 `+exact.board+exact.install+`
 installStreetActions();
 const bus={route:'2',vehicleId:'fixture-2',cycle:1,atStop:'大学路东',nextStop:'东园东',groundRevision:7,arrivalPhase:40,doorX:24,doorY:62};
 const tram={dir:1,departure:3,x:24,y:62};
 window.setMode=(mode,cycle=1)=>{inside=mode==='indoor';car=mode==='driver';streetTramRide=mode==='tram-rider'?{}:null;silverRide=mode==='bus-rider'?{}:null;busWait=mode==='waiting'?{}:null;privateDoor=mode==='private';chosenBus=mode==='bus'?{...bus,cycle}:null;chosenTram=mode==='tram'?{...tram,departure:cycle}:null;syncStreetActions()};
 window.activeHud=()=>{$('world63Condition').hidden=false;for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('[data-vital-value]').textContent='100/100'}$('breath').hidden=false;$('breath').querySelector('span').textContent='耐力 68%';$('task').hidden=false;$('task').textContent='进行中 · 到工作地点';$('bearing').hidden=false;$('bearing').setAttribute('data-walking','');$('bearingCopy').textContent='步行到站台 · 12m'};
 window.read=()=>({hidden:$('streetActions').hidden,public:$('streetActions').hasAttribute('data-public-transit-boarding'),label:$('streetBoard').textContent,calls:[...calls],hint:$('status').textContent});
 `)(fallback),{hud,exact,fallback});await p.waitForTimeout(50);return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(h),hitId:h?.closest('[id]')?.id??null}})}
async function state(p){return p.evaluate(()=>routeState())}
async function set(p,mode,cycle=1){await p.evaluate(([mode,cycle])=>setMode(mode,cycle),[mode,cycle]);await p.waitForTimeout(50)}
async function tap(p,id){const q=await geo(p,id);assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);return q}
async function hold(p,x,y,move=0){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(x),y:Math.round(y),id:1}]});if(move)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(x),y:Math.round(y+move),id:1}]});await p.waitForTimeout(65);return c}
async function release(c,p){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(80)}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
for(const [w,h] of [[320,568],[360,640],[390,844]])await check(w+' integrated original header/menu/held stick/stop then native bus and tram same identity',async()=>{const p=await setup(w,h);try{
 await p.evaluate(()=>startDirect());
 // Real anchors are clicked natively; navigation is intercepted in this local fixture only.
 for(const id of ['world63PhoneLink','world63HomeLink']){await tap(p,'viewToolsToggle');assert((await state(p)).menu);await tap(p,id);const q=await state(p);assert.equal(q.path,1);assert.equal(q.stopCount,0);assert.equal(q.menu,false)}
 assert.deepEqual(await p.evaluate(()=>headerClicks),[{id:'world63PhoneLink',href:'/phone'},{id:'world63HomeLink',href:'/'}]);
 await tap(p,'viewToolsToggle');let s=await state(p),c0=await hold(p,s.layout.x,s.layout.y,-26);const held=await state(p);assert(held.capture&&held.vector[1]<-.2&&!held.menu,'actual view tray close cancels held stick');await release(c0,p);assert.equal((await state(p)).id,null);
 await tap(p,'viewToolsToggle');await tap(p,'guide');assert.equal((await state(p)).stopCount,1);assert.equal((await state(p)).path,0);
 await p.evaluate(()=>activeHud());
 for(const mode of ['bus','tram']){
   await set(p,mode);await tap(p,'viewToolsToggle');const before=await geo(p,'streetBoard'),enter=await geo(p,'mapPresentationEnter');assert(before.hit,JSON.stringify({before,enter}));assert(enter.hit);
   for(const id of ['mapPresentationEnter','world63Condition','breath','bearing','task','stick','thumb','tools','wallet']){const q=await geo(p,id);assert(!overlap(before,q),id+' overlaps actual board '+JSON.stringify({before,q}))}
   let prior=(await p.evaluate(()=>read())).calls.length,c=await hold(p,before.x+before.w/2,before.y+before.h/2);const during=await geo(p,'streetBoard');assert(Math.hypot(before.x-during.x,before.y-during.y)<1,'board shifts during actual menu close');assert.equal((await state(p)).menu,false);await release(c,p);const after=await p.evaluate(()=>read());assert.equal(after.calls.length,prior+1);assert.equal(after.calls.at(-1).mode,mode);
   await set(p,mode,1);await tap(p,'viewToolsToggle');const q=await geo(p,'streetBoard');prior=after.calls.length;c=await hold(p,q.x+q.w/2,q.y+q.h/2);await set(p,mode,2);await release(c,p);const rejected=await p.evaluate(()=>read());assert.equal(rejected.calls.length,prior);assert.match(rejected.hint,/重新确认上车/);
 }
 }finally{await p.close()}});
for(const [w,h] of [[320,568],[844,390]])await check(w+' actual presentation and browser Back restore original ordinary route',async()=>{const p=await setup(w,h);try{
 await p.evaluate(()=>startDirect());if(w<h)await set(p,'bus');await tap(p,'viewToolsToggle');assert((await geo(p,'mapPresentationEnter')).hit);await tap(p,'mapPresentationEnter');await p.waitForFunction(()=>routeState().presentation==='immersive');assert.equal((await state(p)).path,1);await p.goBack();await p.waitForFunction(()=>routeState().presentation===null);const q=await state(p);assert.equal(q.path,1);assert.equal(q.stopCount,0);assert.equal(q.url,'/map');assert.equal(q.id,null);await p.goBack();assert.equal(new URL(p.url()).pathname,'/prior')
 }finally{await p.close()}});
console.log('Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
