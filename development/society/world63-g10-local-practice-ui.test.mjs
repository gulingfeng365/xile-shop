import test from 'node:test';
import assert from 'node:assert/strict';
import {openAimPractice} from '../../site/city2d-aim-practice.js';

class EventHost{
 constructor(){this.handlers=new Map()}
 addEventListener(type,fn,options){const a=this.handlers.get(type)??[];a.push({fn,options});this.handlers.set(type,a)}
 emit(type,event={}){for(const h of this.handlers.get(type)??[]){if(!h.options?.signal?.aborted)h.fn(event)}}
}

class Element extends EventHost{
 constructor(tag){
  super();this.tag=tag;this.children=[];this.style={};this.attributes={};this.textContent='';
  this.open=false;this.isConnected=false;this.focusCalls=0;this.activeBody=null;
 }
 append(...nodes){
  this.children.push(...nodes);
  if(this.tag==='body')for(const node of nodes){node.isConnected=true;node.activeBody=this}
 }
 replaceChildren(...nodes){this.children=nodes;this.textContent=''}
 setAttribute(name,value){this.attributes[name]=value}
 showModal(){this.open=true}
 close(){this.open=false;this.onclose?.()}
 focus(){this.focusCalls++}
 remove(){
  this.isConnected=false;
  if(this.activeBody)this.activeBody.children=this.activeBody.children.filter(x=>x!==this);
 }
 getContext(){return new Proxy({}, {get:(target,key)=>target[key]??(()=>{})})}
 getBoundingClientRect(){return this.rect??{left:0,top:0,width:800,height:550}}
 setPointerCapture(){}
}

const walk=(el,fn)=>{
 if(fn(el))return el;
 for(const child of el.children){const found=walk(child,fn);if(found)return found}
};
const button=(scope,label)=>walk(scope,e=>e.tag==='button'&&(e.textContent===label||e.children.some(c=>c.textContent===label)));
const score=dialog=>walk(dialog,e=>e.tag==='strong').textContent;

function fixture(t){
 const doc=new EventHost(),window=new EventHost();
 doc.body=new Element('body');doc.hidden=false;doc.createElement=tag=>new Element(tag);
 const timers=new Map(),frames=new Map();let serial=0,ms=1,network=0;
 const restore=new Map();
 const globals={
  document:doc,window,performance:{now:()=>ms},
  setTimeout(fn){timers.set(++serial,fn);return serial},
  clearTimeout(id){timers.delete(id)},requestAnimationFrame(fn){frames.set(++serial,fn);return serial},
  cancelAnimationFrame(id){frames.delete(id)},fetch(){network++;throw Error('standalone practice cannot use network')}
 };
 for(const [k,v] of Object.entries(globals)){
  restore.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
  Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
 }
 t.after(()=>{
  for(const dialog of [...doc.body.children])dialog.close();
  for(const [k,v] of restore){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}
 });
 return {doc,window,timers,frames,next:()=>{ms+=10_000},requests:()=>network};
}

test('opening the same voluntary practice window never duplicates dialogs or timers',t=>{
 const f=fixture(t),first=openAimPractice(),control=button(first,'开火');
 assert.strictEqual(openAimPractice(),first);
 assert.equal(control.focusCalls,1);
 assert.equal(f.doc.body.children.length,1);
 const status=walk(first,e=>e.attributes.role==='status');
 assert.equal(status.attributes['aria-atomic'],'true');
 button(first,'返回').onclick();
 assert.equal(f.doc.body.children.length,0);
 assert.equal(f.timers.size,0);
 assert.equal(f.frames.size,0);
 const fresh=openAimPractice();
 assert.notStrictEqual(fresh,first);
 assert.equal(score(fresh),'命中 0 / 0');
 assert.equal(f.requests(),0);
});

test('keyboard activation counts once; synthesized pointer click does not double count',t=>{
 const f=fixture(t),d=openAimPractice(),control=button(d,'开火');
 control.onclick({detail:0});
 assert.match(score(d),/\/ 1$/);
 f.next();
 control.onclick({detail:1});
 assert.match(score(d),/\/ 1$/);
 d.close();
 control.onclick({detail:0});
 assert.match(score(d),/\/ 1$/);
 assert.equal(f.requests(),0);
});

test('visibility or close clears the active interaction and pending feedback',t=>{
 const f=fixture(t),d=openAimPractice(),e={
  code:'KeyJ',preventDefault(){},stopImmediatePropagation(){},repeat:false
 };
 f.window.emit('keydown',e);
 assert.equal(f.timers.size,1);assert.equal(f.frames.size,1);
 f.doc.hidden=true;f.doc.emit('visibilitychange');
 assert.equal(f.timers.size,0);assert.equal(f.frames.size,0);
 f.next();f.window.emit('keydown',e);
 assert.match(score(d),/\/ 1$/);
 f.doc.hidden=false;f.doc.emit('visibilitychange');
 d.close();assert.equal(f.frames.size,0);
 f.window.emit('keydown',e);assert.match(score(d),/\/ 1$/);
 assert.equal(f.requests(),0);
});

test('unmeasurable resized practice canvas leaves the session unchanged',t=>{
 const f=fixture(t),d=openAimPractice(),canvas=walk(d,e=>e.tag==='canvas');
 canvas.rect={left:0,top:0,width:0,height:0};
 canvas.emit('pointerdown',{button:0,pointerId:1,clientX:30,clientY:40,preventDefault(){}});
 assert.equal(score(d),'命中 0 / 0');
 assert.equal(f.timers.size,0);
 assert.equal(f.frames.size,0);
 assert.equal(f.requests(),0);
});
