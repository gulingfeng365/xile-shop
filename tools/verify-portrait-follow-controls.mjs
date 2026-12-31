/** Current official portrait follow/meeting UI in actual Chromium, isolated public static assets. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
const css=process.env.FOLLOW_CSS?readFileSync(process.env.FOLLOW_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
const long='给陆南溪带话 · 前往大学图书馆附近交通换乘综合服务中心 → 棠湖街东侧宜居区图书馆及历史街区公交总站入口';
const states=[
 ['normal',false,false,false,false,false,''],
 ['follow',true,false,false,false,false,''],
 ['outing',true,true,false,false,false,'到了，打招呼'],
 ['delivery',true,true,true,false,false,'转告口信'],
 ['delivery camera',true,true,true,true,false,'转告口信'],
 ['outing camera',true,true,false,true,false,'到了，打招呼'],
 ['follow route camera',true,true,true,true,true,'提前道别']
];
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0,count=0;const failures=[];
async function check(name,fn){count++;try{await fn();passed++;console.log('PASS',name)}catch(e){failures.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(width,height,{touch=true,immersive=false,style=css}={}){
 const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:2});
 await p.route('**/*',r=>r.abort());await p.setContent(html);await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,immersive,long})=>{
  const $=id=>document.getElementById(id),w=document.querySelector('.world');
  document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;w.setAttribute('aria-busy','false');w.dataset.mapScene='street';
  const helpers=new Function(hud+';return {installCompactMapSpace,installStickViewportSync}')();
  helpers.installCompactMapSpace({main:w.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:w,doc:document});
  helpers.installStickViewportSync({world:w,stick:$('stick'),frame:w.closest('.frame'),doc:document,win:window,compactMedia:matchMedia('(max-width:680px)')});
  const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';view.onclick=()=>w.toggleAttribute('data-view-tools-open');$('zoom').before(view);
  const enter=document.createElement('button');enter.id='mapPresentationEnter';enter.textContent='全屏游戏';w.append(enter);
  // Same actual host outside-pointer behavior: a touch outside the camera
  // menu closes its disclosure without choosing a different map operation.
  document.addEventListener('pointerdown',e=>{if(w.hasAttribute('data-view-tools-open')&&!e.target.closest('#viewToolsToggle,#zoom,#orbit,#eyeToggle,#mapPresentationEnter'))w.removeAttribute('data-view-tools-open')},true);
  $('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('armoryOpen').hidden=true;
  $('world63Condition').hidden=false;
  for(const l of $('world63Condition').querySelectorAll('label')){l.hidden=false;l.querySelector('meter').value=70;l.querySelector('[data-vital-value]').textContent='100/100'}
  $('breath').hidden=false;$('breath').firstElementChild.textContent='恢复 · 耐力 73.2%';$('breath').lastElementChild.value=73;
  $('pin').textContent='棠湖街附近 · 西沙街';$('routes').hidden=false;$('places').hidden=true;
  $('npcOpen').hidden=false;$('npcOpen').disabled=false;$('world63NpcLink').hidden=false;
  $('walkLabel').textContent=long;
  if(immersive)w.closest('.frame').setAttribute('data-map-presentation','immersive');
  window.taps={};for(const id of ['resumeWalk','walkingAction','stopWatching','task','bearing','zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','mapPresentationEnter','pocket','quick','viewToolsToggle'])$(id).addEventListener('click',()=>taps[id]=(taps[id]||0)+1)
 },{hud,immersive,long});return p;
}
async function mode(p,arr){
 const [label,follow,action,task,camera,bearing,caption]=arr;
 await p.evaluate(({follow,action,task,camera,bearing,caption,long})=>{
  const $=id=>document.getElementById(id),w=document.querySelector('.world');w.toggleAttribute('data-view-tools-open',camera);
  $('walkingWith').hidden=!follow;$('task').hidden=!task;$('bearing').hidden=!bearing;$('bearing').toggleAttribute('data-walking',bearing);
  $('bearingCopy').textContent='→ 前往棠湖街图书馆长目的地';$('task').textContent='↗ 给街坊带话 · 远处图书馆长街一楼入口';
  $('walkLabel').textContent=long;$('walkLabel').scrollLeft=0;$('walkingAction').hidden=!action;$('walkingAction').textContent=caption;$('resumeWalk').textContent='停步';window.taps={}
 },{follow,action,task,camera,bearing,caption,long});
 await p.waitForTimeout(60)
}
const cameraIds=['zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','mapPresentationEnter'];
const ids=['game','walkingWith','walkLabel','resumeWalk','walkingAction','stopWatching','task','bearing','pin','world63Condition','breath','stick','quick','pocket','equipmentShortcut','viewToolsToggle',...cameraIds];
async function geometry(p){
 return p.evaluate(ids=>{let o={};for(const id of ids){const e=document.getElementById(id),r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const point=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);o[id]={x:r.x,y:r.y,w:r.width,h:r.height,hit:!!point&&e.contains(point),hitId:point?.closest('[id]')?.id??null}}return o},ids)
}
const overlap=(a,b)=>a&&b&&Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5;
async function target(p,id,state){
 await mode(p,state);const g=await geometry(p),q=g[id];assert(q&&q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' incorrect touch target '+JSON.stringify(q));
 await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);
 assert.deepEqual(await p.evaluate(()=>window.taps),{[id]:1},id+' did not dispatch the exact intended native button')
}
for(const [width,height] of [[320,568],[360,780],[390,844],[412,915]]){
 const p=await setup(width,height);
 for(const state of states)await check(width+'×'+height+' '+state[0]+' native target and separate status',async()=>{
  await mode(p,state);const g=await geometry(p),[,follow,action,task,camera,bearing]=state;
  const controls=['quick','pocket','equipmentShortcut','viewToolsToggle',...(follow?['resumeWalk','stopWatching']:[]),...(action?['walkingAction']:[]),...(task?['task']:[]),...(bearing?['bearing']:[]),...(camera?cameraIds:[])];
  for(const id of controls){const q=g[id];assert(q&&q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' inaccessible '+JSON.stringify(q))}
  assert(g.stick&&g.stick.hit&&g.stick.w>=90&&g.stick.h>=90,'ordinary stick inaccessible');
  if(follow){
   for(const id of ['task','bearing','pin','world63Condition','breath','stick','quick','pocket','equipmentShortcut','viewToolsToggle',...cameraIds])assert(!overlap(g.walkingWith,g[id]),'follow row overlaps '+id);
   for(const id of ['resumeWalk','stopWatching',...(action?['walkingAction']:[]),...(task?['task']:[]),...(bearing?['bearing']:[]),...(camera?['turnLeft','north','turnRight']:[])])await target(p,id,state);
   const preserved=await p.evaluate(()=>({label:document.getElementById('walkLabel').textContent,meters:[...document.querySelectorAll('#world63Condition label meter')].map(x=>x.value),stamina:document.getElementById('breath').textContent,task:document.getElementById('task').textContent,bearing:document.getElementById('bearingCopy').textContent}));
   assert.equal(preserved.label,long);assert.deepEqual(preserved.meters,[70,70,70]);assert.match(preserved.stamina,/73.2%/);assert.equal(preserved.task,'↗ 给街坊带话 · 远处图书馆长街一楼入口');assert.equal(preserved.bearing,'→ 前往棠湖街图书馆长目的地')
  }
 });
 await check(width+'×'+height+' activity text changes do not move stick or follow actions; full label touch-scrolls',async()=>{
  const state=states[4];await mode(p,state);const a=await geometry(p);
  await p.evaluate(()=>document.getElementById('walkLabel').textContent='陆南溪 · 工作 → 家');
  await p.waitForTimeout(50);const next=await geometry(p);
  for(const id of ['stick','resumeWalk','walkingAction','stopWatching'])assert.deepEqual([next[id].x,next[id].y,next[id].w,next[id].h],[a[id].x,a[id].y,a[id].w,a[id].h],id+' moved on text update');
  await p.evaluate(long=>{const e=document.getElementById('walkLabel');e.textContent=long;e.scrollLeft=0},long);
  const q=(await geometry(p)).walkLabel,c=await p.context().newCDPSession(p);
  const x=Math.floor(q.x+q.w-5),y=Math.round(q.y+q.h/2);
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  for(let i=1;i<=4;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.max(q.x+4,x-i*8),y,id:1}]});
  await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150);
  const readback=await p.evaluate(()=>{const e=document.getElementById('walkLabel');return{scroll:e.scrollLeft,text:e.textContent,taps:window.taps}});
  assert(readback.scroll>0,'full label not reachable by actual horizontal touch scrolling');assert.equal(readback.text,long);assert.deepEqual(readback.taps,{})
 });
 await p.close()
}
if(process.env.FOLLOW_COMPARE_BASELINE){
 const baseline=readFileSync(process.env.FOLLOW_COMPARE_BASELINE,'utf8');
 for(const [name,w,h,touch,immersive] of [['landscape',844,390,true,false],['desktop',1280,900,false,false],['immersive portrait',390,844,true,true]])await check(name+' unchanged',async()=>{
  const a=await setup(w,h,{touch,immersive,style:baseline}),c=await setup(w,h,{touch,immersive});
  try{await mode(a,states[4]);await mode(c,states[4]);assert.deepEqual(await geometry(c),await geometry(a))}finally{await a.close();await c.close()}
 })
}
console.log('Chromium',b.version(),passed+'/'+count);await b.close();assert.equal(failures.length,0,failures.join('\n'));
