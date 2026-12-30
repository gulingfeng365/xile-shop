/** Actual public dashboard + original gear UI, portrait native and immersive layout. No vehicle movement or live data. */
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.DRIVE_CSS?readFileSync(process.env.DRIVE_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)}
function repoFunctions(){const h=read('city2d.js');return{ordinary:part(h,'function release(){','function clearInput(){')+part(h,'function joystick(e){','// Follow the resident'),dashboard:part(h,'function compactDrivingDashboard(','const drivingDashboard='),presentation:part(h,'function phoneWorldPresentation(','\nlet closeViewTools'),transmission:part(h,'let transmissionMode=transmissionPreference(', "addEventListener('blur',()=>{streetTransmission.reset()")}}
const exact=process.env.DRIVE_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.DRIVE_ACTUAL_FIXTURE,'utf8')):repoFunctions();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0,count=0;const failures=[];
async function check(name,fn){count++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(width,height,{immersive=true,native=false,expanded=false,style=css,driving=true}={}){
 const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>{const url=r.request().url();if(url==='https://isolated.test/map')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});if(url==='https://isolated.test/prior')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'});return r.abort()});
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,expanded,native,driving})=>{
  const execute=new Function('expanded','native','driving',hud+'\n'+exact.dashboard+'\n'+exact.presentation+'\n'+`
   const $=id=>document.getElementById(id),w=document.querySelector('.world'),stickEl=$('stick'),frame=w.closest('.frame');
   let stickPointer=null,stick=[0,0],leverChoice='',saved=0;
   const mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>saved++;
   const world63OwnerPlay=true,car=driving,transmissionStorage={},transmissionPreference=()=> 'auto',writes=[];
   const saveTransmissionPreference=(_,v)=>writes.push(v),streetTransmission={reset(){}},tell=s=>$('status').textContent=s;let streetControlBrake=false;
   `+exact.ordinary+exact.transmission+`
   installCompactMapSpace({main:w.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:w,doc:document});
   const stickViewport=installStickViewportSync({world:w,stick:stickEl,frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),afterSync:releaseDisplacedStick});
   window.dash=compactDrivingDashboard({world:w,play:$('play'),dashboard:$('dashboard'),reverse:$('reverse'),doc:document,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')});
   const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';view.onclick=()=>w.toggleAttribute('data-view-tools-open');$('zoom').before(view);
   const enter=document.createElement('button'),leave=document.createElement('button');enter.id='mapPresentationEnter';enter.textContent='全屏游戏';leave.id='mapPresentationExit';leave.hidden=true;w.append(enter);frame.append(leave);
   if(!native)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
   phoneWorldPresentation({frame,enter,leave,returnFocus:view,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),doc:document,notice:()=>{}});
   enter.addEventListener('click',()=>w.removeAttribute('data-view-tools-open'));
   $('dashboard').hidden=!driving;$('vehicle').textContent=driving?'下车':'车辆';$('jump').textContent=driving?'刹车':'跳跃';$('speedometer').textContent='D　0 km/h';$('vehiclePlate').hidden=true;$('status').textContent='车辆已连接';syncTransmissionMode();
   dash.driving(driving);if(driving&&expanded)$('dashboardExpand').click();
   window.setUi=(label,readout,plate,reason,highway=false)=>{$('speedometer').textContent=label;dash.speed(readout);$('vehiclePlate').hidden=!plate;$('vehiclePlate').textContent=plate||'';w.classList.toggle('onHighway',highway);setHighwayTransmissionReason(reason)};
   window.gearState=()=>({mode:transmissionMode,reason:roadTransmissionReason,writes:[...writes],disabled:transmissionButton.disabled,text:transmissionButton.textContent,aria:transmissionButton.getAttribute('aria-label'),pressed:transmissionButton.getAttribute('aria-pressed')});
   window.readStick=()=>({id:stickPointer,vector:[...stick],saved,layout:stickLayoutNow(),capture:stickPointer===null?false:stickEl.hasPointerCapture(stickPointer),canvas:w.getBoundingClientRect().height,play:$('play').getBoundingClientRect().height,
    speed:$('speedometer').textContent,plate:$('vehiclePlate').textContent,status:$('status').textContent,mode:frame.dataset.mapPresentation??null,fullscreen:document.fullscreenElement===frame});
  `);execute(expanded,native,driving);
  const $=id=>document.getElementById(id);document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;document.querySelector('.world').setAttribute('aria-busy','false');document.querySelector('.world').dataset.mapScene='street';$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('armoryOpen').hidden=true;
  window.taps={};for(const id of ['reverse','transmissionMode','dashboardExpand','headlamp','rampAssist','parkAssist','horn','jump','pocket'])$(id).addEventListener('click',e=>{taps[id]=(taps[id]||0)+1});
 },{hud,exact,expanded,native,driving});
 if(immersive){await p.evaluate(()=>document.querySelector('.world').setAttribute('data-view-tools-open',''));await p.locator('#mapPresentationEnter').tap();await p.waitForFunction(expected=>document.querySelector('.frame').dataset.mapPresentation===expected,native?'native':'immersive',{timeout:4000})}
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
async function dynamic(width,height,{immersive=true,native=false,expanded=false}={}){
 const p=await setup(width,height,{immersive,native,expanded});try{
   const {c,before}=await hold(p);
   for(const cmd of labels){await p.evaluate(args=>setUi(...args),cmd);await p.waitForTimeout(65);const after=await state(p);steady(before,after,cmd[0]);assert.equal(after.speed,cmd[0]);assert.equal(after.plate,cmd[2]);
    const ids=['reverse','transmissionMode','dashboardExpand',...(expanded?['headlamp','rampAssist','parkAssist','horn']:[])],g=await geometry(p,ids);
    for(const id of ids)assert(g[id].hit&&g[id].w>=44-.1&&g[id].h>=44-.1,id+' inaccessible '+JSON.stringify(g[id]));
   }
   // Exact original UI messages in both automatic/manual modes are used
   // here, including when a separate UI update occurs during a held ring.
   for(const msg of ['已切换自动挡；停车后按行驶方向自动换向，空格只刹车。','已切换手动挡；使用 R 或挡位按钮换向。','车辆已连接']){
    await p.evaluate(msg=>document.getElementById('status').textContent=msg,msg);await p.waitForTimeout(65);const after=await state(p);steady(before,after,msg);assert.equal(after.status,msg)
   }
   assert.equal((await p.evaluate(()=>gearState())).mode,'auto');assert.deepEqual((await p.evaluate(()=>gearState())).writes,[]);
   await release(c);await p.waitForTimeout(40);assert.equal((await state(p)).id,null);
 }finally{await p.close()}
}
async function nativeTap(p,id,expected=1){const q=(await geometry(p,[id]))[id];assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' not reachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);assert.equal(await p.evaluate(id=>taps[id]||0,id),expected)}
async function gearControls(width,height,native=false){
 const p=await setup(width,height,{native});try{
   await nativeTap(p,'transmissionMode');let q=await p.evaluate(()=>gearState());assert.equal(q.mode,'manual');assert.deepEqual(q.writes,['manual']);assert.match(q.aria,/点击切换自动挡/);
   await nativeTap(p,'transmissionMode',2);q=await p.evaluate(()=>gearState());assert.equal(q.mode,'auto');assert.deepEqual(q.writes,['manual','auto']);
   for(const reason of ['入口','收费口','驶离']){await p.evaluate(reason=>setUi('D 8 km/h','D · 8 km/h','喜 A · 12345',reason,true),reason);await p.waitForTimeout(50);
    q=await p.evaluate(()=>gearState());assert(q.disabled);assert.equal(q.text,reason+'手动');assert.match(q.aria,/恢复自动挡/);
    const t=(await geometry(p,['transmissionMode'])).transmissionMode;assert(t.hit&&t.w>=44-.1&&t.h>=44-.1);
    await p.touchscreen.tap(t.x+t.w/2,t.y+t.h/2);q=await p.evaluate(()=>gearState());assert.equal(q.mode,'auto');assert.deepEqual(q.writes,['manual','auto'])
   }
   await p.evaluate(()=>setUi('D 32 km/h','D · 32 km/h','','',true));assert.equal((await p.evaluate(()=>gearState())).disabled,false);
   await nativeTap(p,'reverse');await nativeTap(p,'jump');await nativeTap(p,'dashboardExpand');
   for(const id of ['headlamp','rampAssist','parkAssist','horn'])await nativeTap(p,id)
 }finally{await p.close()}
}
for(const [width,height] of [[320,568],[360,780],[390,844],[412,915]]){
 for(const expanded of [false,true])await check(width+' immersive '+(expanded?'expanded':'collapsed')+' actual held dynamic gauges/status/plates',()=>dynamic(width,height,{expanded}));
 await check(width+' immersive exact native automatic/manual, reverse/brake and restricted original owner controls',()=>gearControls(width,height));
 await check(width+' immersed full gauge/status text readable and genuine viewport displacement still releases',async()=>{
  const p=await setup(width,height);try{
   await p.evaluate(()=>{setUi('D　102 km/h · 车况 100% · 红灯 · 人工','D · 102 km/h','喜 A · 12345','');document.getElementById('status').textContent='已切换自动挡；停车后按行驶方向自动换向，空格只刹车。'});
   for(const id of ['speedometer','status']){const q=(await geometry(p,[id]))[id],c=await p.context().newCDPSession(p),x=Math.round(q.x+q.w/2),y=Math.round(q.y+q.h-4);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});for(let i=1;i<=4;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*7,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(70);const r=await p.evaluate(id=>{const e=document.getElementById(id);return{scroll:e.scrollTop,visible:e.clientHeight,full:e.scrollHeight,text:e.textContent}},id);assert(r.scroll>0||r.full<=r.visible,id+' full text not readable');assert(r.text.length>10)}
   const grip=await hold(p);await p.setViewportSize({width,height:height+90});await p.waitForTimeout(150);assert.equal((await state(p)).id,null,'real viewport change should release stale held ring');await release(grip.c)
  }finally{await p.close()}
 });
}
for(const [width,height] of [[568,320],[640,360],[844,390]])for(const expanded of [false,true])await check(width+' landscape original stable '+(expanded?'expanded':'collapsed'),()=>dynamic(width,height,{expanded}));
for(const expanded of [false,true])await check('360 normal portrait original stable '+(expanded?'expanded':'collapsed'),()=>dynamic(360,780,{immersive:false,expanded}));
for(const expanded of [false,true])await check('390 actual native browser fullscreen stable '+(expanded?'expanded':'collapsed'),()=>dynamic(390,844,{native:true,expanded}));
await check('390 actual native browser fullscreen original gear restriction controls',()=>gearControls(390,844,true));
if(process.env.DRIVE_COMPARE_BASELINE){const prior=readFileSync(process.env.DRIVE_COMPARE_BASELINE,'utf8');for(const [name,w,h,options] of [['ordinary portrait',360,780,{immersive:false}],['immersive landscape',844,390,{}],['immersive ordinary walk',390,844,{driving:false}]])await check(name+' unchanged original geometry',async()=>{
 const a=await setup(w,h,{...options,style:prior}),c=await setup(w,h,options);try{
  assert.deepEqual(await geometry(a,['game','stick','play','dashboard','speedometer','transmissionMode','status','action']),await geometry(c,['game','stick','play','dashboard','speedometer','transmissionMode','status','action']))
 }finally{await a.close();await c.close()}
})}
console.log('Chromium',b.version(),passed+'/'+count);await b.close();assert.equal(failures.length,0,failures.join('\n'));
