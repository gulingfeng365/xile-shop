import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile,createRebuildWorld,districtWindow} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {onRoad,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {mapFormat} from '../site/city2d-map-contract.js';
import {streetTop,across} from '../site/city2d-grid.js';

// Twelve actual raw block records and their referenced designs, extracted from
// #1651 map xl-map-02-05f56dbbb7a3b6f9ac5af2f9 (YD-XL-XLC-YX shard
// Git blob cbc9c02ff8d2277e121fac2c047f41e82fa23de3).
// No custom road widths, fabricated building rectangles or replaced lots.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={district:raw.district,around:rect=>blocks.filter(b=>overlaps(b.envelope,rect,.0001)),
 at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const pin={...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const i=9406,j=11562,center=[streetX(i),streetY(j)],seam=(i+1)*840;
function scene(){
 const base=expand(region(simulate(0)),0,()=>{}),projection=nativeProjection({isLegacy:()=>false});
 const source=projection.streets(base),ground=streetGround(area,source);
 return {base,source,ground}
}
test('actual west-side four-lane approach tapers to the two real measured lanes, not the retired phantom four lanes',()=>{
 const {base,ground}=scene(),original=base.at(...center),old=ground.lookup(i,j),next=ground.lookup(i+1,j);
 assert.equal(old.changed,false);assert.equal(next.changed,true);
 assert.equal(original.fourLane,true);assert.equal(original.roadLink(1).wide,true);
 const originalSection=original.streetSection(0,840);
 assert.equal(originalSection.half,144);
 assert.equal(old.tile.roadLink(1).wide,false);
 assert.equal(old.tile.roadLink(1).rebuild,true);
 assert.equal(old.tile.streetSection(0,840).half,72);
 assert.equal(old.tile.streetSection(0,605).half,144);
 assert.equal(old.tile.streetSection(0,420).half,144);
 const wide=ground.lookup(i-1,j).tile;
 assert.equal(wide.streetSection(0,840).half,144,'unaltered nearby native 4→4 remains four lanes');
 const b=measuredTile(ground,area,i+1,j);
 const segment=ground.segment(i,j,0);
 assert.equal(segment.lanes.length,2);assert.ok(segment.lanes.every(l=>l.width===72));
 let prev=144;
 for(let p=605;p<=840;p+=5){
  const half=old.tile.streetSection(0,p).half;
  assert.ok(half<=prev+1e-7&&half>=72);prev=half;
  assert.equal(onRoad(old.tile,old.tile.x+p,center[1]+71),true);
 }
 for(const side of [-1,1]){
  assert.equal(onRoad(old.tile,seam-1,center[1]+71*side),true);
  assert.equal(onRoad(b,seam+1,center[1]+71*side),true);
  assert.equal(onRoad(old.tile,seam-1,center[1]+100*side),false);
  assert.equal(onRoad(b,seam+1,center[1]+100*side),false);
  assert.equal(pedestrianRoadPlace(old.tile,seam-1,center[1]+100*side),null);
 }
 assert.deepEqual(original.streetSection(0,840),originalSection,'no original mutation');
 assert.equal(ground.nativeRoadTile(old.tile,i,j).streetSection(0,840).half,72);
});
test('northbound seam at 9406·11561 retains west/east shoulder widths except the measured approach',()=>{
 const {base,ground}=scene(),old=ground.lookup(i,j),north=ground.lookup(i,j-1);
 assert.equal(north.changed,true);assert.equal(old.tile.roadLink(-across).wide,false);
 assert.equal(old.tile.streetSection(1,0).half,72);assert.equal(old.tile.streetSection(1,210).half,144);
 assert.equal(base.at(...center).streetSection(1,0).half,144);
 const b=measuredTile(ground,area,i,j-1),edge=streetTop(j);
 assert.equal(onRoad(old.tile,center[0]+71,edge+1),true);
 assert.equal(onRoad(b,center[0]+71,edge-1),true);
 assert.equal(onRoad(old.tile,center[0]+100,edge+1),false);
 assert.equal(onRoad(b,center[0]+100,edge-1),false);
});
test('actual client world and server-style ground lookup agree at the sealed district boundary',async()=>{
 const {base,ground}=scene();
 assert.deepEqual(districtWindow(...center),[raw.district]);
 const map={pin:()=>pin,view:()=>({manifest:{directory:{digest:pin.manifestDigest}},isLegacy:()=>false}),
  district:async()=>area,subscribe:()=>{}};
 const streets=createRebuildWorld(map),world=streets.install(base,()=>{});
 await streets.ensure(...center);
 const t=world.at(...center),server=ground.lookup(i,j).tile,next=world.at(streetX(i+1),center[1]);
 for(const a of [0,1])for(let p=0;p<=(a?720:840);p+=15)
  assert.deepEqual(t.streetSection(a,p),server.streetSection(a,p));
 assert.ok(next.rebuild);
 assert.equal(t.roadLink(1).wide,false);
 assert.equal(world.at(...center),t,'repeated collision/render reads reuse the same native profile');
});
test('visible 9404→9405 seam and all four orientations match the measured lanes without changing the remaining through roadway',()=>{
 const {ground}=scene();
 for(const [i,j,axis,d] of [[9404,11561,0,1],[9402,11561,0,-1],[9406,11557,1,1],[9406,11562,1,-1]]){
  const ni=i+(axis?0:d),nj=j+(axis?d:0),o=ground.lookup(i,j),next=ground.lookup(ni,nj);
  assert.equal(o.changed,false);assert.equal(next.changed,true);
  const t=o.tile,size=axis?560+t.dy:840,end=d<0?0:size,span=axis?210:235;
  assert.equal(t.streetSection(axis,end).half,72);
  assert.equal(t.streetSection(axis,end-d*span).half,144);
  assert.equal(t.roadLink(d*(axis?across:1)).wide,false);
  const measured=measuredTile(ground,area,ni,nj),u=axis?(d<0?t.y:t.y+size):(d<0?t.x:t.x+size),
        v=axis?streetX(i):streetY(j);
  for(const side of [-1,1]){
   const p=axis?[v+side*71,u-d]:[u-d,v+side*71],
         q=axis?[v+side*71,u+d]:[u+d,v+side*71];
   assert.equal(onRoad(t,...p),true,'native inside edge');
   assert.equal(onRoad(measured,...q),true,'real measured continuation');
  }
 }
});
