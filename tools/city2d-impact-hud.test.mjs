import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {applyImpactVitals,recoverImpactActor} from '../site/city2d-vehicle-impact.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const hud=src.slice(src.indexOf('const hurt=playerImpact'),src.indexOf('armory.drawReticle('));
function draw(playerImpact,time,data){
 const flash={dataset:{}};
 runInNewContext(hud,{playerImpact,data,combat:{hits:new Map()},online:null,
  $:id=>id==='playerHitFlash'?flash:null,performance:{now:()=>time}});
 return flash;
}
const sample={now:1802480205842,me:{health:100}};
for(const [speed,label] of [[65,'轻伤'],[100,'重伤'],[200,'倒地']]){
 test('local vehicle impact uses monotonic seconds: '+label,()=>{
  const {actor}=applyImpactVitals({health:100,vitals:{natural:30}},speed,1500);
  assert.equal(draw(actor,1500,sample).textContent,label+' · 10秒');
  assert.equal(draw(actor,3500,undefined).textContent,label+' · 8秒');
  assert.equal(draw(actor,11499,sample).textContent,label+' · 1秒');
  assert.equal(recoverImpactActor(actor,11500).applied,true);
  assert.equal(draw(null,11500,sample).hidden,true);
 });
}
test('server damage keeps its world-clock duration and scene label',()=>{
 const me={health:82,combatRecoverAt:sample.now+150000,sceneCondition:{injury:'major'}};
 assert.equal(draw(null,1300,{...sample,me}).textContent,'重伤 · 3秒');
});
