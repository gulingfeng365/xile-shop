// Regression for photographing the canvas the player is actually viewing.
// Local canvas and camera custody are fixtures; no network, account or file actions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = path => globalThis.__xilePhotoSources?.[path] ??
 readFileSync(new URL('../'+path,import.meta.url),'utf8');
const getExports=(s,names,env={})=>Function(...Object.keys(env),
 s.replace(/^import .+?;\s*$/gm,'').replace(/^export\s+/gm,'')+'\nreturn { '+names.join(',')+' };')(...Object.values(env));

function fixture(){
 const main=source('site/city2d.js');
 const bridge=main.match(/photoCanvas:\(\)=>([\s\S]*?),\n state:\(\)=>/)?.[1];
 const target={dataset:{},style:{},setAttribute(){},addEventListener(){},querySelectorAll(){return []},
  querySelector(s){return s===':scope > p'?intro:s===':scope > form'||s===':scope > h2'?null:this},
  append(){},after(){},focus(){},getContext:()=>new Proxy({}, {get:()=>()=>({addColorStop(){}})}),
  get firstElementChild(){return this}};
 const intro=Object.create(target),pad=Object.create(target);
 const attributes={};pad.setAttribute=(k,v)=>{attributes[k]=v};pad.getAttribute=k=>attributes[k];
 pad.removeAttribute=k=>{if(k==='title')pad.title='';delete attributes[k]};
 const shot={img:{},a:{},h2:{},shown:0,querySelector(s){return this[s]},setAttribute(k,v){this[k]=v},showModal(){this.shown++}};
 const doc={hidden:false,addEventListener(){},getElementById(id){
  return id==='useItem'?pad:id==='photo'?shot:Object.create(target)
 },createElement:()=>Object.create(target)};
 const reads=[],out={};let active=false, officialOwner=true, allowed=true, writes=0;
 const canvas={dataset:{},toDataURL(){reads.push('map');if(out.map instanceof Error)throw out.map;return out.map??'data:image/png;base64,bWFw'}};
 const eye={hidden:true,dataset:{},toDataURL(){reads.push('eye');if(out.eye instanceof Error)throw out.eye;return out.eye??'data:image/png;base64,ZXll'}};
 const select=()=>bridge
  ?Function('world63OwnerPlay','perspective','eye','canvas','return '+bridge)(officialOwner,active,eye,canvas)
  :canvas;
 const jobs=source('site/city2d-jobs.js'),{cabinetTool}=getExports(
  jobs.slice(jobs.indexOf('export const cabinetTools='),jobs.indexOf('export const loanItemName=')),['cabinetTool']);
 const {pocket}=getExports(source('site/city2d-pocket.js'),['pocket'],{
  cabinetTool,document:doc,window:{addEventListener(){}},addEventListener(){},localStorage:{getItem:()=>0},
  createOwnerFootlightMount(){return ()=>{}},bindOwnerDisplayCollection(){return {}},bindWornProtection(){return {}},
  createOfficialBackpackUse(){return ()=>{}},createOfficialNotebook(){return {current:()=>false,reset(){}}},
  setTimeout(){}
 });
 const carried={firm:11,tool:'camera',packed:false};
 const snapshot={paused:false,me:{carried}};
 const messages=[];let clears=0;
 const k=pocket(canvas,()=>allowed,m=>messages.push(m),()=>{clears++;},{
  official:true,state:()=>snapshot,post:async()=>{writes++;throw Error('unexpected action')},free:()=>true,
  photoCanvas:select
 });
 k.enable(true);k.reconcile(carried);
 return {reads,out,shot,pad,messages,fire(){pad.onclick({detail:0});},
  draw(){k.paint(target.getContext(),16,1,1,true);},
  scene(rendered=true,hidden=false,owned=true){active=true;eye.hidden=hidden;officialOwner=owned;
   if(rendered)eye.dataset.paint='1';else delete eye.dataset.paint;},
  map(){active=false;eye.hidden=true},
  orphanEye(){active=false;eye.hidden=false},
  hidePage(){doc.hidden=true},
  stow(){carried.packed=true;k.reconcile(carried)},
  notAllowed(){allowed=false;},
  verify(c){assert.equal(clears,c);assert.equal(writes,0);}
 };
}
test('normal photo still previews and saves the same local map image',()=>{
 const a=fixture();a.draw();assert.equal(a.pad.getAttribute('aria-label'),'拍摄地图');
 assert.deepEqual(a.reads,[]);a.fire();
 assert.deepEqual(a.reads,['map']);assert.equal(a.shot.img.src,'data:image/png;base64,bWFw');
 assert.equal(a.shot.h2.textContent,'地图留影');assert.equal(a.shot.a.download,'地图留影.png');
 assert.equal(a.shot.a.href,a.shot.img.src);assert.equal(a.shot.shown,1);a.verify(1);
});
test('a painted first-person view is the photo source, not the hidden map',()=>{
 const a=fixture();a.scene();a.draw();assert.equal(a.pad.getAttribute('aria-label'),'拍摄当前视野');
 assert.deepEqual(a.reads,[]);a.fire();
 assert.deepEqual(a.reads,['eye']);assert.equal(a.shot.img.src,'data:image/png;base64,ZXll');
 assert.equal(a.shot.h2.textContent,'当前视野留影');assert.equal(a.shot.a.download,'当前视野留影.png');
 assert.equal(a.shot.a.href,a.shot.img.src);assert.equal(a.shot.shown,1);a.verify(1);
});
test('a new first-person canvas cannot reuse the previous paint marker or photograph the map',()=>{
 const main=source('site/city2d.js');
 assert.match(main,/delete eye\.dataset\.paint;\s*eye\.hidden=false;/);
 const a=fixture();a.scene(false);a.fire();
 assert.deepEqual(a.reads,[]);assert.equal(a.shot.shown,0);assert.match(a.messages[0],/当前视角还没画出来/);a.verify(0);
});
test('an export failure does not replace the previous preview or open a broken photo',()=>{
 const a=fixture();a.fire();const old=a.shot.img.src;a.scene();
 a.out.eye=new Error('canvas export temporarily unavailable');a.fire();
 a.out.eye='data:,';a.fire();
 assert.deepEqual(a.reads,['map','eye','eye']);assert.equal(a.shot.shown,1);
 assert.equal(a.shot.img.src,old);assert.equal(a.shot.a.href,old);assert.equal(a.shot.h2.textContent,'地图留影');
 assert.equal(a.messages.length,2);a.verify(1);
});
test('the legacy eye view uses its own drawn image, then returns to map only after closing',()=>{
 const a=fixture();a.scene(true,false,false);a.fire();assert.deepEqual(a.reads,['eye']);
 a.map();a.fire();assert.deepEqual(a.reads,['eye','map']);a.verify(2);
});
test('hidden or inconsistent active view does not fall back to the map',()=>{
 for(const setup of [a=>a.scene(true,true),a=>a.orphanEye(),a=>{a.scene();a.hidePage()},a=>{a.scene();a.notAllowed()}]){
  const a=fixture();setup(a);a.fire();assert.deepEqual(a.reads,[]);assert.equal(a.shot.shown,0);a.verify(0);
 }
});

test('stowing the camera clears only its own action label',()=>{
 const a=fixture();a.draw();assert.equal(a.pad.title,'拍摄地图');
 a.stow();a.draw();assert.equal(a.pad.title,'');assert.equal(a.pad.getAttribute('aria-label'),'使用手持物品');
 assert.deepEqual(a.reads,[]);a.verify(0);
});
