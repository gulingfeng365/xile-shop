import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,services} from '../site/city2d-region.js';

for(const year of [0,1,2,20,200])test('Regional plot and door integrity in year '+year,()=>{
  const state=simulate(year),city=region(state);
  const ids=[...city.tiles.values()].flatMap(t=>t.plotIds);
  assert.equal(ids.length,6000);
  assert.equal(new Set(ids).size,6000);
  for(const tile of city.tiles.values()){
    for(const [id,[x,y]] of Object.entries(tile.stops)){
      assert.equal(city.at(x,y).key,tile.key);
      const u=x-tile.x,v=y-tile.y;
      assert.ok(!tile.boxes.some(([a,b,w,h])=>
        u>=a-8&&u<=a+w+8&&v>=b-8&&v<=b+h+8),id);
      if(tile.water){
        const [a,b,w,h]=tile.water;
        assert.ok(((u-a)/w)**2+((v-b)/h)**2>=1,id);
      }
    }
    for(const lot of tile.lots)if(lot.use)assert.ok(services[lot.use]);
  }
  for(const project of state.projects){
    const lot=city.venues.get(project.plotId);
    assert.equal(!!lot.site,project.stage!=='completed');
  }
});
test('The first project opens on the original site and leaves the street intact',()=>{
  const a=region(simulate(1)),b=region(simulate(2)),key='plot-ginkgo-010';
  assert.ok(a.venues.get(key).site);
  assert.ok(!b.venues.get(key).site);
  assert.deepEqual(a.tiles.get(4).stops[key].slice(0,2),b.tiles.get(4).stops[key].slice(0,2));
  assert.deepEqual(a.tiles.get(0),b.tiles.get(0));
});

import {outsideCrowd,indoorCrowd} from '../site/city2d-crowd.js';
test('Local crowds have persistent identities, contextual roles and finite positions',()=>{
  const city=region(simulate(0)),ids=new Set();
  for(const tile of city.tiles.values()){
    const people=outsideCrowd(tile,3000);
    assert.deepEqual(people.map(p=>p.id),outsideCrowd(tile,98000).map(p=>p.id));
    for(const p of people){
      assert.ok(!ids.has(p.id)&&p.name&&p.job&&p.reply);
      assert.equal(city.at(p.x,p.y).key,tile.key);
      ids.add(p.id);
    }
  }
  assert.ok(ids.size>4000);
  assert.ok(indoorCrowd(city.venues.get('plot-ginkgo-004'),0).some(p=>p.job==='自然课老师'));
});
