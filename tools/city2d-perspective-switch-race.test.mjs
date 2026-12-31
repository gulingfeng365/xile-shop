import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const i=city.indexOf('let eyeTicket=0,eyeOpening=null;'),j=city.indexOf('// Travel and camera are separate:',i);
assert(i>=0&&j>i);
const candidate=city.slice(i,j);
const anchors=[["let eyeTicket=0;\nfunction closePerspective(){\n eyeTicket++;","let eyeTicket=0,eyeOpening=null;\nfunction closePerspective(){\n eyeTicket++;eyeOpening=null;"],[" const ticket=++eyeTicket;\n try{"," const ticket=++eyeTicket;\n eyeOpening=ticket;\n try{"],[" }catch{\n  closePerspective();tell('当前浏览器无法开启全屏。');\n }\n};\ndocument.addEventListener('fullscreenchange',()=>{\n if(document.fullscreenElement!==worldViewport&&!mapPresentation?.native()&&(perspective||worldViewport.classList.contains('eye-level')))closePerspective();\n});"," }catch{\n  // A stale fullscreen/import failure must not close a newer camera.\n  if(ticket===eyeTicket){closePerspective();tell('当前浏览器无法开启全屏。')}\n }finally{\n  if(eyeOpening===ticket)eyeOpening=null;\n }\n};\ndocument.addEventListener('fullscreenchange',()=>{\n // Leaving fullscreen invalidates a still-loading perspective too. An\n // old import must not resurrect first person after an unrelated re-entry.\n if(document.fullscreenElement!==worldViewport&&!mapPresentation?.native()&&(eyeOpening!==null||perspective||worldViewport.classList.contains('eye-level')))closePerspective();\n});"]];
let former=candidate;
for(const [a,b] of anchors.slice().reverse()){assert.equal(former.split(b).length,2);former=former.replace(b,a)}
const build=src=>runInNewContext(`env=>{let perspective=null,dir=1,x=100,y=200,lastPaint='';const {eye,eyeToggle,worldViewport,document,mapPresentation,car,cab,bridgeRide,paused,world63OwnerPlay,stop,clearInput,tell,closeViewTools,angle,figure,blocker,roomKey,world,loadPerspective}=env;${src.replace(/await import\('[^']+'\)/,"await loadPerspective()")}return{toggle:()=>eyeToggle.onclick(),close:closePerspective,active:()=>!!perspective}}`);
function fixture(src){
 let imports=[],notice=[],disposes=0,stops=0,clears=0,listener;
 const classes=new Set(),viewport={classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},requestFullscreen:async()=>{doc.fullscreenElement=viewport;listener?.()}},
 doc={fullscreenElement:viewport,addEventListener:(k,fn)=>{if(k==='fullscreenchange')listener=fn},exitFullscreen:async()=>{doc.fullscreenElement=null;listener?.()}},
 eye={hidden:true},eyeToggle={setAttribute(){}};
 const env={eye,eyeToggle,worldViewport:viewport,document:doc,mapPresentation:{native:()=>false},car:false,cab:false,bridgeRide:false,paused:()=>false,world63OwnerPlay:true,stop:()=>stops++,clearInput:()=>clears++,tell:t=>notice.push(t),closeViewTools:()=>{},angle:()=>0,figure:()=>{},blocker:()=>false,roomKey:()=>'street',world:{},loadPerspective:()=>new Promise((resolve,reject)=>imports.push({resolve:()=>resolve({perspectiveView:()=>({dispose:()=>disposes++})}),reject:()=>reject(Error('module refused'))}))};
 return {api:build(src)(env),imports,notice,eye,setFull:on=>{doc.fullscreenElement=on?viewport:null;listener()},counts:()=>({disposes,stops,clears})};
}
async function stale(src){const f=fixture(src),a=f.api.toggle(),b=f.api.toggle();f.imports[1].resolve();await b;f.imports[0].reject();await a;return {active:f.api.active(),notice:f.notice.length,...f.counts()}}
async function reenter(src){const f=fixture(src),a=f.api.toggle();f.setFull(false);f.setFull(true);f.imports[0].resolve();await a;return {active:f.api.active(),notice:f.notice.length,...f.counts()}}
test('stale rejected import cannot dispose the newest first person camera',async()=>{
 assert.deepEqual(await stale(former),{active:false,notice:1,disposes:1,stops:0,clears:2});
 assert.deepEqual(await stale(candidate),{active:true,notice:0,disposes:0,stops:0,clears:1});
});
test('fullscreen exit and unrelated reentry do not resurrect pending view',async()=>{
 assert.deepEqual(await reenter(former),{active:true,notice:0,disposes:0,stops:0,clears:1});
 assert.deepEqual(await reenter(candidate),{active:false,notice:0,disposes:0,stops:0,clears:1});
});
test('boarding cancel, active failure and normal view switch remain unchanged, no official route stop',async()=>{
 for(const src of [former,candidate]){
  let f=fixture(src),a=f.api.toggle();f.api.close();f.imports[0].resolve();await a;
  assert.equal(f.api.active(),false);assert.equal(f.notice.length,0);assert.equal(f.counts().stops,0);
  f=fixture(src);a=f.api.toggle();f.imports[0].reject();await a;
  assert.equal(f.api.active(),false);assert.equal(f.notice.length,1);assert.equal(f.counts().stops,0);
  f=fixture(src);a=f.api.toggle();f.imports[0].resolve();await a;assert(f.api.active());await f.api.toggle();
  assert.equal(f.api.active(),false);assert.equal(f.counts().disposes,1);assert.equal(f.counts().stops,0);
 }
});
