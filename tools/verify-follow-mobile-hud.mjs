/** Isolated browser layout preflight. Uses real game UI helpers/CSS and non-production own-case review snapshots; not official gameplay acceptance. */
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

const law=read('city2d-law.js').slice(read('city2d-law.js').indexOf('export function createReviewedLawHud')).replace('export function','function');
const relevant=['orderStatus','wantedHud','stick','run','jump','everyday','quick','bearing','task','walkingWith','world63Condition','breath','mapPresentationEnter','pocket','equipmentShortcut','wallet','streetBoard','pin','viewToolsToggle','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','resumeWalk','stopWatching','walkingAction'];

const candidate=css;
const patch=JSON.parse(readFileSync(new URL('../development/society/world63-follow-mobile-hud-packed-patch.json',import.meta.url),'utf8')).assets[0];
const [oldAnchor,newAnchor]=patch.edits[0];
assert.equal(candidate.split(newAnchor).length,2,'unique reversible current CSS anchor');
const base=candidate.replace(newAnchor,oldAnchor);
async function ownGeometry(p,scene,stage){
 return p.evaluate(({law,scene,stage,relevant})=>{
 const $=id=>document.getElementById(id),world=document.querySelector('.world');
 world.dataset.mapScene=scene;
 const render=new Function(law+';return createReviewedLawHud()')(),scope='a'.repeat(64);
 const send=record=>render({snapshot:{visualReturnScope:scope,me:{cid:'role-fixture',generation:1,armory:record}},scope,expected:scope,accepted:true,wanted:$('wantedHud'),status:$('orderStatus')});
 if(stage==='clean')send({});else send({case:{stage:stage==='completed'?'custody':'dispatch',level:3}});
 if(stage==='completed')send({});
 if(stage==='pending')render({snapshot:null,scope,expected:scope,accepted:false,wanted:$('wantedHud'),status:$('orderStatus')});
 const rect=id=>{const e=$(id),x=e.getBoundingClientRect(),s=getComputedStyle(e),h=document.elementFromPoint(x.x+x.width/2,x.y+x.height/2);return [x.x,x.y,x.width,x.height,x.width>0&&x.height>0&&s.display!=='none'&&s.visibility!=='hidden',e.contains(h),e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]};
 const all=Object.fromEntries(relevant.map(id=>[id,rect(id)]));
 const overlap=(a,b)=>a[4]&&b[4]?Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])):0;
 const collisions=[];for(const legal of ['orderStatus','wantedHud'])for(const id of relevant){if(legal!==id&&overlap(all[legal],all[id])>1)collisions.push([legal,id,overlap(all[legal],all[id])]);}
 return {all,collisions,text:$('orderStatus').textContent,stars:$('wantedHud').textContent,pointer:getComputedStyle($('orderStatus')).pointerEvents};
 },{law,scene,stage,relevant});
}
async function run(w,h,scene,menu,{following=true,walking=true,group=false,expanded=false,excluded=false,compare=false,clean=false}={}){
 const p=await setup(w,h,{style:base});
 try{
 await snapshot(p,{walking,following,board:scene==='street'&&!expanded});
 if(menu)await tap(p,'viewToolsToggle');
 if(group)await p.evaluate(()=>{const e=document.getElementById('surrender');e.hidden=false;e.textContent='既有合法案件操作'});
 if(expanded){
  await tap(p,'viewToolsToggle');await tap(p,'mapPresentationEnter');
  await p.waitForTimeout(200);
  assert(await p.evaluate(()=>document.querySelector('.frame').hasAttribute('data-map-presentation')&&document.querySelector('.world').hasAttribute('data-stick-expanded')),'native expanded ring not entered');
 }
 await p.waitForTimeout(300);
 const old=await ownGeometry(p,scene,'dispatch');
 await p.evaluate(({base,candidate})=>{const e=[...document.querySelectorAll('style')].find(s=>s.textContent===base);if(!e)throw Error('actual base stylesheet missing');e.textContent=candidate},{base,candidate});
 await p.waitForTimeout(300);
 for(const stage of clean?['clean']:['dispatch','completed','pending']){
  const result=await ownGeometry(p,scene,stage);
  if(compare&&stage==='dispatch'){
    for(const id of relevant){
     const a=result.all[id],z=old.all[id];
     assert(a.slice(0,4).every((v,i)=>Math.abs(v-z[i])<=1),id+' non-target geometry changed '+a+' != '+z);
     assert.deepEqual(a.slice(4),z.slice(4),id+' non-target hit/text dimensions changed');
    }
    assert.equal(result.text,old.text);assert.equal(result.stars,old.stars);assert.equal(result.pointer,old.pointer);
   }
  if(excluded)continue;
  assert.equal(result.pointer,'none');
  assert.equal(result.collisions.length,0,JSON.stringify(result.collisions));
  if(stage==='clean')assert.equal(result.text,'');else assert.match(result.text,stage==='dispatch'?/3 星/:stage==='completed'?/既有记录保留/:/待核验/);
  for(const id of ['orderStatus','wantedHud']){
    const e=result.all[id];if(e[4])assert(e[6]<=e[7]+1&&e[8]<=e[9]+1,id+' clipped '+e);
  }
  for(const id of ['stick','bearing','task','run','jump','streetBoard','mapPresentationEnter','viewToolsToggle','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','pocket','equipmentShortcut','resumeWalk','stopWatching','walkingAction']){
    const e=result.all[id];if(e[4])assert(e[5]&&e[2]>=44-.1&&e[3]>=44-.1,id+' inaccessible '+e);
  }
 }
 return old.collisions;
 }finally{await p.close()}
}
try{
 for(const [w,h] of [[320,480],[360,480],[390,520],[412,560]])for(const scene of ['street','floor'])for(const menu of [false,true])for(const walking of [false,true]){
 await check(w+'×'+h+' '+scene+' tray '+menu+' walking '+walking,async()=>{const old=await run(w,h,scene,menu,{following:true,walking});if(w===320&&h===480&&scene==='street')assert(old.length>0,'negative baseline did not show original overlap')})
 }
 for(const [w,h] of [[320,568],[390,780]])for(const walking of [false,true])for(const menu of [false,true])
 await check('tall following '+w+' tray '+menu+' walking '+walking,()=>run(w,h,'street',menu,{following:true,walking}));
 for(const [w,h] of [[320,480],[360,480],[390,520],[412,560]])for(const menu of [false,true]){
 await check('unchanged non-following '+w+' menu '+menu,()=>run(w,h,'street',menu,{following:false,excluded:true,compare:true}))
 }
 await check('360 closed without case: existing task target',()=>run(360,480,'street',false,{walking:false,clean:true}));
 await check('360 open without case: original run/boarding/fullscreen targets',()=>run(360,480,'street',true,{walking:true,clean:true}));
 await check('unchanged existing action group 320',()=>run(320,480,'street',false,{group:true,excluded:true,compare:true}));
 await check('unchanged expanded ring following',()=>run(412,560,'street',false,{expanded:true,excluded:true,compare:true}));
 await check('unchanged landscape following',()=>run(640,320,'street',false,{excluded:true,compare:true}));
 }finally{await b.close()}
 if(failures.length)throw new Error(failures.join('\n'));
 console.log(passed+'/'+total);
