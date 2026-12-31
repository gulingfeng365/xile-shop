import test from 'node:test';
import assert from 'node:assert/strict';
import {placeSnapshot} from './places.mjs';

const place=(buildingId,sourcePlotId,overrides={})=>({buildingId,settlementId:'city-0',sourcePlotId,
 floors:3,floorsKnown:true,capacity:0,capacityKnown:false,occupancyKnown:false,
 doorXY:[120,340],sourceBlock:{i:10,j:12,slot:2,key:12010},state:'available',revision:1,
 identityQuality:'city-work',use:'residential',...overrides});

test('only completed building work and open development sites publish Places',()=>{
 const snapshot=placeSnapshot({works:{
  requested:{slot:1,kind:'residential',phase:'requested',place:place('requested','p-requested')},
  building:{slot:1,kind:'residential',phase:'building',place:place('building','p-building')},
  done:{slot:1,kind:'residential',phase:'done',place:place('done','p-done')},
  road:{slot:4,kind:'road',phase:'done',place:place('road','p-road')}
 },development:{
  clearing:{phase:'clearing',place:place('clearing','p-clearing')},
  building:{phase:'building',place:place('site-building','p-site-building')},
  open:{phase:'open',place:place('open','p-open')}
 }});
 assert.deepEqual(snapshot.map(x=>x.buildingId),['done','open']);
 assert.ok(snapshot.every(x=>x.capacityKnown===false&&x.capacity===0));
});

test('demolition exposes a transitional state and then a removed tombstone',()=>{
 const current=place('building-a','plot-a');
 assert.equal(placeSnapshot({works:{remove:{slot:0,kind:'remove',phase:'building',place:current}}})[0].state,'demolishing');
 assert.equal(placeSnapshot({works:{remove:{slot:0,kind:'remove',phase:'done',place:current}}})[0].state,'removed');
});

test('a rebuild publishes its new identity and retains the removed identity as a tombstone',()=>{
 const snapshot=placeSnapshot({works:{rebuild:{slot:0,kind:'residential',phase:'done',
  place:place('building-b','plot-a',{revision:3}),
  placeHistory:[place('building-a','plot-a',{state:'removed',revision:2})]}}});
 assert.equal(snapshot.length,2);
 assert.deepEqual(snapshot.map(x=>[x.buildingId,x.state]),[['building-a','removed'],['building-b','available']]);
});

test('development sites appear only when open and retain the original address',()=>{
 const snapshot=placeSnapshot({development:{site:{phase:'open',place:place('site-1','road-100')},
  cleared:{phase:'vacant',place:place('not-built','road-101')}}});
 assert.equal(snapshot.length,1);
 assert.equal(snapshot[0].legacyAddress,'road-100');
});
