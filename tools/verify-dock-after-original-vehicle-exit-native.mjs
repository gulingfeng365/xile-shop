/** Actual signed street travel-choice UI; native ordinary movement and original control callbacks only. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.SHORT_CSS?readFileSync(process.env.SHORT_CSS,'utf8'):read('city2d.css'),rebuild=process.env.CHOICE_CSS?readFileSync(process.env.CHOICE_CSS,'utf8'):read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function actualFromRepo(){const h=read('city2d.js'),p=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return h.slice(i,j)};return{view:p('function phoneWorldPresentation(','\nlet eyeTicket='),board:p('function syncStreetActions(){','function installStreetActions(){'),install:p('function installStreetActions(){','  if(hijackedCar?.parked')+' };\n}\n',guide:p("$('guide').onclick=()=>{","\nconst benchPosture="),ordinary:p('function release(){','function clearInput(){')+p('function joystick(e){','// Follow the resident'),clear:p('function clearInput(){','function joystick(e){')}}
const exact=process.env.COMPACT_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.COMPACT_ACTUAL_FIXTURE,'utf8')):actualFromRepo();
function currentChoices(){const g=read('city2d-rebuild-game.js'),a=g.indexOf("    shortcut=button('station'"),b=g.indexOf('    const navigate=',a),c=g.indexOf('  function nearby('),d=g.indexOf('\n  function frame(',c);assert(a>=0&&b>a&&c>=0&&d>c);return{construct:g.slice(a,b),nearby:g.slice(c,d)}}
const follow=(process.env.FOLLOW_ACTUAL?readFileSync(process.env.FOLLOW_ACTUAL,'utf8'):(()=>{const h=read('city2d.js'),a=h.indexOf('// Follow the resident'),b=h.indexOf('\nfunction ',h.indexOf('if(same&&d<=47)return;',a));assert(a>=0&&b>a);return h.slice(a,b)})());
if(!process.env.COMPACT_ACTUAL_FIXTURE)assert(read('city2d.js').includes('canvas.dataset.car=String(car)'),'original successful driving UI state contract');
const choices=process.env.CHOICE_ACTUAL?JSON.parse(readFileSync(process.env.CHOICE_ACTUAL,'utf8')):currentChoices();
const district=JSON.parse(readFileSync(process.env.CHOICE_DISTRICT||new URL('../development/map-versioning/rebuild/rail-map/districts/YD-XL-XLC-YX.json',import.meta.url),'utf8'));
const hub='xlu-yd-xl-xlc-main-0001-s1',gates=district.metro.lines.flatMap(line=>line.stations.filter(station=>station.hub===hub&&station.plotId==='xlb-yd-xl-xlc-main-0001-187z'&&station.point[0]===7823148&&station.point[1]===8267119.5).map(station=>({exitId:station.id,line:{name:line.name,id:line.id},station:{hub:station.hub},entry:{id:station.id,name:station.name,plotId:station.plotId,point:station.point}})));
assert.equal(gates.length,2);assert.deepEqual(gates.map(g=>g.exitId),['xlu-yd-xl-xlc-main-0001-l1-s2','xlu-yd-xl-xlc-main-0001-l5-s2']);
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{fallback=true,style=css,rebuildStyle=rebuild}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuildStyle});
 await p.evaluate(({hud,exact,fallback,choices,gates,follow})=>new Function('fallback','realGates',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt={};
 let inside=false,car=false,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={area:()=>({metro:{gates:new Map(realGates.map(g=>[g.exitId,g]))}}),gate:id=>realGates.find(g=>g.exitId===id),at:()=>({key:'isolated-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 let brakePointer=null,streetControlBrake=false,cab=null,gear=null,stickPointer=null,stick=[0,0],leverChoice='',path=[],waypoint=null,stopCount=0,autoCancelCount=0;
 const stickEl=$('stick'),down=new Set(),mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>{},cancelAutoTrip=()=>false,transitGuide={cancel(){}},stop=()=>{stopCount++;path=[];$('guide').hidden=true},near=()=>null,target=()=>null,interact=id=>calls.push({kind:'original-interact',id}),plan=()=>{};
 const enterSilverBus=()=>{throw Error('unexpected legacy boarding')},registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 window.taps={};for(const id of ['task','bearing','run','jump','civic','publicWorks','grow','streetBoard'])$(id).addEventListener('click',()=>taps[id]=(taps[id]||0)+1);window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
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
 let shortcut,lines,connection,shop,stopGuide,gateKey='',nearestGate=null,selectedGate=null,bar=document.createElement('div'),readout=document.createElement('output'),choices,walking=true,station=false,goal={id:'isolated-original-guide'},stage={id:'original-door',label:'仍在前往目的地',arrived:false};
 const viewport=worldViewport,context={walking:()=>walking},ui={point:()=>[x,y],tell,go:id=>calls.push(id),follow:route=>calls.push(route)},guide={goal:()=>goal,preferred:()=>null,stage:()=>stage,cancel:async()=>{calls.push('guide-cancel');goal=null;stage=null},pending:()=>false,begin:async id=>{calls.push({kind:'original-connect',id});return true}},
 session={guide:()=>goal?.id||''},gatePreview={observe:()=>({moving:walking,revision:1}),nearest:()=>station?{gate:realGates[0],arrived:true,distanceM:0}:null},interchange=(world,gate)=>{if(!gate)return [];const hub=gate.station.hub;if(!hub)return [gate];return [...world.area().metro.gates.values()].filter(g=>g.station.hub===hub&&g.entry.plotId===gate.entry.plotId&&g.entry.point.every((v,i)=>v===gate.entry.point[i]))},shoppingFrom=()=>null,walkLabel=m=>m+' 米',distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),active=()=>false,set=(e,v)=>{if(e.textContent!==v)e.textContent=v},button=(id,label,fn)=>{const b=document.createElement('button');b.type='button';b.dataset.mapAction=id;b.textContent=label;b.onclick=fn;return b},selector=(id,label,fn)=>{const e=document.createElement('select');e.id=id;e.setAttribute('aria-label',label);e.onchange=()=>fn(e.value);return e};
 `+choices.construct+choices.nearby+`
 window.choiceMode=mode=>{walking=mode==='walking';station=mode==='station';goal=mode==='none'||station?null:{id:'isolated-original-guide'};stage=mode==='none'||station?null:{id:'original-door',label:'原接驳 · 步行前往地铁入口',arrived:false};if(station)[x,y]=realGates[0].entry.point;gateKey='';nearby([x,y]);};
 window.tickChoice=()=>{gateKey='';nearby([x,y])};window.changeGuide=id=>{goal={id};gateKey='';nearby([x,y])};window.choiceNodes=[lines,shortcut,connection,shop,stopGuide];
 window.choiceState=()=>({goal:goal?.id??null,calls:[...calls],visible:!choices.hidden,parent:choices.parentElement?.className,docked:choices.parentElement?.hasAttribute('data-street-choice-dock'),originalNodes:choiceNodes.every(e=>e.isConnected&&choices.contains(e)),line:lines.value});

 let nav='',q,now=900,online={refresh:async()=>{},routines:()=>({})},lastAction=null,me={};
 const modal=document.querySelector('dialog'),roomKey=()=> 'street',inDetention=()=>false,bridgeRide=null,companyList=[],paused=()=>false,pois=()=>({exit:[x,y]}),route=(tx,ty)=>[[tx,ty]],refresh=()=>{};
 const identity=id=>id,locate=()=>q,society={live:()=>true,npcWorldTime:()=>now,tradeSnapshot:()=>({me,routines:{}}),compete:async command=>{lastAction=command;return {error:'isolated read-only action capture'}},refreshResidents:()=>{}};
 
 `+follow+`
 // Actual successful original setCar UI tail; physical vehicle/parking
 // owners are not invoked in the isolated native layout regression.
 window.driverState=on=>{let throttle=0,air=0,trail=[],race=null,running=false;
 car=on;delete canvas.dataset.tunnel;throttle=0;air=-1000;trail=[];clearInput();stop();
 $('vehicle').textContent=car?'下车':world63OwnerPlay?'车辆':'开车';race=null;$('run').textContent=car?'计时赛':running?'慢走':'跑步';$('jump').textContent=car?'刹车':'跳跃';
 canvas.dataset.car=String(car);
 };
 window.followMode=(mode)=>{q={id:'isolated-resident',name:'公开合成街坊长名字',activity:'准备前往宜居大街公共服务中心',destination:'大学路东图书馆公交站',room:'street',x:24,y:151};
 me=mode==='outing'?{outing:{id:q.id,until:1000,after:850,entrance:'street',door:[24,62]}}:mode==='letter'?{letter:{to:q.id}}:{};
 if(watching!==q.id)watchResident(q.id);updateWalk(1000+nextWalk);return {watching,autoWalk,path:path.length}};
 window.tickFollow=()=>updateWalk(nextWalk+1000);window.followState=()=>({watching,autoWalk,path:path.length,action:lastAction,label:$('walkLabel').textContent});
 const bus={route:'2',vehicleId:'fixture-2',cycle:1,atStop:'大学路东',nextStop:'东园东',groundRevision:7,arrivalPhase:40,doorX:24,doorY:62};
 const tram={dir:1,departure:3,x:24,y:62};
 window.setMode=(mode,cycle=1)=>{inside=mode==='indoor';car=mode==='driver';streetTramRide=mode==='tram-rider'?{}:null;silverRide=mode==='bus-rider'?{}:null;busWait=mode==='waiting'?{}:null;privateDoor=mode==='private';chosenBus=mode==='bus'?{...bus,cycle}:null;chosenTram=mode==='tram'?{...tram,departure:cycle}:null;syncStreetActions()};
 window.activeHud=()=>{$('world63Condition').hidden=false;for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('[data-vital-value]').textContent='100/100'}$('breath').hidden=false;$('breath').querySelector('span').textContent='耐力 68%';$('task').hidden=false;$('task').textContent='进行中 · 到工作地点';$('bearing').hidden=false;$('bearing').setAttribute('data-walking','');$('bearingCopy').textContent='步行到站台 · 12m'};
 window.read=()=>({hidden:$('streetActions').hidden,public:$('streetActions').hasAttribute('data-public-transit-boarding'),label:$('streetBoard').textContent,calls:[...calls],hint:$('status').textContent});
 ` )(fallback,gates),{hud,exact,fallback,choices,gates,follow});
 const signSource=(process.env.SIGN_ACTUAL?readFileSync(process.env.SIGN_ACTUAL,'utf8'):read('city2d-rebuild-access.js')).replace(/^import[^\n]+\n/gm,'').replace(/\bexport\s+/g,'');
 await p.evaluate(({code,road})=>new Function('road',code+'\n'+`
 const viewport=document.querySelector('.world'),world={ready:()=>true,nearby:()=>[]},point=()=>[7823148,8267119.5],metre=24,roadAt=()=>road,addressOf=()=>null,businessAt=()=>null;
 window.signOpenCount=0;const context={viewport,point,close(){},find(){},tell(){}},session={world,scene:()=> 'street',locked:()=>false,pin:{},search:async()=>[]};
 const access=createStreetAccess({session,context,navigate:async()=>{throw Error('no formal navigation in sign probe')},onOpen:()=>signOpenCount++});
 access.refresh(point());window.liveSign=access;window.signNode=document.getElementById('xlStreetSign');window.setSignRoad=label=>{road={...road,street:label,label};access.refresh([point()[0]+96,point()[1]])};
 `)(road),{code:signSource,road:{street:'学林路',section:'',label:'学林路',roadId:'avenue/18811/11563',segmentId:'street/junction-241677463/junction-241698292',axis:1,district:'YD-XL-XLC-YX',city:'YD-XL-XLC',cityName:'喜乐城',districtName:'银杏区',kind:'街道'}});
 await p.waitForTimeout(50);return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(h),hitId:h?.closest('[id]')?.id??null}})}
async function state(p){return p.evaluate(()=>routeState())}
async function set(p,mode,cycle=1){await p.evaluate(([mode,cycle])=>setMode(mode,cycle),[mode,cycle]);await p.waitForTimeout(50)}
async function tap(p,id){const q=await geo(p,id);assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);return q}
async function hold(p,x,y,move=0){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(x),y:Math.round(y),id:1}]});if(move)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(x),y:Math.round(y+move),id:1}]});await p.waitForTimeout(65);return c}
async function release(c,p){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(80)}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
const condition=(process.env.SHORT_ACTUAL_CONDITION?readFileSync(process.env.SHORT_ACTUAL_CONDITION,'utf8'):read('city2d-scene-condition.js').split('// The backpack reads')[0]).replace(/\bexport\s+/g,'');
const ids=['xlMapChoices','xlMapConnection','xlMapStation','stick','run','jump','everyday','quick','bearing','task','walkingWith','world63Condition','breath','mapPresentationEnter','pocket','equipmentShortcut','wallet','streetBoard','pin','viewToolsToggle','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade'];
async function snapshot(p,{walking=true,following=false,board=false}={}){
 await p.evaluate(({condition,walking,following,board})=>{activeHud();const $=id=>document.getElementById(id);$('bearing').toggleAttribute('data-walking',walking);$('walkingWith').hidden=!following;$('walkLabel').textContent='跟随街坊前往喜乐市中心公共服务站';$('walkingAction').hidden=true;$('pin').textContent='棠湖街附近 · 西沙街公共服务大厦';
 new Function(condition+';return bindSceneCondition')()($('world63Condition'))({health:{value:28,max:100},shield:{value:10,max:140},protection:{value:90,max:400},injury:'requires-care'});$('breath').querySelector('span').textContent='恢复 · 耐力 73.2%';setMode(board?'bus':'none')},{condition,walking,following,board});await p.waitForTimeout(60)
}
async function boxes(p){const o=Object.fromEntries(await Promise.all(ids.map(async id=>[id,await geo(p,id)])));o.cancel=await p.locator('[data-map-action=cancel-guide]').evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:!!h&&e.contains(h),hitId:h?.closest('[id]')?.id??null}});return o}

async function tapCancel(p){const q=(await boxes(p)).cancel;assert(q.hit&&q.w>=43.9&&q.h>=43.9,'cancel inaccessible '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);await p.waitForTimeout(80)}
const cs=p=>p.evaluate(()=>choiceState());
async function snapshotMode(p,walking,mode){await snapshot(p,{walking,board:true});await p.evaluate(mode=>choiceMode(mode),mode);await p.waitForTimeout(60)}
async function choiceShape(p,mode,menu){
 const x=await boxes(p), ring=x.stick;
 for(const id of ['bearing','task','run','jump','everyday','quick','pocket','equipmentShortcut','viewToolsToggle','streetBoard',...(menu?['mapPresentationEnter']:[]),...(mode==='stationary'?['xlMapConnection','cancel']:mode==='walking'?['cancel']:mode==='station'?['xlMapStation']:[])]){const q=x[id];assert(q.hit&&q.w>=43.9&&q.h>=43.9,id+' inaccessible '+JSON.stringify(q))}
 assert(ring.w>=96&&ring.h>=96&&ring.hit);
 for(const id of ['bearing','task','stick','run','jump','pocket','equipmentShortcut','streetBoard','mapPresentationEnter','wallet','world63Condition','breath','pin'])if(x[id].w)assert(!overlap(x.xlMapChoices,x[id]),id+' overlaps actual guide choices');
 const raw=await cs(p);assert(raw.docked&&raw.originalNodes,JSON.stringify(raw));return x
}
async function panDirections(p,dir=-1){
 const r=await p.locator('.directions').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}}),c=await p.context().newCDPSession(p),x=Math.round(r.x+(dir<0?r.w-14:14)),y=Math.round(r.y+r.h/2);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});for(let i=1;i<=7;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dir*Math.min(r.w-28,i*35),y,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(500);return p.locator('.directions').evaluate(e=>e.scrollLeft)
}
function sameRing(a,b){assert.deepEqual(a.stick,b.stick);assert.deepEqual(a.streetBoard,b.streetBoard)}





for(const [w,h] of [[320,480],[360,568],[390,844]])await check(w+'x'+h+' original successful leave-car false attribute restores legal guide and signed sign',async()=>{
 const p=await setup(w,h);try{
 await snapshot(p,{walking:false,board:true});await p.evaluate(()=>{followMode('outing');choiceMode('stationary')});await p.waitForFunction(()=>!!document.getElementById('xlMapChoices'));
 assert((await cs(p)).docked);const original=await boxes(p);
 await p.evaluate(()=>{driverState(true);tickFollow()});await p.waitForTimeout(80);assert.equal(await p.locator('#game').getAttribute('data-car'),'true');assert(!(await cs(p)).docked);assert(await p.evaluate(()=>signNode.parentElement===document.querySelector('.world')));
 await p.evaluate(()=>driverState(false));await p.waitForTimeout(80);assert.equal(await p.locator('#game').getAttribute('data-car'),'false');
 await snapshot(p,{walking:false,board:true});await p.evaluate(()=>{followMode('outing');choiceMode('stationary')});await p.waitForTimeout(80);
 const stop=await geo(p,'stopWatching');await p.touchscreen.tap(stop.x+stop.w/2,stop.y+stop.h/2);await p.waitForTimeout(80);
 assert.equal(await p.evaluate(()=>signOpenCount),0,'original end-follow opened the street sign after exiting car');assert.equal((await p.evaluate(()=>followState())).watching,null);
 await p.evaluate(()=>{followMode('outing');choiceMode('stationary')});await p.waitForTimeout(80);assert((await cs(p)).docked,'actual false vehicle attribute blocked restoration');assert(await p.evaluate(()=>signNode.parentElement.classList.contains('directions')&&signNode===document.getElementById('xlStreetSign')));
 const now=await boxes(p);assert.deepEqual(now.stick,original.stick);await tap(p,'task');assert.equal(await p.evaluate(()=>taps.task),1);assert.deepEqual((await cs(p)).calls,[]);
 await tap(p,'xlMapConnection');assert.deepEqual((await cs(p)).calls,[{kind:'original-connect',id:'original-door'}]);
 await tap(p,'xlStreetSign');assert.equal(await p.evaluate(()=>signOpenCount),1);await p.waitForFunction(()=>liveSign.visible());
 const q=await p.locator('#xlCityGuide .xl-close').boundingBox();await p.touchscreen.tap(q.x+q.width/2,q.y+q.height/2);await p.waitForFunction(()=>!liveSign.visible());
 await p.evaluate(()=>document.getElementById('game').dataset.passenger='公交');await p.waitForTimeout(80);assert(!(await cs(p)).docked);assert(await p.evaluate(()=>signNode.parentElement===document.querySelector('.world')));
 await p.evaluate(()=>delete document.getElementById('game').dataset.passenger);await p.waitForTimeout(80);assert((await cs(p)).docked);
 }finally{await p.close()}
});
await check('initial explicit false car flag restores short street and retains read-only exclusion',async()=>{
 const p=await setup(320,480);try{
 await p.evaluate(()=>driverState(false));await snapshot(p,{walking:true,board:false});await p.evaluate(()=>choiceMode('walking'));await p.waitForTimeout(80);assert((await cs(p)).docked);assert(await p.evaluate(()=>signNode.parentElement===document.querySelector('.world')));
 await p.evaluate(()=>document.body.setAttribute('data-world63-auth-readonly',''));await p.waitForTimeout(80);assert(!(await cs(p)).docked);
 await p.evaluate(()=>document.body.removeAttribute('data-world63-auth-readonly'));await p.waitForTimeout(80);assert((await cs(p)).docked)
 }finally{await p.close()}
});
console.log('Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
