/** Exact HTML/CSS and ordinary dashboard/stick input; isolated real Chromium. No production session. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
const css=read('city2d.css'),rebuild=read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,''),city=read('city2d.js');
function part(src,a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const dashboard=part(city,'function compactDrivingDashboard(','const drivingDashboard=');
const ordinaryStick=part(city,'function release(){','function clearInput(){')+part(city,'function joystick(e){','// Follow the resident');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let passed=0,tests=0;
async function check(name,fn){tests++;try{await fn();passed++;console.log('PASS',name)}catch(e){console.log('FAIL',name,e.message)}}
async function setup(width,height,presentation=false){
 const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.abort());await p.setContent(html);await p.addStyleTag({content:css});await p.addStyleTag({content:rebuild});
 await p.evaluate(({hud,dashboard,ordinaryStick,presentation})=>{
   const $=id=>document.getElementById(id),w=document.querySelector('.world'),frame=w.closest('.frame');
   document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;w.setAttribute('aria-busy','false');w.dataset.mapScene='street';
   const execute=new Function(hud+'\n'+dashboard+'\n'+`
   const $=id=>document.getElementById(id),w=document.querySelector('.world'),stickEl=$('stick'),frame=w.closest('.frame');
   let stickPointer=null,stick=[0,0],leverChoice='',saved=0;
   const mapEntryPainted=true,leverInput=()=>false,rememberStreetView=()=>saved++;
   `+ordinaryStick+`
   installCompactMapSpace({main:w.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world:w,doc:document});
   const stickViewport=installStickViewportSync({world:w,stick:stickEl,frame,doc:document,win:window,compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),afterSync:releaseDisplacedStick});
   window.dash=compactDrivingDashboard({world:w,play:$('play'),dashboard:$('dashboard'),reverse:$('reverse'),doc:document,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')});
   window.readStick=()=>({id:stickPointer,vector:[...stick],saved,layout:stickLayoutNow(),capture:stickPointer===null?false:stickEl.hasPointerCapture(stickPointer)});
   `);execute();
   if(presentation)frame.setAttribute('data-map-presentation','immersive');
   $('mapToolsToggle').hidden=true;$('pocket').hidden=false;$('equipmentShortcut').hidden=false;$('armoryOpen').hidden=true;
   $('world63Condition').hidden=false;$('breath').hidden=false;$('dashboard').hidden=false;$('vehicle').textContent='下车';$('jump').textContent='刹车';
   $('speedometer').textContent='D　0 km/h';$('vehiclePlate').hidden=false;$('vehiclePlate').textContent='喜A·12345';$('transmissionMode').textContent='自动挡';
   dash.driving(true);window.taps={};
   for(const id of ['pocket','vehicle','trip','reverse','transmissionMode','dashboardExpand','headlamp','horn','parkAssist','rampAssist','run','jump'])$(id).addEventListener('click',()=>taps[id]=(taps[id]||0)+1)
 },{hud,dashboard,ordinaryStick,presentation});
 await p.waitForTimeout(100);return p;
}
async function geometry(p,ids){
 return p.evaluate(ids=>Object.fromEntries(ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return[id,{x:r.x,y:r.y,w:r.width,h:r.height,hit:!!hit&&e.contains(hit),text:e.textContent}]})),ids)
}
async function hold(p){
 const q=await p.evaluate(()=>readStick());const c=await p.context().newCDPSession(p);
 const x=Math.round(q.layout.x),y=Math.round(q.layout.y);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-26,id:1}]});
 await p.waitForTimeout(60);const before=await p.evaluate(()=>readStick());
 assert.ok(before.capture&&before.vector[1]<-.2,'native driving stick not held '+JSON.stringify(before));return {c,before};
}
const labelCases=['D　9 km/h','D　88 km/h · 车况 100%','D　102 km/h · 车况 100% · 红灯 · 人工','下穿 · D　105 km/h · 车况 100%','R　15 km/h · 车况 99% · 固定障碍','车辆进水 · 已熄火'];
async function nativeControls(p,extra=false){
 const ids=['reverse','transmissionMode','dashboardExpand','pocket','vehicle','trip','run','jump',...(extra?['headlamp','horn','parkAssist','rampAssist']:[])];
 const g=await geometry(p,ids);for(const id of ids){const q=g[id];assert(q.hit&&q.w>=44-.1&&q.h>=44-.1,id+' not accessible '+JSON.stringify(q));}
 const gear=await geometry(p,['equipmentShortcut']);assert(gear.equipmentShortcut.hit&&gear.equipmentShortcut.w>=44-.1&&gear.equipmentShortcut.h>=44-.1);
 // Only ordinary dashboard/backpack visibility and native controls; no equipment actions.
 for(const id of ['reverse','transmissionMode','pocket']){const q=g[id];await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);assert.equal(await p.evaluate(id=>taps[id],id),1,id+' not tapped once')}
}
for(const [width,height] of [[320,568],[360,780],[390,844]]){
 const name=width+'×'+height;
 for(const mode of ['collapsed','expanded'])await check(name+' '+mode+' held native stick across dynamic speed/status and plate',async()=>{
  const p=await setup(width,height);
  try{
   if(mode==='expanded'){await p.locator('#dashboardExpand').tap();await p.waitForTimeout(80)}
   const {c,before}=await hold(p);
   for(const label of labelCases){
    await p.evaluate(label=>{document.getElementById('speedometer').textContent=label},label);await p.waitForTimeout(80);
    const next=await p.evaluate(()=>readStick()),delta=Math.hypot(next.layout.x-before.layout.x,next.layout.y-before.layout.y);
    assert.equal(next.id,before.id,'status '+label+' displaced '+delta.toFixed(1)+'px; capture lost');
    assert.ok(next.capture&&next.vector[1]<-.2,'status '+label+' released held vector');
    assert(delta<2);
   }
   const plate='青岚市长江东区A·1234567890';await p.evaluate(plate=>document.getElementById('vehiclePlate').textContent=plate,plate);await p.waitForTimeout(80);
   let current=await p.evaluate(()=>readStick());assert.equal(current.id,before.id,'long valid-format plate cancelled stick');assert(current.capture&&current.vector[1]<-.2);
   await p.evaluate(()=>document.getElementById('vehiclePlate').hidden=true);await p.waitForTimeout(80);
   current=await p.evaluate(()=>readStick());assert.equal(current.id,before.id,'plate hide cancelled stick');assert(current.capture&&current.vector[1]<-.2);
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(50);assert.equal((await p.evaluate(()=>readStick())).id,null);await nativeControls(p,mode==='expanded');
  }finally{await p.close()}
 });
 await check(name+' genuine viewport movement still drops old gesture',async()=>{
  const p=await setup(width,height);try{const {c}=await hold(p);await p.setViewportSize({width,height:height+90});await p.waitForTimeout(150);assert.equal((await p.evaluate(()=>readStick())).id,null);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}finally{await p.close()}
 })
}
for(const [width,height,pres] of [[844,390,false],[844,390,true],[390,844,true]])await check(width+'×'+height+' '+(pres?'immersive':'normal')+' existing driving and ordinary HUD controls reachable',async()=>{const p=await setup(width,height,pres);try{await nativeControls(p)}finally{await p.close()}});
console.log('Chromium',b.version(),passed+'/'+tests);await b.close();if(passed!==tests)process.exitCode=1;
