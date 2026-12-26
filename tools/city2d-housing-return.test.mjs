import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {restoreResidentialLot,corridorLabel} from '../site/city2d-housing-return.js';
import {national} from '../site/city2d-grid.js';
import {wards,apartment} from '../site/city2d-atlas.js';
test('cold map rebuilds the actual floor without allowing bogus floor, cabin or station',{skip:!national},()=>{
 const w=region(simulate(0));
 w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const restore=(locationId,floor)=>restoreResidentialLot(w,{scene:'indoor',locationId,floor});
 for(const key of ['metro-0','train-1','road-1','road-9007199254740992','road--4'])assert.equal(restore(key,1),null);
 for(const i of wards.keys()){
  const {id}=apartment(i);
  const lot=restore(id,1);
  assert.equal(lot?.plotId,id);
  const top=lot.tower?.floors??lot.levels;
  assert.equal(restore(id,top),lot);
  assert.equal(restore(id,top+1),null);
  assert.equal(restore(id,1.5),null);
  assert.equal(corridorLabel(lot,lot.tower?4:1),lot.tower?'4楼 · 401、402、403、404室':'1楼 · 101、102、103、104室')
 }
});
