import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');

test('a failed capture cannot leave a held stick, turn or brake in either street',()=>{
 for(const name of ['explore-stick.js','three-walk/explore-stick.js']){
  const stick=read(name);
  assert.match(stick,/try\{base\.setPointerCapture\(event.pointerId\)\}catch\{stop\(null\);return\}\s*pointer=event.pointerId;state.active=true/);
  assert.match(stick,/if\(event&&event.pointerId!==pointer\)return/)
 }
 for(const name of ['explore.js','three-walk/walk.js']){
  const source=read(name);
  assert.match(source,/try\{canvas\.setPointerCapture\(e.pointerId\)\}catch\{return\}\s*drag=\{id:e.pointerId/);
  assert.match(source,/driveBrake\.setPointerCapture\(e.pointerId\);(?:brakePointer|brakingPointer)=e.pointerId/)
 }
});
test('the street opens before the pad import and the embedded round stays free',()=>{
 const walk=read('three-walk/walk.js');
 const pad=read('three-walk/action-pad.js');
 const range=read('range.js');
 assert.match(walk,/\$\('hud'\)\.hidden=false;[\s\S]+import\('\.\/action-pad\.js\?v=south-pad2'\)[\s\S]+if\(currentView\(ticket\)&&scene\)pad=mountPad/);
 assert.match(pad,/e\.isTrusted&&e\.pointerType==='touch'&&secondary\.get\(e\.pointerId\)/);
 assert.match(pad,/if\(orientationOwner!==owner\)return/);
 assert.match(pad,/game.src='\/range\?quick=1'/);
 assert.match(range,/const paid=\(\)=>!quick&&round\.isGear/);
 assert.match(range,/if\(!quick\)\{\s*stock\.watch\(\);loadGear\(\)/);
 for(const page of ['range.html','duel.html','explore-legacy.html'])
  assert.match(read(page),/range\.js\?v=south-pad2/)
});
