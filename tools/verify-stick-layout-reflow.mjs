/** Actual Chromium reproduction for ordinary joystick capture during layout reflow.
 * node tools/verify-stick-layout-reflow.mjs /path/to/chromium
 * Real map HTML, CSS and HUD functions. No server, login or vehicle write.
 */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const source=read('city2d.js'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=read('city2d.css');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i,a);return source.slice(i,j)};
const install=take('const stickViewport=installStickViewportSync({','\nif(world63ScopedPlay)');
const handlers=take('function release(){leverChoice=','// Follow the resident').replace(/^function clearInput.*$/m,'');
const dashboard=take('function compactDrivingDashboard(','\nconst drivingDashboard=');
const executablePath=process.argv[2]||process.env.CHROMIUM_EXECUTABLE;
const b=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--disable-gpu']});
const results=[];
async function fixture(width,height){
 const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>r.abort());await p.setContent(html);await p.addStyleTag({content:css});
 await p.evaluate(({hud,handlers,install,dashboard})=>{
  const $=id=>document.getElementById(id),worldViewport=document.querySelector('.world'),stickEl=$('stick'),frame=worldViewport.closest('.frame');
  const lib=new Function(hud+';return {installCompactMapSpace,installStickViewportSync,readStickGeometry,stickFromDelta}')();
  lib.installCompactMapSpace({main:worldViewport.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldViewport,doc:document});
  document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldViewport.setAttribute('aria-busy','false');
  $('routes').hidden=false;$('places').hidden=true;
  const driving=new Function(dashboard+';return compactDrivingDashboard')()({world:worldViewport,play:$('play'),dashboard:$('dashboard'),reverse:$('reverse'),doc:document,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')});
  window.setFixtureDriving=on=>{$('game').dataset.car=String(on);$('dashboard').hidden=!on;driving.driving(on)};
  const run=new Function('lib','$','stickEl','worldViewport','let stickPointer=null,stick=[0,0],leverChoice="",mapEntryPainted=true,saved=0;const leverInput=()=>false,rememberStreetView=()=>{saved++};const {installStickViewportSync,readStickGeometry,stickFromDelta}=lib;'+install+handlers+
  ';return ()=>{const r=stickEl.getBoundingClientRect();return {stick:stick.slice(),id:stickPointer,saved,center:{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width},manual:stick.some(Boolean)}};');
  window.stickState=run(lib,$,stickEl,worldViewport);
 },{hud,handlers,install,dashboard});
 const c=await p.context().newCDPSession(p);
 const send=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id,force:1,radiusX:3,radiusY:3}))});
 const state=()=>p.evaluate(()=>window.stickState());
 const capture=id=>p.evaluate(id=>document.getElementById('stick').hasPointerCapture(id),id);
 const centre=async()=>{const {center:{x,y}}=await state();return [x,y]};
 const down=async(id=1,dx=0,dy=0)=>{const [x,y]=await centre();await send('touchStart',[[x+dx,y+dy,id]]);return [x+dx,y+dy,id]};
 const end=()=>send('touchEnd',[]);
 return {p,send,state,capture,centre,down,end};
}
async function run(name,fn){
 try{await fn();results.push({name,ok:true});console.log('PASS '+name)}
 catch(e){results.push({name,ok:false});console.log('FAIL '+name+': '+e.message)}
}
try{
 console.log('Chromium '+b.version()+'; actual HTML/CSS + install/joystick handlers; native CDP pointers DPR2, network disabled');
 for(const [w,h] of [[390,844],[360,780],[320,568]]){
  await run(w+'×'+h+' neutral pointer retained through minor layout shift',async()=>{
   const f=await fixture(w,h);try{
    const [x,y,id]=await f.down(),before=await f.state();assert(before.id>0&&!before.manual);
    await f.p.evaluate(()=>document.getElementById('stick').style.transform='translateX(5px)');
    await f.send('touchMove',[[x-2,y,id]]);
    const after=await f.state();assert(after.id===before.id&&!after.manual,JSON.stringify(after));
    await f.send('touchMove',[[x+22,y,id]]);const move=await f.state();assert(move.id===before.id&&move.stick[0]>0.35,'normal deliberate movement lost: '+JSON.stringify(move));
    await f.end();assert.equal((await f.state()).id,null);
   }finally{await f.p.close()}
  });
  await run(w+'×'+h+' immersive entry drops stale neutral capture, next touch works while old finger still down',async()=>{
   const f=await fixture(w,h);try{
    const [x,y,id]=await f.down(),before=await f.state();assert(before.id>0&&!before.manual);
    await f.p.evaluate(()=>document.querySelector('.frame').setAttribute('data-map-presentation','immersive'));await f.p.waitForTimeout(80);
    await f.send('touchMove',[[x+1,y+1,id]]);const changed=await f.state();
    assert(!changed.manual&&changed.id===null&&!await f.capture(before.id),'stale input after immersive layout '+JSON.stringify(changed));
    const [u,v]=await f.centre();
    await f.send('touchStart',[[x+1,y+1,id],[u+22,v,2]]);
    const picked=await f.state();assert(picked.id>0&&picked.id!==before.id&&picked.stick[0]>0.3,'new pointer not acquired '+JSON.stringify(picked));
    await f.send('touchEnd',[[x+1,y+1,id]]);
    const after=await f.state();assert(after.id===picked.id&&after.stick[0]>0.3,'old release cleared new pointer '+JSON.stringify(after));
    await f.end();const done=await f.state();assert(done.id===null&&!done.manual);
   }finally{await f.p.close()}
  });
  await run(w+'×'+h+' leave immersive while neutral held; deliberate next touch',async()=>{
   const f=await fixture(w,h);try{
    await f.p.evaluate(()=>document.querySelector('.frame').setAttribute('data-map-presentation','immersive'));await f.p.waitForTimeout(80);
    const [x,y,id]=await f.down(),before=await f.state();assert(before.id>0&&!before.manual);
    await f.p.evaluate(()=>document.querySelector('.frame').removeAttribute('data-map-presentation'));await f.p.waitForTimeout(80);
    await f.send('touchMove',[[x+1,y+1,id]]);const changed=await f.state();assert(changed.id===null&&!changed.manual,JSON.stringify(changed));
    await f.end();await f.down(2,22,0);assert((await f.state()).stick[0]>.3);await f.end();
   }finally{await f.p.close()}
  });
 }
 await run('actual native frame fullscreen exit, stale held pointer cannot become manual',async()=>{
  const f=await fixture(390,844);try{
   await f.p.evaluate(()=>{
    const btn=document.createElement('button');btn.id='nativeFullscreenProbe';btn.textContent='全屏';btn.style.cssText='position:fixed;top:8px;left:8px;z-index:9999';
    document.body.append(btn);btn.onclick=async()=>{const frame=document.querySelector('.frame');await frame.requestFullscreen();frame.setAttribute('data-map-presentation','native')};
   });
   await f.p.locator('#nativeFullscreenProbe').tap();
   await f.p.waitForFunction(()=>document.fullscreenElement===document.querySelector('.frame')&&document.querySelector('.frame').getAttribute('data-map-presentation')==='native');
   const [x,y,id]=await f.down(),before=await f.state();assert(before.id>0&&!before.manual);
   await f.p.evaluate(async()=>{await document.exitFullscreen();document.querySelector('.frame').removeAttribute('data-map-presentation')});await f.p.waitForTimeout(80);
   await f.send('touchMove',[[x+1,y+1,id]]);const now=await f.state();assert(!now.manual&&now.id===null,JSON.stringify(now));await f.end();
  }finally{await f.p.close()}
 });
 await run('orientation resize from portrait to landscape does not preserve stale manual vector',async()=>{
  const f=await fixture(390,844);try{
   await f.down(1,22,0);assert((await f.state()).stick[0]>.3);await f.p.setViewportSize({width:844,height:390});await f.p.waitForTimeout(100);
   const now=await f.state();assert(now.id===null&&!now.manual,JSON.stringify(now));await f.end();
   await f.down(2,22,0);assert((await f.state()).stick[0]>.3);await f.end();
  }finally{await f.p.close()}
 });
 await run('ordinary driving HUD uses legal deliberate steering and no stale input after immersive',async()=>{
  const f=await fixture(390,844);try{
   await f.p.evaluate(()=>window.setFixtureDriving(true));await f.p.waitForTimeout(80);
   const [x,y,id]=await f.down(1,20,-20);const initial=await f.state();assert(initial.stick[0]>.2&&initial.stick[1]<-.2);
   await f.p.evaluate(()=>document.querySelector('.frame').setAttribute('data-map-presentation','immersive'));await f.p.waitForTimeout(80);
   const after=await f.state();assert(after.id===null&&!after.manual,JSON.stringify(after));await f.send('touchMove',[[x+1,y+1,id]]);assert(!(await f.state()).manual);
   await f.end();await f.down(2,20,-20);const legal=await f.state();assert(legal.stick[0]>.2&&legal.stick[1]<-.2);await f.end();
  }finally{await f.p.close()}
 });
 const failures=results.filter(r=>!r.ok);
 console.log((results.length-failures.length)+'/'+results.length+' passed');assert.equal(failures.length,0,JSON.stringify(failures));
}finally{await b.close()}
