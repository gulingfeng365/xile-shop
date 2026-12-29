import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installCompactMapSpace} from '../site/city2d-map-hud.js';

const client=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=client.indexOf("if(e.code==='Escape'){if(passage?.windowSide?.())");
const end=client.indexOf('\n});',begin);
assert.ok(begin>=0&&end>begin,'re-evaluate current street Escape handler on source change');
const escapeTail=client.slice(begin,end);
const start=client.indexOf('function phoneWorldPresentation(');
const finish=client.indexOf('let closeViewTools=',start);
assert.ok(start>=0&&finish>start);
const immersiveSource=client.slice(start,finish);
const strictImmersive=process.env.XILE_VERIFY_IMMERSIVE_ESCAPE_SOURCE==='1';

function fixture(){
 const attrs=new Map(),events=new Map();let modal=false;
 const n=()=>{
  const attr=new Map(),ls=new Map();
  return {children:[],dataset:{},attrs:attr,focused:false,
   setAttribute:(k,v)=>attr.set(k,v),removeAttribute:k=>attr.delete(k),hasAttribute:k=>attr.has(k),
   toggleAttribute(k,on){if(on)attr.set(k,'');else attr.delete(k)},append(...children){this.children.push(...children)},
   addEventListener:(k,f)=>ls.set(k,f),contains(e){return e===this||this.children.includes(e)},
   focus(){this.focused=true},fire(k,e={}){ls.get(k)?.(e)}};
 };
 const doc={fullscreenElement:null,fullscreenEnabled:false,
  getElementById:()=>null,createElement:n,
  addEventListener(k,f){if(!events.has(k))events.set(k,[]);events.get(k).push(f)},
  querySelector:s=>s==='dialog:modal'&&modal?{}:null};
 const main=n(),play=n(),keys=n(),directions=n(),world=n();
 const hud=installCompactMapSpace({main,play,directions,keys,world,doc});
 const logs=[];
 // Native keydown travels from document to window unless propagation was
 // stopped. The actual map handler only checks paused() before this tail;
 // preventDefault alone is not a navigation guard.
 const windowEscape=new Function('e','passage','transitGuide','stop',escapeTail);
 function escape(){
  const e={code:'Escape',key:'Escape',defaultPrevented:false,stopped:false,
   preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true}};
  for(const cb of events.get('keydown')??[])cb(e);
  if(!e.stopped&&!modal)windowEscape(e,null,{cancel:()=>logs.push('cancel')},()=>logs.push('stop'));
  return e;
 }
 return {hud,logs,escape,modal:flag=>{modal=flag},doc,n};
}
test('closing key help consumes Escape instead of also cancelling the map route',()=>{
 const f=fixture();f.hud.keysToggle.fire('click');assert.equal(f.hud.keysOpen(),true);
 const key=f.escape();
 assert.equal(f.hud.keysOpen(),false);assert.equal(key.defaultPrevented,true);assert.equal(key.stopped,true);
 assert.equal(f.hud.keysToggle.focused,true);assert.deepEqual(f.logs,[]);
});
test('Escape with help closed still cancels the real navigation; open native dialogs remain in charge',()=>{
 const f=fixture();let e=f.escape();assert.equal(e.stopped,false);assert.deepEqual(f.logs,['cancel','stop']);
 f.hud.keysToggle.fire('click');f.modal(true);e=f.escape();
 assert.equal(e.stopped,false);assert.equal(f.hud.keysOpen(),true);assert.deepEqual(f.logs,['cancel','stop']);
});
async function immersiveFixture(code){
 const f=fixture(),frame=f.n(),enter=f.n(),leave=f.n(),returnFocus=f.n(),media={matches:true,addEventListener(){}};
 new Function('options',code+';return phoneWorldPresentation(options)')({frame,enter,leave,returnFocus,media,doc:f.doc,notice(){}});
 await enter.onclick();assert.equal(frame.attrs.get('data-map-presentation'),'immersive');return {...f,frame,returnFocus};
}
test('immersive fallback Escape exits presentation without dropping route',async()=>{
 if(immersiveSource.includes('e.preventDefault();exit()')){
  const old=await immersiveFixture(immersiveSource);old.escape();
  assert.equal(old.frame.hasAttribute('data-map-presentation'),false);
  assert.deepEqual(old.logs,['cancel','stop'],'actual baseline reproduces simultaneous route cancellation');
 }
 const candidate=strictImmersive?immersiveSource:immersiveSource.replace('e.preventDefault();exit()','e.preventDefault();e.stopPropagation();exit()');
 const f=await immersiveFixture(candidate);const e=f.escape();
 assert.equal(f.frame.hasAttribute('data-map-presentation'),false);assert.equal(e.stopped,true);
 assert.equal(f.returnFocus.focused,true);assert.deepEqual(f.logs,[]);
 f.escape();assert.deepEqual(f.logs,['cancel','stop']);
});
