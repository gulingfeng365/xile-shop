import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyBusIntent,oldStopPair,sameOldStops} from '../../../../site/city2d-rebuild-link-intent.js';
import {readBoardedRide,persistBoardedRide} from '../../../../site/city2d-bus-ride-resume.js';

const scope='c'.repeat(64);
const key='city-physical-bus:4:10003:13176:9999:13176';
const name='锦田新岸',next=name+'南站',end=name+'西南站';
const ride={scope,key,from:name,to:next,cycle:51,arrivalPhase:50000,boardedPhase:40000,
  line:{mode:'公交',route:key,throughTo:end,throughVehicle:key+':vehicle'}};
const values=new Map();
const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
assert.ok(persistBoardedRide(storage,scope,ride));
const saved=readBoardedRide(storage,scope);
const stations=[name,next,end].map((s,k)=>({kind:'bus',city:4,name:s,siteId:'regional:'+key+':'+s,point:[10,20+k]}));
const live={...stations[0],options:[next,end].map((s,k)=>({from:name,to:s,service:key,mode:'bus',stops:k+1}))};

test('a scoped v1 ticket projects names only and ignores clocks, coordinates and automatic legs',()=>{
  const expected={from:name,to:end,via:next,service:key};
  assert.deepEqual(legacyBusIntent({...saved,arrivalPhase:999,point:[5,15],autoTrip:{destination:[9,9]}},scope),expected);
  assert.equal(legacyBusIntent(saved,'e'.repeat(64)),null);
  for(const patch of [{scope:'a'},{version:2},{line:{route:'another'}},{to:name},{line:{mode:'有轨电车'}},
    {line:{throughTo:end}},{key:'apricot-north-bus:06',line:null},{key:'ct329/1',line:null}]){
    assert.equal(legacyBusIntent({...saved,...patch},scope),null);
  }
  const basic=legacyBusIntent({...saved,key:'silver-bus:01',line:null},scope);
  assert.deepEqual(basic,{service:'silver-bus:01',from:name,to:next});
});

test('ambiguous or missing origins are unusable and a through destination also needs its first real hop',()=>{
  const hint=legacyBusIntent(saved,scope);
  const pair=oldStopPair(stations,hint);
  assert.equal(sameOldStops(pair,live),true);
  assert.equal(sameOldStops(pair,{...live,options:[live.options[1]]}),false);
  assert.equal(sameOldStops(pair,{...live,options:[live.options[0]]}),false);
  assert.equal(sameOldStops(pair,{...live,options:live.options.map(q=>({...q,service:'another'}))}),false);
  assert.equal(oldStopPair(stations.slice(1),hint),null);
  assert.equal(oldStopPair([...stations,...stations],hint),null);
  assert.equal(oldStopPair(stations,{...hint,to:'../../station'}),null);
  assert.equal(oldStopPair(stations,{...hint,service:'silver-bus:01'}),null);
});
