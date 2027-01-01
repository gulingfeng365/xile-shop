// CITY_NATIONAL=1 node corridors/rural/reader.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approved} from '../evidence.mjs';
import {streetX,streetY,walkLine} from '../../../../../site/city2d-rebuild-block.js';
import {ruralBerth,ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {ruralSiteId,validRuralGroup,dispatchTag,ruralDirectory,verifyRuralStop} from './reader.mjs';
import {ruralPack,groupKey} from './packing.mjs';
import {trace,dwellMs} from './trace.mjs';

async function fixture(fleet='v-port'){
  const i=120,j=300,x=streetX(i)+360,y=streetY(j),bottom=streetY(j+1);
  const key=groupKey(['fixture-a','fixture-b']),labels=['甲村','乙村'];
  const stations=[0,1].map(k=>({siteId:ruralSiteId(key,k),name:labels[k],service:'rural-test-'+k,
    anchorId:'old-'+k,anchor:[x,k?bottom-walkLine:y+walkLine],
    ...ruralBerth(fleet,2*k,[x,k?bottom-96:y+96])}));
  const turns=[[[[i+1,j],1],[[i+1,j+1],2]],[[[i,j+1],3],[[i,j],0]]];
  let period=0;
  const calls=turns.map((list,k)=>{
    const geometry=trace(stations[k],stations[1-k],list),offset=period;
    period+=dwellMs+geometry.travel;
    return {service:stations[k].service,name:'测试',from:k,to:1-k,offset,...geometry};
  });
  const g={fleet,key,stations,period,calls,district:'fixture',city:0,vehicleId:'v1',vehicles:['v1']};
  g.dispatchTag=await dispatchTag(g);
  return g;
}
test('two different full-size vehicles, real curved turns and matching directions',async()=>{
  assert.deepEqual(['v-port','v-taxibus'].map(k=>{
    const m=ruralModel(k);
    return [m.halfLength,m.halfWidth,m.seats,m.price];
  }),[[68.5,24,16,236000],[49.5,19,8,158000]]);
  for(const fleet of ['v-port','v-taxibus']){
    const g=await fixture(fleet);
    assert(validRuralGroup(g));
    for(const c of g.calls)assert(c.rows.length>40&&c.rows.some(p=>Math.abs(Math.sin(p[3]))>.1&&Math.abs(Math.cos(p[3]))>.1));
    const station=g.stations[0],ground={segment:()=>({restrictions:[]}),lookup:()=>({blocks:[]}),clear:()=>true};
    const access=Object.assign(async()=>ground,{districtAt:()=>g.district});
    assert(!await verifyRuralStop({},station,access,g));
    const stations=[{id:station.anchorId,point:station.anchor,district:g.district}];
    ground.lookup=()=>({blocks:[{stations,lots:[]}]});
    assert(await verifyRuralStop({},station,access,g));
    assert(!await verifyRuralStop({},{...station,door:station.street},access,g));
    ground.lookup=()=>({blocks:[{stations,lots:[{bays:[[...station.street,100,100]]}]}]});
    assert(!await verifyRuralStop({},station,access,g));
    for(const change of [x=>x.calls[0].rows[3][1]+=1,x=>x.calls[1].offset++,
        x=>x.stations[1].name=x.stations[0].name,x=>x.vehicles.push(x.vehicleId)]){
      const bad=structuredClone(g);change(bad);
      assert(!validRuralGroup(bad));
      assert.notEqual(await dispatchTag(bad),g.dispatchTag);
    }
  }
});
test('bounded route reads require an independently selected map and exact bytes',async()=>{
  const g=await fixture(),files=new Map(),view={pin:approved};
  const {ruralTablePin}=await ruralPack(approved,[g],(k,data)=>files.set(k,data));
  const options={read:k=>files.get(k),pin:approved,view,ruralTablePin};
  assert.equal(ruralDirectory({...options,ruralTablePin:null}),null);
  const service=ruralDirectory(options),s=g.stations[0];
  const first=(await service.nearby(s.street,2))[0];
  assert.deepEqual(first.approach,s.approach);
  assert.deepEqual([first.siteId,first.fleet,first.headwayMs,first.routeName],[s.siteId,g.fleet,g.period,'测试']);
  assert.deepEqual(await service.group(s.siteId),g);
  assert.equal(await service.group('rural:..:0'),null);
  assert.equal(await service.group(ruralSiteId(g.key,2)),null);
  const changed={...approved,manifestDigest:'1'.repeat(64)};
  assert.throws(()=>ruralDirectory({...options,view:{pin:changed},pin:changed}));
  const repeat=structuredClone(g);
  repeat.vehicles.push('v2');
  await assert.rejects(ruralPack(approved,[repeat],()=>{}));
  const bad=ruralDirectory({...options,view:{pin:approved}});
  const file=files.get([...files.keys()].find(k=>k.includes('g-')));
  file[4]^=1;
  await assert.rejects(bad.group(s.siteId));
});

test('the physical cutoff rounds up a split odd cycle without inventing lost seat-km',async()=>{
  const {ruralReplacements}=await import('./replacement.mjs');
  const g=await fixture();
  g.stations[0].anchorId='xlr-odd-from';g.stations[1].anchorId='xlr-odd-to';
  if(g.period%2===0){
    g.period++;
    const last=g.calls.at(-1);
    last.travel++;last.rows.at(-1)[0]++;
  }
  g.vehicles.push('v2');
  g.dispatchTag=await dispatchTag(g);
  assert(validRuralGroup(g));
  const [record]=ruralReplacements(g);
  const half=g.period/2;
  assert.equal(record.headwayMs,half);
  assert(!Number.isInteger(half));
  assert.equal(record.cost.seatsPerDirectionPerMotionHour,16*3600000/half);
  assert.equal(record.cost.vehicleKmPerMotionHour,record.cost.cycleM*3600/half);
  for(const [i,q] of record.legs.entries()){
    const deadline=9000-350-25-record.stops[i].doorMs;
    assert.equal(q.worstWaitMs,Math.ceil(half)-1+350-deadline);
    assert.equal(q.worstMs-q.meanMs,Math.ceil(half)-1-(half-1)/2);
  }
});
