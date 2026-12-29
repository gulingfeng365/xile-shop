// Run with a locally installed Playwright and explicit Chromium executable:
// node tools/verify-mobile-driving-readout.mjs /path/to/chromium
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const chrome=process.argv[2];
assert.ok(chrome,'pass an explicit Chromium/headless-shell executable');
const read=file=>readFileSync(new URL('../site/'+file,import.meta.url),'utf8');
const client=read('city2d.js');
const hud=read('city2d-map-hud.js').replaceAll('export ','');
const slice=(start,end)=>{const a=client.indexOf(start),b=client.indexOf(end,a);
 assert.ok(a>=0&&b>a,'re-evaluate exact client extraction after refactor');
 return client.slice(a,b);
};
const dashboard=slice('function compactDrivingDashboard(','const drivingDashboard=');
const gear=slice('const transmissionStorage=','function operate(');
const steering=read('city2d-steering.js').replace(/^import .*?;$/gm,'').replaceAll('export ','');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
const css=read('city2d.css');
const labels=['D · 36 km/h','待救援 · 发动机停机','弹坑减速 · 快 · 80 | D · 36 km/h'];
const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-dev-shm-usage','--disable-gpu']});
const failures=[],results=[];
try {
 for(const [width,height] of [[390,844],[360,780],[320,568],[844,390]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await page.route('**/*',route=>route.request().url()==='https://layout-fixture.invalid/'
    ?route.fulfill({contentType:'text/html; charset=utf-8',body:html}):route.abort());
  await page.goto('https://layout-fixture.invalid/');
  await page.addStyleTag({content:css});
  await page.evaluate(({hud,dashboard,steering,gear})=>{
   const $=id=>document.getElementById(id),world=document.querySelector('.world'),frame=world.closest('.frame'),play=$('play');
   document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;world.setAttribute('aria-busy','false');
   const ui=new Function(hud+dashboard+';return {installCompactMapSpace,installStickViewportSync,compactDrivingDashboard}')();
   ui.installCompactMapSpace({main:world.closest('main'),directions:document.querySelector('.directions'),play,keys:$('keys'),world,doc:document});
   ui.installStickViewportSync({world,stick:$('stick'),frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')});
   window.fixtureDash=ui.compactDrivingDashboard({world,play,dashboard:$('dashboard'),reverse:$('reverse'),media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),doc:document});
   window.fixtureGear=new Function('document','window','$',steering+
    ';const car=true,world63OwnerPlay=true;let streetControlBrake=false;const tell=()=>{};'+gear+
    ';return {mode:()=>transmissionMode,frame:q=>streetTransmission.frame(q),reset:()=>streetTransmission.reset()}')(document,window,$);
   // A synthetic loaded ordinary street, not a formal role or server state.
   const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';view.onclick=()=>world.toggleAttribute('data-view-tools-open');$('zoom').before(view);
   $('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('vehicle').hidden=true;$('trip').hidden=true;$('eyeToggle').hidden=true;
   $('world63Condition').hidden=false;for(const label of $('world63Condition').querySelectorAll('label')){label.hidden=false;label.querySelector('meter').value=60;label.querySelector('[data-vital-value]').textContent='100/100'}
   $('pin').textContent='西沙街 · 附近道路';$('status').textContent='沿人行道继续步行';$('action').disabled=false;$('action').textContent='互动';
   $('routes').hidden=true;$('places').hidden=true;$('wallet').textContent='100 联邦币';
   $('dashboard').hidden=false;$('vehiclePlate').hidden=false;$('vehiclePlate').textContent='喜 A 80133';$('everyday').hidden=true;
   window.fixtureDash.driving(true);
  },{hud,dashboard,steering,gear});
  assert.equal(await page.locator('#transmissionMode').textContent(),'自动挡');
  await page.locator('#transmissionMode').tap();assert.equal(await page.locator('#transmissionMode').textContent(),'手动挡');
  await page.locator('#transmissionMode').tap();assert.equal(await page.locator('#transmissionMode').textContent(),'自动挡');
  const shift=await page.evaluate(()=>{
   const frame={mode:'auto',enabled:true,keys:new Set(),a:-1,b:0,heading:0,reverse:false,speed:0,dt:.1,brake:false};
   const values=[fixtureGear.frame(frame),fixtureGear.frame(frame),fixtureGear.frame(frame)];
   fixtureGear.reset();const held=fixtureGear.frame({...frame,brake:true});
   return {values:values.map(x=>x.shiftTo),held:held.shiftTo};
  });
  assert.deepEqual(shift,{values:[null,null,true],held:null});
  for(const label of labels){
   await page.evaluate(label=>{fixtureDash.speed(label);document.querySelector('#speedometer').textContent=label+' · 车况 78%'},label);
   // Allow the actual ResizeObserver to remeasure the thumb ring.
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const metrics=await page.evaluate(()=>{
    const grab=id=>{const n=document.getElementById(id),r=n.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
     return {x:r.x,y:r.y,w:r.width,h:r.height,visible:r.width>0&&r.height>0,hit:p?.closest('[id]')?.id??''}};
    const stick=grab('stick'),readout=grab('mapDrivingReadout'),dash=grab('dashboard'),gear=grab('transmissionMode');
    const overlap=readout.visible?Math.max(0,Math.min(stick.x+stick.w,readout.x+readout.w)-Math.max(stick.x,readout.x))*
     Math.max(0,Math.min(stick.y+stick.h,readout.y+readout.h)-Math.max(stick.y,readout.y)):0;
    return {stick,readout,dash,gear,overlap,scrollWidth:document.documentElement.scrollWidth,height:innerHeight,
     speed:document.getElementById('speedometer').textContent};
   });
   const portrait=height>width;
   results.push({width,height,label,stick:Math.round(metrics.stick.w),readout:metrics.readout.visible,overlap:Math.round(metrics.overlap),gear:metrics.gear.hit,dashboardBottom:Math.round(metrics.dash.y+metrics.dash.h)});
   if(portrait&&metrics.readout.visible)failures.push([width,height,label,'redundant map readout visible',Math.round(metrics.overlap)]);
   if(portrait){
    assert.equal(metrics.scrollWidth,width);assert.ok(metrics.dash.y+metrics.dash.h<=height+1);
    assert.ok(metrics.stick.w>=96);assert.equal(metrics.stick.hit,'stick');
   }else assert.equal(metrics.readout.visible,true,'existing landscape readout remains available');
   assert.equal(metrics.speed,label+' · 车况 78%');assert.ok(metrics.gear.w>=44&&metrics.gear.h>=44);assert.equal(metrics.gear.hit,'transmissionMode');
  }
  await page.close();
 }
 console.log(JSON.stringify({browser:browser.version(),isMobile:true,hasTouch:true,results,failures}));
 assert.deepEqual(failures,[]);
}finally{await browser.close()}
