import test from 'node:test';
import assert from 'node:assert/strict';
import {createRebuildWorld,districtWindow} from '../site/city2d-rebuild-world.js';
import {mapFormat} from '../site/city2d-map-contract.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {across,deep} from '../site/city2d-grid.js';

const a=[7397460,8168760],b=[7398300,8168760];
// These adjacent real map cells cross the overscan of the actual district
// polygon directory. The bridge below is from YD-XL-XLC-D05.json at #1651.
const bridge={edge:[8991,12090,1],water:'银杏江4支流',channel:[[7496453.592,8744923.08],[8016797.592,8384923.08]]};
const p=[streetX(8991),streetY(12090)];
const retainedId='YD-XL-XLC-D05';
const mkPin=n=>Object.freeze({...mapFormat,revision:'test-'+n,manifestDigest:String(n).repeat(64)});
function fixture(worldFactory=createRebuildWorld){
  let pin=mkPin(1),callback,calls=[],opened=[],resident=new Map(),registration=[];
  const districtData=id=>Object.freeze({district:id,at:()=>null,around:()=>[],
    footways:id===retainedId&&pin.revision==='test-1'?{roads:[bridge.edge],bridges:[bridge],transfers:[]}:null});
  const map={
    pin:()=>pin,view:()=>({manifest:{directory:{digest:pin.manifestDigest}},isLegacy:()=>false,cached:id=>resident.get(id)}),
    subscribe:(_,fn)=>{callback=fn},
    async district(id,expected){
      assert.equal(expected,pin);calls.push(id);
      if(!resident.has(id)){opened.push(id);resident.set(id,districtData(id));}
      return resident.get(id);
    }
  };
  const streets=worldFactory(map),world=streets.install({top:0,w:across*840,h:deep*720,venues:new Map(),at:()=>undefined},
    (tile,add)=>registration.push([tile,add]));
  return {map,streets,world,registration,calls:()=>calls.slice(),opened:()=>opened.slice(),
    evict(){resident.clear();calls=[];opened=[];},
    revision(){resident.clear();pin=mkPin(2);callback({current:pin,districts:[{district:retainedId,parts:[],bounds:[0,0,1,1]}]})}};
}
test('adjacent real district windows reuse active same-pin references even after reader eviction',async()=>{
  assert.deepEqual(districtWindow(...a),['YD-XL-03-D01',retainedId]);
  assert.deepEqual(districtWindow(...b),['YD-XL-03-D01',retainedId,'YD-XL-XLC-YX']);
  const f=fixture();
  assert.ok(await f.streets.ensure(...a));
  const initial=f.world.at(...p);
  assert.ok(initial.rebuild.segments.some(s=>s.bridge?.water===bridge.water));
  const collision=initial.boxes;
  f.evict();
  assert.ok(await f.streets.ensure(...b));
  assert.deepEqual(f.calls(),['YD-XL-XLC-YX']);
  assert.deepEqual(f.opened(),['YD-XL-XLC-YX']);
  assert.ok(f.streets.ready(...b));
  assert.deepEqual(f.streets.districtIds(),districtWindow(...b));
  assert.ok(f.registration.some(([t,add])=>t===initial&&!add));
  const next=f.world.at(...p);
  assert.notEqual(next,initial); // ground and mounted tiles are still rebuilt
  assert.deepEqual(next.boxes,collision);
  assert.deepEqual(next.rebuild.segments,initial.rebuild.segments);
  f.evict();assert.ok(await f.streets.ensure(...a));assert.deepEqual(f.calls(),[]);
  assert.deepEqual(f.streets.districtIds(),districtWindow(...a));
});
test('a changed pin never reuses an older resident district or its bridge tile',async()=>{
  const f=fixture();await f.streets.ensure(...a);
  const initial=f.world.at(...p);assert.ok(initial);
  f.evict();f.revision();
  assert.equal(f.streets.ready(...a),false);
  assert.ok(await f.streets.ensure(...a));
  assert.deepEqual(f.calls(),districtWindow(...a));
  assert.equal(f.world.at(...p),undefined);
  assert.ok(f.registration.some(([t,add])=>t===initial&&!add));
});
