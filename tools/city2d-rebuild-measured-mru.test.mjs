import test from 'node:test';
import assert from 'node:assert/strict';
import {createRebuildWorld} from '../site/city2d-rebuild-world.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {mapFormat} from '../site/city2d-map-contract.js';
import {across,deep} from '../site/city2d-grid.js';

// Real bridge and coordinates in YD-XL-XLC-D05.json (official #1651).
// Control resident cache size and use a synthetic seam connector fixture.
const id='YD-XL-XLC-D05',edge=[8991,12090,1];
const bridge={edge,water:'银杏江4支流',channel:[[7496453.592,8744923.08],[8016797.592,8384923.08]]};
const focus=[7397460,8168760],x=streetX(8991),y=streetY(12090);
const points=[y-720,y,y+720].map(v=>[x,v]);
const pin=n=>Object.freeze({...mapFormat,revision:'test-'+n,manifestDigest:String(n).repeat(64)});
async function build(maxTiles=2){
  const empty=key=>Object.freeze({district:key,around:()=>[],at:()=>null});
  const district=Object.freeze({...empty(id),footways:{roads:[edge,[8991,12089,1]],bridges:[bridge],transfers:[]}});
  let current=pin(1),subscribe,removed=[],replacement=false;
  const map={pin:()=>current,view:()=>({manifest:{directory:{digest:current.manifestDigest}},isLegacy:()=>false,
    cached:key=>empty(key)}),district:async key=>key===id&&!replacement?district:empty(key),
    subscribe:(_,fn)=>{subscribe=fn}};
  const streets=createRebuildWorld(map,{maxTiles});
  const world=streets.install({top:0,w:across*840,h:deep*720,venues:new Map(),at:()=>undefined},
    (t,add)=>{if(!add)removed.push(t)});
  await streets.ensure(...focus);
  return {streets,world,removed,change(tile){
    replacement=true;current=pin(2);
    const bounds=tile.rebuild.bounds;
    subscribe({current,districts:[{district:id,bounds,parts:[{bounds}]}]});
  }};
}
test('repeated measured-tile reads do not alter MRU ordering or bypass cache capacity',async()=>{
  const f=await build(),a=f.world.at(...points[0]),b=f.world.at(...points[1]);
  assert.ok(a.rebuild&&b.rebuild);assert.notEqual(a,b);
  for(let k=0;k<30;k++)assert.equal(f.world.at(...points[1]),b);
  assert.equal(f.world.at(...points[0]),a);
  const c=f.world.at(...points[2]);assert.ok(c.rebuild);
  assert.deepEqual(f.removed,[b]);assert.equal(f.world.at(...points[0]),a);
  const b2=f.world.at(...points[1]);assert.notEqual(b2,b);
  assert.deepEqual(f.removed,[b,c]);
  assert.deepEqual(b2.boxes,b.boxes);
  assert.deepEqual(b2.rebuild.segments,b.rebuild.segments);
});
test('even the newest tile disappears when its measured bridge is invalidated',async()=>{
  const f=await build(),b=f.world.at(...points[1]);
  assert.equal(f.world.at(...points[1]),b);
  assert.ok(b.rebuild.segments.some(s=>s.bridge));
  f.change(b);
  assert.ok(f.removed.includes(b));assert.ok(f.streets.ready(...focus));
  assert.equal(f.world.at(...points[1]),undefined);
  assert.equal(f.world.at(...points[1]),undefined);
});
