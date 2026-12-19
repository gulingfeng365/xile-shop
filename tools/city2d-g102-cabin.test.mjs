// Run with: CITY_NATIONAL=1 node --test tools/city2d-g102-cabin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {cabinScene} from '../site/city2d-terminal.js';
import {blocker,inside,metroRiders,metroRidersAt} from '../site/city2d-geometry.js';
import {g102CabinAisle,g102CabinFixtures,g102CabinRiders,g102CabinWindows,g102Racks,g102RestMarker,g102Rows,isG102CabinLeg,isG102CabinRoom} from '../site/city2d-g102-cabin.js';
import {atG102JourneyNeighbor,atG102RestSeat,transitCabinLocation} from '../site/city2d-rail-resume.js';

const line={name:'G102',mode:'高铁'},a='喜乐西站',b='松泽湖站';
const legs=[{line,from:a,to:b},{line,from:b,to:a}];
const key=({line,from,to})=>transitCabinLocation(line.mode,line.name,from,to)+':1';
const walk=(room,x,y)=>!blocker(room,x,y,{},true);

test('only both G102 directions use the coach; metro, ordinary rail, station room unchanged',()=>{
 assert.notEqual(...legs.map(key));
 for(const leg of legs){
  assert.ok(isG102CabinLeg(leg));
  assert.ok(isG102CabinRoom(key(leg)));
  assert.equal(metroRidersAt(key(leg)),g102CabinRiders);
 }
 for(const other of [
  {line:{...line,name:'G103'},from:a,to:b},
  {line:{...line,mode:'普通铁路'},from:a,to:b},
  {line,from:a,to:'别的车站'}
 ]){
  assert.equal(isG102CabinLeg(other),false);
  assert.equal(isG102CabinRoom(key(other)),false);
  assert.equal(walk(key(other),130,402),true);
 }
 assert.equal(metroRidersAt('metro-0:1'),metroRiders);
 assert.ok(walk('metro-0:1',130,402));
 assert.equal(walk('metro-0:1',130,329),false);
});
test('each row has two and three seats; physical fixtures and walls block without closing the aisle',()=>{
 assert.equal(g102Rows.length,8);
 assert.equal(g102CabinWindows.length,16);
 for(const {seats} of g102Rows){
  const [from,,width]=g102CabinAisle;
  assert.equal(seats.filter(({box:[x,,w]})=>x+w<from).length,2);
  assert.equal(seats.filter(({box:[x]})=>x>from+width).length,3);
 }
 for(const leg of legs){
  const room=key(leg);
  for(const [x,y,w,h] of g102CabinFixtures){
   assert.equal(walk(room,x+w/2,y+h/2),false);
   assert.equal(walk(room,x+w/2,y+h+5),false);
  }
  assert.equal(walk(room,226,229),false);
  for(let y=59;y<=516;y++)for(const x of [380,420,447])assert.ok(walk(room,x,y),[x,y].join());
  for(const [x,y,w,h] of g102Racks)assert.ok(walk(room,x+w/2,y+h+10));
 }
});
test('boarding and existing rest and ask-next-stop coordinates remain reachable and inside server range',()=>{
 assert.ok(atG102RestSeat(...g102RestMarker));
 assert.ok(atG102RestSeat(466,402));
 assert.ok(atG102JourneyNeighbor(313,267));
 for(const leg of legs){
  const room=key(leg);
  for(let x=420;x<=466;x++)assert.ok(walk(room,x,402),x);
  for(let y=267;y<=402;y++)assert.ok(walk(room,420,y),y);
  for(let x=313;x<=420;x++)assert.ok(walk(room,x,267),x);
  assert.ok(walk(room,...g102RestMarker));
 }
 for(const [x,y] of g102CabinRiders)
  assert.ok(g102Rows.flatMap(row=>row.seats).some(seat=>inside(x,y,seat.box)),[x,y].join());
});
test('both rendered cabins draw the exact fixture collision rectangles and preserve live interaction labels',()=>{
 for(const leg of legs){
  const rects=[],labels=[];
  const c={beginPath(){},roundRect(...rect){rects.push(rect.slice(0,4));},fill(){},fillText(value){labels.push(value);}};
  cabinScene(c,{...leg,cabinRestAvailable:true,cabinJourneyNeighbor:'同车乘客'},3);
  for(const fixture of g102CabinFixtures)assert.ok(rects.some(rect=>rect.every((v,i)=>v===fixture[i])),fixture.join());
  assert.ok(!labels.some(label=>label.includes('G102')||label.includes(leg.to)));
  assert.ok(labels.includes('小憩位'));
  assert.ok(labels.includes('同车乘客'));
  assert.ok(labels.includes('大件行李'));
 }
});
