import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {bindLakeReadout,bindSceneCondition,sceneReadoutAllowed} from '../site/city2d-scene-condition.js';

test('lake status clears immediately without touching the sampled footing or a saved return route',()=>{
 const panel={hidden:true},label={textContent:''},control={textContent:'辅助回岸',disabled:true},data={};
 const lake=bindLakeReadout(panel,label,control,data);
 const footing=Object.freeze({kind:'deep'}),route=Object.freeze({trained:false,returning:true,interactive:true});
 lake.update(footing,route);
 assert.equal(data.water,'deep');assert.equal(panel.hidden,false);
 assert.match(label.textContent,/未确认游泳能力/);
 assert.equal(control.disabled,false);assert.equal(control.textContent,'取消辅助');
 lake.clear();
 assert.deepEqual(data,{});assert.equal(panel.hidden,true);assert.equal(label.textContent,'');assert.equal(control.disabled,true);
 assert.deepEqual(route,{trained:false,returning:true,interactive:true});
 lake.update(footing,route);
 assert.equal(control.textContent,'取消辅助','the current route state still belongs to the movement system');
 lake.update({kind:'shore'},{interactive:true});
 assert.equal(data.water,'shore','an updated footing sample does not require a physical movement step');
 assert.equal(label.textContent,'湖边浅水');
 lake.update({kind:'unknown'});
 assert.deepEqual(data,{});assert.equal(panel.hidden,true);
});

test('a replaced, unavailable or hidden official role cannot leave the previous shield, health or injury visible',()=>{
 const pieces=new Map();
 for(const key of ['health','shield','protection']){
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  pieces.set(key,{meter:{dataset:{vital:key},parentElement,value:0,max:100},count,parentElement});
 }
 const injury={hidden:true,textContent:''};
 const node={hidden:true,querySelectorAll:()=>[...pieces.values()].map(q=>q.meter),querySelector:()=>injury};
 const display=bindSceneCondition(node),scope='a'.repeat(64);
 const old=Object.freeze({health:{value:70,max:100},shield:{value:21,max:42},
  protection:{value:0,max:12},injury:'minor'});
 const paint=flags=>display(sceneReadoutAllowed({formal:true,scope,...flags})?old:null);
 paint({});
 assert.equal(node.hidden,false);assert.equal(pieces.get('shield').count.textContent,'21/42');
 assert.equal(pieces.get('protection').count.textContent,'0/12');
 assert.equal(injury.textContent,'轻伤');
 for(const flags of [{hidden:true},{scope:null},{scope:'wrong-format'},{rejected:true}]){
  paint(flags);
  assert.equal(node.hidden,true);assert.equal(injury.hidden,true);
  for(const {count,parentElement} of pieces.values()){assert.equal(parentElement.hidden,true);assert.equal(count.textContent,'')}
  paint({});
  assert.equal(pieces.get('health').count.textContent,'70/100','authorized reopening uses the server value unchanged')
 }
});

test('the main game view clears on visibility and blocked entry, and updates current vitals before camera-only returns',()=>{
 const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(main,/addEventListener\('visibilitychange',clearSceneReadouts\)/);
 assert.match(main,/addEventListener\('pagehide',clearSceneReadouts\)/);
 const start=main.indexOf('function frame(t){'),end=main.indexOf('function showCourt(file){',start);
 assert.ok(start>0&&end>start);
 const frame=main.slice(start,end);
 assert.match(frame,/if\(state!=='ready'\|\|changed\)\{\s*clearSceneReadouts\(\)/);
 assert.match(frame,/if\(sceneVisible\)updateSceneCondition\([^\n]+\);\s*else clearSceneReadouts\(\)/);
 assert.ok(frame.indexOf('if(sceneVisible)updateSceneCondition')<frame.indexOf('if(exterior())'));
 assert.match(frame,/if\(passage\?\.windowSide\?\.\(\)&&trainRide\?\.windowPose\)\{\s*lakeReadout\.clear\(\)/);
 assert.match(frame,/if\(exterior\(\)\)\{\s*lakeReadout\.clear\(\)/);
 assert.match(frame,/showLakeStatus\(footing,sceneVisible\)/);
 assert.ok(!main.includes('if(waterHere)canvas.dataset.water'),'water telemetry is no longer only refreshed by movement');
});
