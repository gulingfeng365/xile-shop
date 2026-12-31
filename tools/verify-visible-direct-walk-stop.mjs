/** Real Chromium regression of visible cancel action for direct ordinary routes.
 * node tools/verify-visible-direct-walk-stop.mjs /path/to/chromium
 * Actual HTML/CSS and route selection/cancel handlers; isolated synthetic map.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const city=read('city2d.js'),css=read('city2d.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
const take=(a,b)=>{const i=city.indexOf(a),j=city.indexOf(b,i);assert(i>=0&&j>i,a);return city.slice(i,j)};
const plan=take('function plan(k,tx,ty){','\nconst buttons=');
const show=take(city.includes("const guide=$('guide');\n  guide.textContent=canStopGuide")?"  const guide=$('guide');\n  guide.textContent=canStopGuide":"  $('guide').textContent=canStopGuide",'  for(let [id,b] of buttons)');
const actualAction=take("  const action=$('action');delete action.dataset.roadInspection","  if(job&&k===job.id");
const click=take("$('action').onclick=interact;","\nconst benchPosture=");
const guideDisabled=city.match(/\$\('guide'\)\.disabled=!!rebuilt&&!point&&!canStopGuide&&!path\.length;/)?.[0];
const guideCanStop=city.match(/const canStopGuide=world63OwnerPlay&&!!waypoint\?\.transit;/)?.[0];
const bearingVisible=city.match(/\$\('bearing'\)\.hidden=indoor\(\)\|\|!waypoint;/)?.[0];assert(guideDisabled&&guideCanStop&&bearingVisible);
const exec=process.argv[2]||process.env.CHROMIUM_EXECUTABLE,b=await chromium.launch({...(exec?{executablePath:exec}:{}),headless:true,args:['--disable-gpu']});
const results=[];
async function fixture(width,height,owner=true){
 const p=await b.newPage({viewport:{width,height},isMobile:owner,hasTouch:owner,deviceScaleFactor:2});
 await p.route('**/*',r=>r.abort());await p.setContent(html);await p.addStyleTag({content:css});
 await p.evaluate(({hud,plan,show,actualAction,click,guideDisabled,guideCanStop,bearingVisible,owner})=>{
  const $=id=>document.getElementById(id),worldEl=document.querySelector('.world'),frame=worldEl.closest('.frame');
  if(!owner)document.body.removeAttribute('data-world63-owner-play');
  const lib=new Function(hud+';return {installCompactMapSpace,installStickViewportSync}')();
  lib.installCompactMapSpace({main:worldEl.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:worldEl,doc:document});
  lib.installStickViewportSync({world:worldEl,stick:$('stick'),frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px)')});
  document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;worldEl.setAttribute('aria-busy','false');
  $('routes').hidden=false;$('places').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('mapToolsToggle').hidden=true;
  const run=new Function('$','owner','let x=0,y=0,nav="",path=[],waypoint=null,stops=0,cancel=0,car=false,cab=null,passage=null,bridgeRide=null,cycleRide=null,inside=false;'+
   'const canvas=$("game"),world63OwnerPlay=owner,watching=null,autoWalk=false,war=0,street={door:[100,200,"图书馆","进图书馆"],entry:[0,0,"入口","查看入口"]};'+
   'const registeredParkAwaitingCurrent=()=>false,paused=()=>false,indoor=()=>inside,pois=()=>street,near=()=>"entry",target=()=>"entry",inDetention=()=>false,interact=()=>{},setCar=()=>{},tell=t=>{$("status").textContent=t};'+
   'const rebuilt={measuredKey:()=>true,world:{door:k=>k==="door",gate:()=>false,walk:()=>({points:[[10,20],[30,40]],distanceM:45})},crossing:{follow:p=>p}};'+
   'const stop=()=>{path=[];nav="";stops++;refresh()},cancelAutoTrip=()=>false,transitGuide={cancel(){cancel++;if(waypoint?.transit)waypoint=null}};'+
   'function refresh(){const k=near(),point=nav||target();'+guideCanStop+bearingVisible+guideDisabled+show+actualAction+'}'+plan+click+
   ';return {refresh,plan,set(mode){path=[];nav="";waypoint=null;inside=false;car=false;delete canvas.dataset.passenger;'+
   'if(mode==="direct")plan("door");if(mode==="otherMarker"){waypoint={transit:false};plan("door")}'+
   'if(mode==="transit"){waypoint={transit:true};path=[[10,20]]}'+
   'if(mode==="indoor"){inside=true;path=[[10,20]]}'+
   'if(mode==="driver"){car=true;path=[[10,20]]}'+
   'if(mode==="passenger"){canvas.dataset.passenger="公交";path=[[10,20]]}refresh()},state(){return {length:path.length,nav,stops,cancel,waypoint,guideParent:$("guide").parentElement.className,focus:document.activeElement.id}}};');
  window.testRoute=run($,owner);window.testRoute.refresh();
 },{hud,plan,show,actualAction,click,guideDisabled,guideCanStop,bearingVisible,owner});
 const state=()=>p.evaluate(()=>window.testRoute.state());
 const set=mode=>p.evaluate(mode=>window.testRoute.set(mode),mode);
 const box=id=>p.evaluate(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id,w:r.width,h:r.height,x:r.x,y:r.y,hit:!!hit&&e.contains(hit),disabled:e.disabled,text:e.textContent};},id);
 const tap=async id=>{const r=await box(id);assert(r.w>=44&&r.h>=44&&r.hit&&!r.disabled,'unavailable '+JSON.stringify(r));await p.touchscreen.tap(r.x+r.w/2,r.y+r.h/2)};
 return {p,state,set,box,tap};
}
async function test(name,fn){try{await fn();results.push({name,ok:true});console.log('PASS '+name)}catch(e){results.push({name,ok:false});console.log('FAIL '+name+': '+e.message)}}
try{
 console.log('Chromium '+b.version()+' native touchscreen, real official HTML/CSS, no network');
 for(const [w,h] of [[320,568],[360,780],[390,844]])await test(w+'×'+h+' ordinary direct measured path has real stop touch target',async()=>{
  const f=await fixture(w,h);try{
   await f.set('direct');const before=await f.state();assert.equal(before.length,2);assert.equal(before.nav,'door');assert.equal((await f.box('bearing')).w,0);
   const guide=await f.box('guide');assert(guide.w>=44&&guide.h>=44&&guide.hit,JSON.stringify(guide));
   // The disabled action is substituted, not another overlapping button.
   assert.equal((await f.box('action')).w,0);
   for(const id of ['pocket','equipmentShortcut','trip']){const q=await f.box(id);assert(q.w>=44&&q.h>=44&&q.hit,id+' unavailable '+JSON.stringify(q))}
   await f.tap('guide');const after=await f.state();assert(after.length===0&&after.stops===before.stops+1&&after.nav==='');
   assert.equal((await f.box('guide')).w,0);const action=await f.box('action');assert(action.w>=44&&action.h>=44&&action.hit&&!action.disabled);
  }finally{await f.p.close()}
 });
 await test('unrelated direction marker does not deprive named path of stop',async()=>{
  const f=await fixture(390,844);try{
   await f.set('otherMarker');assert((await f.box('bearing')).w>0);await f.tap('guide');const s=await f.state();assert.equal(s.length,0);assert(s.waypoint&&!s.waypoint.transit);
  }finally{await f.p.close()}
 });
 await test('existing transit marker and idle map do not show duplicate stop',async()=>{
  const f=await fixture(390,844);try{
   await f.set('transit');assert((await f.box('bearing')).w>0);assert.equal((await f.box('guide')).w,0);await f.set('idle');assert.equal((await f.box('guide')).w,0);assert((await f.box('action')).w>0);
  }finally{await f.p.close()}
 });
 await test('ordinary indoor direct path can be stopped; passenger/driver paths do not expose stop',async()=>{
  const f=await fixture(360,780);try{
   await f.set('indoor');await f.tap('guide');assert.equal((await f.state()).length,0);
   await f.set('driver');assert.equal((await f.box('guide')).w,0);
   await f.set('passenger');assert.equal((await f.box('guide')).w,0);
  }finally{await f.p.close()}
 });
 await test('immersive and landscape preserve accessible direct stop',async()=>{
  const f=await fixture(390,844);try{
   await f.p.evaluate(()=>document.querySelector('.frame').setAttribute('data-map-presentation','immersive'));await f.set('direct');await f.tap('guide');
   await f.p.setViewportSize({width:844,height:390});await f.set('direct');await f.tap('guide');assert.equal((await f.state()).length,0);
  }finally{await f.p.close()}
 });
 await test('legacy stop control remains in original route card',async()=>{
  const f=await fixture(1280,900,false);try{
   await f.set('direct');assert.equal(await f.p.evaluate(()=>document.querySelector('#routeCard').contains(document.getElementById('guide'))),true);const g=await f.box('guide');assert(g.w>0&&g.h>0&&g.hit);await f.p.mouse.click(g.x+g.w/2,g.y+g.h/2);assert.equal((await f.state()).length,0);
  }finally{await f.p.close()}
 });
 const failed=results.filter(r=>!r.ok);console.log((results.length-failed.length)+'/'+results.length+' passed');assert.equal(failed.length,0,JSON.stringify(failed));
}finally{await b.close()}
