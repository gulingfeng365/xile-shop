// Native Node regression for the exact camera input handlers, without
// rendering the scene or affecting player movement or any production state.
// Run with: node --experimental-vm-modules --test tools/world63-perspective-touch-lifecycle.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../site/city2d-perspective.js',import.meta.url),'utf8');
// Load the real source unchanged. The camera event path only needs the
// canvas; static render imports are stubs and frame() is never invoked.
const imports=new Map();
for(const m of source.matchAll(/^import\s+\{([^}]+)\}\s+from\s+'([^']+)'/gm)){
 imports.set(m[2],m[1].split(',').map(s=>s.trim().split(/\s+as\s+/)[0]));
}
const module=new vm.SourceTextModule(source);
await module.link(async spec=>{
 const names=imports.get(spec);assert.ok(names,'unexpected import '+spec);
 return new vm.SyntheticModule(names,function(){
  for(const name of names)this.setExport(name,name==='heightFactor'?()=>1:0)
 })
});
await module.evaluate();
const {perspectiveView}=module.namespace;

function setup(){
 const owned=new Set(),released=[],attempts=[];
 const canvas={
  getContext(){return{}},
  setPointerCapture(id){
   attempts.push(id);
   if(id===999)throw Error('pointer no longer active');
   owned.add(id)
  },
  hasPointerCapture(id){return owned.has(id)},
  releasePointerCapture(id){released.push(id);owned.delete(id)}
 };
 const view=perspectiveView(canvas,{initial:0});
 const emit=(type,pointerId,clientX=0,button=0)=>canvas['on'+type]?.({type,pointerId,clientX,button,pointerType:'touch'});
 const angle=expected=>assert.ok(Math.abs(view.heading()-expected)<1e-10,'camera angle='+view.heading()+'; expected '+expected);
 return {canvas,owned,released,attempts,view,emit,angle};
}
test('two fingers retain independent capture: wrong pointer move/cancel/lost cannot end turning',()=>{
 const t=setup();
 t.emit('pointerdown',12,100);
 t.emit('pointermove',12,110);t.angle(.07);
 t.emit('pointerdown',11,300);
 t.emit('pointermove',11,320);
 t.emit('pointerup',11);t.emit('pointercancel',11);t.emit('lostpointercapture',11);
 t.emit('pointermove',12,120);t.angle(.14);
 assert.deepEqual(t.attempts,[12]);assert.deepEqual(t.released,[]);
});
test('up and cancel end only the owned pointer; late old lost-capture cannot end a later drag',()=>{
 const t=setup();
 t.emit('pointerdown',12,100);
 t.emit('pointerup',12);
 t.emit('pointerdown',13,200);
 t.emit('lostpointercapture',12);
 t.emit('pointermove',13,210);t.angle(.07);
 t.emit('pointercancel',13);
 t.emit('pointermove',13,280);t.angle(.07);
 t.emit('pointerdown',14,300);
 t.emit('pointermove',14,310);t.angle(.14);
 assert.deepEqual(t.released,[12,13]);
});
test('failed capture and secondary mouse button do not lock the camera',()=>{
 const t=setup();
 assert.doesNotThrow(()=>t.emit('pointerdown',999,10));
 t.emit('pointerdown',15,15,2);
 t.emit('pointerdown',16,20);
 t.emit('pointermove',16,30);t.angle(.07);
 assert.deepEqual(t.attempts,[999,16]);
});
test('unmount releases current capture and removes all of its handlers',()=>{
 const t=setup();
 t.emit('pointerdown',12,100);
 t.view.dispose();
 assert.deepEqual(t.released,[12]);
 for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])assert.equal(t.canvas['on'+event],null);
 t.emit('pointermove',12,130);t.angle(0);
});
