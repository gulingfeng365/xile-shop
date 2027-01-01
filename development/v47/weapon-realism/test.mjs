import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const window={};
runInNewContext(readFileSync(new URL('../../../site/supermarket-inspector.js',import.meta.url),'utf8'),{window});
const api=window.XileMarketInspect;
assert.equal(typeof api?.build,'function');

for(const id of ['range-starbridge-c1','range-windwatch-s2','range-grayridge-r1']){
  const faces=api.build({id,name:id,art:'sealed-sport'},false);
  const tags=faces.map(face=>face.tag);
  assert.ok(faces.length>120,id+' should contain a detailed manufactured shell');
  assert.ok(tags.filter(tag=>tag==='finish:metal').length>=20,id+' should contain metal hardware');
  assert.ok(tags.filter(tag=>tag==='finish:rubber').length>=30,id+' should contain grip and seam details');
}

console.log('weapon realism geometry passed');
