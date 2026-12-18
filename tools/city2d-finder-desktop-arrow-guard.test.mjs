import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=map.indexOf("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement");
const end=map.indexOf("addEventListener('blur',clearInput);",start);
assert.ok(start>=0&&end>start,'production keyboard handler boundaries changed');
const handlers=map.slice(start,end);
const directions=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];

function fixture(){
 const input={tagName:'INPUT',id:'findMapDestination',type:'search',value:'原耽银行'};
 const canvas={tagName:'CANVAS',id:'game'};
 const document={activeElement:canvas};
 const listens={},down=new Set(),calls=[];
 const addEventListener=(name,fn)=>{listens[name]=fn;};
 new Function('addEventListener','document','down','calls',`
 const perspective=null,car=null,cab=null,pickingDestination=false,stickPointer={};
 const canOrbit=()=>false,paused=()=>false,indoor=()=>false;
 const leverInput=direction=>{calls.push(['lever',direction]);return false;};
 const rememberStreetView=force=>calls.push(['remember',force]);
 ${handlers}
 `)(addEventListener,document,down,calls);
 const dispatch=(kind,code)=>{
  const e={code,target:document.activeElement,defaultPrevented:false,preventDefault(){this.defaultPrevented=true}};
  listens[kind](e);
  return e;
 };
 return {input,canvas,document,down,calls,dispatch};
}

test('Finder search keeps native desktop arrows, rather than queuing walking input or moving focus',()=>{
 assert.match(map, /input\.id='findMapDestination';input\.type='search'/);
 const f=fixture();f.document.activeElement=f.input;
 for(const code of directions){
  assert.equal(f.dispatch('keydown',code).defaultPrevented,false,code);
  assert.equal(f.dispatch('keyup',code).defaultPrevented,false,code);
 }
 assert.equal(f.document.activeElement,f.input);
 assert.equal(f.input.value,'原耽银行');
 assert.equal(f.down.size,0);
 assert.deepEqual(f.calls,[]);
});

test('the same arrows still steer the desktop map and release cleanly after a focus change',()=>{
 const f=fixture();
 for(const code of directions){
  assert.equal(f.dispatch('keydown',code).defaultPrevented,true,code);
  assert.equal(f.down.has(code),true,code);
  f.document.activeElement=f.input;
  assert.equal(f.dispatch('keyup',code).defaultPrevented,false,code);
  assert.equal(f.down.has(code),false,code);
  assert.equal(f.document.activeElement,f.input);
  f.document.activeElement=f.canvas;
 }
 assert.equal(f.calls.filter(([name])=>name==='remember').length,4);
});
