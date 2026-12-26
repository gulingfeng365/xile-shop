import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards,apartment} from '../site/city2d-atlas.js';
import {streetTop,national} from '../site/city2d-grid.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
test('rental directory resolves each listing to a distinct private apartment',{skip:!national},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const keys=new Set();
 let towers=0,capacity=0;
 for(const i of wards.keys()){
  const home=apartment(i);
  const lot=w.at(home.i*840+420,streetTop(home.j)+280)?.lots?.find(l=>l.plotId===home.id);
  const units=[...residentialUnits(lot)];
  assert.ok(units.length>0,home.name);
  if(lot.tower)towers++;
  for(const u of units){
   assert.equal(u.door,home.id);
   assert.ok(!keys.has(u.home));keys.add(u.home);
   if(lot.tower)assert.ok(u.floor>2&&u.floor<lot.tower.floors&&u.floor%4!==3)
  }
  capacity+=units.length
 }
 assert.equal(capacity,keys.size);
 console.log({listings:wards.length,towers,capacity})
});
