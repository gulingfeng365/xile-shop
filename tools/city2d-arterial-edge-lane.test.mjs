import assert from 'node:assert/strict';
import test from 'node:test';
import {corridor,rail,section} from '../site/city2d-corridors.js';
import {streetTop} from '../site/city2d-grid.js';
import {arterialEdgeLane} from './city2d-arterial-edge-lane.mjs';

// These coordinates select the actual authored west taper and adjoining
// straight tile. The endpoint poses here are synthetic, not a rerun of the
// delayed browser-frame diagnostic.
assert.equal(process.env.CITY_NATIONAL,'1','Run with CITY_NATIONAL=1.');
const row=11596;
const actual=i=>({x:i*840,y:streetTop(row),avenue:corridor(i,row)});
const edge=actual(9397),straight=actual(9398);
assert.deepEqual([edge.avenue.road,edge.avenue.edge,straight.avenue.edge],['杏林大道',-1,0]);
const y=(tile,x,d,offset)=>{
 const {mid,mix}=section(tile.avenue,x);
 return tile.y+mid+d*(36+(offset-36)*mix)
};
function center(tile,x,k=1,d=-1,residual=0){
 const offset=k===0?rail.inner:rail.outer;
 return {axis:0,d,lane:k,offset,route:'a'+row+'/1/'+k+'/'+d,
  x:tile.x+x,y:y(tile,x,d,offset)+residual,
  angle:(d>0?0:Math.PI)+Math.atan((y(tile,x+2,d,offset)-y(tile,x-2,d,offset))/4)}
}
test('actual taper, both directions: endpoints and surveyed midpoint exactly agree',()=>{
 for(const d of [-1,1]){
  const a=center(edge,d<0?330:270,1,d,.2),b=center(edge,d<0?270:330,1,d,-.2);
  const p=arterialEdgeLane(edge,a,b);
  assert.ok(p);
  for(const [f,expect] of [[0,a],[1,b]])assert.deepEqual(p(f),{x:expect.x,y:expect.y,angle:expect.angle});
  const m=p(.5),nominal=center(edge,300,1,d);
  assert.deepEqual(m,{x:nominal.x,y:nominal.y,angle:nominal.angle});
  assert.ok(Math.abs(m.y-(a.y+b.y)/2)>.5);
  assert.equal(p(-.01),null);
 }
});
test('actual adjacent straight tile and untapered run-up both fall back untouched',()=>{
 assert.equal(arterialEdgeLane(straight,center(straight,330),center(straight,270)),null);
 assert.equal(arterialEdgeLane(edge,center(edge,420),center(edge,395)),null);
});
test('wrong identity, roadway slice, vehicle or closed outer lane fail closed',()=>{
 const a=center(edge,330),b=center(edge,270);
 for(const [tile,x,z] of [
  [edge,a,{...b,route:b.route.replace('/1/1/','/2/1/')}],
  [edge,a,{...b,axis:1}],
  [edge,{...a,bus:true},b],
  [{...edge,network:{tunnel:true}},a,b],
  [{...edge,avenue:{...edge.avenue,tram:false}},a,b],
  [edge,a,center(edge,150)],
  [edge,{...a,x:edge.x+841},b],
  [edge,{...a,y:a.y+3},b],
  [edge,{...a,angle:a.angle+.2},b],
  [edge,b,a],
 ])assert.equal(arterialEdgeLane(tile,x,z),null);
});
