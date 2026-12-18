import test from 'node:test';
import assert from 'node:assert/strict';
import {bindRangeFieldPreview,ownsFieldPreview} from '../site/range-field-cue-preview.js';

const tick=()=>new Promise(setImmediate);
const owner=['range-glow-launcher'];

function fake(readOwned,active=()=>true){
 const queue=new Map(),paint=[],doc={createElement:make};
 let sequence=0;
 function make(tag){
  const listeners=new Map();
  return {tag,ownerDocument:doc,children:[],hidden:true,open:false,value:'burst-orbit',textContent:'',
   addEventListener(name,f){listeners.set(name,f)},invoke(name){return listeners.get(name)?.()},
   append(...rest){this.children.push(...rest)}}
 }
 const c={filter:'none'};
 for(const f of ['clearRect','save','translate','stroke','restore','rotate','strokeRect','ellipse','beginPath','lineTo','moveTo','fill','closePath'])
  c[f]=(...args)=>paint.push([f,...args]);
 const host=make('details'),canvas=make('canvas'),choice=make('select'),button=make('button'),status=make('p');
 canvas.getContext=()=>c;canvas.width=240;canvas.height=100;
 const binding=bindRangeFieldPreview({host,canvas,choice,button,status,readOwned,active,
  frame(f){const i=++sequence;queue.set(i,f);return i},cancel(i){queue.delete(i)}});
 function at(t){const f=[...queue.values()][0];queue.clear();f?.(t)}
 return {host,choice,button,status,queue,paint,binding,at};
}

test('only an existing signed-in inventory result with the real pure-display SKU offers twenty visual samples',async()=>{
 let reads=0;
 const app=fake(async()=>{reads++;return owner});
 assert.equal(ownsFieldPreview(['range-starbridge-c1']),false);
 app.binding.setOwned(['range-starbridge-c1']);
 assert.equal(app.host.hidden,true);
 app.host.open=true;
 await app.button.invoke('click');
 assert.equal(reads,0);
 app.binding.setOwned(owner);
 assert.equal(app.host.hidden,false);
 assert.deepEqual(app.choice.children.map(g=>g.children.length),[5,5,5,5]);
 app.host.open=true;
 await app.button.invoke('click');
 assert.equal(reads,1);
 app.at(100);app.at(220);
 assert.ok(app.paint.some(([kind])=>kind==='stroke'));
 assert.match(app.status.textContent,/仅预览：焰环.*不消耗物品/);
 app.at(1800);
 assert.equal(app.queue.size,0);
});

test('expiry and account recheck hide the page-local preview without drawing',async()=>{
 const app=fake(async()=>[]);
 app.binding.setOwned(owner);app.host.open=true;
 await app.button.invoke('click');
 assert.equal(app.host.hidden,true);
 assert.equal(app.queue.size,0);
 assert.equal(app.paint.some(([kind])=>kind==='stroke'),false);
});

test('a late authenticated result after page revocation is discarded',async()=>{
 let finish;
 const pending=new Promise(resolve=>{finish=resolve});
 const app=fake(()=>pending);
 app.binding.setOwned(owner);app.host.open=true;
 void app.button.invoke('click');
 assert.match(app.status.textContent,/正在核对/);
 app.binding.setOwned([]);
 finish(owner);await tick();
 assert.equal(app.host.hidden,true);
 assert.equal(app.queue.size,0);
 assert.equal(app.paint.some(([kind])=>kind==='stroke'),false);
});
