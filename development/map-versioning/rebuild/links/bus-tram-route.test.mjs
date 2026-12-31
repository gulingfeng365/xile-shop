import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {retryList} from './bus-tram-build.mjs';
import {preferredCrossing} from './bus-tram-route.mjs';

const review=rows=>{
  const bytes=Buffer.from(rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
  return {bytes,digest:createHash('sha256').update(bytes).digest('hex')};
};
test('only an exact prior planning log can narrow the second search',()=>{
  const list=[{key:'links/bus-map/r-0081.json'},{key:'links/bus-map/r-0093.json'}];
  const rows=[{i:0,id:'0081',status:'candidate'},{i:1,id:'0093',status:'investigate',reason:'unresolved-road'}];
  const p=review(rows);
  assert.deepEqual(retryList(list,p),list.slice(1));
  assert.throws(()=>retryList(list,{...p,digest:'old'}));
  assert.throws(()=>retryList(list,review(rows.slice(1))));
  assert.throws(()=>retryList(list,review(rows.toReversed())));
  assert.throws(()=>retryList(list,review([rows[0],{...rows[1],reason:'unauthorised'}])));
});
test('a median detour chooses a through gap or the same-direction lane and a clear turning side',()=>{
  const [east,south,west,north]=[0,1,2,3];
  for(let ix=0;ix<72;ix++){
    for(const d of [north,east,south,west]){
      assert.equal(preferredCrossing(ix,d,west),false);
      assert.equal(preferredCrossing(ix,west,d),false);
    }
    assert.equal(preferredCrossing(ix,north,north),ix%3===2);
    assert.equal(preferredCrossing(ix,south,south),ix%3===2);
    assert.equal(preferredCrossing(ix,north,east),true);
    assert.equal(preferredCrossing(ix,east,south),true);
    assert.equal(preferredCrossing(ix,east,north),ix%3!==1);
    assert.equal(preferredCrossing(ix,south,east),ix%3!==0);
    assert.equal(preferredCrossing(ix,east,east),true);
  }
});
