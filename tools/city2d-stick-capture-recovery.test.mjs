import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readStickGeometry,stickFromDelta} from '../site/city2d-map-hud.js';

const actual=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const take=(a,b)=>{const i=actual.indexOf(a),j=actual.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,'re-evaluate source extraction after refactor');
 return actual.slice(i,j);
};
const actualHandlers=take('stickEl.onpointerdown=e=>','// Follow the resident');
const handlers=actualHandlers;
const release=take("function release(){leverChoice","function clearInput(){");
const joystick=take("function joystick(e){","stickEl.onpointerdown=e=>");

function fixture(captureScenario){
 return new Function('captureScenario','readStickGeometry','stickFromDelta',`
  let mapEntryPainted=true,stickPointer=null,stick=[0,0],leverChoice='',saved=0,held=null;
  const style={transform:''},attempts=[],stickEl={firstElementChild:{style},
   getBoundingClientRect:()=>({width:100,height:100,left:0,top:0}),
   setPointerCapture(id){
    attempts.push(id);const outcome=captureScenario(id);
    if(outcome==='throw')throw new DOMException('pointer no longer active','NotFoundError');
    if(outcome==='noop')return;
    held=id;
   },hasPointerCapture:id=>held===id};
  const stickViewport={sync(){}};
  const leverInput=()=>{},rememberStreetView=()=>{saved++};
  ${release}
  ${joystick}
  ${handlers}
  return {send(type,id,x=90,y=50){
   if(['pointercancel','pointerup','lostpointercapture'].includes(type)&&held===id)held=null;
   try {stickEl['on'+type]({pointerId:id,clientX:x,clientY:y});}catch(e){return e.name}
  },state:()=>({owner:stickPointer,stick,attempts:attempts.slice(),held,saved,transform:style.transform})};
 `)(captureScenario,readStickGeometry,stickFromDelta);
}

for(const outcome of ['throw','noop'])test('capture '+outcome+' leaves no stale owner or held move; next valid touch works',()=>{
 const f=fixture(id=>id===1?outcome:'success');
 const failure=f.send('pointerdown',1);
 assert.equal(failure,undefined,'event handler absorbs expired browser pointer');
 assert.equal(f.state().owner,null);
 assert.deepEqual(f.state().stick,[0,0]);assert.equal(f.state().held,null);
 f.send('pointerdown',2);
 assert.deepEqual(f.state().attempts,[1,2]);assert.equal(f.state().owner,2);
 assert.deepEqual(f.state().stick,[1,0]);
 // stale pointer event must not interrupt the replacement.
 f.send('lostpointercapture',1);assert.equal(f.state().owner,2);
 f.send('pointerup',2);assert.equal(f.state().owner,null);assert.equal(f.state().saved,1);
 assert.deepEqual(f.state().stick,[0,0]);assert.equal(f.state().transform,'');
});
test('motion, non-owning second finger, pointercancel and duplicate lost-capture preserve old release semantics',()=>{
 const f=fixture(()=> 'success');
 f.send('pointerdown',3,50,50);assert.deepEqual(f.state().stick,[0,0]);assert.equal(f.state().owner,3);
 f.send('pointermove',3,90,50);assert.deepEqual(f.state().stick,[1,0]);
 f.send('pointerdown',4);assert.deepEqual(f.state().attempts,[3]);
 f.send('pointercancel',4);assert.equal(f.state().owner,3);
 f.send('pointercancel',3);assert.equal(f.state().owner,null);assert.equal(f.state().saved,1);
 f.send('lostpointercapture',3);assert.equal(f.state().saved,1);
 f.send('pointerdown',4);assert.equal(f.state().owner,4);
});
