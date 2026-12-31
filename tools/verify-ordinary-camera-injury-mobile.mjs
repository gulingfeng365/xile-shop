/** Independent isolated Chromium regression on the pinned public active asset closure.
 * All role, bus, and hospital-like values are synthetic; only original presentation/input handlers run.
 * Never opens any official session or sends an actual gameplay request. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import{createHash}from'node:crypto';import{resolve}from'node:path';import {createRequire} from 'node:module';
const kind='active';assert(process.env.XILE_CAMERA_FIXTURE,'exact authorized capture of current active public asset closure required');const root=resolve(process.env.XILE_CAMERA_FIXTURE);const {chromium}=createRequire(import.meta.url)('playwright'),{PNG}=createRequire(import.meta.url)('pngjs'),read=n=>readFileSync(root+'/'+n,'utf8');const hash=s=>createHash('sha256').update(s).digest('hex');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.SHORT_CSS?readFileSync(process.env.SHORT_CSS,'utf8'):read('city2d.css'),rebuild=process.env.SHORT_REBUILD?readFileSync(process.env.SHORT_REBUILD,'utf8'):(kind==='active'?read('city2d-rebuild.css'):''),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
const actual=read('city2d.js'),pocketSource=read('city2d-pocket.js');
const p=(a,b,src=actual)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j)};
const exact={view:p('function phoneWorldPresentation(','\nlet eyeTicket='),board:p('function syncStreetActions(){','function installStreetActions(){'),install:p('function installStreetActions(){','  if(hijackedCar?.parked')+' };\n}\n',guide:p("$('guide').onclick=()=>{","\nconst benchPosture="),ordinary:p('function release(){','function clearInput(){')+p('function joystick(e){','// Follow the resident'),clear:p('function clearInput(){','function joystick(e){')};
const activeRoutes=p('function setWaypoint(next){','function compass(){')+p('function trackJob(){','function finishJob(')+p('function guideJob(){',"let fishing=false");
const footControls=p("if(world63OwnerPlay)$('run').title",'// Navigation to a car belongs to Find a Place.')+actual.match(/\$\('jump'\)\.onclick=e=>[^\n]+/)[0]+'\n';
const pkStart=pocketSource.indexOf('export function installCompactMapTools('),pkEnd=pocketSource.indexOf('\n}',pkStart);const pocket={compact:pocketSource.slice(pkStart,pkEnd+2).replace('export function ','function '),bag:p(" const equipmentShortcut=byId('equipmentShortcut');"," for(const [item,name,hint]",pocketSource),reveal:pocketSource.split('\n').filter(l=>/open\.hidden=false/.test(l))};
const manifestFile=process.env.XILE_CAMERA_MANIFEST||new URL('../development/society/world63-ordinary-camera-injury-mobile-packed-patch.json',import.meta.url),manifest=JSON.parse(readFileSync(manifestFile,'utf8')),variant=manifest.assets[0];const before=read('city2d.css');assert.equal(hash(before),variant.before);for(const [name,sha]of Object.entries(manifest.fixtureHashes))assert.equal(hash(read(name)),sha,name+' exact public asset');let candidate=before;for(const [a,b]of variant.edits){assert.equal(candidate.split(a).length,2);candidate=candidate.replace(a,()=>b)}assert.equal(hash(candidate),variant.after);let restored=candidate;for(const[a,b]of[...variant.edits].reverse()){assert.equal(restored.split(b).length,2);restored=restored.replace(b,()=>a)}assert.equal(restored,before);

const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){if(process.env.XILE_CAMERA_FILTER&&!new RegExp(process.env.XILE_CAMERA_FILTER).test(name))return;total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{fallback=true,style=css}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,fallback,footControls,pocket,kind,activeRoutes})=>new Function('fallback','kind',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt=kind==='active'?{}:null;
 let inside=false,car=false,running=false,roadTrip=null,coastRide=null,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={at:()=>({key:'isolated-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 let brakePointer=null,streetControlBrake=false,cab=null,gear=null,stickPointer=null,stick=[0,0],leverChoice='',path=[],waypoint=null,stopCount=0,autoCancelCount=0;
 const stickEl=$('stick'),down=new Set(),mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>{},cancelAutoTrip=()=>false,transitGuide={cancel(){}},stop=()=>{stopCount++;path=[];$('guide').hidden=true},near=()=>null,target=()=>null,interact=()=>{},plan=id=>window.routePlanCalls.push(id);window.routePlanCalls=[];
 const enterSilverBus=()=>{calls.push({mode:'bus'});return true},numberedService=q=>q,registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 const passengerClock=()=>0;const setCar=on=>{calls.push({mode:'carExit'});car=on;canvas.dataset.car=String(on);syncStreetActions()};const alightStreetTram=()=>{calls.push({mode:'tramExit'});streetTramRide=null;delete canvas.dataset.passenger;syncStreetActions()};
 const society={trafficTime:()=>50,live:()=>true,visualReturnScope:()=>"scope",sessionRejected:()=>false};const busSeatScope=()=>"same",silverTraffic=()=>({stopped:true,route:'fixture-route',atStop:'大学路东',nextStop:'东园东',arrivalPhase:80}),streetBusStandingPoint=()=>({x:24,y:62}),visibleStreetBusBoarding=()=>true,renderedBuses=new Map(),walkable=()=>true,roadBodies=[],clearBoardedRide=()=>{},busHud=$('silverBusHud')||{hidden:false},destinations=()=>{},refresh=()=>{};
 window.jumpCount=0;const jump=()=>jumpCount++,parkAssist=()=>{throw Error('not a road trip')},toggleRace=()=>{throw Error('not a driver')};window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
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
 `+exact.view+exact.ordinary+exact.clear+exact.guide+footControls+`
 window.footState=()=>({running,jumpCount});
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
 window.setMode=(mode,cycle=1)=>{inside=mode==='indoor';car=mode==='driver';streetTramRide=mode==='tram-rider'?{}:null;silverRide=mode==='bus-rider'?{key:'fixture-route',from:'大学路东',to:'东园东',scope:'scope',arrivalPhase:80,lastPhase:45}:null;busWait=mode==='waiting'?{}:null;privateDoor=mode==='private';chosenBus=mode==='bus'?{...bus,cycle}:null;chosenTram=mode==='tram'?{...tram,departure:cycle}:null;worldViewport.dataset.mapScene=inside?'floor':'street';canvas.dataset.car=String(car);if(streetTramRide||silverRide)canvas.dataset.passenger=streetTramRide?'有轨电车':'公交';else delete canvas.dataset.passenger;syncStreetActions()};
 window.activeHud=()=>{$('world63Condition').hidden=false;for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('[data-vital-value]').textContent='100/100'}$('breath').hidden=false;$('breath').querySelector('span').textContent='耐力 68%';$('task').hidden=false;$('task').textContent='进行中 · 到工作地点';$('bearing').hidden=false;$('bearing').setAttribute('data-walking','');$('bearingCopy').textContent='步行到站台 · 12m'};
 window.read=()=>({hidden:$('streetActions').hidden,public:$('streetActions').hasAttribute('data-public-transit-boarding'),label:$('streetBoard').textContent,calls:[...calls],hint:$('status').textContent});
 `)(fallback,kind),{hud,exact,fallback,footControls,pocket,kind,activeRoutes});await p.waitForTimeout(50);return p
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
for(const [w,h,mode]of [[320,501,'walk'],[320,510,'walk'],[320,520,'route'],[320,540,'walk'],[320,540,'route'],[320,560,'walk'],[320,560,'idle'],[320,568,'walk'],[320,568,'route'],[320,568,'idle'],[350,540,'route'],[350,560,'walk'],[350,568,'walk'],[360,568,'walk'],[390,568,'walk'],[320,600,'walk'],[390,844,'walk']])await check(w+'x'+h+' '+mode+' exact real layout',async()=>{const page=await setup(w,h,{style:before});try{await snapshot(page,{walking:mode==='walk',board:mode!=='idle'});if(mode==='idle')await page.evaluate(()=>{document.getElementById('bearing').hidden=true;document.getElementById('task').hidden=true});await tap(page,'viewToolsToggle');await cssTo(page,before);await page.waitForTimeout(500);const old=await geom(page),oldPixels=await page.screenshot();await cssTo(page,candidate);await page.waitForTimeout(500);const next=await geom(page),newPixels=await page.screenshot();const narrow=w<=350&&h<=560,medium=h>=561&&h<=590;const affected=narrow?['world63Condition','breath','bearing','task','pin',...(h<=519?['streetBoard','mapPresentationEnter']:[])]:medium?['breath']:[];for(const id of Object.keys(old))if(!affected.includes(id))assert.deepEqual(next[id],old[id],id+' unrelated geometry changed');
 if(narrow||medium){const harms=['run','jump','everyday','quick','streetBoard','stick'].filter(k=>area(old.breath,old[k])>0||area(old.world63Condition,old[k])>0);assert(harms.length,'negative baseline must be actual occlusion');await ensure(page,next);if(medium){const diff=pixels(oldPixels,newPixels,[old.breath,next.breath]);assert(diff.changed>0&&diff.outside===0,'changed pixel outside stamina '+JSON.stringify(diff));console.log('pixel confined',w,h,mode,diff)}}else{await ensure(page,next);assert.deepEqual(pixels(oldPixels,newPixels),{changed:0,outside:0});}
 if(mode!=='idle'){const openBoard=await geo(page,'streetBoard');await tap(page,'viewToolsToggle');const closedBoard=await geo(page,'streetBoard');assert.deepEqual(openBoard,closedBoard,'visible boarding shifted when camera tray closes');await tap(page,'viewToolsToggle');await tap(page,'streetBoard');assert.equal((await page.evaluate(()=>read())).calls.length,1);}
 // Touch upper and lower interior parts of the actual right-thumb disks after opening the tray; the native original handler still receives them.
 if(!(await state(page)).menu)await tap(page,'viewToolsToggle');const run=await geo(page,'run');await page.touchscreen.tap(run.x+run.w/2,run.y+7);assert.equal((await page.evaluate(()=>footState())).running,true);if(!(await state(page)).menu)await tap(page,'viewToolsToggle');const jump=await geo(page,'jump');await page.touchscreen.tap(jump.x+jump.w/2,jump.y+7);assert.equal((await page.evaluate(()=>footState())).jumpCount,1);
}finally{await page.close()}});
for(const mode of ['follow','no-injury','closed','driver','tram-rider','bus-rider','indoor','law-action','water','world-choice','world-bus-hud'])await check(mode==='closed'?'stable compact closed tray':'unchanged original exclusion '+mode,async()=>{const page=await setup(320,540,{style:before});try{await snapshot(page,{walking:true,board:true,following:mode==='follow'});if(mode!=='closed')await tap(page,'viewToolsToggle');if(['driver','tram-rider','bus-rider','indoor'].includes(mode))await set(page,mode);await page.evaluate(mode=>{const $=id=>document.getElementById(id);if(mode==='no-injury')$('world63Condition').querySelector('[data-scene-injury]').hidden=true;if(mode==='law-action')$('surrender').hidden=false;if(mode==='water')$('world63Lake').hidden=false;if(mode==='world-choice'||mode==='world-bus-hud'){const panel=document.createElement('section');panel.id=mode==='world-choice'?'xlMapChoices':'silverBusHud';panel.textContent='原正式公共交通提示';document.querySelector('.world').append(panel)}},mode);await page.waitForTimeout(180);const o=await geom(page),img=await page.screenshot();await cssTo(page,candidate);if(mode==='closed')await ensure(page,await geom(page));else{assert.deepEqual(await geom(page),o);assert.deepEqual(pixels(img,await page.screenshot()),{changed:0,outside:0});}}finally{await page.close()}});
for(const [w,h,fallback]of [[320,568,true],[390,844,false]])await check(w+'x'+h+' actual pocket shortcuts, ring, alight, full-screen return',async()=>{const page=await setup(w,h,{style:candidate,fallback});try{await snapshot(page,{walking:true,board:true});for(const id of ['pocket','equipmentShortcut']){await tap(page,id);const bag=await page.evaluate(()=>bagState());assert(bag.open);assert.equal(bag.tabs.at(-1),id==='pocket'?'pocket':'armor');await page.evaluate(()=>closeBag());await page.waitForTimeout(70)}const ring=await state(page),c=await hold(page,ring.layout.x,ring.layout.y,-25),held=await state(page);assert(held.vector[1]<-.2&&held.capture);await release(c,page);assert.equal((await state(page)).id,null);for(const mode of ['driver','bus-rider','tram-rider']){await set(page,mode);assert.equal((await page.evaluate(()=>read())).label,'下车');await tap(page,'streetBoard');}await set(page,'bus');await page.evaluate(()=>startDirect());await tap(page,'viewToolsToggle');await tap(page,'mapPresentationEnter');await page.waitForFunction(()=>routeState().presentation!==null);const s=await state(page);assert.equal(s.presentation,fallback?'immersive':'native');await page.waitForTimeout(500);const full=await geom(page),pic=await page.screenshot();await cssTo(page,before);assert.deepEqual(await geom(page),full);assert.deepEqual(pixels(pic,await page.screenshot()),{changed:0,outside:0});await cssTo(page,candidate);if(fallback){await page.setViewportSize({width:h,height:w});await page.waitForTimeout(120);await page.setViewportSize({width:w,height:h});await page.waitForTimeout(120)}await tap(page,'mapPresentationExit');await page.waitForFunction(()=>routeState().presentation===null);assert.equal((await state(page)).path,1);const post=await geom(page);assert(post.stick.hit&&post.pocket.hit&&post.equipmentShortcut.hit&&post.streetBoard.hit);
 }finally{await page.close()}});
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
const cases=[[320,540,true],[320,568,false],[390,568,true],[390,844,false],[350,501,true],[350,519,false],[320,561,true],[320,590,true],[390,580,false]];
for(const [w,h,walking]of cases)await check(w+'x'+h+' longest true stamina, real job/route button and camera tray',async()=>{
 const p=await setup(w,h,{style:before});
 try{
  await longStatus(p,walking);
  await openTray(p);
  await cssTo(p,before);await p.waitForTimeout(500);
  const old=await geom(p),oldPic=await p.screenshot();
  await cssTo(p,candidate);await p.waitForTimeout(500);
  const next=await geom(p),nextPic=await p.screenshot();
  const medium=h>=561&&h<=590,short=w<=350&&h<=560;
  if(medium){
   for(const id of Object.keys(old))if(id!=='breath')assert.deepEqual(next[id],old[id],id+' moved in medium branch');
   const diff=pixels(oldPic,nextPic,[old.breath,next.breath]);
   assert(diff.changed>0&&diff.outside===0,'medium unexpectedly changed other pixels '+JSON.stringify(diff));
  }else if(!short){
   assert.deepEqual(next,old);assert.deepEqual(pixels(oldPic,nextPic),{changed:0,outside:0});
  }else{
   const affected=['world63Condition','breath','bearing','task','pin',...(h<=519?['streetBoard','mapPresentationEnter']:[])];
   for(const id of Object.keys(old))if(!affected.includes(id))assert.deepEqual(next[id],old[id],id+' unrelated layout change');
  }
  const readability=await actualReadability(p,next);
  const openBoard=await geo(p,'streetBoard'),openRoute=await geo(p,'bearing'),openTask=await geo(p,'task');await closeTray(p);await p.waitForTimeout(500);const closedBoard=await geo(p,'streetBoard');
  assert.deepEqual(openBoard,closedBoard,'board changed when actual tray closes');
  if(short){await actualReadability(p,await geom(p));for(const [id,a]of [['bearing',openRoute],['task',openTask]]){const z=await geo(p,id);assert(Math.abs(z.x-a.x)<=1&&Math.abs(z.y-a.y)<=1&&Math.abs(z.w-a.w)<=1&&Math.abs(z.h-a.h)<=1,id+' moves when tray closes '+JSON.stringify([a,z]));}}
  await openTray(p);
  const routeBefore=await p.evaluate(()=>routeControlState());assert.ok(routeBefore.waypoint&&routeBefore.job);
  await tap(p,'task');const taskAfter=await p.evaluate(()=>routeControlState());
  assert.deepEqual(taskAfter.planned,['fixture-public-service']);assert.ok(taskAfter.job,'fixture task was incorrectly completed');
  await openTray(p);await tap(p,'bearing');const routeAfter=await p.evaluate(()=>routeControlState());
  assert.equal(routeAfter.waypoint,false);assert.equal(routeAfter.bearingHidden,true);assert.ok(routeAfter.job);
  await p.evaluate(w=>longRoute(w),walking);await openTray(p);
  const r=await geo(p,'run');await p.touchscreen.tap(r.x+r.w/2,r.y+7);assert.equal((await p.evaluate(()=>footState())).running,true);
  await openTray(p);const j=await geo(p,'jump');await p.touchscreen.tap(j.x+j.w/2,j.y+7);assert.equal((await p.evaluate(()=>footState())).jumpCount,1);
  await openTray(p);const ring=await state(p),c=await hold(p,ring.layout.x,ring.layout.y,-25),held=await state(p);
  assert(held.capture&&held.vector[1]<-.2);await release(c,p);assert.equal((await state(p)).id,null);
  await openTray(p);await tap(p,'streetBoard');assert.equal((await p.evaluate(()=>read())).calls.length,1);
  console.log('real',w,h,JSON.stringify({breath:readability.rect,lines:readability.lines.length,task:taskAfter.task,oldBreath:old.breath,board:openBoard}));
 }finally{await p.close()}
});
for(const mode of ['readonly','stick-expanded','route-hidden'])await check(mode==='route-hidden'?'stable injured status without route/task':'unchanged exclusion/status '+mode,async()=>{
 const p=await setup(320,540,{style:before});
 try{
  await longStatus(p,true);await openTray(p);
  await p.evaluate(mode=>{if(mode==='readonly')document.body.setAttribute('data-world63-auth-readonly','');
   
   if(mode==='route-hidden'){document.getElementById('bearing').hidden=true;document.getElementById('task').hidden=true}
  },mode);
  if(mode==='stick-expanded'){await tap(p,'mapPresentationEnter');await p.waitForFunction(()=>routeState().presentation!==null);await p.waitForTimeout(500);}
  await cssTo(p,before);await p.waitForTimeout(500);const old=await geom(p),pic=await p.screenshot();await cssTo(p,candidate);await p.waitForTimeout(500);const now=await geom(p);
  if(mode==='route-hidden')await actualReadability(p,now);
  else{assert.deepEqual(now,old);assert.deepEqual(pixels(pic,await p.screenshot()),{changed:0,outside:0})}
 }finally{await p.close()}
});
console.log('real Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
