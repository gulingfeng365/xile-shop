/** Actual public street directory, actual navigation guards and native Chromium.
 * No account, server, live actor, real fare, or formal write. The world and
 * owner callbacks are isolated, with published route/door samples. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
function original(){
 const h=read('city2d.js'),g=read('city2d-rebuild-game.js'),j=read('city2d-journey-guide.js');
 const sl=(s,a,b)=>{const i=s.indexOf(a),k=s.indexOf(b,i+a.length);assert(i>=0&&k>i,a);return s.slice(i,k)};
 return {paused:sl(h,'const paused=','\nfunction closeNavDialogs'),hold:sl(h,' hold:()=>{clearInput();path=[];','\n appearance:'),
 close:sl(h," close:()=>{\n   if($('travel').open)",'\n follow:'),open:sl(g,'access=createStreetAccess(','\n    document.addEventListener'),overlay:sl(j,'const walkingOverlayIds=','\n// This controller'),
 walkHead:sl(h,'const autoNavKeepsMoving=','\nlet personalWalkActive'),controller:sl(j,'export function journeyGuide(','// Long travel'),
 access:read('city2d-rebuild-access.js'),auto:sl(h,'function updateAutoTrip(){','\nconst tripApproval='),reviewedFrame:sl(h,'function reviewedScopeFrame(t){','\nfunction pauseReviewedFrontage'),
 holdFrame:sl(h,'function holdRebuildFrame(message){','\nif(rebuilt)rebuilt.bind('),scope:read('city2d-rebuild-scope-read.js'),clear:sl(h,'function clearInput(){','function joystick(e){'),stop:sl(h,'function stop(){','\nfunction '),
 place:sl(h,' place:point=>{','\n restoreUI:'),walkGuard:sl(h,'function update(dt){','  if(bridgeRide)')};
}
const f=process.env.STREET_MENU_FIXTURE?JSON.parse(readFileSync(process.env.STREET_MENU_FIXTURE,'utf8')):original();
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.STREET_MENU_CSS?readFileSync(process.env.STREET_MENU_CSS,'utf8'):read('city2d.css'),rebuild=process.env.STREET_MENU_REBUILD_CSS?readFileSync(process.env.STREET_MENU_REBUILD_CSS,'utf8'):read('city2d-rebuild.css');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const clean=s=>s.replace(/^import[^\n]+\n/gm,'').replace(/\bexport\s+/g,'');
const source={
 ...f,access:clean(f.access),scope:clean(f.scope),overlay:clean(f.overlay),controller:clean(f.controller)
};
async function make(w=390,h=844){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());await p.goto('https://isolated.test/map');
 await p.addStyleTag({content:css});await p.addStyleTag({content:rebuild});
 await p.evaluate(f=>new Function(
 f.access+'\n'+f.scope+'\n'+f.overlay+'\n'+f.controller+'\n'+`
 const $=id=>document.getElementById(id),viewport=document.querySelector('.world'),canvas=$('game');
 viewport.dataset.mapScene='street';document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;
 const road={street:'学林路',label:'学林路',roadId:'avenue/18811/11563',segmentId:'street/junction-241677463/junction-241698292',city:'YD-XL-XLC',district:'YD-XL-XLC-YX',cityName:'喜乐城',districtName:'银杏区',kind:'街道'};
 const door={id:'xlu-yd-xl-xlc-main-0001-l1-s2',name:'喜乐北01站',point:[7823148,8267119.5],spec:true,place:road};
 const stableScope='a'.repeat(64);let scope=stableScope,scopeState='confirmed',epoch=1,scene='street',denied=false;
 let x=7823124,y=8267119.5,path=[],nav='',waypoint=null,oldPath=null,oldMarker=null,autoTrip=null,arrival=false,arrivalCount=0,waitCount=0,navigateCalls=[],explicitCancel=0,stopWalks=0,stepCount=0,clearCount=0,queued=0;
 let perspective=null,brakePointer=null,streetControlBrake=false,cab=null,gear=null,down=new Set(['ArrowUp']),stick=[0,-1],lastAutoNavAdvance=99;
 let mapEntryPainted=true,reviewedScopeDenied=false,reviewedScopeWait=null,reviewedScopeEpoch=null,reviewedMoveRecovery=null,last=0,throttle=0,yawRate=0,lastPaint='',groundView='',pedestrianRoadFramePending=false,ruralTerrain=null;
 const session={scope:stableScope,scene:()=>scene,locked:()=>false,pin:{},search:async()=>[door],fault:()=>null,canRecoverMovement:()=>false,saved:()=>({scene}),street:()=>[x,y]};
 const world={ready:()=>true,nearby:()=>[{row:door,distance:24}],at:()=>({})},roadAt=()=>road,addressOf=()=>road,businessAt=()=>null,metre=24;
 session.world=world;const rebuilt={session,inside:()=>scene!=='street'},world63OwnerPlay=true;
 const modal=$('placeNote'),talk=$('npcTalk'),growth={open:false},worksDialog=null,passage=false;
 const motionModalActive=()=>false,custodyHoldsMovement=()=>false,society={tradeSnapshot:()=>({me:{armory:{}}}),sceneTime:()=>1,mapScopeReadState:()=>scopeState,mapScopeReadEpoch:()=>epoch,visualReturnScope:()=>scope,sessionRejected:()=>denied,live:()=>true,roadClockPaused:()=>false};
 const release=()=>{stick=[0,0];clearCount++},closePerspective=()=>{perspective=null},refresh=()=>{},retireMapPickOutsideStreet=()=>{},destinations=()=>{},clearReviewedMoveRecovery=()=>{reviewedMoveRecovery=null},reviewedMapIdentityReady=()=>!reviewedScopeDenied&&scope===stableScope&&scopeState==='confirmed',queueMainFrame=()=>queued++;
 const setWaypoint=p=>{waypoint=p},cancelAutoTrip=()=>{explicitCancel++;autoTrip=null;transitGuide.cancel();return true},canPlanAtFeet=()=>scene==='street',indoor=()=>scene!=='street',directNamedFootRoute=()=>nav&&path.length?path:null,streetTramRide=null,silverRide=null,coastRide=null;
 const highwayStartHeld=()=>false,registeredParkAwaitingCurrent=()=>false,registeredDepartureAwaitingCurrent=()=>false,registeredParkingPending=false,car=false,reviewedRegisteredDriveGap=()=>false,reviewedGroundAwaiting=()=>false,reviewedGroundWalk=()=>false,highwayStartPending=null,roadPosting=false,highwayStartPanel=()=>{},tell=()=>{};
 const apricotLocal={pendingRoute:()=>false},matchingBusLine=()=>true,needsCurbApproach=()=>false,busCaption=document.createElement('span'),busHud=document.createElement('div'),busNumber=()=> '公交2号',silverService={wait(){waitCount++;return true}},updateAutomaticMetro=()=>{waitCount++},updateAutomaticCoast=()=>{waitCount++};
 `+f.clear+'\n'+f.stop+'\n'+f.paused+'\n'+f.walkHead+'\n'+f.reviewedFrame+'\n'+f.holdFrame+'\n'+f.auto+'\n'+f.walkGuard+`
  // The actual original update() has now passed every pre-movement/owner
  // guard. Capture the permitted step, not a fabricated world movement.
  if(path.length)stepCount++
 }
 const transitGuide=journeyGuide({atPlatform:()=>arrival,canWalk:()=>canPlanAtFeet(),
  canDepart:()=>canPlanAtFeet(),currentPosition:()=>[x,y],startWalk:()=>{path=[[x+8,y],[x+16,y]];return path},walkActive:p=>p===path&&path.length>0,
  stopWalk:p=>{stopWalks++;if(path===p)path=[]},setMarker:setWaypoint,clearMarker:p=>{if(waypoint===p)waypoint=null},publish(){},suspended:walkingSheetOpen});
 const ui={viewport,point:()=>[x,y],find(){},tell,
 `+f.close+'\n'+f.hold+'\n'+f.place+`
 };
 const population=null,navigate=async id=>{navigateCalls.push(id);return true},actions=()=>[];let access;
 `+f.open+`
 access.refresh([x,y]);
 window.state=()=>({path:path.length,samePath:oldPath===path,nav,marker:waypoint?.name||null,sameMarker:waypoint===oldMarker,
  paused:footRoutePaused(),suspended:walkingSheetOpen(),modal:access.visible(),input:down.size+Math.abs(stick[1]),clearCount,stopWalks,stepCount,arrivalCount,waitCount,explicitCancel,navigateCalls:[...navigateCalls],autoState:autoTrip?.state??null,scopeDenied:reviewedScopeDenied,scene,clockSample:lastAutoNavAdvance});
 window.begin=(kind='direct')=>{
  if(kind==='guide'||kind==='arrival'||kind==='wait')transitGuide.start({name:'原站台'},'公交',{x:x+16,y},{onArrival:()=>arrivalCount++});
  else{path=[[x+8,y],[x+16,y]];nav='original-address';waypoint={name:'原街道路标',x:x+16,y}}
  if(kind==='wait')autoTrip={state:'verify-wait',scope:stableScope,leg:{from:'原站台',to:'原目的地',line:{route:'original-2'}}};
  oldPath=path;oldMarker=waypoint;down.add('ArrowUp');stick=[0,-1]
 };
 window.tick=()=>{if(reviewedScopeFrame(50))return;update(1/60);transitGuide.tick({manual:false});updateAutoTrip()};
 window.arrive=()=>{arrival=true};
 window.revoke=()=>{scope='b'.repeat(64);scopeState='confirmed';epoch++;tick()};
 window.changeScene=()=>{scene='floor';ui.place([x+24,y]);access.refresh(null,false)};
 `
 )(),source);
 return p
}
async function tap(p,selector){
 const r=await p.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,hit:!!hit&&e.contains(hit)}});
 assert(r.hit&&r.w&&r.h,selector+' not reachable '+JSON.stringify(r));await p.touchscreen.tap(r.x,r.y);await p.waitForTimeout(60)
}
const state=p=>p.evaluate(()=>window.state());
let pass=0,n=0;const fail=[];
async function check(name,run){n++;try{await run();pass++;console.log('PASS',name)}catch(e){console.log('FAIL',name,e.message);fail.push(name+': '+e.message)}}
for(const [w,h]of [[320,480],[390,844]])await check(w+'x'+h+' actual street directory open/close preserves named path and transient input release',async()=>{
 const p=await make(w,h);try{await p.evaluate(()=>begin('direct'));await tap(p,'#xlStreetSign');let s=await state(p);assert(s.modal&&s.samePath&&s.path===2&&s.nav==='original-address'&&s.sameMarker,'viewing sign erased original path '+JSON.stringify(s));assert(s.paused&&s.suspended&&s.input===0&&s.clockSample===null);
 await p.evaluate(()=>{tick();tick()});assert.equal((await state(p)).stepCount,0);await tap(p,'#xlCityGuide .xl-close');s=await state(p);assert(!s.modal&&!s.paused&&s.samePath&&s.sameMarker);await p.evaluate(()=>tick());assert.equal((await state(p)).stepCount,1)
 }finally{await p.close()}
});
await check('original journey guide keeps exact path and marker; arrival cannot start transport during read-only modal',async()=>{
 const p=await make();try{await p.evaluate(()=>begin('guide'));await tap(p,'#xlStreetSign');let s=await state(p);assert(s.samePath&&s.sameMarker&&s.path===2&&s.stopWalks===0&&s.suspended);await p.evaluate(()=>{arrive();tick();tick()});s=await state(p);assert.equal(s.arrivalCount,0);assert(s.samePath&&s.sameMarker);await tap(p,'#xlCityGuide .xl-close');await p.evaluate(()=>{tick();tick()});s=await state(p);assert.equal(s.arrivalCount,1);assert.equal(s.stopWalks,1)
 }finally{await p.close()}
});
await check('original legal verify-wait step cannot start an owner wait while viewing street directory, resumes once',async()=>{
 const p=await make();try{await p.evaluate(()=>begin('wait'));await tap(p,'#xlStreetSign');await p.evaluate(()=>{tick();tick()});let s=await state(p);assert.equal(s.waitCount,0);assert.equal(s.autoState,'verify-wait');assert(s.samePath&&s.sameMarker);await tap(p,'#xlCityGuide .xl-close');await p.evaluate(()=>{tick();tick()});s=await state(p);assert.equal(s.waitCount,1);assert.equal(s.autoState,'wait')
 }finally{await p.close()}
});
await check('explicit selection of original signed new door still calls original close and navigation only once',async()=>{
 const p=await make();try{await p.evaluate(()=>begin('guide'));await tap(p,'#xlStreetSign');assert((await state(p)).samePath);await tap(p,'#xlCityGuide [data-destination="xlu-yd-xl-xlc-main-0001-l1-s2"]');const s=await state(p);assert(!s.modal&&!s.samePath&&s.path===0&&s.marker===null&&s.stopWalks===1);assert.deepEqual(s.navigateCalls,['xlu-yd-xl-xlc-main-0001-l1-s2'])
 }finally{await p.close()}
});
await check('actual reviewed identity denial while menu is open never resurrects the preserved route',async()=>{
 const p=await make();try{await p.evaluate(()=>begin('guide'));await tap(p,'#xlStreetSign');assert((await state(p)).samePath);await p.evaluate(()=>revoke());let s=await state(p);assert(s.scopeDenied&&s.path===0&&!s.samePath);await p.keyboard.press('Escape');await p.waitForTimeout(60);await p.evaluate(()=>tick());s=await state(p);assert.equal(s.stepCount,0);assert.equal(s.waitCount,0);assert.equal(s.arrivalCount,0);assert(s.path===0&&s.scopeDenied)
 }finally{await p.close()}
});
await check('actual accepted scene placement clears old walk; street sign closes without restoring old state',async()=>{
 const p=await make();try{await p.evaluate(()=>begin('direct'));await tap(p,'#xlStreetSign');assert((await state(p)).samePath);await p.evaluate(()=>changeScene());const s=await state(p);assert(!s.modal&&s.path===0&&!s.samePath&&s.nav===''&&s.scene==='floor')
 }finally{await p.close()}
});
console.log('Chromium',b.version(),pass+'/'+n);await b.close();assert.equal(fail.length,0,fail.join('\n'));
