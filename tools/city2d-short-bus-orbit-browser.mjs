import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
// Offline real browser layout fixture, using the supplied local HTML, CSS and JS
// control code. Bus passenger identity is a synthetic fixture state, not a
// transit boarding/fee/route acceptance test. Never uses a production login.
// Usage: PLAYWRIGHT_MODULE=/absolute/playwright-core/index.mjs CHROMIUM=/path/to/chromium
// CHROMIUM_ARGS='["..."]' node tools/city2d-short-bus-orbit-browser.mjs ASSET_DIR MAP_HUD_JS
const [dir,hudPath]=process.argv.slice(2);
assert.ok(dir&&hudPath&&process.env.PLAYWRIGHT_MODULE&&process.env.CHROMIUM);
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
const chromiumArgs=JSON.parse(process.env.CHROMIUM_ARGS||'[]');
const html=fs.readFileSync(dir+'/open-world.html','utf8').replace(/<link[^>]+(?:stylesheet|preload)[^>]*>/g,'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const js=fs.readFileSync(dir+'/city2d.js','utf8');
const pick=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i);if(i<0||j<0)throw Error(a+' / '+b); return js.slice(i,j)};
// Actual client controls for map-view presentation, orbit/zoom, and dock placement.
const ui=pick('function phoneWorldPresentation(','let eyeTicket=0;');
const orbit=pick('// Travel and camera are separate:','const pointers=new Map();');
const zoom=pick('function adjustZoom(value){',"canvas.addEventListener('wheel'");
const dock=pick("if(world63OwnerPlay){\n const transitDock=",'function federalServices(){');
const actions=pick('function syncStreetActions(){','\ninstallStreetActions();');
const hudsrc=fs.readFileSync(hudPath,'utf8');const compact=hudsrc.slice(hudsrc.indexOf('function pill(')).replaceAll('export function','function');
const setup=`const $=id=>document.getElementById(id), canvas=$('game'),worldViewport=canvas.parentElement,world63OwnerPlay=true;
let yaw=0,zoom=1,waypoint=null,mapEntryPainted=true,perspective=null;const indoor=()=>false,exterior=()=>false,wrap=n=>(n+16)%16,compass=()=>{},tell=msg=>window.lastNotice=msg;
document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;${compact}
installCompactMapSpace({main:worldViewport.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldViewport,doc:document});$('action').disabled=true;$('action').textContent='乘车中';$('pin').textContent='公交车内';$('status').textContent='仁心医院 · 保留目的地方向，可接管继续步行。';const journeyHud=document.createElement('aside');journeyHud.id='walkingJourney';const journeyStatus=document.createElement('span');journeyStatus.hidden=true;const retryJourney=document.createElement('button');retryJourney.id='retryJourney';retryJourney.textContent='重新找路';retryJourney.hidden=true;journeyHud.append(journeyStatus,retryJourney);$('status').after(journeyHud);
${ui}\n${orbit}\n${zoom}\nconst busHud=document.createElement('aside');busHud.id='silverBusHud';const cap=document.createElement('span');cap.textContent='杏花北苑 6 路 · 已上车 · 正在前往杏花北苑西南站';busHud.append(cap);worldViewport.append(busHud);const federalBoardPrompt=document.createElement('button');federalBoardPrompt.id='federalBusPrompt';federalBoardPrompt.hidden=true;${dock}\ncanvas.dataset.passenger='公交';canvas.dataset.busVehicle='fixture-same-bus';
let silverRide={scope:'fixture',key:'fixture-same-bus'},car=false,streetTramRide=null;
const society={trafficTime:()=>12,live:()=>true,visualReturnScope:()=>silverRide.scope,sessionRejected:()=>false};
const busSeatScope=()=> 'same',silverTraffic=()=>({stopped:false});
${actions}
installStreetActions();syncStreetActions();window.fixtureReady=true;`;
const candidate=fs.readFileSync(dir+'/candidate-v4.css','utf8'),base=fs.readFileSync(dir+'/city2d.css','utf8');
const ids=['viewToolsToggle','facadeFade','turnLeft','north','turnRight','zoomOut','zoomReset','zoomIn','mapPresentationEnter'];
const layouts=new Map();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:chromiumArgs});
try{
for(const [w,h,state,kind] of [[520,200,'bus','base'],[520,200,'bus','candidate'],[640,230,'bus','candidate'],[420,200,'bus','candidate'],[480,210,'bus','candidate'],[520,200,'walk','base'],[520,200,'walk','candidate'],[800,360,'bus','base'],[800,360,'bus','candidate']]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true}),page=await ctx.newPage(),errors=[];
  try{
  await page.route('**/*',r=>r.abort());
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(html);await page.addStyleTag({content:kind==='candidate'?candidate:base});await page.addScriptTag({content:setup});
  assert.deepEqual(errors,[]);await page.waitForFunction(()=>window.fixtureReady===true);
  if(state==='walk')await page.evaluate(()=>{delete document.querySelector('#game').dataset.passenger;document.querySelector('#silverBusHud').hidden=true;document.querySelector('#streetActions').hidden=true});
  const coords=()=>page.evaluate(ids=>({vw:innerWidth,vh:innerHeight,coarse:matchMedia('(pointer:coarse)').matches,touch:navigator.maxTouchPoints,world:document.querySelector('.world').getBoundingClientRect().toJSON(),controls:Object.fromEntries(ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),pts=[[r.x+r.width/2,r.y+r.height/2],[r.left+3,r.y+r.height/2],[r.right-3,r.y+r.height/2],[r.x+r.width/2,r.top+3],[r.x+r.width/2,r.bottom-3]];return [id,{x:r.x,y:r.y,w:r.width,h:r.height,hit:pts.map(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.id??null)}]}))}),ids);
  const settle=async()=>page.evaluate(async()=>{
   await document.fonts.ready;
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
   await Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));
  });
  await settle();
  let c=await coords();assert.equal(c.coarse,true);assert.equal(c.touch,1);assert.equal(c.vw,w);assert.equal(c.vh,h);
  const tap=async(id)=>{const r=(await coords()).controls[id];assert.equal(r.hit[0],id);await page.touchscreen.tap(r.x+r.w/2,r.y+r.h/2)};
  if(kind==='base'&&state==='bus'&&w===520&&h===200&&c.controls.viewToolsToggle.hit[0]!=='viewToolsToggle'){
   console.log(JSON.stringify({w,h,state,kind,unreachable:c.controls.viewToolsToggle}));
   continue;
  }
  await tap('viewToolsToggle');await settle();c=await coords();
  if(state==='walk'||w>640){const k=w+'x'+h+'-'+state;if(kind==='base')layouts.set(k,c);else assert.deepEqual(c,layouts.get(k),'out-of-scope layout changed');continue}
  if(kind==='base'){
   const missed=ids.filter(id=>c.controls[id].hit.some(target=>target!==id));
   assert.ok(missed.length,'The short-screen case must reproduce before testing the repair');
   console.log(JSON.stringify({w,h,state,kind,missed}));continue;
  }
  for(const id of ids){const r=c.controls[id];assert.ok(r.w>=44&&r.h>=44&&r.x>=0&&r.y>=0&&r.x+r.w<=w+.05&&r.y+r.h<=h+.05,JSON.stringify({w,h,id,r}));assert.deepEqual(r.hit,Array(5).fill(id),JSON.stringify({w,h,id,r}))}
  for(const [a,b] of ids.flatMap((a,i)=>ids.slice(i+1).map(b=>[a,b]))){const r=c.controls[a],s=c.controls[b];assert.ok(r.x+r.w<=s.x+.05||s.x+s.w<=r.x+.05||r.y+r.h<=s.y+.05||s.y+s.h<=r.y+.05,JSON.stringify({w,h,a,b}))}
  await tap('turnLeft');assert.equal(await page.locator('#north').textContent(),'337.5°');await tap('turnRight');assert.equal(await page.locator('#north').textContent(),'北 ↑');
  await tap('zoomIn');assert.equal(await page.locator('#game').getAttribute('data-zoom'),'1.12');await tap('zoomReset');assert.equal(await page.locator('#game').getAttribute('data-zoom'),'1');
  await tap('mapPresentationEnter');await page.waitForFunction(()=>document.querySelector('.frame').dataset.mapPresentation);const mode=await page.locator('.frame').getAttribute('data-map-presentation');assert.ok(['native','immersive'].includes(mode));
  const leave=await page.locator('#mapPresentationExit').boundingBox();assert.ok(leave&&leave.width>=44&&leave.height>=44);await page.touchscreen.tap(leave.x+leave.width/2,leave.y+leave.height/2);await page.waitForFunction(()=>!document.querySelector('.frame').dataset.mapPresentation);
  assert.equal(await page.locator('#game').getAttribute('data-bus-vehicle'),'fixture-same-bus');assert.equal(await page.locator('#game').getAttribute('data-passenger'),'公交');assert.deepEqual(errors,[]);
  await settle();
  const alight=page.locator('#streetBoard');
  assert.equal(await alight.textContent(),'下车');
  const r=await alight.boundingBox(),dockRect=await page.locator('#world63TransitDock').boundingBox();
  assert.ok(r&&r.x>=0&&r.y>=0&&r.width>=44&&r.height>=44&&r.x+r.width<=w&&r.y+r.height<=h,JSON.stringify({w,h,r}));
  assert.ok(dockRect.x+dockRect.width<=r.x&&r.y+r.height<=(await coords()).world.y,JSON.stringify({r,dockRect}));
  assert.deepEqual(await page.evaluate(r=>[[.5,.5],[.15,.15],[.15,.85],[.85,.15],[.85,.85]].map(([a,b])=>
   document.elementFromPoint(r.x+r.width*a,r.y+r.height*b)?.id),r),Array(5).fill('streetBoard'));
  await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
  assert.equal(await page.evaluate(()=>window.lastNotice),'请等本站停稳开门后再下车。');
  assert.equal(await page.locator('#game').getAttribute('data-bus-vehicle'),'fixture-same-bus');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({w,h,streetBoard:[r.width,r.height],rejectMoving:true,touch:c.touch,coarse:c.coarse,mapHeight:c.world.height,targets:ids.length,points:ids.length*5,rotateAndZoom:true,fullscreen:mode,exit:true,sameFixtureVehicle:true}));
  }catch(error){console.error({w,h,state,kind,errors});throw error}
  finally{await ctx.close()}
}
}finally{await browser.close()}
console.log('walking and normal landscape layout unchanged');
