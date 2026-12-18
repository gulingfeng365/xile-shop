// Synthetic fallback event order only: no browser, signed account or real audio.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
const pocket=read('city2d-pocket.js'),map=read('city2d.js');
function between(source,left,right){
 const a=source.indexOf(left),b=source.indexOf(right,a+left.length);
 assert.ok(a>=0&&b>a,left);
 return source.slice(a,b);
}
const input=between(pocket,' function use(){',' function scatter(');
const paint=between(pocket,' function paint(c,t,x,y,active){',' return {paint,release');
const pagehide=pocket.match(/^  window\.addEventListener\('pagehide',\(\)=>\{[^}]*\}\);$/m)?.[0];
const resumed=map.match(/^ document\.addEventListener\('visibilitychange',\(\)=>\{if\(!document\.hidden\)resumeMainFrame\(\)\}\);\n (?:window\.)?addEventListener\('pageshow',e=>\{if\(e\.persisted&&!document\.hidden\)resumeMainFrame\(\)\}\);$/m)?.[0];
const normal=map.match(/^addEventListener\('blur',clearInput\);document\.addEventListener\('visibilitychange',clearInput\);$/m)?.[0];
assert.ok(pagehide&&resumed&&normal,'use the real pagehide and map lifecycle bindings');
const mapClear=between(map,'function clearInput(){','function joystick(').replace('gear?.release();release();','gear?.release();releaseStick();');

function fixture(id){
 const traced={tones:0,sparks:0,lanternGlow:0,resume:0};const noop=()=>{};
 const groups={window:new Map(),doc:new Map()};
 const listen=target=>(type,fn)=>groups[target].set(type,[...(groups[target].get(type)??[]),fn]);
 const send=(target,type,details={})=>{for(const fn of groups[target].get(type)??[])fn(details)};
 const document={hidden:false,addEventListener:listen('doc')};
 const window={AudioContext:function(){this.resume=()=>Promise.resolve()},addEventListener:listen('window')};
 const canvasBrush=new Proxy({}, {get:()=>noop});
 const gear=new Function('deps','key',`
  const {traced,window,document,canvasBrush}=deps,AudioContext=window.AudioContext,addEventListener=window.addEventListener;
  const pad={hidden:true,setPointerCapture(){},firstElementChild:{style:{}}},score={},notebookKey='owned-notebook';
  const official=true,allowed=()=>true,free=()=>true,state=()=>({me:{carried:{tool:key,packed:false}}});
  let held=false,pointer=null,aim,audio,sequence=0,elapsed=0,emitted=0,last=0,celebrate=0,shown=false;
  const sparks=[];sparks.push=(item)=>{traced.sparks++;return Array.prototype.push.call(sparks,item)};
  const tone=()=>{traced.tones++},lantern=()=>{traced.lanternGlow++},oval=()=>{},segment=()=>{};
  const clearNotebook=()=>{},wornProtection={suspend(){}},ownerCollection={clear(){}},resumeMainFrame=()=>{traced.resume++};
  ${input}
  ${paint}
  ${pagehide}
  {
   const gear={release},cab=null,releaseStick=()=>{},down=new Set();
   ${mapClear}
   ${normal}
   ${resumed}
  }
  return {startPointer:id=>pad.onpointerdown({pointerId:id}),frame:t=>paint(canvasBrush,t,10,10,true),hand:()=>({key,held})};
 `)({traced,window,document,canvasBrush},id);
 const press=(gesture,input=1)=>gesture==='pointer'?gear.startPointer(input):send('window','keydown',{code:'KeyJ',repeat:false});
 const pulse=()=>traced.tones+traced.sparks;
 return {gear,traced,press,pulse,send,
  hideShow(){document.hidden=true;send('doc','visibilitychange');document.hidden=false;send('doc','visibilitychange')},
  backForward(){send('window','pagehide',{persisted:true});send('window','pageshow',{persisted:true})}
 };
}
for(const id of ['flute','lantern'])for(const gesture of ['pointer','keyboard']){
 test(id+' '+gesture+': no unprompted continuation after a synthetic pagehide-only fallback',()=>{
  // Normal visibility behaviour stays independent of the fallback.
  const usual=fixture(id);usual.press(gesture);usual.gear.frame(16);usual.hideShow();usual.gear.frame(1000);
  assert.equal(usual.pulse(),1);assert.deepEqual(usual.gear.hand(),{key:id,held:false});
  const f=fixture(id);f.press(gesture);f.gear.frame(16);assert.equal(f.pulse(),1);
  f.backForward();assert.equal(f.traced.resume,1);
  for(let t=10000;t<=10600;t+=60)f.gear.frame(t);
  assert.equal(f.pulse(),1,'no new notes or fireflies');
  assert.deepEqual(f.gear.hand(),{key:id,held:false},'release does not stow the item');
  if(id==='lantern')assert.ok(f.traced.lanternGlow>1,'ordinary light still draws');
  f.press(gesture,2);f.gear.frame(10700);
  assert.equal(f.pulse(),2,'a new deliberate gesture still works');
 })
}
