/** Real Chromium mobile and mouse drag/click regression for ordinary map UI.
 * node tools/verify-ordinary-map-drag-tap.mjs /path/to/chromium
 * No production network; exact input handlers plus neutral map click sink.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i,a);return source.slice(i,j)};
const pinch=take('const pointers=new Map();','function adjustZoom')+take('function pinch(e){','function subway(');
const callback=take('canvas.onclick=e=>{',"addEventListener('keydown'");
assert.match(callback,/performance\.now\(\)<blockTap\|\|pointers\.size>1/,'actual current click gate');
const guarded=source.includes('function ordinaryMapTapAllowed(e)');
const tracker=guarded?take('// A native click is still generated','function restoreMapPickStatus'): 'const ordinaryMapTapAllowed=()=>true;';
if(guarded){
 assert.match(callback,/const ordinaryTap=ordinaryMapTapAllowed\(e\);/);
 assert.match(callback,/if\(!ordinaryTap&&rebuilt\?\.inside\(\)\)return;/,'interior walking');
 assert.match(callback,/if\(id\)\{if\(!ordinaryTap\)return;return near\(\)===id/,'ordinary measured door');
 assert.match(callback,/if\(!ordinaryTap\|\|pressed===null/,'map picker, kept armed');
 assert.match(callback,/if\(!ordinaryTap\)return;\s*let person,closest=Infinity/,'ordinary ground/interaction');
}
const exec=process.argv[2]||process.env.CHROMIUM_EXECUTABLE;
const browser=await chromium.launch({...(exec?{executablePath:exec}:{}),headless:true,args:['--disable-gpu']});
const reports=[];
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await p.route('**/*',r=>r.abort());
 await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="map" aria-label="普通地图导航" style="position:absolute;inset:0;touch-action:none;width:100%;height:100%"></canvas>');
 await p.evaluate(({pinch,tracker})=>{
  const canvas=document.getElementById('map');
  const source='let zoom=1;const adjustZoom=n=>{zoom=n};'+pinch+tracker+
   ';canvas.addEventListener("click",e=>{const log=window.testClicks;log.push({detail:e.detail,id:e.pointerId,type:e.pointerType,accepted:!(performance.now()<blockTap||pointers.size>1)&&ordinaryMapTapAllowed(e)})});';
  window.testClicks=[];
  new Function('canvas',source)(canvas);
 },{pinch,tracker});
 const c=await p.context().newCDPSession(p);
 const send=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id,force:1,radiusX:3,radiusY:3}))});
 const tap=async(dx=0,returnToOrigin=false)=>{
  await send('touchStart',[[120,140,1]]);
  if(dx)await send('touchMove',[[120+dx,140,1]]);
  if(returnToOrigin)await send('touchMove',[[120,140,1]]);
  await send('touchEnd',[]);
 };
 const read=()=>p.evaluate(()=>window.testClicks.slice());
 const test=async(name,expected,fn)=>{
  await p.evaluate(()=>window.testClicks=[]);
  try{
   await fn();await p.waitForTimeout(60);const log=await read(),n=log.filter(e=>e.accepted).length;
   assert.equal(n,expected,JSON.stringify(log));reports.push({name,ok:true});console.log('PASS '+name+' '+JSON.stringify(log));
  }catch(e){reports.push({name,ok:false});console.log('FAIL '+name+' '+e.message)}
 };
 console.log('Chromium '+browser.version()+'; coarse pointer, actual CDP touchscreen DPR2; candidate guard='+guarded);
 for(const dx of [0,4,9,10,12,15,30])await test('touch displacement '+dx,dx<=9?1:0,()=>tap(dx));
 await test('touch drag beyond threshold then return to origin',0,()=>tap(12,true));
 await test('mouse ordinary same-canvas drag 80px',0,async()=>{
  await p.mouse.move(120,140);await p.mouse.down();
  await p.mouse.move(200,140,{steps:6});await p.mouse.up();
 });
 await test('fresh touch after cancelled drag',1,async()=>{
  await send('touchStart',[[120,140,1]]);await send('touchMove',[[140,140,1]]);await send('touchCancel',[]);await tap();
 });
 await test('fresh touch after short drag replaces only once',1,async()=>{await tap(12);await p.waitForTimeout(100);await tap()});
 await test('native mouse ordinary click after drag',1,()=>p.mouse.click(120,140));
 for(const primaryFirst of [true,false])await test('pinch then '+(primaryFirst?'primary':'secondary')+' first, final pointer delayed',0,async()=>{
  await send('touchStart',[[120,140,1]]);await send('touchStart',[[120,140,1],[180,140,2]]);
  await send('touchMove',[[120,140,1],[192,140,2]]);
  await send('touchEnd',primaryFirst?[[120,140,1]]:[[192,140,2]]);
  await p.waitForTimeout(550);await send('touchEnd',[]);
 });
 await test('accessibility/programmatic click remains accepted',1,async()=>p.evaluate(()=>document.getElementById('map').click()));
 await p.close();
 const failures=reports.filter(r=>!r.ok);
 console.log((reports.length-failures.length)+'/'+reports.length+' passed');assert.equal(failures.length,0,JSON.stringify(failures));
}finally{await browser.close()}
