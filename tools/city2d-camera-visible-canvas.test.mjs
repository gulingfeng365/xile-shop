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
 const shot={img:{},a:{},shown:0,querySelector(s){return this[s]},showModal(){this.shown++}};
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
 return {reads,out,shot,messages,fire(){pad.onclick({detail:0});},
  scene(rendered=true,hidden=false,owned=true){active=true;eye.hidden=hidden;officialOwner=owned;
   if(rendered)eye.dataset.paint='1';else delete eye.dataset.paint;},
  notAllowed(){allowed=false;},
  verify(c){assert.equal(clears,c);assert.equal(writes,0);}
 };
}
test('normal photo still previews and saves the same local map image',()=>{
 const a=fixture();a.fire();
 assert.deepEqual(a.reads,['map']);assert.equal(a.shot.img.src,'data:image/png;base64,bWFw');
 assert.equal(a.shot.a.href,a.shot.img.src);assert.equal(a.shot.shown,1);a.verify(1);
});
test('a painted first-person view is the photo source, not the hidden map',()=>{
 const a=fixture();a.scene();a.fire();
 assert.deepEqual(a.reads,['eye']);assert.equal(a.shot.img.src,'data:image/png;base64,ZXll');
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
 assert.equal(a.shot.img.src,old);assert.equal(a.shot.a.href,old);
 assert.equal(a.messages.length,2);a.verify(1);
});
test('legacy, closed and unavailable situations do not photograph the hidden eye canvas',()=>{
 for(const [owned,hidden] of [[false,false],[true,true]]){
  const a=fixture();a.scene(true,hidden,owned);a.fire();assert.deepEqual(a.reads,['map']);a.verify(1);
 }
 const a=fixture();a.scene();a.notAllowed();a.fire();assert.deepEqual(a.reads,[]);a.verify(0);
});
