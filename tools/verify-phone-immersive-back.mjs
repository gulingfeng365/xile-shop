/** Real Chromium mobile browser history regression for page-immersive fallback.
 * node tools/verify-phone-immersive-back.mjs /path/to/chromium
 * Real Back/Forward/native fullscreen in a fully intercepted synthetic origin.
 * No actual game session, credentials or external network.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const i=src.indexOf('function phoneWorldPresentation('),j=src.indexOf('\nlet closeViewTools',i);assert(i>=0&&j>i);
const fn=src.slice(i,j),key='__xileMapImmersiveBack';
const nativePage='<meta name="viewport" content="width=device-width,initial-scale=1"><main><button id="view">视角</button><button id="enter">全屏游戏</button><button id="leave" hidden>退出</button></main>';
const executablePath=process.argv[2]||process.env.CHROMIUM_EXECUTABLE,b=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--disable-gpu']});
const results=[];
async function fixture({native=false,failPush=false,delayBack=false,failBack=false,noBack=false,state={page:'map',untouched:42}}={}){
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>{
  const url=r.request().url();
  if(url==='https://isolated.test/prior')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'});
  if(url==='https://isolated.test/map')return r.fulfill({contentType:'text/html',body:nativePage});
  return r.abort()
 });
 await p.goto('https://isolated.test/prior');await p.goto('https://isolated.test/map');
 await p.evaluate(({fn,native,failPush,delayBack,failBack,noBack,state})=>{
  if(!native)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
  history.replaceState(state,'');
  const realPush=history.pushState.bind(history),realBack=history.back.bind(history);
  window.counters={push:0,back:0,escape:0};
  history.pushState=(...args)=>{counters.push++;if(failPush)throw new DOMException('history disabled','SecurityError');return realPush(...args)};
  history.back=()=>{counters.back++;if(failBack)throw new DOMException('history traversal unavailable','SecurityError');if(noBack)return;if(delayBack)setTimeout(realBack,80);else realBack()};
  window.fixtureRoute={path:[1,2,3],owner:'isolated',advanced:0};
  window.addEventListener('keydown',e=>{if(e.key==='Escape')counters.escape++});
  const f=new Function(fn+';return phoneWorldPresentation')(),$=id=>document.getElementById(id);
  f({frame:document.querySelector('main'),enter:$('enter'),leave:$('leave'),returnFocus:$('view'),media:matchMedia('(max-width:680px)'),doc:document,notice:()=>{}});
 },{fn,native,failPush,delayBack,failBack,noBack,state});
 const snap=()=>p.evaluate(()=>({url:location.pathname,mode:document.querySelector('main')?.dataset.mapPresentation??null,enabled:!document.getElementById('enter')?.disabled,length:history.length,state:history.state,route:window.fixtureRoute??null,counters:window.counters??null,fullscreen:!!document.fullscreenElement}));
 const baseline=await snap(),enter=async()=>{await p.locator('#enter').tap();await p.waitForFunction(()=>document.querySelector('main')?.dataset.mapPresentation,null,{timeout:3000});return snap()};
 const stillMap=async()=>{await p.waitForFunction(()=>location.pathname==='/map'&&!document.querySelector('main')?.dataset.mapPresentation&&!document.getElementById('enter')?.disabled,null,{timeout:2000});const x=await snap();assert.equal(x.url,'/map');assert.equal(x.mode,null);assert.deepEqual(x.route,baseline.route);assert.deepEqual(x.state,state);return x};
 const prior=async()=>{await p.goBack();assert.equal((await snap()).url,'/prior','actual next Back must be original previous page')};
 return {p,snap,baseline,enter,stillMap,prior};
}
async function test(name,fn){try{await fn();results.push({name,ok:true});console.log('PASS '+name)}catch(e){results.push({name,ok:false});console.log('FAIL '+name+': '+e.message)}}
try{
 console.log('Chromium '+b.version()+'; mobile touch DPR2, intercepted local pages; native Back/Forward');
 await test('system Back exits immersion in same living map document; next Back leaves to real previous page',async()=>{
  const f=await fixture();try{
   const before=await f.enter();assert.equal(before.mode,'immersive');assert.equal(before.length,f.baseline.length+1);
   assert.equal(before.state.untouched,42);assert(before.state[key]);await f.p.goBack();
   const after=await f.stillMap();assert.equal(after.counters.push,1);assert.equal(after.counters.back,0);await f.prior();
  }finally{await f.p.close()}
 });
 await test('explicit exit and reopen do not grow duplicate history entries',async()=>{
  const f=await fixture();try{
   const first=await f.enter();assert.equal(first.length,f.baseline.length+1);
   assert.equal(await f.p.evaluate(()=>document.getElementById('enter').onclick()),false);
   await f.p.locator('#leave').tap();const exited=await f.stillMap();assert.equal(exited.counters.back,1);
   const second=await f.enter();assert.equal(second.length,first.length);assert.equal(second.counters.push,2);
   await f.p.locator('#leave').tap();const again=await f.stillMap();assert.equal(again.counters.back,2);await f.prior();
  }finally{await f.p.close()}
 });
 await test('Escape consumes only immersive entry without bubbling into map route cancel',async()=>{
  const f=await fixture();try{
   await f.enter();await f.p.keyboard.press('Escape');const x=await f.stillMap();assert.equal(x.counters.back,1);assert.equal(x.counters.escape,0);await f.prior();
  }finally{await f.p.close()}
 });
 await test('Forward to sentinel leaves normal view and explicit reopen reuses that entry',async()=>{
  const f=await fixture();try{
   const first=await f.enter();await f.p.goBack();await f.stillMap();await f.p.goForward();
   const forward=await f.snap();assert.equal(forward.url,'/map');assert.equal(forward.mode,null);assert.deepEqual(forward.route,f.baseline.route);
   const again=await f.enter();assert.equal(again.length,first.length);assert.equal(again.counters.push,1);
   await f.p.goBack();await f.stillMap();await f.prior();
  }finally{await f.p.close()}
 });
 await test('delayed explicit popstate: repeated exit or entry cannot issue second traversal',async()=>{
  const f=await fixture({delayBack:true});try{
   await f.enter();
   const race=await f.p.evaluate(async()=>{
    const enter=document.getElementById('enter'),leave=document.getElementById('leave');
    const a=leave.onclick(),b=leave.onclick(),c=enter.onclick();
    return {mode:document.querySelector('main').dataset.mapPresentation??null,disabled:enter.disabled,results:await Promise.all([a,b,c]),back:counters.back};
   });
   assert.equal(race.mode,null);assert(race.disabled);assert.deepEqual(race.results,[true,false,false]);assert.equal(race.back,1);
   const x=await f.stillMap();assert.equal(x.counters.back,1);await f.prior();
  }finally{await f.p.close()}
 });
 await test('explicit exit immediately followed by normal browser Back does not overshoot prior page',async()=>{
  for(let attempt=0;attempt<3;attempt++){
   const f=await fixture();try{
    await f.enter();await f.p.evaluate(()=>{document.getElementById('leave').click()});
    await f.p.goBack();
    await f.p.waitForURL('https://isolated.test/prior',{timeout:2000});
    // Same-document popstate and the next navigation can briefly overlap.
    // Judge the settled browser entry, not an intermediate destroyed realm.
    await f.p.waitForTimeout(200);
    const x=await f.snap();assert.equal(x.url,'/prior',JSON.stringify(x)); 
   }finally{await f.p.close()}
  }
 });
 await test('ordinary non-immersive page Back is never intercepted',async()=>{
  const f=await fixture();try{assert.equal(f.baseline.counters.push,0);await f.prior()}finally{await f.p.close()}
 });
 await test('native fullscreen mode creates no same-page history marker; actual exit and Back retain original state',async()=>{
  const f=await fixture({native:true});try{
   const x=await f.enter();assert.equal(x.mode,'native');assert(x.fullscreen);assert.equal(x.length,f.baseline.length);assert.equal(x.counters.push,0);
   await f.p.locator('#leave').tap();const after=await f.stillMap();assert(!after.fullscreen);assert.equal(after.counters.back,0);await f.prior();
  }finally{await f.p.close()}
 });
 await test('history push unavailable: explicit immersive exit remains safe with original history',async()=>{
  const f=await fixture({failPush:true});try{
   const x=await f.enter();assert.equal(x.mode,'immersive');assert.equal(x.length,f.baseline.length);
   await f.p.locator('#leave').tap();const after=await f.stillMap();assert.equal(after.counters.back,0);await f.prior();
  }finally{await f.p.close()}
 });
 for(const [name,opt] of [['history.back exception',{failBack:true}],['missing popstate receipt',{noBack:true}]])await test(name+' leaves normal UI without retrying traversal or trapping the next Back',async()=>{
  const f=await fixture(opt);try{
   await f.enter();await f.p.locator('#leave').tap();
   await f.p.waitForFunction(()=>!document.querySelector('main')?.dataset.mapPresentation&&!document.getElementById('enter').disabled,null,{timeout:1800});
   const x=await f.snap();assert.equal(x.url,'/map');assert.equal(x.mode,null);assert.equal(x.counters.back,1);assert(x.state[key]);assert.deepEqual(x.route,f.baseline.route);
   await f.p.goBack();const after=await f.stillMap();assert.equal(after.counters.back,1);await f.prior();
  }finally{await f.p.close()}
 });
 await test('primitive original history.state survives immersion Back exactly',async()=>{
  const f=await fixture({state:17});try{await f.enter();await f.p.goBack();const after=await f.stillMap();assert.equal(after.state,17);await f.prior()}finally{await f.p.close()}
 });
 const failure=results.filter(x=>!x.ok);console.log((results.length-failure.length)+'/'+results.length+' passed');assert.equal(failure.length,0,JSON.stringify(failure));
}finally{await b.close()}
