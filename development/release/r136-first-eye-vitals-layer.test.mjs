import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const m=JSON.parse(await readFile(new URL('./r136-first-eye-vitals-layer-preflight.json',import.meta.url),'utf8'));
const digest=x=>createHash('sha256').update(x).digest('hex');

function testCondition(moduleSource,css,html){
 const expect=(v,m)=>{if(!v)throw Error(m)};
 const bind=new Function(moduleSource.replace(/^export /gm,'')+'\nreturn bindSceneCondition;')();
 expect(html.includes('id="world63Condition"')&&html.includes('data-vital="health"')&&html.includes('data-vital="shield"'),'actual HTML HUD missing');
 function fixture(){
  const bars=Object.fromEntries(['health','shield','protection'].map(key=>{
   const count={textContent:''}, label={hidden:true,querySelector:()=>count};
   return [key,{dataset:{vital:key},parentElement:label,value:0,max:0,count}];
  }));
  const injury={hidden:true,textContent:''};
  const panel={hidden:true,querySelectorAll:()=>Object.values(bars),querySelector:()=>injury};
  return {panel,bars,write:bind(panel)};
 }
 function z(selector){
  const from=css.indexOf(selector+'{');if(from<0)return 0;
  const contents=css.slice(from+selector.length+1,css.indexOf('}',from));
  return Number(/z-index\s*:\s*(\d+)/.exec(contents)?.[1]??0);
 }
 // Static proof for this exact sibling structure, not a browser computed style result.
 // Both sides use the same fully opaque canvas and unchanged panel binder.
 expect(/canvas\{position:absolute;inset:0;width:100%;height:100%/.test(css),'canvas dimensions changed');
 expect(/#world63Condition\{position:absolute;[^}]+pointer-events:none\}/.test(css),'original passive panel changed');
 expect(z('#eyeView:not([hidden])')===1,'expected opaque canvas layer is different');
 expect(z('.eye-level :is(#tools,#useItem,#surrender,#orderHud,#breath)')===4,'existing interactive HUD stack changed');
 expect(z('#world63Condition')===0,'top-down selector was modified');
 const view=fixture();
 view.write({health:{value:72,max:100},shield:{value:0,max:26}});
 const next={health:{value:81,max:100},shield:{value:3,max:26}};
 const health=view.bars.health,shield=view.bars.shield,worn=view.bars.protection;
 const out={readable:!view.panel.hidden&&health.count.textContent==='72/100'&&shield.count.textContent==='0/26'&&worn.parentElement.hidden,
   firstAboveOpaqueCanvas:z('.eye-level > #world63Condition')>z('#eyeView:not([hidden])'),
   firstBelowControls:z('.eye-level > #world63Condition')<z('.eye-level :is(#tools,#useItem,#surrender,#orderHud,#breath)'),
   topDownSame:z('#world63Condition')===0};
 view.write(next);
 out.sameRoleReread=health.count.textContent==='81/100'&&shield.count.textContent==='3/26';
 view.write(null);
 out.unknownRemainsHidden=view.panel.hidden&&health.parentElement.hidden&&shield.parentElement.hidden&&health.count.textContent===''&&shield.count.textContent==='';
 return out;
}
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error("asset anchor must be unique");return s.replace(a,b);};
test('development CSS only adds a first-person direct-child meter layer',async()=>{
 const revision=await readFile(new URL('../../site/city2d.css',import.meta.url),'utf8');
 const {before,after}=m.assets[0].hunk;
 const reverse=once(revision,after,before);
 assert.equal(once(reverse,before,after),revision);
 assert.match(revision,/\.eye-level > #world63Condition\{z-index:2\}/);
 assert.match(revision,/#world63Condition\{position:absolute;[^}]+pointer-events:none\}/);
});
const exactPath=process.env.XILE_EXACT_R136_WORKER;
test('pinned exact R136 source and binder: first-person stacking without changing reads', {skip:!exactPath},async()=>{
 const buf=await readFile(exactPath);assert.equal(digest(buf),m.base.workerSha256);
 const text=buf.toString('utf8');
 const use=path=>{
  const pat=new RegExp('["]'+path.replaceAll('.','\\.')+'["]\\s*:\\s*["]([A-Za-z0-9+/=]+)');
  const a=text.match(pat);assert.ok(a,path);
  return gunzipSync(Buffer.from(a[1],'base64')).toString('utf8');
 };
 const h=use('/open-world.html'),css=use('/city2d.css'),js=use('/city2d-scene-condition.js'),eye=use('/city2d-perspective.js');
 assert.equal(digest(js),m.verifiedUnmodifiedBindAndCanvas.condition);
 assert.equal(digest(eye),m.verifiedUnmodifiedBindAndCanvas.perspective);
 for(const l of m.verifiedUnmodifiedBindAndCanvas.alpha)assert.ok(eye.includes(l));
 assert.match(h,/<section class="world"[^>]+>[\s\S]*?<canvas id="eyeView"[\s\S]*?<section hidden id="world63Condition"/);
 const native={'/city2d.css':css,'/open-world.html':h}, cooked={};
 for(const {path,before,after,hunk} of m.assets){
  assert.equal(digest(native[path]),before);
  const fixed=once(native[path],hunk.before,hunk.after);
  assert.equal(digest(fixed),after);
  assert.equal(once(fixed,hunk.after,hunk.before),native[path]);cooked[path]=fixed;
 }
 assert.deepEqual(testCondition(js,css,h),m.runtime.before);
 assert.deepEqual(testCondition(js,cooked['/city2d.css'],cooked['/open-world.html']),m.runtime.after);
});
