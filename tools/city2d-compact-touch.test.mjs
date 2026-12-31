import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../site/open-world.html',import.meta.url),'utf8');
const start=css.indexOf('/* Official compact map HUD.');
const mobile=css.slice(start,css.indexOf('#world63Lake:not([hidden])',start));
const rule=name=>new RegExp(name+'\\{([^}]+)\\}').exec(mobile)?.[1]||'';
const px=(str,key)=>Number(new RegExp('(?:^|[;\\s])'+key+':(\\d+)px').exec(str)?.[1]);
const desktopLeft=css.indexOf('.eye-level #tools #eyeToggle');
const box=(width,right,top,w,h)=>({x:width-right-w,y:top,w,h});
const fit=(r,p)=>r.x>=p.x&&r.y>=p.y&&r.x+r.w<=p.x+p.w&&r.y+r.h<=p.y+p.h;
const apart=(a,b)=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y;
test('at 320 and 390 viewport widths all 8 taps fit the same shallow tray with no overlap',()=>{
 const surface=rule('::after');
 const zoom=rule('#zoom'),orbit=rule('#orbit:not\\(\\[hidden\\]\\)');
 assert.match(mobile,/not\(\.eye-level\):not\(\.flying\)::after/);
 assert.match(mobile,/:is\(#zoom,#orbit\) button\{[\s\S]*?width:44px;min-height:44px;height:44px/);
 for(const view of [320,390]){
  const w=view-24,p=box(w,px(surface,'right'),px(surface,'top'),px(surface,'width'),px(surface,'height'));
  const parentRight=12;
  const parts=[box(w,px(zoom,'right'),px(zoom,'top'),3*44,44),
   box(w,parentRight,px(orbit,'top'),4*44,44)];
  assert.ok(p.x>=0&&p.y+p.h<152);
  assert.ok(parts.every(r=>fit(r,p)));
  assert.ok(parts.every((r,i)=>parts.slice(i+1).every(q=>apart(r,q))));
 }
});
test('desktop/fullscreen layout and all native map actions kept; visible footprint shrinks without shrinking targets',()=>{
 for(const id of ['zoomOut','zoomReset','zoomIn','turnLeft','north','turnRight','facadeFade','eyeToggle','stick','run','jump','everyday','quick','trip','streetBoard','vehicle'])
  assert.match(html,new RegExp('id="'+id+'"'));
 // Owner mode uses the native street interaction, and hides the fixture menu.
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(js,/\$\('mobility'\)\.hidden=world63OwnerPlay/);
 assert.match(js,/board\.textContent='下车'/);
 assert.ok(desktopLeft>=0&&desktopLeft<start);
 assert.match(mobile,/\.world:not\(\.eye-level\)\{--pad:72px\}/);
 assert.match(mobile,/#thumb :is\(#run,#jump,#everyday,#quick\)\{[\s\S]*?width:44px;height:44px;min-width:44px;min-height:44px;[\s\S]*?background-clip:content-box/);
 assert.match(mobile,/\[aria-expanded=true\]/);
 assert.match(mobile,/not\(\[data-view-tools-open\]\) :is\(#zoom,#orbit\)\{display:none\}/);
 assert.match(html,/<div id="tools">[\s\S]*id="eyeToggle"/);
});
