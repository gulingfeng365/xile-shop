/** Actual phone presentation/route ownership and native hit/held input, isolated public assets. */
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.IMMERSIVE_CSS?readFileSync(process.env.IMMERSIVE_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)}
function repoFunctions(){
 const host=read('city2d.js'),guide=read('city2d-journey-guide.js');
 const pub=part(host,'publish:update=>{\n  blockedFootApproach','\n}):null;');
 assert(host.includes('if(autoTrip&&manual&&!silverRide)cancelAutoTrip()')&&host.includes('transitGuide?.tick({manual})'));
 return{ordinary:part(host,'function release(){','function clearInput(){')+part(host,'function joystick(e){','// Follow the resident'),
  guide:part(guide,'export function journeyGuide(','// Long travel')+part(guide,'export const streetMovementInput=','// Manual input'),
  publish:pub.slice('publish:'.length),journey:part(host,"const journeyHud=document.createElement","// Route only"),
  cancel:part(host,'function cancelAutoTrip(){','function startAutoWalk('),presentation:part(host,'function phoneWorldPresentation(','\nlet closeViewTools')}
}
const exact=process.env.IMMERSIVE_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.IMMERSIVE_ACTUAL_FIXTURE,'utf8')):repoFunctions();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0,count=0;const failures=[];
async function check(name,fn){count++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(width,height,{touch=true,immersive=true,native=false,style=css,passenger=false,driving=false}={}){
 const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:2});await p.route('**/*',r=>{const url=r.request().url();if(url==='https://isolated.test/map')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});if(url==='https://isolated.test/prior')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'});return r.abort()});await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,exact,immersive,native,passenger,driving})=>{
  const execute=new Function('native','passenger','driving',hud+'\n'+exact.guide.replace(/\bexport\s+/g,'')+'\n'+`
   const $=id=>document.getElementById(id),w=document.querySelector('.world'),stickEl=$('stick'),frame=w.closest('.frame'),canvas=$('game'),down=new Set();
   const mapEntryPainted=true,leverInput=()=>false,world63OwnerPlay=true,button=(text,fn)=>{const e=document.createElement('button');e.textContent=text;e.onclick=fn;return e};
   let resetCount=0;const footEscapeQueue={reset(){resetCount++}};
   let stickPointer=null,stick=[0,0],leverChoice='',saved=0,blockedFootApproach=false,personalWalkActive=false,marker=null,state=null,autoTrip=null,walkAllowed=true,stopCount=0,arrivalCount=0;
   const rememberStreetView=()=>saved++,tell=s=>$('status').textContent=s,stop=()=>stopCount++;
   let silverRide=null,coastRide=null,busWait=null,autoNavTimer=null,lastAutoNavAdvance=null;
   const busHud=document.createElement('aside');busHud.id='silverBusHud';busHud.hidden=true;frame.append(busHud);
   ` +exact.ordinary+exact.journey+exact.cancel+exact.presentation+`
   const realPublish=`+exact.publish+`;
   const transitGuide=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>[0,0],
     startWalk:()=>walkAllowed?{}:null,walkActive:()=>true,stopWalk:()=>stopCount++,setMarker:m=>marker=m,clearMarker:m=>{if(marker===m)marker=null},
     publish:update=>{state=update?.state??null;realPublish(update)},retryWhen:()=>true,blockedRetryDelay:500});
   installCompactMapSpace({main:w.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:w,doc:document});
   const stickViewport=installStickViewportSync({world:w,stick:stickEl,frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),afterSync:releaseDisplacedStick});
   const g=$('guide');g.dataset.mapWalkStop='';g.hidden=true;$('action').after(g);
   window.start=(waiting,auto)=>{transitGuide.cancel();walkAllowed=!waiting;autoTrip=auto?{state:'approach'}:null;
    if(auto)canvas.dataset.autoTrip='approach';
    transitGuide.start({name:'棠湖街图书馆附近交通换乘中心历史街区入口'},'步行',{x:200,y:200},{retryObstructions:true,onArrival:()=>arrivalCount++})};
   window.tick=()=>{const manual=streetMovementInput(stick,down).some(Boolean);if(autoTrip&&manual&&!silverRide)cancelAutoTrip();transitGuide.tick({manual})};
   window.clearBlock=()=>{walkAllowed=true};
   window.readStick=()=>({id:stickPointer,vector:[...stick],saved,layout:stickLayoutNow(),capture:stickPointer===null?false:stickEl.hasPointerCapture(stickPointer),state,marker:!!marker,autoTrip:!!autoTrip,retryVisible:!retryJourney.hidden,canvas:w.getBoundingClientRect().height,play:$('play').getBoundingClientRect().height,stopCount,arrivalCount,resetCount,status:$('status').textContent});
   const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';view.onclick=()=>w.toggleAttribute('data-view-tools-open');$('zoom').before(view);
   const enter=document.createElement('button'),leave=document.createElement('button');enter.id='mapPresentationEnter';enter.textContent='全屏游戏';leave.id='mapPresentationExit';leave.hidden=true;w.append(enter);frame.append(leave);
   if(!native)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
   phoneWorldPresentation({frame,enter,leave,returnFocus:view,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),doc:document,notice:()=>{}});
   enter.addEventListener('click',()=>w.removeAttribute('data-view-tools-open'));
   let direct=false;window.startDirect=()=>{direct=true;g.hidden=false;g.disabled=false;g.textContent='停止步行';$('action').disabled=true};
   g.onclick=()=>{if(direct){direct=false;g.hidden=true;stop();}};
   window.directState=()=>({direct,mode:frame.dataset.mapPresentation??null,fullscreen:document.fullscreenElement===frame,path:location.pathname,stopCount,history:history.state});
   if(passenger)canvas.dataset.passenger='公交';
   if(driving){$('dashboard').hidden=false;$('play').prepend($('dashboard'));$('dashboard').setAttribute('data-compact-dashboard','')}
   `);execute(native,passenger,driving);
  const $=id=>document.getElementById(id);document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;document.querySelector('.world').setAttribute('aria-busy','false');document.querySelector('.world').dataset.mapScene='street';$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('armoryOpen').hidden=true;$('action').textContent='靠近入口互动';$('action').disabled=true;
  window.taps={};for(const id of ['guide','mapPresentationExit','action','retryJourney'])$(id).addEventListener('click',e=>{e.preventDefault();taps[id]=(taps[id]||0)+1});
 },{hud,exact,immersive,native,passenger,driving});
 if(immersive){
  await p.evaluate(()=>document.querySelector('.world').setAttribute('data-view-tools-open',''));
  await p.locator('#mapPresentationEnter').tap();
  await p.waitForFunction(expected=>document.querySelector('.frame').dataset.mapPresentation===expected,native?'native':'immersive',{timeout:4000});
 }
 await p.waitForTimeout(70);return p;
}
async function state(p){return p.evaluate(()=>readStick())}
async function hold(p){const q=await state(p),c=await p.context().newCDPSession(p),x=Math.round(q.layout.x),y=Math.round(q.layout.y);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-26,id:1}]});await p.waitForTimeout(45);const before=await state(p);assert(before.capture&&before.vector[1]<-.2,'genuine native held pointer absent');return{before,c}}
async function release(c){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach()}
async function geometry(p,ids){return p.evaluate(ids=>Object.fromEntries(ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return[id,{x:r.x,y:r.y,w:r.width,h:r.height,hit:!!h&&e.contains(h),hitId:h?.closest('[id]')?.id??null,position:getComputedStyle(e).position}]})),ids)}
async function tap(p,id){const q=(await geometry(p,[id]))[id];assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);assert.equal(await p.evaluate(id=>taps[id]||0,id),1,id+' native target not reached')}
async function routeTest(width,height,waiting,auto,native=false){
 const p=await setup(width,height,{native});try{
  await p.evaluate(([waiting,auto])=>start(waiting,auto),[waiting,auto]);await p.waitForTimeout(60);const {before,c}=await hold(p);
  assert.equal(before.state,waiting?'waiting':'walking');assert(before.marker);
  await p.evaluate(()=>tick());await p.waitForTimeout(100);const after=await state(p);
  assert.equal(after.state,auto?null:'directions');assert.equal(after.marker,!auto);assert.equal(after.autoTrip,false);assert.equal(after.arrivalCount,0);assert.equal(after.retryVisible,false);
  assert.equal(after.id,before.id,'held finger lost, displacement='+Math.hypot(after.layout.x-before.layout.x,after.layout.y-before.layout.y));
  assert(after.capture&&after.vector[1]<-.2);assert(Math.hypot(after.layout.x-before.layout.x,after.layout.y-before.layout.y)<2);
  assert.equal(after.canvas,before.canvas);
  if(height>width)assert.equal(after.play,before.play);
  if(auto)assert.match(after.status,/已取消自动出行/);else assert.match(after.status,/保留目的地方向/);
  await release(c);await p.waitForTimeout(40);assert.equal((await state(p)).id,null)
 }finally{await p.close()}
}
async function directTest(width,height,native=false){
 const p=await setup(width,height,{native});try{
  await p.evaluate(()=>startDirect());await p.waitForTimeout(60);
  const q=await geometry(p,['guide','play','mapPresentationExit']);assert.equal(q.guide.position,'static');
  assert(q.guide.y>=q.play.y-.1&&q.guide.y+q.guide.h<=q.play.y+q.play.h+.1,'stop not in original action row/sidebar');
  assert(q.guide.hit&&q.mapPresentationExit.hit);
  await tap(p,'guide');const stopped=await p.evaluate(()=>directState());assert.equal(stopped.direct,false);assert.equal(stopped.stopCount,1);assert.equal(stopped.mode,native?'native':'immersive');assert.equal(stopped.fullscreen,native);
  await p.evaluate(()=>startDirect());await p.waitForTimeout(60);await tap(p,'mapPresentationExit');
  await p.waitForFunction(()=>!document.querySelector('.frame').hasAttribute('data-map-presentation'),null,{timeout:2500});
  const exited=await p.evaluate(()=>directState());assert.equal(exited.mode,null);assert.equal(exited.direct,true);assert.equal(exited.stopCount,1);assert.equal(exited.path,'/map');assert.equal(exited.fullscreen,false);
  assert.deepEqual(await p.evaluate(()=>taps),{guide:1,mapPresentationExit:1})
 }finally{await p.close()}
}
for(const [width,height] of [[320,568],[360,780],[390,844]]){
 for(const [waiting,auto] of [[false,false],[true,false],[false,true],[true,true]])await check(width+' immersed '+(waiting?'waiting':'walking')+' '+(auto?'cancelled trip':'retained direction'),()=>routeTest(width,height,waiting,auto));
 await check(width+' immersed explicit stop and exit each own actual native click',()=>directTest(width,height));
 await check(width+' immersed real system Back exits view without stopping direct walk',async()=>{
  const p=await setup(width,height);try{
   await p.evaluate(()=>startDirect());await p.goBack();await p.waitForFunction(()=>!document.querySelector('.frame').hasAttribute('data-map-presentation'),null,{timeout:2500});
   const st=await p.evaluate(()=>directState());assert.equal(st.path,'/map');assert.equal(st.direct,true);assert.equal(st.stopCount,0);await p.goBack();assert.equal(new URL(p.url()).pathname,'/prior')
  }finally{await p.close()}
 });
 await check(width+' immersed native retry, full read-only text scroll, real viewport guard',async()=>{
  const p=await setup(width,height);try{
   await p.evaluate(()=>start(true,false));await p.waitForTimeout(60);const original=await state(p);assert.match(original.status,/前方有障碍/);
   await p.evaluate(()=>clearBlock());await tap(p,'retryJourney');await p.waitForTimeout(60);
   const fresh=await state(p);assert.equal(fresh.state,'walking');assert.equal(fresh.resetCount,1);assert.equal(fresh.play,original.play);
   await p.evaluate(()=>start(true,false));await p.waitForTimeout(50);
   const st=(await geometry(p,['status'])).status,c=await p.context().newCDPSession(p),x=Math.round(st.x+st.w/2),y=Math.round(st.y+st.h-4);
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});for(let i=1;i<=4;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*8,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(100);
   const status=await p.evaluate(()=>{const e=document.getElementById('status');return{scroll:e.scrollTop,height:e.clientHeight,full:e.scrollHeight,text:e.textContent}});assert(status.scroll>0||status.full<=status.height,'full waiting status not readable');assert.equal(status.text,original.status);
   const grip=await hold(p);await p.setViewportSize({width,height:height+90});await p.waitForTimeout(150);assert.equal((await state(p)).id,null,'real viewport change should still release stale touch');await release(grip.c)
  }finally{await p.close()}
 })
}
for(const [width,height] of [[568,320],[640,360],[844,390]]){
 for(const waiting of [false,true])await check(width+' landscape immersed '+(waiting?'waiting':'walking')+' original map stability',()=>routeTest(width,height,waiting,true));
 await check(width+' landscape immersed stop and exit native target',()=>directTest(width,height));
}
for(const waiting of [false,true])await check('390 browser native fullscreen '+(waiting?'waiting':'walking')+' actual route takeover',()=>routeTest(390,844,waiting,true,true));
await check('390 browser native fullscreen actual stop and exit independently',()=>directTest(390,844,true));
if(process.env.IMMERSIVE_COMPARE_BASELINE){const prior=readFileSync(process.env.IMMERSIVE_COMPARE_BASELINE,'utf8');for(const [name,w,h,options] of [['ordinary portrait',390,844,{immersive:false}],['ordinary landscape',844,390,{immersive:false}],['desktop',1280,900,{touch:false,immersive:false}],['immersive aboard',390,844,{passenger:true}],['immersive driving',390,844,{driving:true}]])await check(name+' unchanged existing layout',async()=>{
 const a=await setup(w,h,{...options,style:prior}),c=await setup(w,h,options);
 try{for(const p of [a,c]){await p.evaluate(()=>start(true,false));await p.waitForTimeout(60)}assert.deepEqual(await geometry(a,['game','stick','play','status','retryJourney','action']),await geometry(c,['game','stick','play','status','retryJourney','action']))}finally{await a.close();await c.close()}
})}
console.log('Chromium',b.version(),passed+'/'+count);await b.close();assert.equal(failures.length,0,failures.join('\n'));
