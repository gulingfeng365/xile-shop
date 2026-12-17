import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const from=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const source=from('city2d.js'),css=from('city2d.css');
const cameraSource=source.slice(source.indexOf('let eyeTicket=0;'),source.indexOf('// Travel and camera are separate:')).replace(
 "await import('./city2d-perspective.js?v=r75')","await loadPerspective()"
);
const addClasses=()=>{
 const classes=new Set();
 return {add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)}
};
async function replay(nativeFrame){
 const transition=[],events={},document={addEventListener:(k,v)=>events[k]=v};
 const eye={hidden:true},eyeToggle={setAttribute(k,v){this[k]=v}},worldViewport={classList:addClasses()};
 const route=[[7894010,8350030],[7894010,8350195]];
 const state=vm.createContext({document,eye,eyeToggle,worldViewport,world63OwnerPlay:true,
  perspective:null,car:false,cab:null,bridgeRide:false,lastPaint:'',
  angle:()=>Math.PI/4,paused:()=>false,dir:1,figure:()=>{},clearInput:()=>transition.push('clear-keys'),
  stop:()=>route.splice(0),closeViewTools(){},tell(message){throw Error(message)},mapPresentation:{native:()=>document.fullscreenElement==='frame'},
  loadPerspective:async()=>({perspectiveView:()=>({dispose:()=>transition.push('dispose')})})
 });
 worldViewport.requestFullscreen=async()=>{document.fullscreenElement=worldViewport;events.fullscreenchange()};
 document.exitFullscreen=async()=>{document.fullscreenElement=null;events.fullscreenchange()};
 if(nativeFrame)document.fullscreenElement='frame';
 vm.runInContext(cameraSource,state);
 await eyeToggle.onclick();
 assert.equal(eye.hidden,false);assert.equal(eyeToggle.textContent,'俯视地图');
 const mode={eye:worldViewport.classList.contains('eye-level'),raw:document.fullscreenElement===worldViewport};
 await document.exitFullscreen(); // Phone system exit (including the frame fullscreen mode).
 assert.equal(eye.hidden,true);assert.equal(eyeToggle.textContent,'第一人称');
 assert.equal(worldViewport.classList.contains('eye-level'),false);
 assert.equal(route.length,2,'camera switch and system exit leave the active walk intact');
 assert.deepEqual(transition,['clear-keys','dispose','clear-keys']);
 return mode
}
function rule(selector){
 const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const m=css.match(new RegExp(escaped+'\\s*\\{([^}]+)\\}'));
 assert.ok(m,'missing rule '+selector);
 return m[1];
}
const base='body[data-world63-owner-play] .world.eye-level';
const pixel=(s,re)=>{
 const m=s.match(re);assert.ok(m,s);return Number(m[1]);
};
test('an active phone walk stays compact on first-person entry and restores regular controls on system exit',async()=>{
 const direct=await replay(false),nested=await replay(true);
 assert.deepEqual(direct,{eye:true,raw:true});
 assert.deepEqual(nested,{eye:true,raw:false});
 const returnButton=rule(base+' #eyeToggle');
 const guide=rule(base+' #bearing[data-walking]:not([hidden])');
 const breath=rule(base+' #breath');
 const portraitFrame=rule('body[data-world63-owner-play] .frame[data-map-presentation] .world.eye-level');
 const clipping=rule(base+' #bearing[data-walking] #bearingCopy');
 const defaults=rule(base);
 assert.match(defaults,/--eye-safe-top:0px;--eye-safe-left:0px;--eye-safe-right:0px/);
 assert.match(rule(base+':fullscreen'),/--eye-safe-top:env\(safe-area-inset-top, 0px\).*--eye-safe-left:env\(safe-area-inset-left, 0px\).*--eye-safe-right:env\(safe-area-inset-right, 0px\)/);
 assert.match(clipping,/white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
 const left=ruleText=>pixel(ruleText,/left:calc\(var\(--eye-safe-left\) \+ (\d+)px\)/);
 const top=ruleText=>pixel(ruleText,/top:calc\(var\(--eye-safe-top\) \+ (\d+)px\)/);
 const end=pixel(guide,/right:calc\(var\(--eye-safe-right\) \+ var\(--eye-exit-reserve\) \+ (\d+)px\)/);
 const exit=pixel(portraitFrame,/--eye-exit-reserve:(\d+)px/);
 const buttonWidth=pixel(returnButton,/width:(\d+)px/);
 const guideHeight=pixel(guide,/height:(\d+)px/);
 assert.equal(guideHeight,44);
 for(const [w,safeLeft,safeRight,exitWidth] of [[320,0,0,exit],[360,0,0,exit],[390,0,0,0],[568,44,44,0]]){
  assert.ok(safeLeft+left(returnButton)+buttonWidth<safeLeft+left(guide));
  assert.ok(w-safeRight-end-exitWidth-(safeLeft+left(guide))>=44,'some real guide touch area remains without overlapping exit');
 }
 assert.ok(top(guide)+guideHeight<top(breath),'compact active guide is clear of the stamina card');
 assert.match(css,/#routeCard:not\(:has\(> :is\(#transport\.aboard\[open\],#roadStop:not\(\[hidden\]\)\)\)\)\{display:none\}/);
});
