import test from 'node:test';
import assert from 'node:assert/strict';
import {tramClearance,separation} from './bus-separation.mjs';

const median={left:0,right:5000,top:-73,bottom:73};
const pose=(x,y,a=0)=>[0,x,y,a,0];
test('parallel pavement can pass a full tram corridor, a turning overhang cannot',()=>{
  assert.equal(tramClearance(pose(900,116),pose(1500,116),median),13);
  const a=pose(900,210,-Math.PI/2),b=pose(1050,116,0);
  assert.ok(tramClearance(a,a,median)>0&&tramClearance(b,b,median)>0);
  assert.equal(tramClearance(a,b,median),0);
  assert.equal(tramClearance(pose(700,400,-Math.PI/2),pose(700,-400,-Math.PI/2),median),0);
});
test('turning headings wrap around the short way and the running strip has real ends',()=>{
  const a=pose(900,116,Math.PI-.025),b=pose(900,116,-Math.PI+.025);
  assert.ok(tramClearance(a,b,median)>9);
  assert.ok(tramClearance(pose(-180,200),pose(-180,-200),median)>0);
});
test('a separation proof cannot replace the trusted manifest with mutable content',()=>{
  assert.throws(()=>separation(()=>Buffer.from('{}'),{key:'links/bus-map/manifest.json',digest:'',bytes:2},{}));
});
