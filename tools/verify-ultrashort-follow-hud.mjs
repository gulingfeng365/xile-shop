/** Actual short-portrait follow controls; only synthetic display state and isolated calls. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.SHORT_CSS?readFileSync(process.env.SHORT_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function actualFromRepo(){const h=read('city2d.js'),p=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return h.slice(i,j)};return{view:p('function phoneWorldPresentation(','\nlet eyeTicket='),board:p('function syncStreetActions(){','function installStreetActions(){'),install:p('function installStreetActions(){','  if(hijackedCar?.parked')+' };\n}\n',guide:p("$('guide').onclick=()=>{","\nconst benchPosture="),ordinary:p('function release(){','function clearInput(){')+p('function joystick(e){','// Follow the resident'),clear:p('function clearInput(){','function joystick(e){')}}
const exact=process.env.COMPACT_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.COMPACT_ACTUAL_FIXTURE,'utf8')):actualFromRepo();
const follow=(process.env.FOLLOW_ACTUAL?readFileSync(process.env.FOLLOW_ACTUAL,'utf8'):(()=>{const h=read('city2d.js'),i=h.indexOf('// Follow the resident'),j=h.indexOf('\nfunction ',h.indexOf('if(same&&d<=47)return;',i));assert(i>=0&&j>i);return h.slice(i,j)})());
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{fallback=true,style=css}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,fallback,follow})=>new Function('fallback',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt={};
 let inside=false,car=false,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={at:()=>({key:'isolated-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 let brakePointer=null,streetControlBrake=false,cab=null,gear=null,stickPointer=null,stick=[0,0],leverChoice='',path=[],waypoint=null,stopCount=0,autoCancelCount=0;
 const stickEl=$('stick'),down=new Set(),mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>{},cancelAutoTrip=()=>false,transitGuide={cancel(){}},stop=()=>{stopCount++;path=[];$('guide').hidden=true},near=()=>null,target=()=>null,interact=()=>{},plan=()=>{};
 const enterSilverBus=()=>{throw Error('unexpected legacy boarding')},registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 window.taps={};for(const id of ['task','bearing','run','jump','everyday','quick','pocket','equipmentShortcut','resumeWalk','stopWatching','walkingAction','streetBoard'])$(id).addEventListener('click',()=>taps[id]=(taps[id]||0)+1);window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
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
 let nav='',q,now=900,online={refresh:async()=>{},routines:()=>({})},lastAction=null,me={};
 const modal=document.querySelector('dialog'),roomKey=()=> 'street',inDetention=()=>false,bridgeRide=null,companyList=[],paused=()=>false,pois=()=>({exit:[x,y]}),route=(tx,ty)=>[[tx,ty]],refresh=()=>{};
 const identity=id=>id,locate=()=>q,society={live:()=>true,npcWorldTime:()=>now,tradeSnapshot:()=>({me,routines:{}}),compete:async command=>{lastAction=command;return {error:'isolated read-only action capture'}},refreshResidents:()=>{}};
 
 `+follow+`
 window.followMode=(mode)=>{q={id:'isolated-resident',name:'公开合成街坊长名字',activity:'准备前往宜居大街公共服务中心',destination:'大学路东图书馆公交站',room:'street',x:24,y:151};
 me=mode==='outing'?{outing:{id:q.id,until:1000,after:850,entrance:'street',door:[24,62]}}:mode==='letter'?{letter:{to:q.id}}:{};
 if(watching!==q.id)watchResident(q.id);updateWalk(1000+nextWalk);return {watching,autoWalk,path:path.length}};
 window.tickFollow=()=>updateWalk(nextWalk+1000);window.followState=()=>({watching,autoWalk,path:path.length,action:lastAction,label:$('walkLabel').textContent});
 const bus={route:'2',vehicleId:'fixture-2',cycle:1,atStop:'大学路东',nextStop:'东园东',groundRevision:7,arrivalPhase:40,doorX:24,doorY:62};
 const tram={dir:1,departure:3,x:24,y:62};
 window.setMode=(mode,cycle=1)=>{inside=mode==='indoor';car=mode==='driver';streetTramRide=mode==='tram-rider'?{}:null;silverRide=mode==='bus-rider'?{}:null;busWait=mode==='waiting'?{}:null;privateDoor=mode==='private';chosenBus=mode==='bus'?{...bus,cycle}:null;chosenTram=mode==='tram'?{...tram,departure:cycle}:null;syncStreetActions()};
 window.activeHud=()=>{$('world63Condition').hidden=false;for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('[data-vital-value]').textContent='100/100'}$('breath').hidden=false;$('breath').querySelector('span').textContent='耐力 68%';$('task').hidden=false;$('task').textContent='进行中 · 到工作地点';$('bearing').hidden=false;$('bearing').setAttribute('data-walking','');$('bearingCopy').textContent='步行到站台 · 12m'};
 window.read=()=>({hidden:$('streetActions').hidden,public:$('streetActions').hasAttribute('data-public-transit-boarding'),label:$('streetBoard').textContent,calls:[...calls],hint:$('status').textContent});
 `)(fallback),{hud,exact,fallback,follow});await p.waitForTimeout(50);return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(h),hitId:h?.closest('[id]')?.id??null}})}
async function state(p){return p.evaluate(()=>routeState())}
async function set(p,mode,cycle=1){await p.evaluate(([mode,cycle])=>setMode(mode,cycle),[mode,cycle]);await p.waitForTimeout(50)}
async function tap(p,id){const q=await geo(p,id);assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);return q}
async function hold(p,x,y,move=0){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(x),y:Math.round(y),id:1}]});if(move)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(x),y:Math.round(y+move),id:1}]});await p.waitForTimeout(65);return c}
async function release(c,p){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(80)}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
const condition=(process.env.SHORT_ACTUAL_CONDITION?readFileSync(process.env.SHORT_ACTUAL_CONDITION,'utf8'):read('city2d-scene-condition.js').split('// The backpack reads')[0]).replace(/\bexport\s+/g,'');
const ids=['tools','game','thumb','walkLabel','resumeWalk','stopWatching','walkingAction','stick','run','jump','everyday','quick','bearing','task','walkingWith','world63Condition','breath','mapPresentationEnter','pocket','equipmentShortcut','wallet','streetBoard','pin','viewToolsToggle','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade'];
async function snapshot(p,{walking=true,following=false,board=false}={}){
 await p.evaluate(({condition,walking,following,board})=>{activeHud();const $=id=>document.getElementById(id);$('bearing').toggleAttribute('data-walking',walking);$('walkingWith').hidden=!following;$('walkLabel').textContent='跟随街坊前往喜乐市中心公共服务站';$('walkingAction').hidden=true;$('pin').textContent='棠湖街附近 · 西沙街公共服务大厦';
 new Function(condition+';return bindSceneCondition')()($('world63Condition'))({health:{value:28,max:100},shield:{value:10,max:140},protection:{value:90,max:400},injury:'requires-care'});$('breath').querySelector('span').textContent='恢复 · 耐力 73.2%';setMode(board?'bus':'none')},{condition,walking,following,board});await p.waitForTimeout(60)
}
async function boxes(p){return Object.fromEntries(await Promise.all(ids.map(async id=>[id,await geo(p,id)])))}
async function verifyRing(p,expectMenu){const x=await boxes(p),ring=x.stick;assert(ring.w===96&&ring.h===96&&ring.hit,JSON.stringify(ring));for(const id of ['world63Condition','breath','task','bearing','pin','wallet','streetBoard','mapPresentationEnter','walkingWith'])assert(!overlap(ring,x[id]),id+' obscures ring '+JSON.stringify({ring,other:x[id]}));
 for(const id of ['world63Condition','breath'])for(const other of ['world63Condition','breath','bearing','task','pin','wallet','streetBoard','mapPresentationEnter','viewToolsToggle'])if(id!==other)assert(!overlap(x[id],x[other]),id+' overlaps '+other+' '+JSON.stringify([x[id],x[other]]));
 for(const id of ['bearing','task','run','jump','everyday','quick','pocket','equipmentShortcut','viewToolsToggle',...(expectMenu?['mapPresentationEnter','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade']:[])])assert(x[id].hit&&x[id].w>=44-.1&&x[id].h>=44-.1,id+' inaccessible '+JSON.stringify(x[id]));
 const info=await p.evaluate(()=>{const c=document.getElementById('world63Condition'),rows=[...c.querySelectorAll('label')],breath=document.getElementById('breath'),r=c.getBoundingClientRect();return {condition:c.textContent,rows:rows.map(l=>{const q=l.getBoundingClientRect();return {inside:q.x>=r.x-.1&&q.x+q.width<=r.x+r.width+.1,scroll:l.scrollWidth,view:l.clientWidth}}),breath:breath.textContent,breathWidth:breath.clientWidth,breathScroll:breath.scrollWidth}});assert.match(info.condition,/28/);assert.match(info.condition,/需要救助/);assert.match(info.condition,/10\/140/);assert.match(info.condition,/90\/400/);assert(info.rows.every(q=>q.inside&&q.scroll<=q.view+1),'vital reading clipped '+JSON.stringify(info));assert.match(info.breath,/73.2%/);assert(info.breathScroll<=info.breathWidth+1);
 const pts=await p.evaluate(()=>{const e=document.getElementById('stick'),r=e.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;return [[0,-36],[36,0],[0,36],[-36,0]].every(([x,y])=>e.contains(document.elementFromPoint(cx+x,cy+y)))});assert(pts,'one actual painted movement edge cannot be pressed');return x
}

async function begin(p,walking,mode='outing'){
 await snapshot(p,{walking,board:true});await p.evaluate(mode=>followMode(mode),mode);await p.waitForTimeout(60)
}
const followState=p=>p.evaluate(()=>window.followState());
async function geometryCheck(p,menu){
 const x=await boxes(p), ring=x.stick;
 const targets=['resumeWalk','stopWatching','bearing','task','streetBoard','run','jump','everyday','quick','pocket','equipmentShortcut','viewToolsToggle',...(x.walkingAction.w?['walkingAction']:[]),...(menu?['mapPresentationEnter','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade']:[])];
 for(const id of targets)assert(x[id].hit&&x[id].w>=43.9&&x[id].h>=43.9,id+' covered '+JSON.stringify(x[id]));
 for(const id of ['walkingWith','bearing','task','world63Condition','breath','wallet','pin','streetBoard','mapPresentationEnter'])assert(!overlap(ring,x[id]),id+' overlaps real movement ring '+JSON.stringify([ring,x[id]]));
 for(const id of ['world63Condition','breath','pin','wallet'])for(const other of ['tools','walkingWith','bearing','task','world63Condition','breath','pin','wallet','streetBoard','mapPresentationEnter','run','jump','everyday','quick','viewToolsToggle',...(menu?['zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade']:[])])if(id!==other&&x[id].w&&x[other].w)assert(!overlap(x[id],x[other]),id+' overlaps '+other+' '+JSON.stringify([x[id],x[other]]));
 assert(!overlap(x.bearing,x.task));if(menu)assert(!overlap(x.streetBoard,x.mapPresentationEnter));assert(ring.w===96&&ring.h===96);
 const pts=await p.evaluate(()=>{const e=document.getElementById('stick'),r=e.getBoundingClientRect();return [[0,-36],[36,0],[0,36],[-36,0]].every(([x,y])=>e.contains(document.elementFromPoint(r.x+r.width/2+x,r.y+r.height/2+y)))});
 assert(pts,'native ring edge lost');
 const vals=await p.evaluate(()=>{const c=document.getElementById('world63Condition'),breath=document.getElementById('breath');return {text:c.textContent,labels:[...c.querySelectorAll('label')].map(l=>({w:l.clientWidth,scroll:l.scrollWidth,rect:l.getBoundingClientRect().height})),h:c.clientHeight,scroll:c.scrollHeight,breath:breath.textContent,breathW:breath.clientWidth,breathScroll:breath.scrollWidth}});
 for(const value of ['28/100','10/140','90/400','需要救助'])assert(vals.text.includes(value),JSON.stringify(vals));
 assert(vals.labels.every(l=>l.scroll<=l.w+1&&l.rect>0),'vital value clipped '+JSON.stringify(vals));assert.match(vals.breath,/73.2%/);assert(vals.breathScroll<=vals.breathW+1);
 return {x,vals};
}
async function gesture(p,id,axis){
 const q=await geo(p,id),c=await p.context().newCDPSession(p),px=Math.round(q.x+(axis==='x'?q.w-7:q.w/2)),py=Math.round(q.y+(axis==='y'?q.h-5:q.h/2));
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:px,y:py,id:1}]});
 for(let i=1;i<=5;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px-(axis==='x'?i*8:0),y:py-(axis==='y'?i*6:0),id:1}]});
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(450);
 return p.locator('#'+id).evaluate((e,axis)=>axis==='x'?e.scrollLeft:e.scrollTop,axis)
}
for(const [w,h] of [[320,480],[350,500]])for(const walking of [false,true])await check(w+'x'+h+' actual follow/outing with '+walking+' road marker, native targets and complete passive readings',async()=>{
 const p=await setup(w,h);try{
  await begin(p,walking);const closed=await geometryCheck(p,false);await tap(p,'viewToolsToggle');const open=await geometryCheck(p,true);
  for(const id of ['stick','resumeWalk','stopWatching','walkingAction','bearing','task','streetBoard','world63Condition','breath'])assert.deepEqual(closed.x[id],open.x[id],id+' moved when menu closed on pointerdown');
  await tap(p,'resumeWalk');await p.evaluate(()=>tickFollow());assert.equal((await followState(p)).autoWalk,false);assert.equal((await followState(p)).path,0);
  await tap(p,'resumeWalk');await p.evaluate(()=>tickFollow());assert.equal((await followState(p)).autoWalk,true);assert((await followState(p)).path>0);
  await tap(p,'walkingAction');await p.waitForFunction(()=>followState().action!==null);assert.deepEqual((await followState(p)).action,{type:'outing',op:'arrive',resident:'isolated-resident'});
  await p.evaluate(()=>followMode('letter'));await tap(p,'walkingAction');await p.waitForFunction(()=>followState().action?.op==='deliver');assert.equal((await followState(p)).watching,'isolated-resident');
  await p.evaluate(()=>followMode('plain'));assert((await geo(p,'walkingAction')).w===0);const label=(await followState(p)).label,pre=await geo(p,'walkLabel');assert(pre.w>40);assert(await gesture(p,'walkLabel','x')>0);assert.equal((await followState(p)).label,label);
  await tap(p,'viewToolsToggle');await tap(p,'task');assert.equal(await p.evaluate(()=>taps.task),1);await tap(p,'bearing');assert.equal(await p.evaluate(()=>taps.bearing),1);
  await tap(p,'viewToolsToggle');await tap(p,'streetBoard');assert.equal((await p.evaluate(()=>read())).calls.length,1);
  const s=await state(p),c=await hold(p,s.layout.x,s.layout.y,-25);assert((await state(p)).capture&&(await state(p)).vector[1]<-.2);await release(c,p);assert.equal((await state(p)).id,null);
  if(open.vals.scroll>open.vals.h)assert(await gesture(p,'world63Condition','y')>0,'full passive status not touch scrollable');
  if(!walking){await tap(p,'viewToolsToggle');assert(await gesture(p,'pin','x')>0)}
  await tap(p,'stopWatching');assert.equal((await followState(p)).watching,null);assert((await geo(p,'walkingWith')).w===0);
 }finally{await p.close()}
});
if(process.env.FOLLOW_COMPARE_CSS){
 const baseline=readFileSync(process.env.FOLLOW_COMPARE_CSS,'utf8');for(const [w,h,following] of [[320,480,false],[360,640,true],[390,844,true]])await check(w+'x'+h+' excluded ordinary/follow controls unchanged',async()=>{
  const a=await setup(w,h,{style:baseline}),c=await setup(w,h);try{for(const p of [a,c]){if(following)await begin(p,false);else await snapshot(p,{board:true});await tap(p,'viewToolsToggle')}assert.deepEqual(await boxes(a),await boxes(c))}finally{await a.close();await c.close()}
 });
}
await check('320 short follow fullscreen and Back preserve original identity and action',async()=>{
 const p=await setup(320,480);try{await begin(p,false);const q=await followState(p);await tap(p,'viewToolsToggle');await tap(p,'mapPresentationEnter');await p.waitForFunction(()=>routeState().presentation==='immersive');await p.goBack();await p.waitForFunction(()=>routeState().presentation===null);assert.deepEqual(await followState(p),q);await geometryCheck(p,false)}finally{await p.close()}
});
console.log('Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
