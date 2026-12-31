import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {terminals,hasOrdinaryRail,ordinaryRailGate} from '../../../site/city2d-hubs.js';
import {blockKey} from '../../../site/city2d-grid.js';
import {flightGate} from '../../../site/city2d-aviation.js';
import {metro2Gate} from '../../../site/city2d-corridors.js';
import {originalTerminal,originalTerminalGate} from '../../../site/city2d-rebuild-transit.js';

const native=expand(region(simulate(0)),0,()=>{});
const idOf=t=>'metro-'+blockKey(t.i,t.j);

test('all original terminal doors and mode-specific ticket gates retain their native coordinates',()=>{
  assert.equal(terminals.length,30);
  for(const t of terminals){
    const id=idOf(t),s=originalTerminal(native,id);
    assert.equal(s.kind,'station');
    assert.equal(s.name,t.name);
    assert.equal(s.room,id+':1');
    assert.deepEqual(s.point,native.at(...s.point).stops[id].slice(0,2));
    for(const mode of [t.mode,'地铁','普通铁路']){
      const g=originalTerminalGate(s,mode);
      if(mode==='普通铁路'&&!hasOrdinaryRail(s.name)){
        assert.equal(g,null);continue;
      }
      const gate=mode==='普通铁路'?ordinaryRailGate:mode==='航空'?flightGate:metro2Gate;
      assert.deepEqual(g.local,[gate.x,gate.y]);
      assert.deepEqual(g.access[0],s.point);
      assert.deepEqual(g.access.at(-1),g.point);
    }
    assert.equal(originalTerminalGate(s,t.mode==='高铁'?'航空':'高铁'),null);
  }
});

test('a shifted marker, missing native building, city-hall alias or other station cannot stand in for the original',()=>{
  const id=idOf(terminals[0]),s=originalTerminal(native,id),tile=native.at(...s.point);
  assert.equal(originalTerminal(null,id),null);
  assert.equal(originalTerminal(native,'hall/'+id),null);
  assert.equal(originalTerminal(native,'metro-0'),null);
  for(const patch of [{terminal:null},{lots:[]},{terminal:{...tile.terminal,city:1}},
    {stops:{[id]:[s.point[0]+1,...tile.stops[id].slice(1)]}}]){
    assert.equal(originalTerminal({at:()=>({...tile,...patch})},id),null);
  }
});

test('a city lounge preserves its footprint, elevator and waiting capacity without a ticket gate',async()=>{
  const {designService}=await import('./services.mjs');
  const {serviceFloor}=await import('../../../site/city2d-rebuild-services.js');
  for(const type of ['airport','terminal']){
    const old=designService(type),s=designService(type,{cityHall:true});
    assert.notEqual(s,old);
    for(const k of ['frontage','depth','levels','usableM2','freeM2','walkableM2'])assert.equal(s[k],old[k]);
    assert.equal(s.capacity.amount,old.capacity.amount);
    assert.equal(s.operatingCapacity,null);
    const floor=serviceFloor(s,1);
    assert.ok(floor.fixtures.some(f=>f.kind==='lift'));
    assert.deepEqual(floor.rooms.map(r=>r.kind),['lounge','lounge','information','timetable','sanitary']);
    assert.equal(designService(type,s),s);
  }
});

test('retiring neighbouring plots retains the tapered road and original crossing at station footways',async()=>{
  const {nativeProjection}=await import('../../../site/city2d-rebuild-native.js');
  const {originY}=await import('../../../site/city2d-region.js');
  const {pedestrianRoadPlace}=await import('../../../site/city2d-streets.js');
  const projection=nativeProjection({isLegacy:()=>true}),world=projection.streets(native);
  let checked=0;
  for (const t of terminals) {
    assert.deepEqual(originalTerminal(world,idOf(t)),originalTerminal(native,idOf(t)));
    const x=(t.i+1)*840,y=originY(t.j)+360;
    const tile=native.at(x,y),projected=world.at(x,y);
    if (!tile.fourLane||tile===projected) continue;
    assert.equal(typeof projected.streetSection,'function');
    assert.equal(projected.streetSection,tile.streetSection);
    assert.equal(pedestrianRoadPlace(projected,x,y),pedestrianRoadPlace(tile,x,y));
    checked++;
  }
  assert.ok(checked>0);
});
