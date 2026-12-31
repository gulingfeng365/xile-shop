/**
 * Real Chromium geometry/hit-test regression for the official portrait HUD.
 * node tools/verify-mobile-portrait-left-hud.mjs /path/to/chromium
 * Uses exact repository HTML/CSS/HUD with external networking disabled.
 * Synthetic UI state only; no login, server data, or production writes.
 */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const src=name=>readFile(new URL('../site/'+name,import.meta.url),'utf8');
const html=(await src('open-world.html')).replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
const css=await src('city2d.css'), hud=(await src('city2d-map-hud.js')).replace(/\bexport\s+/g,'');
const taskTitle='↗ 送信到棠湖街特别长目的地大学实验楼旁边图书馆及历史街区公交总站入口 · 42 秒步程';
const routeTitle='→ 棠湖街特别长目的地大学实验楼旁边图书馆及历史街区公交总站入口附近 · 直线 123 米';
const cameraIds=['zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','mapPresentationEnter'];
const states=[
 ['status',false,false,false,false,false,3],
 ['walk',true,true,false,false,false,3],
 ['job only',false,false,true,false,false,3],
 ['job walk',true,true,true,false,false,3],
 ['job direction',true,false,true,false,false,3],
 ['job walk + camera',true,true,true,true,false,3],
 ['job direction + camera',true,false,true,true,false,3],
 ['injury + camera',true,false,true,true,true,3],
 ['injury recovery',true,true,true,false,true,2],
 ['one vital',true,true,true,false,false,1],
 ['no vitals + camera',true,false,true,true,false,0],
];
const executablePath=process.argv[2]||process.env.CHROMIUM_EXECUTABLE;
const b=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--disable-gpu']});
let count=0;const failures=[];
async function check(name,fn){try{await fn();count++;console.log('PASS '+name);}catch(e){failures.push(name+': '+e.message);console.log('FAIL '+name+': '+e.message);}}
async function fixture(width,height,touch=true){
 const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:2});
 await p.route('**/*',r=>r.abort());await p.setContent(html);await p.addStyleTag({content:css});
 await p.evaluate(({hud,taskTitle,routeTitle})=>{
  const $=id=>document.getElementById(id),w=document.querySelector('.world');
  const ui=new Function(hud+';return {installCompactMapSpace,installStickViewportSync}')();
  ui.installCompactMapSpace({main:w.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:w,doc:document});
  ui.installStickViewportSync({world:w,stick:$('stick'),frame:w.closest('.frame'),doc:document,win:window,compactMedia:matchMedia('(max-width:680px)')});
  document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;w.setAttribute('aria-busy','false');
  // city2d.js normally installs these two dynamically when map HUD starts.
  const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';view.onclick=()=>w.toggleAttribute('data-view-tools-open');$('zoom').before(view);
  const enter=document.createElement('button');enter.id='mapPresentationEnter';enter.textContent='全屏游戏';w.append(enter);
  $('world63Condition').hidden=false;
  for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('meter').value=70;l.querySelector('[data-vital-value]').textContent='100/100'}
  $('breath').hidden=false;$('breath').firstElementChild.textContent='恢复 · 耐力 73.2%';$('breath').lastElementChild.value=73;
  $('pin').textContent='棠湖街附近 · 西沙街';
  $('task').textContent=taskTitle;$('bearingCopy').textContent=routeTitle;
  $('routes').hidden=false;$('places').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;
  window.taps={};
  for(const id of ['bearing','task','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','mapPresentationEnter'])$(id).addEventListener('click',()=>window.taps[id]=(window.taps[id]||0)+1);
 },{hud,taskTitle,routeTitle});
 return p;
}
async function setState(p,[name,bearing,walk,task,view,injury,vitals]){
 await p.evaluate(({bearing,walk,task,view,injury,vitals})=>{
  const $=id=>document.getElementById(id),w=document.querySelector('.world');
  $('bearing').hidden=!bearing;$('bearing').toggleAttribute('data-walking',walk);$('task').hidden=!task;
  w.toggleAttribute('data-view-tools-open',view);$('world63Condition').hidden=vitals===0;
  [...$('world63Condition').querySelectorAll('label')].forEach((l,i)=>l.hidden=i>=vitals);
  const l=document.querySelector('[data-scene-injury]');l.hidden=!injury;l.textContent=injury?'轻伤 · 需要治疗':'';
  window.taps={};
 },{bearing,walk,task,view,injury,vitals});
}
async function readState(p,ids){
 return p.evaluate(ids=>{
  const boxes={};for(const id of ids){
   const e=document.getElementById(id),r=e.getBoundingClientRect();
   if(!r.width||!r.height)continue;
   const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   boxes[id]={x:r.x,y:r.y,w:r.width,h:r.height,hit:!!hit&&e.contains(hit),hitId:hit?.closest('[id]')?.id};
  }
  const overlaps=[];for(const [i,a] of Object.keys(boxes).entries())for(const c of Object.keys(boxes).slice(i+1)){
   const l=boxes[a],r=boxes[c];
   const area=Math.max(0,Math.min(l.x+l.w,r.x+r.w)-Math.max(l.x,r.x))*Math.max(0,Math.min(l.y+l.h,r.y+r.h)-Math.max(l.y,r.y));
   if(area>0.5)overlaps.push([a,c,Math.round(area)]);
  }
  const $=id=>document.getElementById(id),labels=[...$('world63Condition').querySelectorAll('label:not([hidden])')];
  return {boxes,overlaps,task:$('task').textContent,bearing:$('bearingCopy').textContent,breath:$('breath').textContent,meters:labels.map(l=>l.querySelector('meter').value),injury:document.querySelector('[data-scene-injury]').textContent};
 },ids);
}
try{
 console.log('Chromium '+b.version()+'; real coarse-pointer/mobile DPR2, no external requests');
 for(const [width,height] of [[390,844],[360,780],[320,568]]){
  const p=await fixture(width,height);
  for(const state of states)await check(width+'×'+height+' '+state[0],async()=>{
   await setState(p,state);
   const ids=['pin','bearing','task','world63Condition','breath','viewToolsToggle',...cameraIds,'stick','quick'];
   const r=await readState(p,ids);
   assert.equal(r.task,taskTitle);assert.equal(r.bearing,routeTitle);assert.match(r.breath,/73.2%/);
   assert.deepEqual(r.meters,Array(state[6]).fill(70));
   if(state[5])assert.match(r.injury,/需要治疗/);
   assert.deepEqual(r.overlaps,[],'overlap '+JSON.stringify(r.overlaps));
   const expected=['viewToolsToggle',...(state[1]?['bearing']:[]),...(state[3]?['task']:[]),...(state[4]?cameraIds:[])];
   for(const id of expected){const q=r.boxes[id];assert(q&&q.hit&&q.w>=44&&q.h>=44,id+' incorrect/obstructed touch target '+JSON.stringify(q));}
   for(const id of expected.filter(id=>id!=='viewToolsToggle')){
    const q=r.boxes[id];await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);
    assert.equal(await p.evaluate(id=>window.taps[id],id),1,id+' tap not dispatched exactly once');
   }
   // Actual tap closes/opens the neutral camera controls, not another target.
   const t=r.boxes.viewToolsToggle;await p.touchscreen.tap(t.x+t.w/2,t.y+t.h/2);
   assert.equal(await p.evaluate(()=>document.querySelector('.world').hasAttribute('data-view-tools-open')),!state[4]);
  });
  await p.close();
 }
 await check('portrait map presentation excluded',async()=>{
  const p=await fixture(390,844);try{
   await p.evaluate(()=>document.querySelector('.frame').setAttribute('data-map-presentation',''));
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.world')).getPropertyValue('--left-bearing-top').trim()),'');
  }finally{await p.close();}
 });
 for(const [label,w,h,touch] of [['landscape',844,390,true],['desktop',1280,900,false]])await check(label+' excluded',async()=>{
  const p=await fixture(w,h,touch);try{
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.world')).getPropertyValue('--left-bearing-top').trim()),'');
  }finally{await p.close();}
 });
 console.log(count+'/'+(count+failures.length)+' cases passed');
 assert.equal(failures.length,0,failures.join('\n'));
}finally{await b.close();}
