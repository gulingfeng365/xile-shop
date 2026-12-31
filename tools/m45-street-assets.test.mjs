import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const file=name=>readFileSync(new URL('../'+name,import.meta.url));
const source=name=>file('site/three-walk/'+name).toString();

test('the ten original street models are intact and self-contained',()=>{
 const manifest=JSON.parse(file('authoring/district-integration/models.json'));
 assert.equal(Object.keys(manifest).length,10);
 for(const [name,meta] of Object.entries(manifest)){
  const bytes=file('site/three-walk/assets/'+name);
  assert.equal(bytes.length,meta.bytes,name);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256,name);
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const data=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.ok([...data.buffers,...data.images].every(row=>row.uri===undefined),name)
 }
});
test('the two street entrances agree and late imports recheck the active native view',()=>{
 const walk=source('walk.js');
 for(const page of ['site/explore.html','site/three-walk/index.html'])
  assert.match(file(page).toString(),/walk\.js\?v=m47-south/);
 assert.match(walk,/currentView=ticket=>ticket===epoch&&running&&document.fullscreenElement===view/);
 const renderer=source('renderer.js');
 assert.match(walk,/if\(!currentView\(ticket\)\|\|inside\(\)\|\|exteriorStarted\)return;/);
 assert.match(renderer,/if\(disposed\|\|!document.fullscreenElement\?\.contains\(canvas\)\)return;\s+const asset=await loadMart\(\);\s+if\(disposed\|\|!document.fullscreenElement\?\.contains\(canvas\)\)/);
 assert.match(renderer,/if\(!disposed&&document.fullscreenElement\?\.contains\(canvas\)\)stopDistrict=mountDistrict/);
 assert.match(walk,/if\(!currentView\(ticket\)\|\|!scene\)return;\s*const model=await mod\.loadCar/);
 assert.match(source('hands.js'),/poses\.dispose\(\)/);
 assert.match(source('district-assets.js'),/if \(!current\(\)\) return release\(model\)/)
});
