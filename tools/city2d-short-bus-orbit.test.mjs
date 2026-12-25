import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const marker='/* The onboard dock consumes vertical viewport space';
const [base,patch]=css.split(marker);
const rule=(s,selector)=>[...s.matchAll(new RegExp(selector+'\\{([^}]+)\\}','g'))].at(-1)?.[1]||'';
const px=(s,name)=>Number(new RegExp('(?:^|[;\\s])'+name+':(\\d+)px').exec(s)?.[1]);
const within=(r,width,height)=>r.x>=0&&r.y>=0&&r.x+r.w<=width&&r.y+r.h<=height;
const apart=(a,b)=>a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y;
test('R458 short touch landscape bus transit dock clips the old second camera row; current patch keeps its 44px target visible',()=>{
 // CSS-derived upper-bound on visible map: 4px frame padding, 36px header +
 // 4px margin, 44px dock button + 8px dock padding + 6px dock margin.
 const mapTop=4+36+4+44+8+6;
 const visibleMapHeight=200-mapTop-4;
 const old=rule(base,'#orbit:not\\(\\[hidden\\]\\)');
 assert.equal(px(old,'top'),104);
 assert.ok(px(old,'top')>=visibleMapHeight,'old orbit cannot be touched in a 520x200 dock viewport');
 assert.ok(patch,'short landscape bus patch must exist');
 const rotate=rule(patch,'#orbit:not\\(\\[hidden\\]\\)');
 const zoom=rule(patch,'#zoom');
 const tray=rule(patch,'::after');
 const r={x:px(rotate,'left'),y:px(rotate,'top'),w:52+44+48+44,h:44};
 const z={x:px(zoom,'left'),y:px(zoom,'top'),w:3*44,h:44};
 const t={x:px(tray,'left'),y:px(tray,'top'),w:px(tray,'width'),h:px(tray,'height')};
 for(const view of [420,520,640]){
  const width=view-16;
  const toggle={x:width-8-52,y:8,w:52,h:44};
  assert.ok(within(r,width,visibleMapHeight));assert.ok(within(z,width,visibleMapHeight));
  assert.ok(apart(r,z));assert.ok(apart(r,toggle));assert.ok(apart(z,toggle));
  assert.ok(r.x>=t.x&&z.x+z.w<=t.x+t.w&&r.y>=t.y&&r.y+r.h<=t.y+t.h);
 }
});
test('side-by-side camera overrides are confined to ordinary official bus passenger touch landscape and leave actions unchanged',()=>{
 assert.match(patch,/@media \(pointer:coarse\) and \(orientation:landscape\) and \(min-width:420px\) and \(max-width:640px\) and \(max-height:230px\)/);
 assert.equal((patch.match(/\.frame:not\(\[data-map-presentation\]\) \.world\[data-view-tools-open\]:not\(\.eye-level\):not\(\.flying\):has\(> #game\[data-passenger="公交"\]\)/g)||[]).length,4);
 assert.doesNotMatch(patch,/#silverBusHud|#world63TransitDock|display:none/);
 assert.match(base,/:is\(#zoom,#orbit\) button\{\s*width:44px;min-height:44px;height:44px/);
 assert.match(patch,/#mapPresentationEnter:not\(\[hidden\]\)\{\s*top:54px;left:8px;right:auto;transform:none/);
});
