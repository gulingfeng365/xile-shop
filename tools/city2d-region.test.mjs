import {blockCoords,streetInset,streetRow} from "../site/city2d-grid.js";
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

import {districts,expand,across,deep,speed} from '../site/city2d-roam.js';
import {originY,width} from '../site/city2d-region.js';
test('Regional roads, landmarks and addresses survive travel and eviction',()=>{
  const core=region(simulate(0)),registered=new Set();
  const world=expand(core,0,(tile,add)=>add?registered.add(tile.key):registered.delete(tile.key));
  assert.ok(world.w/speed>3600);
  assert.equal(world.at(world.w,1),undefined);
  assert.equal(world.at(1,world.h),undefined);
  assert.deepEqual(blockCoords(world.at(world.w-1,world.h-1).key),{i:across-1,j:deep-1});
  const before=world.at(64*width,originY(6));
  for(const [name,i,j,,title] of districts.slice(2)){
    const tile=world.at(i*width,originY(j));
    assert.equal(tile.area,name);assert.equal(tile.lots[0].name,title);
    for(const [k,[u,v]] of Object.entries(tile.stops)){
      assert.ok(!tile.boxes.some(([a,b,w,h])=>u-tile.x>=a-8&&u-tile.x<=a+w+8&&v-tile.y>=b-8&&v-tile.y<=b+h+8),k);
    }
  }
  for(let i=0;i<across;i++){
    const tile=world.at(i*width,300);
    // Only the Ginkgo row omits the northern 160-unit strip.
    const inset=streetInset(streetRow(tile.y));
    assert.equal(tile.dy??0,inset);
    assert.ok(tile.boxes.every(([,y,,h])=>y+h<inset+280||y>inset+320));
  }
  assert.ok(registered.size<=256);
  assert.deepEqual(world.at(64*width,originY(6)),before)
});

test('Shop staff commute, change shifts and remain distinct across floors',()=>{
  const city=region(simulate(0)),block=city.tiles.get(1),lot=block.lots[0];
  const resident=indoorCrowd(lot,0,9)[0];
  for(const h of [7,18]){
    assert.ok(outsideCrowd(block,0,h).some(p=>p.id===resident.id));
    assert.notEqual(indoorCrowd(lot,0,h)[0].id,resident.id);
  }
  assert.notEqual(indoorCrowd(lot,0,9,2)[0].id,resident.id);
  assert.ok(outsideCrowd(block,0,23).length<outsideCrowd(block,0,9).length)
});
