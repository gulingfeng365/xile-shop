/** Existing lawful street boarding UI: actual host scope and native input in the public map shell. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.BOARD_CSS?readFileSync(process.env.BOARD_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
let source='',install='';if(process.env.BOARD_HOST){source=readFileSync(process.env.BOARD_HOST,'utf8');install=readFileSync(process.env.BOARD_INSTALL,'utf8')}else{const h=read('city2d.js'),start=h.indexOf('function syncStreetActions(){'),cut=h.indexOf('function installStreetActions(){',start),end=h.indexOf("  if(hijackedCar?.parked",cut);assert(start>=0&&cut>start&&end>cut);source=h.slice(start,cut);install=h.slice(cut,end)+' };\n}\n'}
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});let passed=0,total=0;const failures=[];
async function check(name,fn){if(process.env.BOARD_FILTER&&!name.includes(process.env.BOARD_FILTER))return;total++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{immersive=false,desktop=false,style=css}={}){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:!desktop,hasTouch:!desktop,deviceScaleFactor:desktop?1:2});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,source,install,immersive,desktop})=>new Function('immersive','desktop',hud+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,rebuilt={};
 let inside=false,car=false,streetTramRide=null,silverRide=null,busWait=null,hijackedCar=null,autoTrip=null,privateDoor=false,x=24,y=62,chosenBus=null,chosenTram=null;
 const indoor=()=>inside,nearbyBoardableBus=()=>chosenBus,nearbyBoardableTram=()=>chosenTram,readyOfficialVehicleDoor=()=>privateDoor,nearbyCarjackTarget=()=>null,visibleRoadScenes=[];
 const world={at:()=>({key:'actual-test-station',avenue:{station:{index:0,name:'大学路东'},stops:[{name:'大学路东'},{name:'东园东'}]}})},railClock=t=>({cycle:t});
 const enterSilverBus=()=>{throw Error('unexpected legacy boarding')},registeredDepartureAwaitingCurrent=()=>false,tell=s=>$('status').textContent=s;
 window.calls=[];const startReviewedSurfaceTransport=async intent=>{calls.push(intent);return true};
 if(!desktop)installCompactMapSpace({main:worldViewport.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldViewport,doc:document});
 document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldViewport.dataset.mapScene='street';worldViewport.setAttribute('aria-busy','false');$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;
 const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';$('zoom').before(view);view.onclick=()=>worldViewport.toggleAttribute('data-view-tools-open');
 if(immersive)frame.dataset.mapPresentation='immersive';
 `+source+install+`
 installStreetActions();
 const bus={route:'2',vehicleId:'fixture-2',cycle:1,atStop:'大学路东',nextStop:'东园东',groundRevision:7,arrivalPhase:40,doorX:24,doorY:62};
 const tram={dir:1,departure:3,x:24,y:62};
 window.setMode=(mode,cycle=1)=>{inside=mode==='indoor';car=mode==='driver';streetTramRide=mode==='tram-rider'?{}:null;silverRide=mode==='bus-rider'?{}:null;busWait=mode==='waiting'?{}:null;privateDoor=mode==='private';chosenBus=mode==='bus'?{...bus,cycle}:null;chosenTram=mode==='tram'?{...tram,departure:cycle}:null;syncStreetActions()};
 window.tray=open=>worldViewport.toggleAttribute('data-view-tools-open',open);
 window.read=()=>({hidden:$('streetActions').hidden,public:$('streetActions').hasAttribute('data-public-transit-boarding'),label:$('streetBoard').textContent,calls:[...calls],hint:$('status').textContent});
 `)(immersive,desktop),{hud,source,install,immersive,desktop});await p.waitForTimeout(45);return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:e.contains(h),hitId:h?.closest('[id]')?.id??null}})}
async function state(p){return p.evaluate(()=>read())}
async function set(p,mode,cycle=1){await p.evaluate(([mode,cycle])=>setMode(mode,cycle),[mode,cycle]);await p.waitForTimeout(50)}
async function tap(p,id='streetBoard'){const q=await geo(p,id);assert(q.hit&&q.w>=44-.1&&q.h>=(process.env.BOARD_BASELINE?40:44)-.1,id+' unreachable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);return q}
async function lawful(w,h,immersive){
 const p=await setup(w,h,{immersive});try{
  for(const tray of [false,true])for(const mode of ['bus','tram'])await check(w+' '+h+' '+(immersive?'immersive':'normal')+' tray '+tray+' '+mode,async()=>{
   await p.evaluate(tray=>window.tray(tray),tray);await set(p,mode);const q=await geo(p,'streetBoard'),r=await p.locator('.world').boundingBox();
   assert(q.x>=r.x&&q.y>=r.y&&q.x+q.w<=r.x+r.width+.1&&q.y+q.h<=r.y+r.height+.1,'outside world '+JSON.stringify({q,r}));
   const before=(await state(p)).calls.length;await tap(p);const v=await state(p);assert.equal(v.calls.length,before+1);assert.equal(v.calls.at(-1).mode,mode);assert.equal(v.public,!process.env.BOARD_BASELINE);assert(!v.hidden)
  });
 }finally{await p.close()}
}
for(const [w,h] of [[320,568],[360,640],[390,844],[568,320],[640,360],[844,390]])for(const immersive of [false,true])await lawful(w,h,immersive);
for(const mode of ['bus','tram'])await check('native '+mode+' cannot substitute changed departure while pressing',async()=>{const p=await setup(320,568);try{await p.evaluate(()=>tray(true));await set(p,mode,1);const q=await geo(p,'streetBoard');assert(q.hit);const c=await p.context().newCDPSession(p),x=Math.round(q.x+q.w/2),y=Math.round(q.y+q.h/2);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await set(p,mode,2);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();const v=await state(p);assert.deepEqual(v.calls,[]);assert.match(v.hint,/请重新确认上车/);await tap(p);assert.equal((await state(p)).calls.length,1)}finally{await p.close()}});
for(const mode of ['indoor','driver','tram-rider','bus-rider','waiting','private','none'])await check('other original state unchanged '+mode,async()=>{
 const p=await setup(320,568);try{await set(p,'bus');await set(p,mode);const v=await state(p);assert.equal(v.public,false);assert.equal(v.hidden,['indoor','waiting','none'].includes(mode));assert.equal(v.label,['driver','tram-rider','bus-rider'].includes(mode)?'下车':'上车');assert.deepEqual(v.calls,[])}finally{await p.close()}
});
await check('320 active normal navigation/status and open camera all remain usable',async()=>{const p=await setup(320,568);try{
 await p.evaluate(()=>{tray(true);const $=id=>document.getElementById(id);$('world63Condition').hidden=false;for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('[data-vital-value]').textContent='100/100'}$('breath').hidden=false;$('breath').querySelector('span').textContent='耐力 68%';$('task').hidden=false;$('task').textContent='进行中 · 到工作地点';$('bearing').hidden=false;$('bearing').setAttribute('data-walking','');$('bearingCopy').textContent='步行到站台 · 12m'});
 await set(p,'bus');const board=await geo(p,'streetBoard');
 const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 for(const id of ['orbit','breath','world63Condition','task','bearing','stick','quick','tools']){const q=await geo(p,id);assert(!overlap(board,q),id+' overlaps actual board '+JSON.stringify({board,q}))}
 for(const id of ['task','bearing','stick','quick'])assert((await geo(p,id)).hit,id+' target obscured');
 await tap(p);assert.equal((await state(p)).calls.at(-1).mode,'bus');
 }finally{await p.close()}});
console.log('Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(failures.length,0,failures.join('\n'));
