import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../development/society/world63-isolated-water-vitals-provenance.mjs';
import {readIsolatedCommittedCondition} from '../development/society/world63-isolated-committed-condition-presenter.mjs';
import {bindSceneCondition,bindWornProtection} from '../site/city2d-scene-condition.js';

const source=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const parent=source('./world63-isolated-water-vitals.test.mjs');
const start=parent.indexOf('const who='),end=parent.indexOf('\ntest(',start);
assert.ok(start>=0&&end>start);
const {fixture,who,nonce,sourceRef,session,topology}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(start,end)+';return {fixture,who,nonce,sourceRef,session,topology};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const inherited=source('./world63-isolated-water-vitals-provenance.test.mjs');
const boundary=inherited.indexOf('const clock='),stop=inherited.indexOf('\ntest(',boundary);
assert.ok(boundary>=0&&stop>boundary);
const witness=Function('who','nonce','sourceRef','session','topology',inherited.slice(boundary,stop)+';return witness;')(
 who,nonce,sourceRef,session,topology);
function hud(){
 const all=['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,parentElement,count};
 });
 const injury={hidden:true,textContent:''},panel={hidden:true,querySelectorAll:()=>all,querySelector:()=>injury};
 return {all,injury,panel,bind:bindSceneCondition(panel)};
}
const scope={...who,session,revision:8,worldMs:1500};

test('exact committed version feeds the old HUD/backpack contract, never replay or private history',t=>{
 const f=fixture(t),surface=hud(),gear={hidden:true,textContent:''},backpack=bindWornProtection(gear);
 f.put();witness(f.db);
 assert.equal(readIsolatedCommittedCondition(f.db,scope,nonce),null);
 assert.equal(f.apply().ok,true);
 const before=f.state();
 const value=readIsolatedCommittedCondition(f.db,scope,nonce);
 assert.deepEqual(value,{health:{value:1,max:100},shield:{value:6,max:36},swimTrained:false,
  injury:'requires-care',protection:{value:6,max:6}});
 surface.bind(value);
 backpack.update({me:{sceneCondition:value}},scope.scope);
 assert.deepEqual(surface.all.map(x=>x.count.textContent),['1/100','6/36','6/6']);
 assert.equal(surface.injury.textContent,'需要救助');
 assert.equal(gear.textContent,'已穿戴防具 · 耐久 6/6');
 assert.deepEqual(f.state(),before);assert.equal(f.count(),1);
 for(const moved of [{cid:'later-character'},{generation:3},{revision:7},{worldEpoch:'later-world'},
  {session:'different-fixture-session'},{scope:'b'.repeat(64)}]){
  const denied=readIsolatedCommittedCondition(f.db,{...scope,...moved},nonce);
  assert.equal(denied,null);surface.bind(denied);backpack.update(null,null);
  assert.equal(surface.panel.hidden,true);assert.equal(gear.hidden,true);
 }
 f.db.exec('UPDATE fixture_vital_actor SET revision=9');
 assert.equal(readIsolatedCommittedCondition(f.db,{...scope,revision:9},nonce),null,'old receipt cannot repopulate after newer committed row');
});
test('withdrawn issued item clears only its presentation bonus from committed healthy-floor view',t=>{
 const f=fixture(t);f.put();witness(f.db);assert.equal(f.apply().ok,true);
 const snapshot=f.state();f.db.exec("UPDATE fixture_vital_issued SET status='withdrawn'");
 assert.deepEqual(readIsolatedCommittedCondition(f.db,scope,nonce),
  {health:{value:1,max:100},shield:{value:0,max:30},swimTrained:false,injury:'requires-care'});
 assert.deepEqual(snapshot,f.state());assert.equal(f.count(),1);
});
