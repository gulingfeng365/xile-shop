import assert from 'node:assert/strict';
import test from 'node:test';
import {xileFreightParkingReference as lookup} from '../../site/city2d-freight-parking-reference.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
const model=kind=>fleet.findIndex(v=>v[4]===kind);
const s='a'.repeat(64),scope={snapshotScope:s,currentScope:s};
const allowed=()=>true;
test('private active sedan maps to only surveyed freight apron; occupancy remains unknown',()=>{
 const snap={now:100,me:{caravan:{model:model('sedan'),city:0,plate:fleetPlate(0,1),purchased:90,insuredUntil:120}}};
 const expected={counterId:'district-0-8',bayId:'depot:0:freight-apron',source:'surveyed-map-geometry',
  occupancy:'unknown',canReserve:false,center:{x:7895433,y:8349728,heading:0},approach:{x:7895513,y:8349728},
  walkDoor:{x:7895433,y:8349693}};
 const world=()=>{const w=region(simulate(0));expand(w,0,()=>{});return w};
 const a=world(),b=world();
 assert.deepEqual(lookup(a,snap,allowed,scope),expected);
 assert.deepEqual(lookup(b,snap,allowed,scope),expected);
 const otherPlate={...snap,me:{caravan:{...snap.me.caravan,plate:fleetPlate(0,2)}}};
 assert.deepEqual(lookup(b,otherPlate,allowed,scope),expected); // same geometry, no exclusive booking
 assert.equal(lookup(b,snap,allowed,{...scope,currentScope:'b'.repeat(64)}),null);
 assert.equal(lookup(b,{...snap,me:{}},allowed,scope),null);
 assert.equal(lookup(b,{...snap,now:120},allowed,scope),null);
 assert.equal(lookup(b,{...snap,me:{caravan:{...snap.me.caravan,model:model('v-coach')}}},allowed,scope),null);
 assert.equal(lookup(b,snap,()=>false,scope),null);
 assert.ok(!JSON.stringify(expected).includes(snap.me.caravan.plate));
});
