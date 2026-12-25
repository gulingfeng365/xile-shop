import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const marker='/* The onboard dock consumes vertical viewport space';
const [base,patch]=css.split(marker);
const rules=(s,selector)=>[...s.matchAll(new RegExp(selector+'\\{([^}]+)\\}','g'))].map(m=>m[1]);
const last=(s,selector)=>rules(s,selector).at(-1)||'';
const px=(s,name)=>Number(new RegExp('(?:^|[;\\s])'+name+':(\\d+)px').exec(s)?.[1]);
const within=(r,width,height)=>r.x>=0&&r.y>=0&&r.x+r.w<=width&&r.y+r.h<=height;
const apart=(a,b)=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y;
const visibleHeight=viewHeight=>viewHeight-(4+36+4+44+8+6)-4;
test('R458 old orbit and v1 fullscreen placement violate the short-dock static viewport box; corrected controls fit modeled box',()=>{
 // Upper bound, not a browser measurement: 4px frame padding, 36px
 // header + 4px margin, 44px dock button + 8px dock padding + 6px
 // dock margin. Real wrapped content can reduce available space further.
 const visible=visibleHeight(200);
 assert.equal(visible,94);
 assert.equal(px(last(base,'#orbit:not\\(\\[hidden\\]\\)'),'top'),104);
 assert.ok(104>=visible);
 assert.ok(54+44>visible,'v1 fullscreen minimum tap target exceeded visible map');
 assert.ok(patch);
 const rotate=last(patch,'#orbit:not\\(\\[hidden\\]\\)');
 const zoom=last(patch,'#zoom');
 const tray=last(patch,'::after');
 const full=rules(patch,'#mapPresentationEnter:not\\(\\[hidden\\]\\)');
 assert.ok(full.length>=1);
 const r={x:px(rotate,'left'),y:px(rotate,'top'),w:52+44+48+44,h:44};
 const z={x:px(zoom,'left'),y:px(zoom,'top'),w:3*44,h:44};
 const t={x:px(tray,'left'),y:px(tray,'top'),w:px(tray,'width'),h:px(tray,'height')};
 for(const [view,height] of [[420,200],[519,200],[520,200],[640,230]]){
  const width=view-16, mapHeight=visibleHeight(height);
  const toggle={x:width-8-52,y:8,w:52,h:44};
  const fRule=view>=520&&full.length>1?full[1]:full[0];
  const f={x:px(fRule,'left'),y:px(fRule,'top'),w:px(fRule,'width')||132,h:44};
  const targets=[r,z,toggle,f];
  for(const rect of targets){
   assert.ok(rect.w>=44&&rect.h>=44);
   assert.ok(within(rect,width,mapHeight),JSON.stringify({view,rect,mapHeight}));
  }
  for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++)assert.ok(apart(targets[i],targets[j]),JSON.stringify({view,i,j}));
  assert.ok(r.x>=t.x&&z.x+z.w<=t.x+t.w&&r.y>=t.y&&r.y+r.h<=t.y+t.h);
  // On the two requested widths fullscreen is in the first row, not a
  // second row vulnerable to dock height changes.
  if(view>=520)assert.equal(f.y,r.y);
 }
});
test('side-by-side camera overrides stay within ordinary official bus passenger touch landscape',()=>{
 assert.match(patch,/@media \(pointer:coarse\) and \(orientation:landscape\) and \(min-width:420px\) and \(max-width:640px\) and \(max-height:230px\)/);
 assert.match(patch,/@media \(pointer:coarse\) and \(orientation:landscape\) and \(min-width:520px\) and \(max-width:640px\) and \(max-height:230px\)/);
 assert.equal((patch.match(/\.frame:not\(\[data-map-presentation\]\) \.world\[data-view-tools-open\]:not\(\.eye-level\):not\(\.flying\):has\(> #game\[data-passenger="公交"\]\)/g)||[]).length,5);
 assert.doesNotMatch(patch,/#silverBusHud|#world63TransitDock|display:none/);
 assert.match(base,/:is\(#zoom,#orbit\) button\{\s*width:44px;min-height:44px;height:44px/);
 assert.match(base,/#mapPresentationEnter:not\(\[hidden\]\)\{[\s\S]*?min-height:44px/);
 assert.match(patch,/#mapPresentationEnter:not\(\[hidden\]\)\{\s*top:50px;left:8px;right:auto;transform:none/);
 assert.match(patch,/#mapPresentationEnter:not\(\[hidden\]\)\{\s*top:4px;left:340px;right:auto;transform:none;min-width:88px;width:88px;white-space:nowrap/);
});
