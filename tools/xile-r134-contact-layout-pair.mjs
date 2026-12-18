// Real local Chromium fixture using pinned R134 HTML, CSS and readout JS.
// Requires an already available Playwright browser; never fetches game URLs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';

const [workerPath,recipePath]=process.argv.slice(2);
if(!workerPath||!recipePath)throw new Error('usage: node tools/xile-r134-contact-layout-pair.mjs FIXED_WORKER CONTACT_RECIPE');
const worker=readFileSync(workerPath), recipe=JSON.parse(readFileSync(recipePath,'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(worker),recipe.base.workerSha256,'require the same fixed Worker as the contact recipe');
const workerText=worker.toString('utf8');
function asset(path){
 const escaped=path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const matches=[...workerText.matchAll(new RegExp('"'+escaped+'":"([A-Za-z0-9+/=]+)"','g'))];
 assert.equal(matches.length,1,path);
 return gunzipSync(Buffer.from(matches[0][1],'base64'));
}
const mapBytes=asset('/city2d.js');
assert.equal(digest(mapBytes),recipe.base.assetSha256);
const map=mapBytes.toString('utf8'),{before,after}=recipe.hunk;
assert.equal(map.split(before).length,2);
assert.equal(map.replace(before,after).split(after).length,2);
assert.equal(map.replace(before,after).replace(after,before),map);
function span(source,a,b){
 assert.equal(source.split(a).length,2,a);
 const i=source.indexOf(a),j=source.indexOf(b,i+a.length);
 assert.ok(j>i,b);return source.slice(i,j);
}
const compact=span(map,'function compactDrivingDashboard(','const drivingDashboard=world63OwnerPlay?');
const vitals=asset('/city2d-scene-condition.js').toString('utf8').replace(/^export /gm,'');
const css=asset('/city2d.css').toString('utf8');
const html=asset('/open-world.html').toString('utf8')
 .replaceAll(/<script\b[^>]*>[^]*?<\/script>/gi,'')
 .replaceAll(/<link\b[^>]*>/gi,'');
assert.match(html,/<meter data-vital="health"[^>]*aria-label="生命值"/);
assert.match(html,/<meter data-vital="shield"[^>]*aria-label="护盾值（含防具）"/);
assert.match(css,/#world63Condition meter/);
assert.match(css,/#play > #dashboard:not\(\[hidden\]\)/);
for(const code of [compact,vitals,before,after]) new Function(code); // syntax only
if(process.argv.includes('--source-only')){
 console.log(JSON.stringify({sourceOnly:true,worker:recipe.base.workerSha256,map:recipe.base.assetSha256,
  oneReadoutHunk:true,nativeHealthShieldMarkup:true,sourceAndFixtureSyntaxReady:true,
  chromiumMeasured:false}));
 process.exit(0);
}
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({headless:true,
 ...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{}),args:['--disable-background-networking']});
const viewports=[
 {width:320,height:480,presentation:false},
 {width:360,height:640,presentation:true},
 {width:568,height:232,presentation:false},
 {width:568,height:232,presentation:true}
];
let problems=[];
try{
 for(const vp of viewports){
  const context=await browser.newContext({viewport:{width:vp.width,height:vp.height},hasTouch:true,isMobile:true});
  // Hard offline: even an accidental ref from the inert static shell is aborted.
  let network=0;await context.route('**/*',route=>{network++;return route.abort()});
  const results=[];
  for(const [name,display] of [['R134',before],['ac64',after]]){
   const page=await context.newPage();
   await page.setContent(html);
   await page.addStyleTag({content:css});
   const result=await page.evaluate(({compact,vitals,display,vp})=>{
    const $=id=>document.getElementById(id), world=$('game').closest('.world'), play=$('play'), dashboard=$('dashboard');
    document.body.removeAttribute('data-world63-map-loading');$('world63Loading')?.setAttribute('hidden','');
    world.removeAttribute('aria-busy');
    if(vp.presentation){
     document.querySelector('.frame').setAttribute('data-map-presentation','viewport');
     $('mapPresentationExit')?.removeAttribute('hidden');
    }
    const owner=(new Function(compact+'\nreturn compactDrivingDashboard;'))();
    const bind=(new Function(vitals+'\nreturn bindSceneCondition;'))();
    bind($('world63Condition'))({health:{value:87,max:100},shield:{value:20,max:30}});
    const panel=owner({world,play,dashboard,reverse:$('reverse'),doc:document,
     media:matchMedia('(max-width:680px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)')});
    dashboard.hidden=false;panel.driving(true);
    if($('operate'))$('operate').hidden=true;
    $('vehicle').textContent='下车';
    const state={now:10,active:false};
    const tick=new Function('env',`
     const {state,panel,$}=env,throttle=0,reverse=false,heading=0,bodyYaw=0,x=0,y=0,
      world63OwnerPlay=true,drivingRegistered=true,canvas=$('game'),drivingDashboard=panel,
      contactUntil=state.active?1050:0,staticContactUntil=0,
      performance={now:()=>state.now},kmh=n=>n,world={at:()=>({})},inTunnel=()=>false,
      crossing=()=>({x:20,y:0}),instruction=()=>({lights:[0,0],mode:'交警'}),transportTime=()=>0,dutyOrders=[],
      society={tradeSnapshot:()=>({me:{caravan:{condition:82}}})};
     `+display);
    const box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(f=>Math.round(f*100)/100)};
    const contains=(out,i)=>i[0]>=out[0]-.5&&i[1]>=out[1]-.5&&i[2]<=out[2]+.5&&i[3]<=out[3]+.5;
    const overlaps=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>.5&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>.5;
    function capture(){
     const camera=box(world), viewport=[0,0,innerWidth,innerHeight], dash=box(dashboard);
     const meters=[...$('world63Condition').querySelectorAll('meter')].filter(e=>!e.parentElement.hidden).map(e=>{
      const b=box(e);return {name:e.getAttribute('aria-label'),value:e.value,max:e.max,b,
       clipped:!contains(camera,b)||!contains(viewport,b),covered:overlaps(dash,b)};
     });
     const readout=$('mapDrivingReadout');
     return {camera,dash,host:dashboard.parentElement.id,text:$('speedometer').textContent,meters,
      duplicate:{text:readout.textContent,hiddenToAT:readout.getAttribute('aria-hidden')}};
    }
    $('status').textContent='普通轿车 · 正在驾驶。';tick({state,panel,$});const short=capture();
    $('status').textContent='与另一辆车接触，车辆已停下。请确认周围情况后再继续。';
    state.active=true;
    const observer=new MutationObserver(()=>{});
    observer.observe($('speedometer'),{childList:true,characterData:true,subtree:true});
    for(let i=0;i<30;i++)tick({state,panel,$});
    const writes=observer.takeRecords().length;observer.disconnect();
    return {short,long:capture(),writes,coarse:matchMedia('(pointer:coarse)').matches};
   },{compact,vitals,display,vp});
   const names=[['生命值',87,100],['护盾值（含防具）',20,30]];
   for(const state of [result.short,result.long]){
    assert.deepEqual(state.meters.map(e=>[e.name,e.value,e.max]),names);
    assert.equal(state.duplicate.hiddenToAT,'true');
    assert.equal(state.host,'play');
   }
   assert.match(result.long.text,/车辆接触$/);
   if(result.long.meters.some(e=>e.clipped||e.covered))problems.push({name,vp,meters:result.long.meters});
   const roles=[];
   for(const [label] of names){
    const native=page.getByRole('meter',{name:label,exact:true});
    roles.push({label,count:await native.count(),visible:await native.isVisible()});
   }
   assert.ok(roles.every(r=>r.count===1&&r.visible));
   results.push({name,...result,roles});
   await page.close();
  }
  assert.equal(network,0);
  assert.deepEqual(results[0].short,results[1].short);
  assert.deepEqual(results[0].long,results[1].long);
  assert.ok(results[0].writes>results[1].writes&&results[1].writes===1);
  console.log(JSON.stringify({viewport:vp,network,results}));
  await context.close();
 }
 console.log(JSON.stringify({browser:browser.version(),shortScreenClippingOrOverlap:problems.length,problems}));
}finally{
 await browser.close();
}
