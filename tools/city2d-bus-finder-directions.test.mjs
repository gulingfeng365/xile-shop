import assert from 'node:assert/strict';
import test from 'node:test';
import {busFinderIdentity,busFinderDirectionLabel,searchDestinations} from '../site/city2d-destination-search.js';
import {coreX,coreY,national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt} from '../site/city2d-physical-bus.js';

test('both compiled Silver Right directions carry their own real Finder destination label',{skip:!national},()=>{
 const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
 const route=compilePhysicalBus(world,silverRightBus);assert.ok(route);
 const initial=silverRightRunAt(1,route);
 const units=[initial,silverRightRunAt(Math.ceil(initial.arrivalPhase)+1,route)];
 const line={mode:'公交',name:route.name,route:route.key};
 const services=units.map(v=>({line,from:v.atStop,to:v.nextStop}));
 const rows=route.stations.map(s=>({key:'bus:'+s.name,name:s.name+'站牌',near:[s.footX,s.footY],
  ...busFinderIdentity(s.name,'喜乐城',services)}));
 assert.equal(searchDestinations(rows,'银杏1路',rows[0].near).length,2);
 assert.equal(busFinderDirectionLabel(rows[0],'银杏1路'),'本站开往 大学路');
 assert.equal(busFinderDirectionLabel(rows[1],'喜乐城 银杏 1 路'),'本站开往 银杏路');
 assert.equal(busFinderDirectionLabel(rows[0],'银杏路站牌'),'');
 assert.equal(busFinderDirectionLabel(rows[0],'公交'),'');
 const incoming=busFinderIdentity('大学路','喜乐城',[services[0]]);
 assert.equal(busFinderDirectionLabel(incoming,'银杏1路'),'仅核对到达本站，未核对从本站发车');
 assert.equal(busFinderIdentity('大学路','喜乐城',[]),null);
});
