import test from 'node:test';
import assert from 'node:assert/strict';
import {pedestrianRoadPlace,boulevardSideZebraY} from '../site/city2d-streets.js';
import {rail} from '../site/city2d-corridors.js';
const tile={x:840,y:720,dy:160};
const at=(t,x,y)=>pedestrianRoadPlace(t,t.x+x,t.y+y);

test('ordinary zebra bands use painted strips, including gaps, not any junction or stop line',()=>{
 assert.equal(at(tile,526,476),'zebra');
 assert.equal(at(tile,400,334),'zebra');
 assert.equal(at(tile,548,476),'road');
 assert.equal(at(tile,440,470),'road');
 assert.equal(at(tile,500,550),null);
 assert.equal(at({...tile,place:{promenade:true}},420,432),'zebra');
 assert.equal(at({...tile,rural:true},526,476),'road');
 assert.equal(at({...tile,lake:true},526,476),null);
});
test('boulevard side-street crossing corresponds to full painted band; road center and off-road differ',()=>{
 for(const tram of [false,true]){
  const t={...tile,avenue:{tram,city:0}};
  const y=boulevardSideZebraY(t.avenue,1);
  assert.equal(at(t,380,y),'zebra');
  assert.equal(at(t,488,y),'zebra');
  assert.equal(at(t,490,y),'road');
  assert.equal(at(t,600,rail.mid+100),'road');
  assert.equal(at({...t,network:{tunnel:true}},380,y),null);
 }
});
