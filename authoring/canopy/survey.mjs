// Confirm this build still uses the same M45 anchors and footprints.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {places,mesh} from '../../site/three-walk/geometry.js';
const fixtures = {
  anchors: mesh.filter(t=>t.sprite==='tree' && t.r>.5),
  blocks: places.map(t=>[t.x,t.z,t.w,t.d,t.h]),
  lamps: mesh.filter(t=>t.sprite==='lamplight').map(t=>[t.x,t.z])
};
for (const [key,rows] of Object.entries(fixtures)) {
  const file = new URL('./'+key+'.json',import.meta.url);
  assert.deepEqual(rows,JSON.parse(readFileSync(file,'utf8')));
  console.log(key,rows.length);
}
