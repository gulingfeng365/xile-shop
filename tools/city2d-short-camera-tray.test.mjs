import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const from=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const css=from('city2d.css');
const aside=css.slice(css.indexOf('/* Keep short horizontal fullscreen controls beside'));
const short=css.slice(css.indexOf('/* On short horizontal displays'),css.indexOf('#world63Lake:not([hidden])'));
const controls=css.slice(css.indexOf('/* Official compact map HUD'),css.indexOf('#world63Lake:not([hidden])'));
const scalar=(str,regex)=>{
 const m=regex.exec(str);assert.ok(m,'missing measured rule '+regex);return Number(m[1]);
};
const box=(view,right,top,w,h)=>({x:view-right-w,y:top,w,h});
const apart=(a,b)=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y;
test('same short mobile fullscreen controls are reachable beside, not underneath, the opened rotate controls',()=>{
 assert.match(short,/@media\(pointer:coarse\) and \(orientation:landscape\) and \(max-height:340px\)/);
 const xLimit=scalar(short,/--short-view-shift:clamp\(0px,calc\(100% - (\d+)px\),108px\)/);
 const xMax=scalar(short,/--short-view-shift:clamp\(0px,calc\(100% - \d+px\),(\d+)px\)/);
 const sideSmall=scalar(aside,/grid-template-columns:minmax\(0,1fr\) clamp\((\d+)px,23vw,184px\)/);
 const sideLarge=scalar(aside,/grid-template-columns:minmax\(0,1fr\) clamp\(126px,23vw,(\d+)px\)/);
 const oldZoomX=scalar(controls,/#zoom\{top:58px;right:(\d+)px\}/);
 const oldZoomY=scalar(controls,/#zoom\{top:(\d+)px;right:56px\}/);
 const oldOrbitY=scalar(controls,/#orbit:not\(\[hidden\]\)\{top:(\d+)px\}/);
 const oldOrbitX=scalar(controls,/:is\(#zoom,#orbit\)\{\s*right:(\d+)px/);
 const north=scalar(css,/#orbit #north\{width:(\d+)px/);
 const unit=scalar(controls,/:is\(#zoom,#orbit\) button\{\s*width:(\d+)px/);
 const viewBase=scalar(css,/\.world\{--pad:90px;--inset:10px;--base:(\d+)px/);
 const inset=scalar(css,/\.world\{--pad:90px;--inset:(\d+)px;--base:63px/);
 const stick=scalar(controls,/\.world:not\(\.eye-level\)\{--pad:(\d+)px/);
 const thumbGap=scalar(css,/\.world #thumb:not\(\[hidden\]\)\{grid-template-columns:repeat\(2,44px\);gap:(\d+)px/);
 const trayWidth=scalar(controls,/::after\{[^}]*width:(\d+)px/)+2;
 assert.match(short,/#zoom\{\s*right:calc\(56px \+ var\(--short-view-shift\)\)/);
 assert.match(short,/:is\(#orbit:not\(\[hidden\]\),#eyeToggle:not\(\[hidden\]\),#mapPresentationEnter:not\(\[hidden\]\)\)\{\s*right:calc\(12px \+ var\(--short-view-shift\)\)/);
 assert.match(short,/::after\{\s*right:calc\(8px \+ var\(--short-view-shift\)\)/);
 for(const [viewport,height,sideInset,verticalInset] of [[568,260,0,10],[667,244,30,10],[844,254,44,24]]){
  const side=Math.max(sideSmall,Math.min(sideLarge,.23*viewport)),w=viewport-2*sideInset-side-2,h=height-verticalInset;
  const width=2*unit+thumbGap;
  const thumb=box(w,inset,h-viewBase-width,width,width);
  const joystick={x:inset,y:h-viewBase-stick,w:stick,h:stick};
  const rows=shift=>[
   box(w,oldZoomX+shift,oldZoomY,3*unit,unit),
   box(w,oldOrbitX+shift,oldZoomY,unit,unit),
   box(w,oldOrbitX+shift,oldOrbitY,3*unit+north,unit)
  ];
  const before=rows(0),shift=Math.max(0,Math.min(xMax,w-xLimit)),after=rows(shift);
  assert.ok(before.some(r=>!apart(r,thumb)),'baseline includes a real button overlap');
  assert.ok(after.every(r=>apart(r,thumb)&&apart(r,joystick)),'both steering zones and both camera rows are separate');
  const panel=box(w,8+shift,56,trayWidth,96);
  assert.ok(after.every(r=>r.x>=panel.x&&r.x+r.w<=panel.x+panel.w),'all turn/zoom actions stay inside the same tray');
 }
 assert.equal((from('open-world.html').match(/id="trip"/g)??[]).length,1);
 assert.doesNotMatch(short,/#viewToolsToggle\{|:is\([^)]*#trip/);
});
