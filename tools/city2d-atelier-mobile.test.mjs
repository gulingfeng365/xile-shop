import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {prepareHomeEditorStyle} from '../site/city2d-build-editor.js';
const get=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const css=get('city2d-build.css'),app=get('city2d.js');
function cssDom(){
 let active=null,appends=0;
 globalThis.document={getElementById:id=>active?.id===id?active:null,
  createElement:()=>Object.assign(new EventTarget(),{sheet:null,remove(){if(active===this)active=null}}),
  head:{append(link){appends++;active=link}}};
 return {link:()=>active,count:()=>appends}
}
test('preloaded official bytes and dynamically applied CSS use one packaged, versioned stylesheet',()=>{
 const build=execFileSync('python3',[fileURLToPath(new URL('./build-city2d-worker.py',import.meta.url)),'--world63-owner-rollout'],{encoding:'utf8',maxBuffer:32*1024*1024});
 const files=JSON.parse(build.match(/^const files = (.+);$/m)[1]);
 const plain=path=>gunzipSync(Buffer.from(files[path],'base64')).toString();
 const html=plain('/open-world.html'),editor=plain('/city2d-build-editor.js');
 const preloaded=html.match(/rel="preload" as="style" href="([^"]+)"/)[1];
 const apply=editor.match(/new URL\('\.(\/city2d-build\.css\?v=[^']+)'/)[1];
 assert.equal(preloaded,'/world63-assets'+apply);
 assert.match(plain('/city2d-build.css'),/env\(safe-area-inset-left,0px\)/);
});
test('cold styles do not expose the dialog early, failed or timed-out styles allow a clean next click',async()=>{
 const dom=cssDom();
 const pending=prepareHomeEditorStyle(80);let finished=false;
 pending.then(()=>{finished=true});await Promise.resolve();assert.equal(finished,false);
 assert.equal(prepareHomeEditorStyle(80),pending);assert.equal(dom.count(),1);
 dom.link().sheet={};dom.link().dispatchEvent(new Event('load'));
 assert.equal(await pending,true);
 assert.equal(await prepareHomeEditorStyle(80),true);assert.equal(dom.count(),1);
 const failed=cssDom(),request=prepareHomeEditorStyle(80);
 failed.link().dispatchEvent(new Event('error'));
 assert.equal(await request,false);assert.equal(failed.link(),null);
 assert.equal(await prepareHomeEditorStyle(1),false);assert.equal(failed.link(),null);
 const ok=prepareHomeEditorStyle(80);
 failed.link().sheet={};failed.link().dispatchEvent(new Event('load'));
 assert.equal(await ok,true);assert.equal(failed.count(),3);
});
test('official open waits for styles, stays in the room on failure, and revalidates after the await',async()=>{
 const logic=app.slice(app.indexOf('function editOfficialHome(){'),app.indexOf('function enterFloor(lot,n){'));
 for(const scenario of ['ok','failed','walk-away']){
  const note=[],opened=[],room={},ordinary={};
  let done,position='home-build-edit';
  const promise=new Promise(resolve=>{done=resolve});
  const officialHomeBuild={room,ordinary,view:{snapshot:{}},binding:{},module:{
   prepareHomeEditorStyle:()=>promise,openHomeEditor:()=>opened.push('opened')
  }};
  runInNewContext(logic+'\neditOfficialHome()', {officialHomeBuild,room,document:{hidden:false},near:()=>position,
   sameOfficialHome:()=>true,path:[],paused:()=>false,clearInput(){},tell:text=>note.push(text)});
  assert.deepEqual(opened,[]);
  if(scenario==='walk-away')position='exit';
  done(scenario!=='failed');await Promise.resolve();
  assert.deepEqual(opened,scenario==='ok'?['opened']:[]);
  assert.equal(note.length,scenario==='failed'?1:0)
 }
});
test('safe viewport limits apply to the top-layer dialog, preserving 320px portrait and a separate scroll rail',()=>{
 assert.match(css,/inset:var\(--safe-top\) var\(--safe-right\) var\(--safe-bottom\) var\(--safe-left\); margin:auto/);
 assert.match(css,/width:min\(1160px,98vw,var\(--available-width\)\)/);
 assert.match(css,/height:min\(800px,97dvh,var\(--available-height\)\)/);
 assert.match(css,/calc\(100vw - var\(--safe-left\) - var\(--safe-right\) - 4px\)/);
 assert.match(css,/calc\(100dvh - var\(--safe-top\) - var\(--safe-bottom\) - 4px\)/);
 assert.match(css,/@media\(max-width:740px\) and \(orientation:portrait\)\{[\s\S]*'room' min\(62vw,43dvh\) 'rail' minmax\(0,1fr\) 'bottom' auto/);
 assert.match(css,/#atelier aside \{grid-area:rail;overflow:auto/);
 const fit=(w,h,top,right,bottom,left)=>{
  const width=Math.min(1160,.98*w,w-left-right-4),height=Math.min(800,.97*h,h-top-bottom-4);
  return {width,height,leftGutter:left+(w-left-right-width)/2,topGutter:top+(h-top-bottom-height)/2}
 };
 assert.equal(fit(320,568,0,0,0,0).width,313.6);
 assert.equal(fit(844,390,0,0,21,47).leftGutter,49);
 assert.equal(fit(844,390,0,47,21,0).leftGutter,2);
});
