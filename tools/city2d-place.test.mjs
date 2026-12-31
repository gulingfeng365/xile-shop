import test from 'node:test';
import assert from 'node:assert/strict';
import {makeCityPlace,indexCityPlaces} from '../site/city2d-place.js';
import {elevationKey,placeTower} from '../site/city2d-towers.js';
import {structure} from '../site/city2d-development.js';
import {districtSites,develop} from '../site/city2d-development.js';
import {replacePlots,plans} from '../site/city2d-works.js';
import {national,streetTop} from '../site/city2d-grid.js';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {create} from '../development/society/model.mjs';

const place=(overrides={})=>({buildingId:'building-a',settlementId:'city-0',sourcePlotId:'plot-a',
 floors:4,floorsKnown:true,capacity:0,capacityKnown:false,occupancyKnown:false,
 doorXY:[120,340],sourceBlock:{i:10,j:12,slot:2,key:12010},state:'active',revision:1,...overrides});

test('Place keeps unknown capacity distinct from a real zero and retains its source address',()=>{
 const record=makeCityPlace(place());
 assert.equal(record.capacity,0);
 assert.equal(record.capacityKnown,false);
 assert.equal(record.capacityUnit,'people');
 assert.deepEqual(record.doorXY,[120,340]);
 assert.equal(record.legacyAddress,'plot-a');
 assert.equal(record.authorityState,'legacy-society-unverified');
});

test('Place rejects malformed coordinates, identities, and known zero floors',()=>{
 assert.throws(()=>makeCityPlace(place({doorXY:[1,1.5]})));
 assert.throws(()=>makeCityPlace(place({sourceBlock:{i:10,j:12,slot:2,key:'bad'}})));
 assert.throws(()=>makeCityPlace(place({buildingId:''})));
 assert.throws(()=>makeCityPlace(place({floors:0,floorsKnown:true})));
 assert.throws(()=>makeCityPlace(place({capacity:0,capacityKnown:false,occupancyKnown:true})));
});

test('visual index excludes demolished or unknown-height Places and picks the latest plot revision',()=>{
 const indexed=indexCityPlaces([
  place({buildingId:'old',revision:2}),
  place({buildingId:'new',revision:3}),
  place({buildingId:'unknown',sourcePlotId:'plot-unknown',floors:0,floorsKnown:false}),
  place({buildingId:'removed',sourcePlotId:'plot-removed',state:'removed'})
 ]);
 assert.equal(indexed.get('plot-a').buildingId,'new');
 assert.equal(indexed.has('plot-unknown'),false);
 assert.equal(indexed.has('plot-removed'),false);
});

test('completed site and works buildings expose their actual storeys to the interior elevator',()=>{
 const newPlace=place({buildingId:'city-site:road-7:1'});
 const site=structure({city:0,id:'road-7'},{phase:'open',kind:0,floors:5,place:newPlace});
 assert.equal(site.tower.floors,5);
 assert.equal(site.place.buildingId,'city-site:road-7:1');
 const workPlot={plot:{plotId:'plot-a'},b:null};
 const work={door:'plot-a',number:2,city:0,kind:'residential',phase:'done'};
 replacePlots([workPlot],{lots:{0:work}},new Map([['plot-a',place({buildingId:'city-work:plot-a:2',floors:3})]]));
 assert.equal(workPlot.b.tower.floors,3);
 assert.equal(workPlot.b.tower.city,0);
 assert.equal(plans.residential.use,'residential');
 const low=structure({city:0,id:'road-8'},{phase:'open',kind:1,floors:2});
 assert.equal(low.tower,undefined);
});

test('reserved site Place door matches the generated street stop exactly',{skip:!national},()=>{
 const q=districtSites.find(site=>site.slot===2),world=expand(region(simulate(0)),0,()=>{});
 const stop=world.at(q.i*840,streetTop(q.j)).stops[q.id],state=create(0);
 const check=(condition,message)=>assert.ok(condition,message);
 develop(state,{id:q.id,kind:0},{room:'street',x:stop[0],y:stop[1]},check);
 assert.deepEqual(state.development[q.id].place.doorXY,stop.slice(0,2));
});

test('demolition and uncertain replacements never resurrect old geometry',()=>{
 const old=place();
 for(const patch of [{state:'removed'},{floorsKnown:false,floors:0}]){
  const latest=place({revision:2,...patch});
  for(const pair of [[old,latest],[latest,old]])assert.equal(indexCityPlaces(pair).size,0)
 }
 const other=place({buildingId:'other'});
 for(const pair of [[old,other],[other,old]]){
  assert.equal(indexCityPlaces(pair).size,0);
  assert.equal(indexCityPlaces([...pair,place({revision:2})]).size,1)
 }
 assert.equal(indexCityPlaces([old,{...old}]).size,1);
 assert.throws(()=>makeCityPlace(place({doorXY:new Array(2)})));
});

test('one address can have consecutive building identities and elevations',()=>{
 const lot={id:30,plotId:'plot-a',buildingId:'before',name:'旧楼',w:120,use:'residential',
  tower:{floors:3,style:0,variant:1,city:0}};
 const key=elevationKey(lot,false);
 for(const patch of [{buildingId:'after'},{name:'新楼'},{tower:{...lot.tower,floors:6}}])
  assert.notEqual(elevationKey({...lot,...patch},false),key);
 assert.notEqual(elevationKey(lot,true),key);
 assert.equal(placeTower({buildingId:'invalid',floors:Number.MAX_SAFE_INTEGER}),null);
});

test('dated work cannot take a replacement identity or recreate a removed tower',()=>{
 const job={door:'plot-a',number:2,city:0,kind:'residential',phase:'done',
  place:place({buildingId:'city-work:plot-a:2',revision:2})};
 for(const records of [[],[place({buildingId:'city-work:plot-a:3',revision:3})],
   [job.place,{...job.place,revision:3,state:'removed'}]]){
  const plot={plot:{plotId:'plot-a'}};
  replacePlots([plot],{lots:{0:job}},indexCityPlaces(records));
  assert.equal(plot.b,null)
 }
 const plot={plot:{plotId:'plot-a'}};
 replacePlots([plot],{lots:{0:{...job,place:undefined}}});
 assert.equal(plot.b.floors,3);
});
