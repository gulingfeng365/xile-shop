import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national,coreX,coreY,streetTop} from '../site/city2d-grid.js';
import {capitals} from '../site/city2d-cities.js';
import {onRoad} from '../site/city2d-streets.js';
import {inspect,options} from '../site/city2d-works.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {placeSnapshot} from '../development/society/places.mjs';
import {act,create,advance} from '../development/society/model.mjs';
const test=national?run:run.skip;
const model=()=>expand(region(simulate(0)),0,()=>{});
test('63 towns have convertible paired junctions and redevelopment lots',()=>{
 const w=model();
 for(const {city,i,j} of capitals){
  const candidates=options(w,i*840+300,j*720+200,city);
  assert.ok(candidates.some(b=>b.road));
  assert.ok(candidates.some(b=>b.lots.length));
  for(const b of candidates)for(const {lot} of b.lots){
   assert.equal(lot.schoolIndex,undefined);assert.equal(lot.officeCode,undefined)
  }
 }
});
test('fund once, dispatch with city role, close both lanes and restore the route',()=>{
 const w=model(),s=create(0),spot={room:'street',x:coreX+160,y:coreY+200};
 const {i,j,key}=options(w,spot.x,spot.y,0).find(b=>b.road==='walk');
 function road(open){
  w.syncWorks(s.works);
  for(const d of [0,1]){
   const block=w.at(i*840,streetTop(j+d));
   assert.equal(onRoad(block,block.x+420,block.y+block.dy+280+(d?-150:150)),open)
  }
 }
 const a={type:'works',op:'apply',i,j,kind:'walk',slot:4,revision:0};
 road(true);
 const builder=s.firms[9],before=builder.cash,materials=builder.stock;
 assert.equal(act(s,'a',a,null,spot),-90);
 assert.equal(builder.cash,before+90);assert.equal(builder.stock,materials-1);
 assert.throws(()=>act(s,'b',a,null,spot));
 const dispatch={...a,op:'dispatch',number:1};
 assert.throws(()=>act(s,'b',dispatch,null,spot));
 s.people.b.firm=0;
 act(s,'b',dispatch,null,spot);
 assert.equal(s.works[key+'-4'].phase,'building');
 advance(s,599999);road(true);
 advance(s,600000);road(false);
 assert.throws(()=>act(s,'a',a,null,spot));
 assert.equal(act(s,'a',{...a,revision:1,kind:'road'},null,spot),-180);
 advance(s,900000);road(false);
 advance(s,2100000);road(true)
});
test('demolition and rebuilding update collision, address and door for an existing and a new client',()=>{
 const w=model(),s=create(0),spot={room:'street',x:coreX+160,y:coreY+200};
 const {i,j,lots}=options(w,spot.x,spot.y,0)[0],{slot,lot}=lots[0];
 const get=m=>{m.syncWorks(s.works);m.syncPlaces(placeSnapshot(s));return m.at(i*840,streetTop(j))};
 const a={type:'works',op:'apply',i,j,kind:'remove',slot,revision:0};
 assert.equal(act(s,'a',a,null,spot),-60);
 advance(s,300000);assert.equal(get(w).lots[slot].site,'building');
 advance(s,900000);
 const empty=get(w);
 assert.ok(!empty.stops[lot.plotId]&&!w.venues.has(lot.plotId));
 assert.ok(!empty.boxes.some(([x,y,b,h])=>lot.u>=x&&lot.u<=x+b&&lot.v>=y&&lot.v<=y+h));
 const planned=inspect(w,i,j).lots.find(p=>p.slot===slot).doorXY;
 assert.ok(planned?.every(Number.isSafeInteger));
 assert.ok(!empty.stops[lot.plotId]);
 const tombstone=placeSnapshot(s).find(p=>p.sourcePlotId===lot.plotId);
 assert.equal(tombstone.state,'removed');
 assert.equal(act(s,'a',{...a,revision:1,kind:'residential'},null,spot),-360);
 advance(s,3000000);
 for(const m of [w,model()]){
  const tile=get(m);
  assert.equal(tile.lots[slot].use,'residential');
  assert.ok(tile.stops[lot.plotId]);
  const building=m.venues.get(lot.plotId);
  assert.equal(building.name,'街坊公寓 2 号');
  assert.equal(building.buildingId,'city-work:'+lot.plotId+':2');
  assert.deepEqual(building.placeEntity.doorXY,planned);
  assert.deepEqual(planned,tile.stops[lot.plotId].slice(0,2).map(Math.round));
  assert.ok(placeSnapshot(s).some(p=>p.buildingId===tombstone.buildingId&&p.state==='removed'));
  assert.ok(inspect(m,i,j).lots.length)
 }
});
