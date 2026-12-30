/** Isolated actual Chromium wider ordinary compact-driver regression on pinned public assets.
 * All role, bus, and hospital-like values are synthetic; only original presentation/input handlers run.
 * Never opens any official session or sends an actual gameplay request. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import{createHash}from'node:crypto';import{resolve}from'node:path';import {createRequire} from 'node:module';
const kind='active';assert(process.env.XILE_WIDE_DRIVER_FIXTURE,'exact R1117 authorized public active asset closure required (with deployed 4c468 CSS)');const root=resolve(process.env.XILE_WIDE_DRIVER_FIXTURE);const {chromium}=createRequire(import.meta.url)('playwright'),{PNG}=createRequire(import.meta.url)('pngjs'),read=n=>readFileSync(root+'/'+n,'utf8');const hash=s=>createHash('sha256').update(s).digest('hex');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.SHORT_CSS?readFileSync(process.env.SHORT_CSS,'utf8'):read('city2d.css'),rebuild=process.env.SHORT_REBUILD?readFileSync(process.env.SHORT_REBUILD,'utf8'):(kind==='active'?read('city2d-rebuild.css'):''),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
const manifest=JSON.parse(readFileSync(process.env.XILE_WIDE_DRIVER_MANIFEST||new URL('./world63-wider-short-ordinary-driver-packed-patch.json',import.meta.url),'utf8'));
const apply=(s,variant)=>{assert.equal(hash(s),variant.before);let result=s;for(const[a,b]of variant.edits){assert.equal(result.split(a).length,2,variant.asset);result=result.replace(a,()=>b)}assert.equal(hash(result),variant.after);let inverse=result;for(const[a,b]of[...variant.edits].reverse()){assert.equal(inverse.split(b).length,2,variant.asset);inverse=inverse.replace(b,()=>a)}assert.equal(inverse,s);return result};
for(const [name,sha]of Object.entries(manifest.fixtureHashes))assert.equal(hash(read(name)),sha,name+' exact public asset');
const actual=read('city2d.js'),pocketSource=read('city2d-pocket.js'),wideHost=apply(actual,manifest.variants[0]);
const p=(a,b,src=actual)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j)};
const compactDriving=p('function compactDrivingDashboard({','function phoneWorldPresentation(');const wideCompact=p('function compactDrivingDashboard({','function phoneWorldPresentation(',wideHost);assert.notEqual(wideCompact,compactDriving);const vehiclePedal=p('function jump(){',"if(world63OwnerPlay)$('run').title");const vehicleAction=p('function syncOfficialVehicleAction(){','function cycleSurface');const exact={view:p('function phoneWorldPresentation(','\nlet eyeTicket='),board:p('function syncStreetActions(){','function installStreetActions(){'),install:p('function installStreetActions(){','installStreetActions();'),guide:p("$('guide').onclick=()=>{","\nconst benchPosture="),ordinary:p('function release(){','function clearInput(){')+p('function joystick(e){','// Follow the resident'),clear:p('function clearInput(){','function joystick(e){')};
const activeRoutes=p('function setWaypoint(next){','function compass(){')+p('function trackJob(){','function finishJob(')+p('function guideJob(){',"let fishing=false");
const footControls=p("if(world63OwnerPlay)$('run').title",'// Navigation to a car belongs to Find a Place.');
const pkStart=pocketSource.indexOf('export function installCompactMapTools('),pkEnd=pocketSource.indexOf('\n}',pkStart);const pocket={compact:pocketSource.slice(pkStart,pkEnd+2).replace('export function ','function '),bag:p(" const equipmentShortcut=byId('equipmentShortcut');"," for(const [item,name,hint]",pocketSource),reveal:pocketSource.split('\n').filter(l=>/open\.hidden=false/.test(l))};
const before=read('city2d.css'),variant=manifest.variants.slice(1).find(p=>p.before===hash(before));assert(variant,'exact current or #2118-stacked CSS required');const candidate=apply(before,variant);

const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{fallback=true,style=css,extended=false}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,fallback,footControls,pocket,kind,activeRoutes,vehiclePedal,vehicleAction,compactDriving})=>new Function('fallback','kind',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt=kind==='active'?{}:null;
 let inside=false,car=false,running=false,roadTrip=null,coastRide=null,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={at:()=>({key:'isolated-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 let brakePointer=null,streetControlBrake=false,cab=null,gear=null,parking=null,brakeUntil=0,air=-1000,throttle=0,cycleRide=null,registeredPickupPending=false,registeredDriveGap=null,nextRegisteredRoad=null,stickPointer=null,stick=[0,0],leverChoice='',path=[],waypoint=null,stopCount=0,autoCancelCount=0;
 const stickEl=$('stick'),down=new Set(),mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>{},cancelAutoTrip=()=>false,transitGuide={cancel(){}},stop=()=>{stopCount++;path=[];$('guide').hidden=true},near=()=>null,target=()=>null,interact=()=>{},plan=id=>window.routePlanCalls.push(id);window.routePlanCalls=[];
 const enterSilverBus=()=>{calls.push({mode:'bus'});return true},numberedService=q=>q,registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 const passengerClock=()=>0;const setCar=on=>{calls.push({mode:on?'carEnter':'carExit'});car=on;canvas.dataset.car=String(on);$('dashboard').hidden=!car;drivingDashboard?.driving(car);$('jump').textContent=car?'刹车':'跳跃';$('run').textContent=car?'计时赛':running?'慢走':'跑步';syncStreetActions()};const alightStreetTram=()=>{calls.push({mode:'tramExit'});streetTramRide=null;delete canvas.dataset.passenger;syncStreetActions()};
 const society={trafficTime:()=>50,live:()=>true,visualReturnScope:()=>"scope",sessionRejected:()=>false};const busSeatScope=()=>"same",silverTraffic=()=>({stopped:true,route:'fixture-route',atStop:'大学路东',nextStop:'东园东',arrivalPhase:80}),streetBusStandingPoint=()=>({x:24,y:62}),visibleStreetBusBoarding=()=>true,renderedBuses=new Map(),walkable=()=>true,roadBodies=[],clearBoardedRide=()=>{},busHud=$('silverBusHud')||{hidden:false},destinations=()=>{},refresh=()=>{};
 const manualLakeFooting=()=>null,stopParking=()=>{parking=null},openDestinationFinder=()=>{calls.push({mode:'finder'})},beginRoad=()=>{throw Error('not a road trip')},reviewRegisteredDriveGap=()=>{throw Error('not a registered drive gap')},parkAssist=()=>{throw Error('not a road trip')},toggleRace=()=>{throw Error('unintended race action')};window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
 installCompactMapSpace({main:worldViewport.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldViewport,doc:document});
 document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldViewport.dataset.mapScene='street';worldViewport.setAttribute('aria-busy','false');$('wallet').textContent='联邦币 360';
 `+pocket.compact+`
 installCompactMapTools(worldViewport,$('tools'),$('mapToolsToggle'),$('armory'));
 const sheet=$('armory'),dialog=$('inventory'),open=$('pocket'),official=true,byId=$,clear=clearInput,bagView={open(){window.bagOpens++}},refreshOwnerEquipment=()=>Promise.resolve(null);window.bagOpens=0;window.tabSelections=[];
 for(const e of $('armoryTabs').querySelectorAll('[data-armory-tab]'))e.addEventListener('click',()=>tabSelections.push(e.dataset.armoryTab));
 for(const e of $('kitCategoryTabs').querySelectorAll('[data-kit-tab]'))e.addEventListener('click',()=>tabSelections.push(e.dataset.kitTab));
 `+pocket.reveal[0]+pocket.bag+`
 window.bagState=()=>({open:sheet.open,count:bagOpens,tabs:[...tabSelections]});window.closeBag=()=>sheet.close();
 if(fallback)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
 `+compactDriving+exact.view+exact.ordinary+exact.clear+exact.guide+vehiclePedal+footControls+vehicleAction+`
 window.footState=()=>({running,air,brakePointer,brakeUntil,brakeCaptured:brakePointer!==null&&$('jump').hasPointerCapture(brakePointer),car});
 let job=null;const compass=()=>{},finishJob=()=>false;
 `+activeRoutes+`
 window.longRoute=(walking=true)=>{job={id:'fixture-public-service',title:'前往银杏区东湖花市公共服务中心办理登记',x:640,y:880};trackJob();$('task').hidden=false;setWaypoint({x:640,y:880,walking});$('bearingCopy').textContent='步行到喜乐市银杏区东湖花市公共服务站 · 124.8m';};
 window.routeControlState=()=>({job:!!job,planned:[...window.routePlanCalls],waypoint:!!waypoint,bearingHidden:$('bearing').hidden,task:$('task').textContent});

 const stickViewport=installStickViewportSync({world:worldViewport,stick:stickEl,frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),afterSync:typeof releaseDisplacedStick==='function'?releaseDisplacedStick:()=>{}});
 window.startDirect=()=>{path=[[24,62]];waypoint=null;$('guide').hidden=false;$('guide').disabled=false;$('guide').textContent='停止步行';$('action').disabled=true};
 window.routeState=()=>({path:path.length,stopCount,id:stickPointer,vector:[...stick],capture:stickPointer!==null&&stickEl.hasPointerCapture(stickPointer),layout:typeof stickLayoutNow==='function'?stickLayoutNow():(()=>{const g=readStickGeometry(stickEl),r=stickEl.getBoundingClientRect();return {x:r.left+g.radius,y:r.top+g.radius,geometry:g}})(),presentation:frame.dataset.mapPresentation??null,fullscreen:document.fullscreenElement===frame,menu:worldViewport.hasAttribute('data-view-tools-open'),url:location.pathname});
 window.headerClicks=[];for(const id of ['world63PhoneLink','world63HomeLink'])$(id).addEventListener('click',e=>{e.preventDefault();headerClicks.push({id,href:$(id).getAttribute('href')})});
 `+exact.board+exact.install+`
 installStreetActions();
 const bus={route:'2',vehicleId:'fixture-2',cycle:1,atStop:'大学路东',nextStop:'东园东',groundRevision:7,arrivalPhase:40,doorX:24,doorY:62};
 const tram={dir:1,departure:3,x:24,y:62};
 window.setMode=(mode,cycle=1)=>{inside=mode==='indoor';car=mode==='driver';streetTramRide=mode==='tram-rider'?{}:null;silverRide=mode==='bus-rider'?{key:'fixture-route',from:'大学路东',to:'东园东',scope:'scope',arrivalPhase:80,lastPhase:45}:null;busWait=mode==='waiting'?{}:null;privateDoor=mode==='private';chosenBus=mode==='bus'?{...bus,cycle}:null;chosenTram=mode==='tram'?{...tram,departure:cycle}:null;worldViewport.dataset.mapScene=inside?'floor':'street';canvas.dataset.car=String(car);$('dashboard').hidden=!car;drivingDashboard?.driving(car);$('jump').textContent=car?'刹车':'跳跃';$('run').textContent=car?'计时赛':running?'慢走':'跑步';if(streetTramRide||silverRide)canvas.dataset.passenger=streetTramRide?'有轨电车':'公交';else delete canvas.dataset.passenger;syncStreetActions()};
 window.eventLog=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{const top=document.elementFromPoint(e.clientX,e.clientY);eventLog.push({type,target:e.target.closest?.('[id]')?.id??null,hit:top?.closest?.('[id]')?.id??null,open:worldViewport.hasAttribute('data-view-tools-open')})},true);window.resetEventLog=()=>eventLog.length=0;window.activeHud=()=>{$('world63Condition').hidden=false;for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('[data-vital-value]').textContent='100/100'}$('breath').hidden=false;$('breath').querySelector('span').textContent='耐力 68%';$('task').hidden=false;$('task').textContent='进行中 · 到工作地点';$('bearing').hidden=false;$('bearing').setAttribute('data-walking','');$('bearingCopy').textContent='步行到站台 · 12m'};
 window.read=()=>({hidden:$('streetActions').hidden,public:$('streetActions').hasAttribute('data-public-transit-boarding'),label:$('streetBoard').textContent,calls:[...calls],hint:$('status').textContent});
 `)(fallback,kind),{hud,exact,fallback,footControls,pocket,kind,activeRoutes,vehiclePedal,vehicleAction,compactDriving:extended?wideCompact:compactDriving});await p.waitForTimeout(50);return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(h),hitId:h?.closest('[id]')?.id??null}})}
async function state(p){return p.evaluate(()=>routeState())}
async function set(p,mode,cycle=1){await p.evaluate(([mode,cycle])=>setMode(mode,cycle),[mode,cycle]);await p.waitForTimeout(50)}
async function tap(p,id){const q=await geo(p,id);assert(q.hit&&q.w>=44-.1&&q.h>=(id==='streetBoard'?39.9:44-.1),id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);return q}
async function hold(p,x,y,move=0){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(x),y:Math.round(y),id:1}]});if(move)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(x),y:Math.round(y+move),id:1}]});await p.waitForTimeout(65);return c}
async function release(c,p){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(80)}
const condition=(process.env.SHORT_ACTUAL_CONDITION?readFileSync(process.env.SHORT_ACTUAL_CONDITION,'utf8'):read('city2d-scene-condition.js').split('// The backpack reads')[0]).replace(/\bexport\s+/g,'');
async function snapshot(p,{walking=true,following=false,board=false}={}){
 await p.evaluate(({condition,walking,following,board})=>{activeHud();const $=id=>document.getElementById(id);$('bearing').toggleAttribute('data-walking',walking);$('walkingWith').hidden=!following;$('walkLabel').textContent='跟随街坊前往喜乐市中心公共服务站';$('walkingAction').hidden=true;$('pin').textContent='棠湖街附近 · 西沙街公共服务大厦';
 new Function(condition+';return bindSceneCondition')()($('world63Condition'))({health:{value:28,max:100},shield:{value:10,max:140},protection:{value:90,max:400},injury:'requires-care'});$('breath').querySelector('span').textContent='恢复 · 耐力 73.2%';setMode(board?'bus':'none')},{condition,walking,following,board});await p.waitForTimeout(60)
}
const geom=async p=>p.evaluate(()=>{const ids=['stick','run','jump','everyday','quick','pocket','equipmentShortcut','wallet','streetBoard','mapPresentationEnter','mapPresentationExit','viewToolsToggle','pin','task','bearing','world63Condition','breath','world63HomeLink','world63PhoneLink'];return Object.fromEntries(ids.map(id=>{const e=document.getElementById(id);if(!e)return [id,null];const q=e.getBoundingClientRect(),cs=getComputedStyle(e),h=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return [id,{x:q.x,y:q.y,w:q.width,h:q.height,visible:q.width>0&&q.height>0&&cs.visibility!=='hidden'&&cs.display!=='none',hit:e.contains(h),front:h?.closest('[id]')?.id??null}]}))});
const targets=['stick','run','jump','everyday','quick','pocket','equipmentShortcut','streetBoard','mapPresentationEnter','viewToolsToggle','task','bearing','world63HomeLink','world63PhoneLink'];const area=(a,b)=>a?.visible&&b?.visible?Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)):0;
async function cssTo(p,style){await p.evaluate(({before,candidate,style})=>{const node=[...document.querySelectorAll('style')].find(e=>e.textContent===before||e.textContent===candidate);if(!node)throw Error('exact current CSS missing');node.textContent=style},{before,candidate,style});await p.waitForTimeout(180)}
async function ensure(p,z){for(const id of targets){const q=z[id];if(q?.visible)assert(q.hit&&q.w>=43.9&&q.h>=(id==='streetBoard'?39.9:43.9),id+' original target lost '+JSON.stringify(q));}
 for(const a of ['breath','world63Condition','mapPresentationEnter','pin'])for(const d of ['stick','run','jump','everyday','quick','streetBoard','task','bearing','world63Condition','breath','wallet','mapPresentationEnter'])if(a!==d)assert(area(z[a],z[d])<.8,a+' overlaps '+d+' '+JSON.stringify([z[a],z[d]]));
 const reading=await p.evaluate(()=>{const e=document.getElementById('breath'),c=document.getElementById('world63Condition'),br=e.getBoundingClientRect(),r=new Range();r.selectNodeContents(e.querySelector('span'));const t=r.getBoundingClientRect(),m=e.querySelector('meter').getBoundingClientRect();return {text:e.textContent,textInside:t.left>=br.left-.1&&t.right<=br.right+.1&&t.top>=br.top-.1&&t.bottom<=br.bottom+.1,meterInside:m.left>=br.left-.1&&m.right<=br.right+.1&&m.top>=br.top-.1&&m.bottom<=br.bottom+.1,labels:[...c.querySelectorAll('label:not([hidden])')].map(l=>l.scrollWidth<=l.clientWidth+1&&l.scrollHeight<=l.clientHeight+1),condition:c.textContent}});assert.match(reading.text,/73.2%/);assert(reading.textInside&&reading.meterInside&&reading.labels.every(Boolean),'reading clipped '+JSON.stringify(reading));assert.match(reading.condition,/28/);assert.match(reading.condition,/10\/140/);assert.match(reading.condition,/90\/400/);
}
function pixels(a,b,boxes=[]){const x=PNG.sync.read(a),y=PNG.sync.read(b);assert.equal(x.width,y.width);assert.equal(x.height,y.height);let changed=0,outside=0;for(let i=0;i<x.data.length;i+=4){if(x.data.subarray(i,i+4).equals(y.data.subarray(i,i+4)))continue;changed++;const u=(i/4)%x.width/2,v=Math.floor(i/4/x.width)/2;if(!boxes.some(q=>q&&u>=q.x-4&&u<=q.x+q.w+4&&v>=q.y-4&&v<=q.y+q.h+4))outside++}return {changed,outside}}
async function longStatus(page,walking=true){
 await snapshot(page,{walking,board:true});
 await page.evaluate(walking=>{
  longRoute(walking);
  // This is the longest literal original stamina prefix + actual fixed-point
  // 100.0% format from city2d.js, not invented UI text.
  document.querySelector('#breath span').textContent='停止同步中 · 耐力 100.0%';
  document.querySelector('#breath meter').value=100;
 },walking);
 await page.waitForTimeout(80);
}
async function actualReadability(page,z){
 const result=await page.evaluate(()=>{
  const e=document.getElementById('breath'),c=document.getElementById('world63Condition'),r=e.getBoundingClientRect(),span=e.querySelector('span'),range=new Range();
  range.selectNodeContents(span);
  const lines=[...range.getClientRects()].map(t=>({x:t.left,y:t.top,w:t.width,h:t.height}));
  const inside=lines.every(t=>t.x>=r.left-.5&&t.x+t.w<=r.right+.5&&t.y>=r.top-.5&&t.y+t.h<=r.bottom+.5);
  const m=e.querySelector('meter').getBoundingClientRect(),meter=m.left>=r.left-.1&&m.right<=r.right+.1&&m.top>=r.top-.1&&m.bottom<=r.bottom+.1;
  return {inside,meter,lines,text:span.textContent,condition:[...c.querySelectorAll('label:not([hidden])')].map(l=>({text:l.textContent,scroll:l.scrollWidth<=l.clientWidth+1&&l.scrollHeight<=l.clientHeight+1})),rect:{x:r.left,y:r.top,w:r.width,h:r.height}};
 });
 assert.match(result.text,/停止同步中 · 耐力 100\.0%/);
 assert(result.inside&&result.meter&&result.condition.every(x=>x.scroll),'actual longest stamina clipped '+JSON.stringify(result));
 const guard=['stick','run','jump','everyday','quick','streetBoard','task','bearing','world63Condition','wallet','mapPresentationEnter','viewToolsToggle'];
 for(const a of ['breath','world63Condition','mapPresentationEnter','pin']) for(const d of guard) if(a!==d) assert(area(z[a],z[d])<.8,a+' overlaps '+d+' '+JSON.stringify([z[a],z[d]]));
 for(const id of ['run','jump','streetBoard','task','bearing','stick','mapPresentationEnter','viewToolsToggle','pocket','equipmentShortcut']){
  const q=z[id];if(q?.visible)assert(q.hit&&q.w>=43.9&&q.h>=(id==='streetBoard'?39.9:43.9),id+' original hit lost '+JSON.stringify(q));
 }
 return result;
}
async function openTray(p){if(!(await state(p)).menu)await tap(p,'viewToolsToggle');await p.waitForTimeout(100)}
async function closeTray(p){if((await state(p)).menu)await tap(p,'viewToolsToggle');await p.waitForTimeout(100)}

const liveBase=before,proposed=before;
const controls=['streetBoard','jump','stick','run','everyday','quick','task','bearing','mapPresentationEnter','viewToolsToggle','world63Condition','breath','wallet','pin','dashboard','shortDrivingCameraTools'];
const interactive=new Set(['jump','stick','run','everyday','quick','task','bearing','mapPresentationEnter','viewToolsToggle']);
async function style(p,contents){await p.evaluate(({liveBase,proposed,contents})=>{const tag=[...document.querySelectorAll('style')].find(e=>e.textContent===liveBase||e.textContent===proposed);if(!tag)throw Error('missing exact stylesheet');tag.textContent=contents},{liveBase,proposed,contents});await p.waitForTimeout(130)}
async function geometry(p){
 return p.evaluate(ids=>Object.fromEntries(ids.map(id=>{const e=document.getElementById(id);if(!e)return[id,null];const r=e.getBoundingClientRect(),css=getComputedStyle(e),v=r.width>0&&r.height>0&&css.visibility!=='hidden'&&css.display!=='none';const samples=[[.5,.5],[.15,.5],[.85,.5],[.15,.25],[.85,.25],[.5,.25],[.5,.75]];
 return [id,{x:r.x,y:r.y,w:r.width,h:r.height,v,hit:v?samples.map(([u,v])=>e.contains(document.elementFromPoint(r.x+r.width*u,r.y+r.height*v))):[]}]})),controls);
}
async function unchanged(p,open,mode){
 const before=await geometry(p);await style(p,liveBase);const old=await geometry(p);await style(p,proposed);const next=await geometry(p);
 for(const id of controls)if(id!=='streetBoard'){
  const a=old[id],b=next[id];if(!a||!b){assert.deepEqual(a,b,id);continue}
  assert.deepEqual({x:a.x,y:a.y,w:a.w,h:a.h,v:a.v},{x:b.x,y:b.y,w:b.w,h:b.h,v:b.v},id+' unexpected geometry shift');
  if(interactive.has(id))assert(a.hit.every((x,k)=>!x||b.hit[k]),id+' new blocked hit '+JSON.stringify({open,mode,a,b}));
 }
 assert.deepEqual(next.streetBoard,before.streetBoard);
 return {old:old.streetBoard,next:next.streetBoard};
}
async function tray(p,open){await(open?openTray(p):closeTray(p));await p.waitForTimeout(120)}
async function clickTarget(p,id,open,side=0){
 await tray(p,open);const q=await geo(p,id);assert(q.hit&&q.w>=43.9&&q.h>=39.9,id+' center not clickable '+JSON.stringify(q));
 const pt={x:Math.round(q.x+q.w*(side===0?.25:.75)),y:Math.round(q.y+q.h*.5)};
 assert(await p.evaluate(({id,pt})=>document.getElementById(id).contains(document.elementFromPoint(pt.x,pt.y)),{id,pt}),id+' noncentral touch lost');
 await p.evaluate(()=>resetEventLog());const c=await hold(p,pt.x,pt.y);const mid=await geo(p,id);
 assert.deepEqual([mid.x,mid.y,mid.w,mid.h],[q.x,q.y,q.w,q.h],id+' actual down closed tray then moved before release '+JSON.stringify({q,mid,pt}));
 assert(await p.evaluate(({id,pt})=>document.getElementById(id).contains(document.elementFromPoint(pt.x,pt.y)),{id,pt}));
 await release(c,p);const ev=await p.evaluate(()=>eventLog);const e=ev.filter(e=>e.type==='click');assert.equal(e.length,1,id+' click dropped '+JSON.stringify(ev));assert.equal(e[0].target,id,id+' wrong action '+JSON.stringify(ev));assert.equal(ev.find(e=>e.type==='pointerdown')?.target,id);assert(!(await state(p)).menu);
 return {at:pt,rect:[q.x,q.y,q.w,q.h]};
}
async function brakeAndStick(p,open){
 await tray(p,open);const q=await geo(p,'jump');assert(q.hit&&q.w>=43.9&&q.h>=43.9);const before=await p.evaluate(()=>footState());let c=await hold(p,q.x+q.w*.5,q.y+q.h*.5);const held=await p.evaluate(()=>footState());assert(held.car&&held.brakePointer!==null&&held.brakeCaptured&&held.brakeUntil>before.brakeUntil);
 await release(c,p);assert.equal((await p.evaluate(()=>footState())).brakePointer,null);
 await tray(p,open);const stick=await state(p);c=await hold(p,stick.layout.x,stick.layout.y,-25);const dr=await state(p);assert(dr.capture&&dr.vector[1]<-.2);await release(c,p);assert.equal((await state(p)).id,null);
 return {brake:[q.x,q.y,q.w,q.h],stick:[stick.layout.x,stick.layout.y,stick.layout.geometry.size]};
}
async function health(p,injured){
 await longStatus(p,true);if(!injured)await p.evaluate(condition=>{new Function(condition+';return bindSceneCondition')()(document.getElementById('world63Condition'))({health:{value:100,max:100},shield:{value:30,max:30},protection:{value:0,max:100},injury:'healthy'});document.querySelector('#breath span').textContent='耐力 100.0%';},condition);
}

const wideCSS=candidate;
const sizes=[[431,480,false],[431,520,true],[450,540,false],[450,600,true],[480,520,false],[480,580,true],[480,640,false],[430,560,true],[481,600,true],[480,641,true]];
async function additional(p){return p.evaluate(()=>{const fields=['streetBoard','jump','stick','viewToolsToggle','zoom','orbit','mapPresentationEnter','dashboard','dashboardExpand','reverse','transmissionMode','headlamp','rampAssist','parkAssist','operate','horn','bearing','task','world63Condition','breath','mapDrivingReadout'];return Object.fromEntries(fields.map(id=>{const e=document.getElementById(id);if(!e)return[id,null];const r=e.getBoundingClientRect(),s=getComputedStyle(e),visible=r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';const pts=[[.5,.5],[.15,.5],[.85,.5],[.15,.25],[.85,.25],[.5,.25],[.5,.75]];return[id,{x:r.x,y:r.y,w:r.width,h:r.height,visible,parent:e.parentElement?.id??null,hit:visible?pts.map(([u,v])=>e.contains(document.elementFromPoint(r.x+u*r.width,r.y+v*r.height))):[]}]}))})}
for(const[w,h,injured] of sizes)if(!process.env.WIDE_DRIVER_CASE||process.env.WIDE_DRIVER_CASE===w+'x'+h)await check('wider actual driver layout '+w+'x'+h,async()=>{
 const pages=[await setup(w,h,{style:proposed}),await setup(w,h,{style:wideCSS,extended:true})];const results=[];
 try{for(const [idx,page]of pages.entries()) {await health(page,injured);const modes=[];for(const opened of [true,false]){
 await page.evaluate(()=>setMode('driver'));await tray(page,opened);const a=await additional(page);
 if(idx===1&&w>=431&&w<=480&&h<=640){
   const f=await page.evaluate(()=>({d:document.querySelector('.directions').dataset.shortDrivingTools||'',parent:document.getElementById('zoom').parentElement.id,world:document.querySelector('.world').getBoundingClientRect().height}));
   assert.equal(f.d,opened?'camera':'');assert.equal(f.parent,opened?'shortDrivingCameraTools':'');
   const button=a.streetBoard,brake=a.jump,stick=a.stick;for(const id of ['task','bearing','viewToolsToggle','dashboardExpand','reverse','transmissionMode'])assert(a[id]?.hit?.[0],id+' original control center occluded');
   console.log(JSON.stringify({w,h,injured,opened,which:'after',f,board:button,brake,stick,task:a.task,bearing:a.bearing,menu:a.viewToolsToggle,dash:a.dashboard,transmission:a.transmissionMode,zoom:a.zoom,orbit:a.orbit}));
   if(button.hit.every(Boolean)&&brake.hit.every(Boolean)&&stick.hit.every(Boolean)){
    await tray(page,opened);const br0=await geo(page,'jump');const bp=await hold(page,br0.x+br0.w*.5,br0.y+br0.h*.5);assert.deepEqual(await geo(page,'jump'),br0);assert((await page.evaluate(()=>footState())).brakeCaptured);await release(bp,page);assert.equal((await page.evaluate(()=>footState())).brakePointer,null);
    await tray(page,opened);const js0=await state(page);const st0=await geo(page,'stick');const sp=await hold(page,js0.layout.x,js0.layout.y,-25);assert.deepEqual(await geo(page,'stick'),st0);const js1=await state(page);assert(js1.capture&&js1.vector[1]<-.2);await release(sp,page);assert.equal((await state(page)).id,null);
    const moves={brake:[br0.x,br0.y,br0.w,br0.h],stick:[st0.x,st0.y,st0.w,st0.h]};const n=(await page.evaluate(()=>read())).calls.length;await clickTarget(page,'streetBoard',opened,1);assert.equal((await page.evaluate(()=>read())).calls.length,n+1);assert.equal((await page.evaluate(()=>read())).calls.at(-1).mode,'carExit');
    modes.push({opened,geometry:a,moves});
   }else modes.push({opened,geometry:a,failed:true});
 } else {
   console.log(JSON.stringify({w,h,injured,opened,which:idx===0?'before':'outside',board:a.streetBoard,brake:a.jump,stick:a.stick,task:a.task,bearing:a.bearing,menu:a.viewToolsToggle,dash:a.dashboard,transmission:a.transmissionMode,zoom:a.zoom,orbit:a.orbit}));
   modes.push({opened,geometry:a});
 }
 }results.push(modes)}
 if(w>=431&&w<=480&&h<=640)assert(results[1].every(a=>!a.failed),'wider target not all clickable');
 else assert.deepEqual(results[0],results[1]);
 }finally{await Promise.all(pages.map(p=>p.close()))}
});
const actualIds=['zoom','orbit','mapPresentationEnter','headlamp','rampAssist','parkAssist','operate','horn','reverse','transmissionMode','streetBoard','jump','stick'];
async function mountIdentity(p){await p.evaluate(ids=>window.originalControls=Object.fromEntries(ids.map(i=>[i,document.getElementById(i)])),actualIds)}
async function sameIdentity(p){assert(await p.evaluate(()=>Object.entries(originalControls).every(([i,e])=>document.getElementById(i)===e)))}
async function actualStableClick(p,id,{expectOpen}={}){
 const a=await geo(p,id);assert(a.hit&&a.w>=43.9&&a.h>=43.9,id+' unavailable');const x=Math.round(a.x+a.w*.33),y=Math.round(a.y+a.h*.66);assert(await p.evaluate(({id,x,y})=>document.getElementById(id).contains(document.elementFromPoint(x,y)),{id,x,y}));await p.evaluate(()=>resetEventLog());const f=await hold(p,x,y);const mid=await geo(p,id);assert.deepEqual([a.x,a.y,a.w,a.h],[mid.x,mid.y,mid.w,mid.h],id+' target moved between down/up');await release(f,p);const ev=await p.evaluate(()=>eventLog);assert.equal(ev.filter(q=>q.type==='click').length,1);assert.equal(ev.find(q=>q.type==='click').target,id);if(expectOpen!==undefined)assert.equal((await state(p)).menu,expectOpen);
}
for(const[w,h]of [[431,480],[450,600],[480,640]])if(!process.env.WIDE_DRIVER_CASE||process.env.WIDE_DRIVER_CASE==='controls-'+w+'x'+h)await check('actual compact camera and extra tray controls '+w+'x'+h,async()=>{
 const page=await setup(w,h,{style:wideCSS,extended:true});try{await health(page,true);await page.evaluate(()=>setMode('driver'));await mountIdentity(page);await tray(page,true);
 // Actual original camera child remains reachable while the camera tray stays open.
 await actualStableClick(page,'zoomIn',{expectOpen:true});await sameIdentity(page);
 const camera=await page.evaluate(()=>({d:document.querySelector('.directions').dataset.shortDrivingTools,zoom:document.getElementById('zoom').parentElement.id}));assert.deepEqual(camera,{d:'camera',zoom:'shortDrivingCameraTools'});
 // Actual original disclosure closes camera during pointerdown and opens its own controls after click without moving the source button.
 await actualStableClick(page,'dashboardExpand',{expectOpen:false});await sameIdentity(page);
 assert.deepEqual(await page.evaluate(()=>({d:document.querySelector('.directions').dataset.shortDrivingTools,open:document.getElementById('dashboard').hasAttribute('data-controls-open'),parent:document.getElementById('headlamp').parentElement.id})),{d:'controls',open:true,parent:'shortDrivingExtraTools'});
 for(const id of ['headlamp','rampAssist','parkAssist','horn']){const a=await geo(page,id);assert(a.hit&&a.w>=43.9&&a.h>=43.9,id)}
 await tray(page,true);assert(await page.evaluate(()=>document.getElementById('shortDrivingExtraTools').hidden&&!document.getElementById('shortDrivingCameraTools').hidden));
 await tray(page,false);assert(await page.evaluate(()=>!document.getElementById('shortDrivingExtraTools').hidden&&document.getElementById('shortDrivingCameraTools').hidden));
 await actualStableClick(page,'dashboardExpand',{expectOpen:false});assert(await page.evaluate(()=>document.getElementById('headlamp').parentElement.id==='dashboard'));
 await tray(page,true);await actualStableClick(page,'mapPresentationEnter',{expectOpen:false});await page.waitForFunction(()=>routeState().presentation!==null);await page.waitForTimeout(100);await sameIdentity(page);
 assert(await page.evaluate(()=>document.getElementById('zoom').parentElement.id!=='shortDrivingCameraTools'&&document.getElementById('headlamp').parentElement.id==='dashboard'&&document.getElementById('shortDrivingCameraTools').hidden));
 await tap(page,'mapPresentationExit');await page.waitForFunction(()=>routeState().presentation===null);await tray(page,true);await sameIdentity(page);assert(await page.evaluate(()=>document.getElementById('zoom').parentElement.id==='shortDrivingCameraTools'));
 // Original new-vs-old controls share physical board; no actual owner/control action triggered by toggles.
 assert.deepEqual((await page.evaluate(()=>read())).calls,[]);
 }finally{await page.close()}
});
for(const kind of ['readonly','armed-class-only','passenger-switch','riding','floor','eye-level','onHighway','flying','handling','competing','driving-tram'])if(!process.env.WIDE_DRIVER_CASE||process.env.WIDE_DRIVER_CASE==='exclude-'+kind)await check('explicit wider ordinary mode exclusion '+kind,async()=>{
 const pages=[await setup(450,600,{style:proposed}),await setup(450,600,{style:wideCSS,extended:true})];
 const states=[];try{for(const page of pages){await health(page,true);await page.evaluate(()=>setMode('driver'));await tray(page,true);await page.evaluate(kind=>{const w=document.querySelector('.world'),game=document.getElementById('game');if(kind==='readonly')document.body.setAttribute('data-world63-auth-readonly','');else if(kind==='armed-class-only')w.classList.add('combat-armed');else if(kind==='passenger-switch')game.dataset.passenger='公交';else if(kind==='floor')setMode('indoor');else if(['handling','competing','driving-tram'].includes(kind))document.body.classList.add(kind);else w.classList.add(kind)},kind);await page.waitForTimeout(180);const state=await additional(page);states.push(state);assert(await page.evaluate(()=>document.getElementById('zoom').parentElement.id!=='shortDrivingCameraTools'));}
 assert.deepEqual(states[1],states[0]);
 }finally{await Promise.all(pages.map(p=>p.close()))}
});
if(!process.env.WIDE_DRIVER_CASE||process.env.WIDE_DRIVER_CASE==='resize')await check('real wider matchMedia resize restores and reuses exact original controls',async()=>{
 const page=await setup(450,600,{style:wideCSS,extended:true});try{await health(page,false);await page.evaluate(()=>setMode('driver'));await mountIdentity(page);await tray(page,true);assert(await page.evaluate(()=>document.getElementById('zoom').parentElement.id==='shortDrivingCameraTools'));
 await page.setViewportSize({width:481,height:600});await page.waitForFunction(()=>document.getElementById('zoom').parentElement.id!=='shortDrivingCameraTools');await sameIdentity(page);assert((await state(page)).menu);
 await page.setViewportSize({width:480,height:640});await page.waitForFunction(()=>document.getElementById('zoom').parentElement.id==='shortDrivingCameraTools');await sameIdentity(page);
 await page.setViewportSize({width:480,height:641});await page.waitForFunction(()=>document.getElementById('zoom').parentElement.id!=='shortDrivingCameraTools');await sameIdentity(page);
 await page.setViewportSize({width:480,height:640});await page.waitForFunction(()=>document.getElementById('zoom').parentElement.id==='shortDrivingCameraTools');await sameIdentity(page);
 }finally{await page.close()}
});

console.log('result',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
