import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const i=src.indexOf('function railJourneyHud('),j=src.indexOf('export function transport(',i);
assert.ok(i>=0&&j>i);
const build=new Function(src.slice(i,j)+';return railJourneyHud;')();
function rig(line,mode){
 let modal=false,focused=null,escapedMap=0;
 const doc={createElement(tag){return new Node(tag)},querySelector(s){return s==='dialog:modal'&&modal}};
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.dataset={};this.ownerDocument=doc}
  setAttribute(k,v){this[k]=v}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}}
  replaceChildren(...n){this.children=[];this.append(...n)}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
  dispatchEvent(e){for(const fn of this.listeners[e.type]??[])fn(e)}
  focus(){focused=this}
  querySelector(s){return s==='#game'?this.children.find(n=>n.id==='game'):null}
 }
 const world=new Node('main'),game=new Node('canvas'),input=new Node('input'),panel=new Node('section');
 game.id='game';game.dataset.cabin=mode;world.append(game,input);
 const h=build(world);h.show(panel,{name:line,to:'松泽湖站',remaining:1});
 const [bar,tray]=h.element.children,toggle=bar.children.at(-1);
 const key=(n,k='Escape')=>{
  const e={type:'keydown',key:k,target:n,defaultPrevented:false,stopped:false,
   preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true}};
  for(let cur=n;cur&&!e.stopped;cur=cur.parent)cur.dispatchEvent(e);
  if(!e.stopped)escapedMap++;
  return e;
 };
 return {h,toggle,tray,game,input,key,foc:()=>focused,escaped:()=>escapedMap,modal:v=>modal=v}
}
test('K102: touch-open options while map retains focus; Escape only closes options',()=>{
 const a=rig('K102','普通铁路');
 a.game.focus();a.toggle.onclick();
 assert.equal(a.foc(),a.game);assert.equal(a.tray.hidden,false);
 assert.equal(a.key(a.game).defaultPrevented,true);
 assert.equal(a.tray.hidden,true);assert.equal(a.foc(),a.toggle);assert.equal(a.escaped(),0);
 assert.equal(a.game.dataset.cabin,'普通铁路');assert.equal(a.h.element.hidden,false);
 assert.equal(a.key(a.game).defaultPrevented,false,'already closed keeps map key');
});
test('non-map, modal, exterior and G101 keyboard behavior unchanged',()=>{
 const a=rig('K102','普通铁路');a.toggle.onclick();
 assert.equal(a.key(a.input).defaultPrevented,false);assert.equal(a.tray.hidden,false);
 a.modal(true);assert.equal(a.key(a.game).defaultPrevented,false);assert.equal(a.tray.hidden,false);a.modal(false);
 assert.equal(a.key(a.toggle).defaultPrevented,true);assert.equal(a.tray.hidden,true);
 for(const [line,mode] of [['K102',undefined],['G101','高铁']]){
  const b=rig(line,mode);b.toggle.onclick();assert.equal(b.key(b.game).defaultPrevented,false);assert.equal(b.tray.hidden,false);
 }
});
