/** Actual display-only condition snapshot and native short portrait geometry/inputs. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.SHORT_CSS?readFileSync(process.env.SHORT_CSS,'utf8'):read('city2d.css'),rebuild=process.env.SHORT_REBUILD?readFileSync(process.env.SHORT_REBUILD,'utf8'):read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function actualFromRepo(){const h=read('city2d.js'),p=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return h.slice(i,j)};return{view:p('function phoneWorldPresentation(','\nlet eyeTicket='),board:p('function syncStreetActions(){','function installStreetActions(){'),install:p('function installStreetActions(){','  if(hijackedCar?.parked')+' };\n}\n',guide:p("$('guide').onclick=()=>{","\nconst benchPosture="),ordinary:p('function release(){','function clearInput(){')+p('function joystick(e){','// Follow the resident'),clear:p('function clearInput(){','function joystick(e){')}}
const exact=process.env.COMPACT_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.COMPACT_ACTUAL_FIXTURE,'utf8')):actualFromRepo();
const footControls=process.env.FOOT_CONTROL_ACTUAL?readFileSync(process.env.FOOT_CONTROL_ACTUAL,'utf8'):(()=>{const h=read('city2d.js'),a=h.indexOf("if(world63OwnerPlay)$('run').title"),z=h.indexOf('// Navigation to a car belongs to Find a Place.',a);assert(a>=0&&z>a);return h.slice(a,z)+h.match(/\$\('jump'\)\.onclick=e=>[^\n]+/)[0]+'\n'})();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{fallback=true,style=css}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,fallback,footControls})=>new Function('fallback',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt={};
 let inside=false,car=false,running=false,roadTrip=null,coastRide=null,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={at:()=>({key:'isolated-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 let brakePointer=null,streetControlBrake=false,cab=null,gear=null,stickPointer=null,stick=[0,0],leverChoice='',path=[],waypoint=null,stopCount=0,autoCancelCount=0;
 const stickEl=$('stick'),down=new Set(),mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>{},cancelAutoTrip=()=>false,transitGuide={cancel(){}},stop=()=>{stopCount++;path=[];$('guide').hidden=true},near=()=>null,target=()=>null,interact=()=>{},plan=()=>{};
 const enterSilverBus=()=>{throw Error('unexpected legacy boarding')},registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 window.jumpCount=0;const jump=()=>jumpCount++,parkAssist=()=>{throw Error('not a road trip')},toggleRace=()=>{throw Error('not a driver')};window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
 installCompactMapSpace({main:worldViewport.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldViewport,doc:document});
 document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldViewport.dataset.mapScene='street';worldViewport.setAttribute('aria-busy','false');$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('wallet').textContent='联邦币 360';
 if(fallback)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
 `+exact.view+exact.ordinary+exact.clear+exact.guide+footControls+`
 window.footState=()=>({running,jumpCount});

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
 `)(fallback),{hud,exact,fallback,footControls});await p.waitForTimeout(50);return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(h),hitId:h?.closest('[id]')?.id??null}})}
async function state(p){return p.evaluate(()=>routeState())}
async function set(p,mode,cycle=1){await p.evaluate(([mode,cycle])=>setMode(mode,cycle),[mode,cycle]);await p.waitForTimeout(50)}
async function tap(p,id){const q=await geo(p,id);assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);return q}
async function hold(p,x,y,move=0){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(x),y:Math.round(y),id:1}]});if(move)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(x),y:Math.round(y+move),id:1}]});await p.waitForTimeout(65);return c}
async function release(c,p){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(80)}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
const condition=(process.env.SHORT_ACTUAL_CONDITION?readFileSync(process.env.SHORT_ACTUAL_CONDITION,'utf8'):read('city2d-scene-condition.js').split('// The backpack reads')[0]).replace(/\bexport\s+/g,'');
const ids=['stick','run','jump','everyday','quick','bearing','task','walkingWith','world63Condition','breath','mapPresentationEnter','pocket','equipmentShortcut','wallet','streetBoard','pin','viewToolsToggle','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade'];
async function snapshot(p,{walking=true,following=false,board=false}={}){
 await p.evaluate(({condition,walking,following,board})=>{activeHud();const $=id=>document.getElementById(id);$('bearing').toggleAttribute('data-walking',walking);$('walkingWith').hidden=!following;$('walkLabel').textContent='跟随街坊前往喜乐市中心公共服务站';$('walkingAction').hidden=true;$('pin').textContent='棠湖街附近 · 西沙街公共服务大厦';
 new Function(condition+';return bindSceneCondition')()($('world63Condition'))({health:{value:28,max:100},shield:{value:10,max:140},protection:{value:90,max:400},injury:'requires-care'});$('breath').querySelector('span').textContent='恢复 · 耐力 73.2%';setMode(board?'bus':'none')},{condition,walking,following,board});await p.waitForTimeout(60)
}
async function boxes(p){return Object.fromEntries(await Promise.all(ids.map(async id=>[id,await geo(p,id)])))}
async function verifyRing(p,expectMenu){const x=await boxes(p),ring=x.stick;assert(ring.w>=96&&ring.w===ring.h&&ring.hit,JSON.stringify(ring));for(const id of ['world63Condition','breath','task','bearing','pin','wallet','streetBoard','mapPresentationEnter','walkingWith'])assert(!overlap(ring,x[id]),id+' obscures ring '+JSON.stringify({ring,other:x[id]}));
 for(const id of ['world63Condition','breath'])for(const other of ['world63Condition','breath','bearing','task','pin','wallet','streetBoard','mapPresentationEnter','viewToolsToggle'])if(id!==other)assert(!overlap(x[id],x[other]),id+' overlaps '+other+' '+JSON.stringify([x[id],x[other]]));
 for(const id of ['bearing','task','run','jump','everyday','quick','pocket','equipmentShortcut','viewToolsToggle',...(expectMenu?['mapPresentationEnter','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade']:[])])assert(x[id].hit&&x[id].w>=44-.1&&x[id].h>=44-.1,id+' inaccessible '+JSON.stringify(x[id]));
 const info=await p.evaluate(()=>{const c=document.getElementById('world63Condition'),rows=[...c.querySelectorAll('label')],breath=document.getElementById('breath'),r=c.getBoundingClientRect();return {condition:c.textContent,rows:rows.map(l=>{const q=l.getBoundingClientRect();return {inside:q.x>=r.x-.1&&q.x+q.width<=r.x+r.width+.1,scroll:l.scrollWidth,view:l.clientWidth}}),breath:breath.textContent,breathWidth:breath.clientWidth,breathScroll:breath.scrollWidth}});assert.match(info.condition,/28/);assert.match(info.condition,/需要救助/);assert.match(info.condition,/10\/140/);assert.match(info.condition,/90\/400/);assert(info.rows.every(q=>q.inside&&q.scroll<=q.view+1),'vital reading clipped '+JSON.stringify(info));assert.match(info.breath,/73.2%/);assert(info.breathScroll<=info.breathWidth+1);
 const pts=await p.evaluate(()=>{const e=document.getElementById('stick'),r=e.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;return [[0,-36],[36,0],[0,36],[-36,0]].every(([x,y])=>e.contains(document.elementFromPoint(cx+x,cy+y)))});assert(pts,'one actual painted movement edge cannot be pressed');return x
}
for(const [w,h]of [[360,480],[360,500],[390,520],[412,520],[360,540],[412,560]])for(const walking of [false,true])await check(w+'x'+h+' walking='+walking+' native ordinary compact HUD and controls after view menu',async()=>{
 const p=await setup(w,h);try{
  await snapshot(p,{walking,board:true});
  const closed={stick:await geo(p,'stick')};
  await tap(p,'viewToolsToggle');
  // Touch the original physical run and jump coordinates, not synthetic clicks.
  // Old 360×480 actually enters fullscreen instead of running/jumping.
  for(const [id,expect]of [['run',{running:true,jumpCount:0}],['jump',{running:true,jumpCount:1}]]){
   if(!(await state(p)).menu)await tap(p,'viewToolsToggle');
   const q=await geo(p,id);
   await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);await p.waitForTimeout(100);
   assert.equal((await state(p)).presentation,null,id+' incorrectly entered fullscreen via another button');
   assert.deepEqual(await p.evaluate(()=>footState()),expect,id+' original handler did not receive touch');
  }
  if((await state(p)).menu)await tap(p,'viewToolsToggle');await verifyRing(p,false);await tap(p,'viewToolsToggle');const open=await verifyRing(p,true);assert.deepEqual(open.stick,closed.stick);
  assert(open.streetBoard.hit&&open.streetBoard.w>=44&&!overlap(open.streetBoard,open.mapPresentationEnter));
  await tap(p,'streetBoard');assert.equal((await p.evaluate(()=>read())).calls.length,1);
  const s=await state(p),c=await hold(p,s.layout.x,s.layout.y,-25);const held=await state(p);assert(held.capture&&held.vector[1]<-.2);await release(c,p);assert.equal((await state(p)).id,null);
  await p.evaluate(()=>startDirect());await tap(p,'viewToolsToggle');await tap(p,'mapPresentationEnter');await p.waitForFunction(()=>routeState().presentation==='immersive');await p.goBack();await p.waitForFunction(()=>routeState().presentation===null);assert.equal((await state(p)).path,1);assert.equal((await state(p)).stopCount,0);
 }finally{await p.close()}
});
if(process.env.SHORT_COMPARE_CSS){
 const old=readFileSync(process.env.SHORT_COMPARE_CSS,'utf8');
 for(const [w,h,opt]of [[320,480,{following:false,walking:true,board:true}],[360,640,{following:false,walking:true,board:true}],[390,844,{following:false,walking:true,board:true}],[360,480,{following:true,walking:false,board:true}]])await check(w+'x'+h+' excluded ordinary or existing layout exact geometry unchanged',async()=>{const a=await setup(w,h,{style:old}),c=await setup(w,h);try{for(const p of [a,c]){await snapshot(p,opt);await tap(p,'viewToolsToggle')}assert.deepEqual(await boxes(a),await boxes(c))}finally{await a.close();await c.close()}});
 if(process.env.MID_SHORT_POSITIVE_COMPARE){const before=readFileSync(process.env.MID_SHORT_POSITIVE_COMPARE,'utf8');for(const [w,h]of [[360,480],[360,500],[390,520],[412,520],[360,540],[412,560]])await check(w+'x'+h+' same legitimate ordinary layout after stricter scope',async()=>{const a=await setup(w,h,{style:before}),c=await setup(w,h);try{for(const p of [a,c]){await snapshot(p,{walking:true,board:true});await tap(p,'viewToolsToggle')}assert.deepEqual(await boxes(a),await boxes(c))}finally{await a.close();await c.close()}});}

 for(const mode of ['driver','bus-rider','tram-rider','indoor','readonly'])await check('actual '+mode+' state explicitly excluded from new walking CSS',async()=>{const a=await setup(360,480,{style:old}),c=await setup(360,480);try{for(const p of [a,c]){await snapshot(p,{walking:false,board:false});await p.evaluate(mode=>{const game=document.getElementById('game');game.dataset.car=String(mode==='driver');if(mode==='bus-rider'||mode==='tram-rider')game.dataset.passenger='公交';if(mode==='indoor')document.querySelector('.world').dataset.mapScene='floor';if(mode==='readonly')document.body.setAttribute('data-world63-auth-readonly','');setMode(mode)},mode);const camera=await geo(p,'viewToolsToggle');if(camera.hit&&camera.w>=44&&camera.h>=44)await tap(p,'viewToolsToggle')}assert.deepEqual(await boxes(a),await boxes(c))}finally{await a.close();await c.close()}});

}
console.log('Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
