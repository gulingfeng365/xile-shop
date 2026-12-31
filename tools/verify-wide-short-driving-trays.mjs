/** Actual short-driver controls, native brake/steering and reversible existing toolbar relocation. No vehicle movement or live data. */
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.DRIVE_CSS?readFileSync(process.env.DRIVE_CSS,'utf8'):read('city2d.css'),rebuild=process.env.DRIVE_REBUILD?readFileSync(process.env.DRIVE_REBUILD,'utf8'):read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)}
function repoFunctions(){const h=read('city2d.js');return{ordinary:part(h,'function release(){','function clearInput(){')+part(h,'function joystick(e){','// Follow the resident'),dashboard:part(h,'function compactDrivingDashboard(','const drivingDashboard='),view:part(h,'function phoneWorldPresentation(','\nlet eyeTicket='),transmission:part(h,'let transmissionMode=transmissionPreference(', "addEventListener('blur',()=>{streetTransmission.reset()"),reverse:part(h,'function toggleReverse(){','function currentVehicleLights('),pedal:part(h,"if(world63OwnerPlay){\n const pedal=$('jump');","if(world63OwnerPlay)$('run').title"),vehicle:part(h,'function useOfficialMapVehicleAction(){',"$('vehicle').onclick=")+"$('vehicle').onclick=()=>world63OwnerPlay?useOfficialMapVehicleAction():setCar(!car);"}}

const exact=process.env.DRIVE_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.DRIVE_ACTUAL_FIXTURE,'utf8')):repoFunctions();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0,count=0;const failures=[];
async function check(name,fn){count++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(width,height,{immersive=true,native=false,expanded=false,style=css,driving=true}={}){
 const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>{const url=r.request().url();if(url==='https://isolated.test/map')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});if(url==='https://isolated.test/prior')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'});return r.abort()});
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,expanded,native,driving})=>{
  const execute=new Function('expanded','native','driving',hud+'\n'+exact.dashboard+'\n'+`
   const $=id=>document.getElementById(id),w=document.querySelector('.world'),worldViewport=w,canvas=$('game'),stickEl=$('stick'),frame=w.closest('.frame');
   let stickPointer=null,stick=[0,0],leverChoice='',saved=0;
   const mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>saved++;
   const world63OwnerPlay=true,car=driving,transmissionStorage={},transmissionPreference=()=> 'auto',writes=[];
   const saveTransmissionPreference=(_,v)=>writes.push(v),streetTransmission={reset(){}},tell=s=>$('status').textContent=s;let streetControlBrake=false,brakePointer=null,roadTrip=null,throttle=0,reverse=false,registeredPickupPending=false,registeredDriveGap=null,brakes=[],exits=[],gapReviews=[];
   const reviewRegisteredDriveGap=()=>gapReviews.push(true),resetRamp=()=>{},highwayManualReason=()=>'',applyStreetBrake=ms=>brakes.push(ms),jump=()=>{},setCar=on=>exits.push(on),readyOfficialVehicleDoor=()=>false,openDestinationFinder=()=>{},nextRegisteredRoad=null,beginRoad=()=>{};
   `+exact.ordinary+exact.transmission+exact.reverse+exact.pedal+exact.vehicle+`
   $('reverse').onclick=toggleReverse;
   window.currentMotion=()=>({brakePointer,brakes:[...brakes],reverse,exits:[...exits],gapReviews:[...gapReviews]});window.setSpeed=speed=>throttle=speed;window.setExitPending=v=>registeredPickupPending=v;window.setDriveGap=v=>registeredDriveGap=v;window.exitDebug=()=>({registeredPickupPending,car,taps:window.taps,handler:$('vehicle').onclick?.toString()});

   installCompactMapSpace({main:w.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:w,doc:document});
   const stickViewport=installStickViewportSync({world:w,stick:stickEl,frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),afterSync:releaseDisplacedStick});
   window.dash=compactDrivingDashboard({world:w,play:$('play'),dashboard:$('dashboard'),reverse:$('reverse'),doc:document,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')});
   if(!native)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
   `+exact.view+`
   $('game').toggleAttribute('data-car',driving);if(driving)$('game').dataset.car='true';
   $('dashboard').hidden=!driving;$('vehicle').textContent=driving?'下车':'车辆';$('jump').textContent=driving?'刹车':'跳跃';$('speedometer').textContent='D　0 km/h';$('vehiclePlate').hidden=true;$('status').textContent='车辆已连接';syncTransmissionMode();
   window.initialNodes=Object.fromEntries(['zoom','orbit','mapPresentationEnter','headlamp','rampAssist','parkAssist','operate','horn','routes','reverse','transmissionMode'].map(id=>[id,$(id)]));
   dash.driving(driving);if(driving&&expanded)$('dashboardExpand').click();
   window.ownNodes=()=>Object.fromEntries(Object.entries(initialNodes).map(([id,node])=>[id,{same:node===$(id),parent:node.parentElement?.id||node.parentElement?.className}]));
   window.leaveDrive=()=>{$('dashboard').hidden=true;$('game').removeAttribute('data-car');dash.driving(false)};

   window.setUi=(label,readout,plate,reason,highway=false)=>{$('speedometer').textContent=label;dash.speed(readout);$('vehiclePlate').hidden=!plate;$('vehiclePlate').textContent=plate||'';w.classList.toggle('onHighway',highway);setHighwayTransmissionReason(reason)};
   window.gearState=()=>({mode:transmissionMode,reason:roadTransmissionReason,writes:[...writes],disabled:transmissionButton.disabled,text:transmissionButton.textContent,aria:transmissionButton.getAttribute('aria-label'),pressed:transmissionButton.getAttribute('aria-pressed')});
   window.readStick=()=>({id:stickPointer,vector:[...stick],saved,layout:stickLayoutNow(),capture:stickPointer===null?false:stickEl.hasPointerCapture(stickPointer),canvas:w.getBoundingClientRect().height,play:$('play').getBoundingClientRect().height,
    speed:$('speedometer').textContent,plate:$('vehiclePlate').textContent,status:$('status').textContent,mode:frame.dataset.mapPresentation??null,fullscreen:document.fullscreenElement===frame});
  `);execute(expanded,native,driving);
  const $=id=>document.getElementById(id);document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;document.querySelector('.world').setAttribute('aria-busy','false');document.querySelector('.world').dataset.mapScene='street';$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('armoryOpen').hidden=true;
  window.taps={};for(const id of ['reverse','transmissionMode','dashboardExpand','headlamp','rampAssist','parkAssist','horn','jump','pocket','vehicle','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','task','bearing','viewToolsToggle','civic','publicWorks','grow'])$(id).addEventListener('click',e=>{taps[id]=(taps[id]||0)+1});
 },{hud,exact,expanded,native,driving});
 if(immersive){await p.locator('#viewToolsToggle').tap();await p.locator('#mapPresentationEnter').tap();await p.waitForFunction(expected=>document.querySelector('.frame').dataset.mapPresentation===expected,native?'native':'immersive',{timeout:4000})}
 await p.waitForTimeout(80);return p
}
async function state(p){return p.evaluate(()=>readStick())}
async function hold(p){const q=await state(p),c=await p.context().newCDPSession(p),x=Math.round(q.layout.x),y=Math.round(q.layout.y);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-26,id:1}]});await p.waitForTimeout(50);const before=await state(p);assert(before.capture&&before.vector[1]<-.2,'actual held driving ring unavailable');return{before,c}}
async function release(c){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach()}
async function geometry(p,ids){return p.evaluate(ids=>Object.fromEntries(ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return[id,{x:r.x,y:r.y,w:r.width,h:r.height,hit:!!h&&e.contains(h),hitId:h?.closest('[id]')?.id??null}]})),ids)}
const plate='喜 A · 12345';
const labels=[
 ['D　9 km/h','D · 9 km/h','',''],
 ['D　88 km/h · 车况 100%','D · 88 km/h',plate,''],
 ['D　102 km/h · 车况 100% · 红灯 · 人工','D · 102 km/h',plate,''],
 ['下穿 · D　105 km/h · 车况 100%','D · 105 km/h',plate,''],
 ['R　15 km/h · 车况 99% · 固定障碍','R · 15 km/h',plate,''],
 ['车辆进水 · 已熄火','车辆进水 · 已熄火',plate,''],
 ['D 8 km/h','D · 8 km/h',plate,'收费口',true],
 ['D 32 km/h','D · 32 km/h','','',true]
];
function steady(before,after,label){const delta=Math.hypot(after.layout.x-before.layout.x,after.layout.y-before.layout.y);assert.equal(after.id,before.id,label+' native pointer lost after '+delta.toFixed(2)+'px');assert(after.capture&&after.vector[1]<-.2,label+' lost actual held direction');assert(delta<2);assert.equal(after.canvas,before.canvas)}
const condition=(process.env.SHORT_ACTUAL_CONDITION?readFileSync(process.env.SHORT_ACTUAL_CONDITION,'utf8'):read('city2d-scene-condition.js').split('// The backpack reads')[0]).replace(/\bexport\s+/g,'');
const ids=['game','stick','thumb','run','jump','everyday','quick','viewToolsToggle','mapPresentationEnter','mapPresentationExit','zoomOut','zoomReset','zoomIn','facadeFade','turnLeft','north','turnRight','dashboard','speedometer','vehiclePlate','reverse','dashboardExpand','transmissionMode','status','vehicle','headlamp','rampAssist','parkAssist','horn','pocket','equipmentShortcut','wallet','tools','play','bearing','task','pin','world63Condition','breath','routes','operate'];
const geo=p=>geometry(p,ids);
async function active(p){
 await p.evaluate(condition=>{const $=id=>document.getElementById(id);
  new Function(condition+';return bindSceneCondition')()($('world63Condition'))({health:{value:28,max:100},shield:{value:10,max:140},protection:{value:90,max:400},injury:'requires-care'});
  $('breath').hidden=false;$('breath').querySelector('span').textContent='恢复 · 耐力 73.2%';$('bearing').hidden=false;$('bearingCopy').textContent='目标 · 前往行政办公中心';$('task').hidden=false;$('task').textContent='带货到办公楼';$('pin').textContent='棠湖街附近 · 西沙街公共服务大厦';$('wallet').textContent='联邦币360';
 },condition);await p.waitForTimeout(65)
}
const overlap=(a,b)=>a.w&&b.w&&Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5;
function reachable(g,id){const q=g[id];assert(q.hit&&q.w>=43.9&&q.h>=43.9,id+' not accessible '+JSON.stringify(q))}
async function tap(p,id){const g=await geometry(p,[id]);reachable(g,id);await p.touchscreen.tap(g[id].x+g[id].w/2,g[id].y+g[id].h/2);await p.waitForTimeout(70)}
async function shape(p,withHud=true){
 const g=await geo(p);for(const id of ['reverse','transmissionMode','dashboardExpand','vehicle','pocket','run','jump','everyday','quick','viewToolsToggle',...(withHud?['bearing','task']:[])])reachable(g,id);
 const ring=g.stick;assert(ring.w>=96&&ring.h>=96&&ring.hit,'small ring '+JSON.stringify(ring));for(const id of ['run','jump','everyday','quick','vehicle','pocket','equipmentShortcut','bearing','task','pin','world63Condition','breath','wallet','mapPresentationEnter'])assert(!overlap(ring,g[id]),id+' covers stick');
 for(const id of ['bearing','task','pin','world63Condition','breath','wallet','mapPresentationEnter'])for(const other of ['tools','run','jump','everyday','quick','bearing','task','pin','world63Condition','breath','wallet','viewToolsToggle'])if(id!==other)assert(!overlap(g[id],g[other]),id+' obscures '+other);
 if(withHud){
  const q=await p.evaluate(()=>{const e=document.getElementById('world63Condition'),b=document.getElementById('breath');return{text:e.textContent,all:[...e.querySelectorAll('label')].map(a=>[a.scrollWidth,a.clientWidth]),breath:b.textContent,scroll:[b.scrollWidth,b.clientWidth]}});
  for(const v of ['28/100','10/140','90/400','需要救助'])assert(q.text.includes(v),JSON.stringify(q));assert(q.all.every(a=>a[0]<=a[1]+1));assert.match(q.breath,/73.2%/);assert(q.scroll[0]<=q.scroll[1]+1)
 }
 const allEdges=await p.evaluate(()=>{const e=document.getElementById('stick'),r=e.getBoundingClientRect();return [[0,-36],[36,0],[0,36],[-36,0]].every(([x,y])=>e.contains(document.elementFromPoint(r.x+r.width/2+x,r.y+r.height/2+y)))});
 assert(allEdges,'ring edge covered');return g
}
function sameShape(a,b){for(const id of ['stick','game','vehicle','reverse','transmissionMode','run','jump','pocket','bearing','task','world63Condition','breath']){const r=g=>[g[id].x,g[id].y,g[id].w,g[id].h];assert(r(a).every((v,i)=>Math.abs(v-r(b)[i])<=1),id+' moved with camera/extra controls '+JSON.stringify([r(a),r(b)]))}}
async function pan(p,id,dir=-1){const q=(await geometry(p,[id]))[id],c=await p.context().newCDPSession(p),px=Math.round(q.x+(dir<0?q.w-5:5)),py=Math.round(q.y+q.h/2);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:px,y:py,id:1}]});for(let i=1;i<=5;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px+dir*Math.min(q.w-10,i*12),y:py,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(500);return p.locator('#'+id).evaluate(e=>e.scrollLeft)}
async function brake(p){
 const q=(await geometry(p,['jump'])).jump;reachable({jump:q},'jump');const c=await p.context().newCDPSession(p),x=Math.round(q.x+q.w/2),y=Math.round(q.y+q.h/2),start=await p.evaluate(()=>currentMotion());
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await p.waitForTimeout(90);
 let m=await p.evaluate(()=>currentMotion());assert(m.brakePointer!==null);assert.equal(m.brakes.length,start.brakes.length+1);assert.equal(m.brakes.at(-1),130);
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(60);assert.equal((await p.evaluate(()=>currentMotion())).brakePointer,null)
}
async function ownership(p,mode){
 const info=await p.evaluate(()=>ownNodes());assert(Object.values(info).every(v=>v.same));
 if(mode==='closed'){for(const id of ['headlamp','rampAssist','parkAssist','operate','horn'])assert.equal(info[id].parent,'dashboard');assert.equal(info.zoom.parent,'world')}
 if(mode==='controls'){for(const id of ['headlamp','rampAssist','parkAssist','operate','horn'])assert.equal(info[id].parent,'shortDrivingExtraTools');assert.equal(info.zoom.parent,'world');assert((await geo(p)).routes.w===0)}
 if(mode==='camera'){for(const id of ['zoom','orbit','mapPresentationEnter'])assert.equal(info[id].parent,'shortDrivingCameraTools');assert((await geo(p)).routes.w===0)}
}
for(const [w,h] of [[430,580],[430,620],[430,640],[412,621],[390,640],[360,640]])await check(w+'x'+h+' short driver original held input, manual/auto, real brake, all original trays and scope',async()=>{
 const p=await setup(w,h,{immersive:false});try{
  await active(p);await p.evaluate(()=>setUi('D 88 km/h · 车况100% · 红灯 · 人工','D · 88 km/h','喜 A · 12345',''));
  await ownership(p,'closed');const closed=await shape(p);assert(closed.routes.w>0);
  await tap(p,'dashboardExpand');await ownership(p,'controls');const expanded=await shape(p);sameShape(closed,expanded);
  for(const id of ['headlamp','rampAssist','parkAssist','horn']){await tap(p,id);assert.equal(await p.evaluate(id=>taps[id],id),1)}
  // Original optional item remains hidden unless its existing owner shows it.
  assert.equal((await geo(p)).operate.w,0);
  await tap(p,'viewToolsToggle');await ownership(p,'camera');const cam=await shape(p);sameShape(expanded,cam);
  reachable(cam,'mapPresentationEnter');await tap(p,'zoomOut');assert.equal(await p.evaluate(()=>taps.zoomOut),1);await tap(p,'zoomReset');assert.equal(await p.evaluate(()=>taps.zoomReset),1);await tap(p,'facadeFade');assert.equal(await p.evaluate(()=>taps.facadeFade),1);await tap(p,'turnLeft');assert.equal(await p.evaluate(()=>taps.turnLeft),1);
  let zi=(await geo(p)).zoomIn;if(!zi.hit){assert(await pan(p,'zoom')>0);zi=(await geo(p)).zoomIn}reachable({zoomIn:zi},'zoomIn');await tap(p,'zoomIn');assert.equal(await p.evaluate(()=>taps.zoomIn),1);
  let t=(await geo(p)).turnRight;if(!t.hit){assert(await pan(p,'orbit')>0);t=(await geo(p)).turnRight}reachable({turnRight:t},'turnRight');await tap(p,'turnRight');assert.equal(await p.evaluate(()=>taps.turnRight),1);let n=(await geo(p)).north;if(!n.hit){await pan(p,'orbit',1);n=(await geo(p)).north}reachable({north:n},'north');await tap(p,'north');assert.equal(await p.evaluate(()=>taps.north),1);
  // Actual tap outside the camera group closes the menu on pointerdown
  // without moving the intended brake (or changing its original handler).
  await brake(p);await ownership(p,'controls');sameShape(expanded,await shape(p));
  await tap(p,'viewToolsToggle');await tap(p,'transmissionMode');let g=await p.evaluate(()=>gearState());assert.equal(g.mode,'manual');assert.deepEqual(g.writes,['manual']);await ownership(p,'controls');
  await tap(p,'transmissionMode');g=await p.evaluate(()=>gearState());assert.equal(g.mode,'auto');assert.deepEqual(g.writes,['manual','auto']);
  await p.evaluate(()=>setSpeed(3));await tap(p,'reverse');assert.equal((await p.evaluate(()=>currentMotion())).reverse,false);
  await p.evaluate(()=>setSpeed(0));await tap(p,'reverse');assert.equal((await p.evaluate(()=>currentMotion())).reverse,true);await tap(p,'reverse');assert.equal((await p.evaluate(()=>currentMotion())).reverse,false);
  await tap(p,'viewToolsToggle');const held=await hold(p);await ownership(p,'controls');steady(held.before,await state(p),'camera outside native held input');
  for(const cmd of labels.filter(c=>!c[4])){await p.evaluate(args=>setUi(...args),cmd);await p.waitForTimeout(50);steady(held.before,await state(p),cmd[0])}
  await release(held.c);await p.waitForTimeout(70);assert.equal((await state(p)).id,null);
  await tap(p,'dashboardExpand');await ownership(p,'closed');sameShape(closed,await shape(p));assert((await geo(p)).routes.w>0);await tap(p,'civic');assert.equal(await p.evaluate(()=>taps.civic),1);
  await tap(p,'viewToolsToggle');await p.evaluate(()=>setExitPending(true));await tap(p,'vehicle');assert.deepEqual((await p.evaluate(()=>currentMotion())).exits,[]);
  await p.evaluate(()=>{setExitPending(false);setDriveGap({review:true})});if(exact.vehicle.includes('registeredDriveGap')){await tap(p,'vehicle');assert.equal((await p.evaluate(()=>currentMotion())).gapReviews.length,1);assert.deepEqual((await p.evaluate(()=>currentMotion())).exits,[])}await p.evaluate(()=>setDriveGap(null));await p.waitForTimeout(400);await tap(p,'vehicle');assert.deepEqual((await p.evaluate(()=>currentMotion())).exits,[false],JSON.stringify(await p.evaluate(()=>exitDebug())));
 }finally{await p.close()}
});

await check('430 short core gauge, plate and complete status remain natively scrollable',async()=>{
 const p=await setup(430,580,{immersive:false});try{
 const speed='车辆已连接 · D 105 km/h · 车况100% · 红灯 · 人工 · 已关闭巡航等待道路恢复',plate='喜 A 123456789 · 正式车牌长标签 · 辅助牌照',status='已切换自动挡；停车后按行驶方向自动换向，空格只刹车。原已确认的普通车辆继续使用正式的停车及原道路条件，保留其他状态。';
 await p.evaluate(([speed,plate,status])=>{setUi(speed,'D · 105 km/h',plate,'');document.getElementById('status').textContent=status},[speed,plate,status]);
 for(const [id,axis,expect] of [['speedometer','y',speed],['vehiclePlate','x',plate],['status','y',status]]){
 const r=(await geometry(p,[id]))[id],c=await p.context().newCDPSession(p),x=Math.round(r.x+(axis==='x'?r.w-6:r.w/2)),y=Math.round(r.y+(axis==='y'?r.h-5:r.h/2));
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});for(let i=1;i<=5;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-(axis==='x'?i*12:0),y:y-(axis==='y'?i*10:0),id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(300);
 const z=await p.locator('#'+id).evaluate((e,axis)=>({text:e.textContent,offset:axis==='x'?e.scrollLeft:e.scrollTop,full:axis==='x'?e.scrollWidth:e.scrollHeight,visible:axis==='x'?e.clientWidth:e.clientHeight}),axis);assert.equal(z.text,expect);assert(z.full<=z.visible+1||z.offset>0,id+' readout not touch scrollable '+JSON.stringify(z));
 }
 }finally{await p.close()}
});
for(const native of [false,true])await check('430 actual short entry/exit '+(native?'native fullscreen':'immersive Back')+' restores original nodes and gear',async()=>{
 const p=await setup(430,580,{immersive:false,native});try{
  await active(p);await tap(p,'dashboardExpand');const before=await shape(p);
  await tap(p,'transmissionMode');assert.equal((await p.evaluate(()=>gearState())).mode,'manual');
  await tap(p,'viewToolsToggle');await tap(p,'mapPresentationEnter');await p.waitForFunction(v=>readStick().mode===v,native?'native':'immersive');await p.waitForTimeout(100);
  const owner=await p.evaluate(()=>ownNodes());assert.equal(owner.zoom.parent,'world');assert.equal(owner.headlamp.parent,'dashboard');assert.equal((await p.evaluate(()=>gearState())).mode,'manual');
  if(native)await tap(p,'mapPresentationExit');else await p.goBack();await p.waitForFunction(()=>readStick().mode===null);await p.waitForTimeout(100);
  await ownership(p,'controls');sameShape(before,await shape(p));assert.equal((await p.evaluate(()=>gearState())).mode,'manual');
  assert.equal(await p.evaluate(()=>location.pathname),'/map');
 }finally{await p.close()}
});
await check('short viewport actual resize and leaving drive undo original nodes; real geometry guard still releases',async()=>{
 const p=await setup(430,580,{immersive:false});try{
  await tap(p,'dashboardExpand');await tap(p,'viewToolsToggle');await ownership(p,'camera');const held=await hold(p);await p.setViewportSize({width:390,height:844});await p.waitForTimeout(150);assert.equal((await state(p)).id,null);await release(held.c);
  const before=await p.evaluate(()=>ownNodes());assert.equal(before.zoom.parent,'world');assert.equal(before.headlamp.parent,'dashboard');await p.setViewportSize({width:430,height:580});await p.waitForTimeout(120);await ownership(p,'controls');await p.evaluate(()=>leaveDrive());await p.waitForTimeout(120);await ownership(p,'closed');assert((await geo(p)).routes.w>0)
 }finally{await p.close()}
});
if(process.env.DRIVE_COMPARE_BASELINE&&process.env.DRIVE_COMPARE_FIXTURE){
 const prior=readFileSync(process.env.DRIVE_COMPARE_BASELINE,'utf8'),priorExact=JSON.parse(readFileSync(process.env.DRIVE_COMPARE_FIXTURE,'utf8'));const newExact=structuredClone(exact);
 for(const [name,w,h,opt] of [['ordinary portrait',430,844,{immersive:false}],['immersive short portrait',430,580,{immersive:true}],['ordinary walk',430,580,{immersive:false,driving:false}],['landscape',640,360,{immersive:true}]])await check(name+' unchanged excluded geometry and ownership',async()=>{
  Object.assign(exact,priorExact);const a=await setup(w,h,{...opt,style:prior});Object.assign(exact,newExact);const c=await setup(w,h,opt);try{assert.deepEqual(await geo(a),await geo(c));assert.deepEqual(await a.evaluate(()=>ownNodes()),await c.evaluate(()=>ownNodes()))}finally{await a.close();await c.close()}
 });
}
// Exact old physical brake-touch positions across both dashboard states.
for(const [width,height,expanded]of [[430,580,false],[430,580,true],[430,620,true],[430,640,true],[412,621,true],[390,640,true],[360,640,true]])await check(width+'x'+height+' expanded='+expanded+' actual original physical brake position',async()=>{
 const p=await setup(width,height,{immersive:false,expanded});try{
  await active(p);await p.evaluate(()=>setUi('D 88 km/h · 车况100% · 红灯 · 人工','D · 88 km/h','喜 A · 12345',''));
  await tap(p,'viewToolsToggle');
  const q=(await geometry(p,['jump'])).jump,c=await p.context().newCDPSession(p),x=Math.round(q.x+q.w/2),y=Math.round(q.y+q.h/2);
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await p.waitForTimeout(80);const motion=await p.evaluate(()=>currentMotion());await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(100);
  console.log('actual brake input',JSON.stringify({width,height,expanded,hit:q.hitId,brakes:motion.brakes,pointer:motion.brakePointer,presentation:(await state(p)).mode}));
  assert.equal(motion.brakes.length,1);assert.equal(motion.brakes[0],130);assert.notEqual(motion.brakePointer,null);assert.equal((await state(p)).mode,null);assert.equal((await p.evaluate(()=>currentMotion())).brakePointer,null);
 }finally{await p.close()}
});
// Original paid-road / highway manual gates are not part of this ordinary
// short-screen fix. The same authorized reason must still disable only the
// transmission control and keep its existing user's automatic preference.
if(process.env.DRIVE_COMPARE_BASELINE&&process.env.DRIVE_COMPARE_FIXTURE)await check('430 actual highway/toll entry, booth and exit remain original',async()=>{
 const prior=readFileSync(process.env.DRIVE_COMPARE_BASELINE,'utf8'),priorExact=JSON.parse(readFileSync(process.env.DRIVE_COMPARE_FIXTURE,'utf8')),newExact=structuredClone(exact);
 Object.assign(exact,priorExact);const a=await setup(430,580,{immersive:false,style:prior});Object.assign(exact,newExact);const c=await setup(430,580,{immersive:false});
 try{
  for(const reason of ['入口','收费口','驶离','']){
   for(const p of [a,c]){await p.evaluate(reason=>setUi('D 8 km/h','D · 8 km/h','喜 A · 12345',reason,true),reason);await p.waitForTimeout(55)}
   const q=await a.evaluate(()=>gearState()),r=await c.evaluate(()=>gearState());assert.deepEqual(q,r);assert.equal(q.mode,'auto');assert.equal(q.disabled,!!reason);assert.deepEqual(q.writes,[]);
   assert.deepEqual(await geo(a),await geo(c));assert.deepEqual(await a.evaluate(()=>ownNodes()),await c.evaluate(()=>ownNodes()));
  }
 }finally{await a.close();await c.close()}
});

console.log('Chromium',b.version(),passed+'/'+count);await b.close();assert.equal(failures.length,0,failures.join('\n'));
