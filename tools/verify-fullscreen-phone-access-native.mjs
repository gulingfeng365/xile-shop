import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
// Native pointer tests of the existing ordinary phone opener only; no report writes.
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
function extract(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,'missing existing '+a);return s.slice(i,j)}
const f=process.env.FULL_PHONE_VIEW?JSON.parse(readFileSync(process.env.FULL_PHONE_VIEW,'utf8')):{view:extract(read('city2d.js'),'function phoneWorldPresentation(','\nlet eyeTicket=')};
const impl=(process.env.FULL_PHONE_IMPL?readFileSync(process.env.FULL_PHONE_IMPL,'utf8'):extract(read('city2d-pocket.js'),'export const mapPoliceReasons=','export function installCompactMapTools(')).replace(/\bexport\s+/g,'');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.FULL_PHONE_CSS?readFileSync(process.env.FULL_PHONE_CSS,'utf8'):read('city2d.css'),rebuild=process.env.FULL_PHONE_REBUILD?readFileSync(process.env.FULL_PHONE_REBUILD,'utf8'):read('city2d-rebuild.css');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
async function make(w,h,fallback=false){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<p>previous</p>'}):r.abort());await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');await p.addStyleTag({content:css});await p.addStyleTag({content:rebuild});
 await p.evaluate(({f,impl,fallback})=>new Function('fallback',impl+'\n'+`
 const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),frame=worldViewport.closest('.frame'),canvas=$('game'),world63OwnerPlay=true,cityNames=[],dialog=$('streetPhoneDialog'),button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b};
 const tell=t=>$('status').textContent=t;let inside=false,scope='authorized-isolated-role',car=false;
 const indoor=()=>inside;document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldViewport.dataset.mapScene='street';worldViewport.setAttribute('aria-busy','false');$('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('vehicle').hidden=true;
 if(fallback)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
 const data={paused:false,revision:1,atScene:false,call:null};window.reads=0;window.writes=0;
 const phoneNode=$('world63PhoneLink');window.originalPhone=phoneNode;
 installWorld63Phone({link:phoneNode,dialog,frame:$('streetPhoneFrame'),scope:()=>scope,button,refreshPosition:async()=>true,submit:()=>{writes++;throw Error('no reported events in display test')},fetchDesk:async()=>{reads++;return structuredClone(data)}});
 `+f.view+`
 window.setTools=(vehicle,expanded)=>{$('vehicle').hidden=!vehicle;worldViewport.toggleAttribute('data-map-tools-open',expanded)};
 window.setReadonly=v=>document.body.toggleAttribute('data-world63-auth-readonly',v);
 window.state=()=>({mode:frame.dataset.mapPresentation??null,phoneParent:phoneNode.parentElement.id||phoneNode.parentElement.tagName,original:phoneNode===$('world63PhoneLink'),open:dialog.open,reads,writes,scope});
 window.setScene=(scene)=>{inside=scene==='floor';worldViewport.dataset.mapScene=scene;$('tools').classList.toggle('inside',inside)};
 window.setVehicle=(mode)=>{car=mode==='driver';if(car)canvas.dataset.car='true';else canvas.dataset.car='false';if(mode==='passenger')canvas.dataset.passenger='公交';else delete canvas.dataset.passenger};
 `)(fallback),{f,impl,fallback});return p
}
async function geo(p,id){return p.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,hit:!!hit&&e.contains(hit),hitId:hit?.closest('[id]')?.id??null}})}
async function tap(p,id){const q=await geo(p,id);assert(q.hit&&q.w&&q.h,id+' unavailable '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);await p.waitForTimeout(60)}
async function closePhone(p){const r=await p.locator('#streetPhoneDialog>form>button').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(60)}
let passed=0,failed=0;
for(const [w,h]of [[320,480],[360,568],[390,844],[640,360]])for(const fallback of [true,false]){
 const p=await make(w,h,fallback);try{
  const normal=await geo(p,'world63PhoneLink');assert(normal.w>=44&&normal.h>=44&&normal.hit,'ordinary original phone not reachable');
  await tap(p,'world63PhoneLink');await p.waitForFunction(()=>state().open);await closePhone(p);
  const ordinary=await p.evaluate(()=>state());assert.equal(ordinary.reads,1);assert.equal(ordinary.writes,0);
  await tap(p,'viewToolsToggle');await tap(p,'mapPresentationEnter');await p.waitForFunction(()=>!!state().mode);
  await p.waitForTimeout(100);assert.equal((await p.evaluate(()=>state())).mode,fallback?'immersive':'native');
  const phone=await geo(p,'world63PhoneLink');
  assert(phone.w>=44&&phone.h>=44&&phone.hit,'fullscreen original phone not reachable '+JSON.stringify(phone));
  assert.equal((await p.evaluate(()=>state())).phoneParent,'tools');
  for(const id of ['trip','pocket','equipmentShortcut','stick','run','jump','everyday','quick','mapPresentationExit']){
   const r=await geo(p,id);if(r.w&&r.h)assert(r.hit,'original '+id+' covered '+JSON.stringify(r));
  }
  // Nearby car is only a visible ordinary control; don't activate its business handler.
  for(const expanded of [false,true]){
   await p.evaluate(expanded=>setTools(true,expanded),expanded);await p.waitForTimeout(50);
   for(const id of ['vehicle','trip','pocket','equipmentShortcut','world63PhoneLink','stick','run','jump','mapPresentationExit']){
    const q=await geo(p,id);assert(q.w>=44&&q.h>=44&&q.hit,'near-car/expanded '+id+' clipped '+JSON.stringify(q));
   }
  }
  await p.evaluate(()=>setTools(false,false));await p.waitForTimeout(50);
  await tap(p,'world63PhoneLink');await p.waitForFunction(()=>state().open);await closePhone(p);
  assert.equal((await p.evaluate(()=>state())).reads,2);assert.equal((await p.evaluate(()=>state())).writes,0);
  for(const [fn,arg] of [['setScene','floor'],['setScene','street'],['setVehicle','driver'],['setVehicle','ordinary'],['setVehicle','passenger'],['setVehicle','ordinary'],['setReadonly',true],['setReadonly',false]]){
   await p.evaluate(([fn,arg])=>window[fn](arg),[fn,arg]);await p.waitForTimeout(50);
   const show=arg==='street'||arg==='ordinary'||arg===false;
   assert.equal((await p.evaluate(()=>state())).phoneParent,show?'tools':'HEADER',fn+' '+arg);
   if(show)assert((await geo(p,'world63PhoneLink')).hit);
   else assert.equal((await geo(p,'world63PhoneLink')).w,0);
  }
  if(fallback)await p.goBack();else await tap(p,'mapPresentationExit');
  await p.waitForFunction(()=>state().mode===null);
  assert.equal((await p.evaluate(()=>state())).phoneParent,'HEADER');
  assert.equal((await p.evaluate(()=>state())).original,true);
  assert.equal((await p.evaluate(()=>state())).writes,0);
  assert.equal(p.url(),'https://isolated.test/map');
  assert((await geo(p,'world63PhoneLink')).hit);
  await tap(p,'world63PhoneLink');await p.waitForFunction(()=>state().open);await closePhone(p);
  assert.equal((await p.evaluate(()=>state())).reads,3);assert.equal((await p.evaluate(()=>state())).writes,0);
  passed++;console.log('PASS',w,h,fallback?'fallback':'native',JSON.stringify({phone,reads:3,writes:0}));
 }catch(e){failed++;console.log('FAIL',w,h,fallback?'fallback':'native',e.message)}finally{await p.close()}
}
await b.close();console.log({passed,failed});if(failed)process.exitCode=1;
