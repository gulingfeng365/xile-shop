import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupplyChain,advanceSupplyChain,checkSupplyChain,supplyChainTraffic,supplyChainLaneTotals} from './world63-supply-chain.mjs';

const door = 'road-1', hour = 3600000, day = 24*hour;
const deliveryAt = 3900000+4*hour+420000;
const demand = [{door,units:6,seq:1}];
const restore = x => JSON.parse(JSON.stringify(x));
const step = (s,now,patch={}) => advanceSupplyChain(s,{now,...patch});

function setup(edit=()=>{}) {
  const firms = [];
  for (const i of [6,8,19,20]) firms[i] = {
    city:Math.floor(i/12),sector:i%12,cash:200,stock:i===19 ? 3 : 0,open:true
  };
  firms[6].contract = 19;
  const world = {now:0,tick:0,firms,enterprises:{[door]:{kind:1,stock:0,open:true,cash:100}}};
  const options = {shops:[{door,city:0,target:0}],
    lanes:[{routeId:'mill',from:19,to:6,km:60},{routeId:'shop',from:6,to:door,km:2}],
    vehicles:[{id:'truck-a',carrier:20,style:'truck',capacity:1},
      {id:'van-b',carrier:8,style:'van',capacity:2}]};
  edit(world,options);
  return {world,options};
}
function start(edit) {
  const {world,options} = setup(edit);
  return createSupplyChain(world,options);
}

test('one cross-city load, one production cycle, one wholesale delivery, no owner writes',()=>{
  const {world,options} = setup(), before = structuredClone(world);
  const base = createSupplyChain(world,options);
  const loaded = step(base,0,{demand});
  assert.deepEqual([loaded.sent,loaded.nodes[19].stock,loaded.nodes[6].cash,loaded.nodes[20].cash],[1,2,167,203]);
  assert.equal(loaded.nodes[door].shortage,6);
  assert.deepEqual(supplyChainTraffic(loaded),[]);
  const halfway = step(restore(loaded),2100000,{demand});
  assert.deepEqual(supplyChainTraffic(halfway),[{id:'supply:1',vehicleId:'truck-a',style:'truck',
    routeId:'mill',km:60,fromCity:1,toCity:0,departedAt:300000,due:3900000,returning:false,progress:0.5}]);
  const flour = step(halfway,3900000);
  assert.equal(flour.arrived,1);
  assert.equal(flour.nodes[6].bakeUntil,3900000+4*hour);
  assert.equal(flour.nodes[6].stock,0);
  assert.equal(supplyChainTraffic(flour)[0].returning,true);
  const van = step(restore(flour),deliveryAt-60000);
  assert.equal(supplyChainTraffic(van)[0].progress,0.5);
  assert.equal(supplyChainTraffic(van)[0].vehicleId,'van-b');
  assert.equal(step(van,deliveryAt-1).nodes[door].shortage,6);
  const end = step(van,deliveryAt);
  assert.deepEqual(checkSupplyChain(end),{cash:900,flour:2,packs:0,meals:0,requested:6,fulfilled:6,shortage:0,inTransit:0});
  assert.deepEqual([end.nodes[door].cash,end.nodes[6].cash,end.nodes[19].cash,end.nodes[8].cash,end.tax],[52,201,230,212,2]);
  assert.deepEqual(step(restore(end),deliveryAt,{demand}),end);
  assert.deepEqual(step(loaded,deliveryAt),end);
  assert.deepEqual(world,before);
  assert.equal(base.sent,0);
});

test('stockout waits for new mill output, replay cannot mint stock, small batches leave actual store stock',()=>{
  const empty = start(w=>{w.firms[19].stock=0;});
  const stalled = step(step(empty,0,{demand}),day);
  assert.equal(stalled.sent,0);
  assert.equal(stalled.nodes[door].shortage,6);
  const output = [{firm:19,seq:1,units:1}];
  const filled = step(step(stalled,day,{output}),2*day,{output});
  assert.equal(filled.output,1);
  assert.equal(filled.nodes[door].fulfilled,6);
  const small = step(step(start(),0,{demand:[{door,seq:1,units:2}]}),day);
  assert.equal(small.nodes[door].stock,4);
  const next = step(small,day,{demand:[{door,seq:2,units:4}]});
  assert.equal(next.sent,2);
  assert.equal(next.nodes[door].stock,0);
  assert.deepEqual(step(next,day,{demand}),next);
});

test('an existing enterprise order, freight, closed hub, missing route or insufficient capacity blocks a second dispatch',()=>{
  for (const edit of [
    w=>{w.enterprises[door].delivery={due:300000};},
    w=>{w.firms[6].freight={source:19,due:1};},
    w=>{w.firms[6].material=1;w.firms[6].formalReceivedBatches=[{status:'received'}];},
    w=>{w.firms[19].stock=0;w.firms[19].formalManufacturingLots=[{held:3}];},
    w=>{w.firms[6].cash=79;},
    w=>{w.enterprises[door].cash=47;},
    w=>{w.firms[20].sealed=1;},
    w=>{w.firms[8].open=false;},
    (w,o)=>{o.lanes.pop();},
    (w,o)=>{o.vehicles.length=0;},
    (w,o)=>{o.vehicles[1].capacity=1;},
    (w,o)=>{o.vehicles[0].until=7499999;}
  ]) {
    const result=step(step(start(edit),0,{demand}),day);
    assert.equal(result.sent,0,String(edit));
    assert.equal(result.nodes[door].shortage,6);
    assert.equal(result.initial.cash,checkSupplyChain(result).cash);
  }
});

test('replenish to target, respect construction, route opening and actual vehicle windows',()=>{
  const s = start((w,o)=>{
    w.firms[20].worksUntil=1;
    o.vehicles[0].availableAt=hour*5;
    o.lanes[0].readyAt=hour*6;
    o.shops[0].target=6;
  });
  assert.equal(step(s,6*hour-1).sent,0);
  const open = step(s,6*hour);
  assert.equal(open.sent,1);
  assert.equal(open.vehicles[0].trip.departedAt,6*hour+300000);
  const stocked = step(open,day);
  assert.equal(stocked.nodes[door].stock,6);
  assert.equal(stocked.completedBatches,1);
  assert.deepEqual(step(stocked,day*5).vehicles,stocked.vehicles);
});

test('two stores share one van, no double booking and no instant return',()=>{
  const other = 'road-2';
  const s = start((w,o)=>{
    w.firms[6].stock=4;
    w.enterprises[other]={...w.enterprises[door]};
    o.shops.push({door:other,city:0,target:0});
    o.lanes.push({routeId:'other',from:6,to:other,km:3});
  });
  const orders=[...demand,{door:other,seq:1,units:6}];
  const a=step(s,0,{demand:orders});
  assert.equal(a.sent,1);
  assert.equal(step(a,420000).sent,1);
  assert.equal(step(a,539999).nodes[other].shortage,6);
  assert.equal(step(a,540000).sent,2);
  const b=step(a,1020000);
  assert.equal(checkSupplyChain(b).fulfilled,12);
  assert.equal(b.produced,0);
  assert.deepEqual(b,step(step(a,539999),1020000));
});

test('malformed lanes, repeated vehicles, mismatched contracts and replay gaps fail atomically',()=>{
  for (const edit of [
    (w,o)=>{o.lanes[0].km=Infinity;},
    (w,o)=>{o.lanes[0].km=0;},
    (w,o)=>{o.lanes.push(o.lanes[0]);},
    (w,o)=>{o.vehicles.push(o.vehicles[0]);},
    w=>{w.firms[6].contract=7;},
    w=>{w.firms[19].stock=-1;}
  ]) assert.throws(()=>start(edit),/supply-chain/);
  const s=step(start(),10,{demand}), before=restore(s);
  assert.throws(()=>step(s,9),/clock/);
  assert.throws(()=>step(s,day,{demand:[{door,units:2,seq:1}]}),/conflicting replay/);
  assert.throws(()=>step(s,day,{demand:[{door,units:2,seq:3}]}),/sequence gap/);
  assert.deepEqual(s,before);
  before.vehicles[0].trip.units=2;
  assert.throws(()=>step(before,1000),/reconciliation/);
});

test('time partition and serialization preserve stock and demand under repeat pressure',()=>{
  const s=step(start(w=>{
    w.firms[19].stock=12;
    w.firms[6].tuned=true;
    w.enterprises[door].cash=480;
  }),0,{demand:[{door,seq:1,units:70}]});
  let replay=restore(s);
  for (let i=1;i<=360;i++) replay=step(restore(replay),i*600000);
  assert.deepEqual(replay,step(s,360*600000));
  assert.deepEqual([replay.completedBatches,replay.nodes[6].stock,replay.nodes[door].shortage],[10,1,10]);
  assert.equal(replay.nodes[door].cash,0);
});

test('avoid a stranded upstream order and choose a reachable backup bakery',()=>{
  const unavailable = (w,o)=>{o.vehicles[1].until=hour;};
  assert.equal(step(start(unavailable),0,{demand}).sent,0);
  const startWithBackup = start((w,o)=>{
    unavailable(w,o);
    w.firms[18]={...w.firms[6],city:1,material:1};
    o.lanes.push({routeId:'backup',from:18,to:door,km:61});
    o.vehicles.push({id:'standby',carrier:20,style:'van',capacity:2});
  });
  const result=step(step(startWithBackup,0,{demand}),day);
  assert.equal(result.nodes[19].stock,3);
  assert.equal(result.sent,1);
  assert.equal(result.nodes[door].fulfilled,6);
  assert.equal(result.nodes[18].material,0);
});

test('competition for the last mill unit cannot overdraw inventory or duplicate a receipt',()=>{
  const other='road-2';
  const s=start((w,o)=>{
    w.firms[19].stock=1;
    w.firms[18]={...w.firms[6],city:1};
    w.enterprises[other]={...w.enterprises[door]};
    o.shops.push({door:other,city:1,target:0});
    o.lanes.push({routeId:'flour-2',from:19,to:18,km:2},{routeId:'local',from:18,to:other,km:1});
    o.vehicles.push({id:'spare',carrier:20,style:'van',capacity:2});
  });
  const orders=[{door:other,seq:1,units:6},...demand];
  const a=step(s,0,{demand:orders});
  const b=step(a,day,{demand:orders});
  assert.equal(b.nodes[19].stock,0);
  assert.equal(b.nodes[door].fulfilled,6);
  assert.equal(b.nodes[other].shortage,6);
  assert.equal(b.sent,2);
  assert.deepEqual(b,step(step(s,0,{demand:orders.reverse()}),day));
  const c=step(step(b,day,{output:[{firm:19,seq:1,units:1}]}),2*day);
  assert.equal(c.nodes[other].fulfilled,6);
  assert.equal(c.sent,4);
});

test('weather closures delay intercity pickup and respect an existing emergency pass',()=>{
 const base=19*4*hour;
 const make=(passUntil=0)=>start(w=>{
  w.tick=19;w.now=base;w.districts=[{},{passUntil}];
 });
 const waiting=step(make(),base,{demand});
 assert.equal(waiting.sent,0);
 assert.equal(waiting.nodes[19].stock,3);
 assert.equal(step(waiting,22*4*hour-1).sent,0);
 assert.equal(step(waiting,22*4*hour).sent,1);
 assert.equal(step(make(22),base,{demand}).sent,1);
 assert.deepEqual(step(step(waiting,20*4*hour),base+day),step(waiting,base+day));
});

test('lane counts track actual departures and unloading at absolute times, independent of rendering and catch-up size',()=>{
  const base=Date.UTC(2026,11,27);
  const first=step(start(w=>{w.now=base;}),base,{demand});
  const counts=s=>Object.fromEntries(supplyChainLaneTotals(s).map(t=>[t.routeId,[t.departures,t.arrivals]]));
  let split=restore(first);
  assert.equal(split.sent,1);
  assert.deepEqual(supplyChainLaneTotals(split).find(x=>x.routeId==='mill'),
    {routeId:'mill',from:19,to:6,fromCity:1,toCity:0,departures:0,arrivals:0});
  for(const [delta,mill,shop] of [
    [299999,[0,0],[0,0]],[300000,[1,0],[0,0]],[3899999,[1,0],[0,0]],
    [3900000,[1,1],[0,0]],[7500000,[1,1],[0,0]],[18599999,[1,1],[0,0]],
    [18600000,[1,1],[1,0]],[18720000,[1,1],[1,1]],[day,[1,1],[1,1]]
  ]){
    split=step(restore(split),base+delta,{demand});
    const before=restore(split);
    for(let i=0;i<10;i++){
      supplyChainTraffic(split);
      assert.deepEqual(counts(split),{mill,shop});
    }
    assert.deepEqual(split,before);
    assert.deepEqual(step(first,base+delta),split);
  }
  split.lanes[0].departures++;
  assert.throws(()=>step(split,base+day),/lane reconciliation/);
});

test('a v1 snapshot with an active loaded trip preserves its next arrival, without inferring completed routes',()=>{
  const snapshot=restore(step(step(start(),0,{demand}),18660000));
  delete snapshot.laneHistoryOffset;
  for(const lane of snapshot.lanes) { delete lane.departures; delete lane.arrivals; }
  for(const v of snapshot.vehicles) if(v.trip) delete v.trip.departed;
  const previous=supplyChainLaneTotals(snapshot);
  const resumed=step(snapshot,snapshot.now);
  assert.deepEqual(supplyChainLaneTotals(resumed),previous);
  assert.equal(resumed.laneHistoryOffset,1);
  const after=step(resumed,day);
  const row=supplyChainLaneTotals(after).find(t=>t.routeId==='shop');
  assert.deepEqual([row.departures,row.arrivals,after.arrived],[1,1,2]);
  assert.equal(after.nodes[door].fulfilled,6);
});

test('a single finite last-mile shift cannot be stolen by a competing long trip',()=>{
  const other='road-2';
  const s=start((w,o)=>{
    w.firms[30]={...w.firms[6],stock:2};
    w.enterprises[other]={...w.enterprises[door]};
    o.shops.push({door:other,city:0,target:0});
    o.lanes.push({routeId:'other',from:30,to:other,km:158});
    o.vehicles[1].until=20000000;
    o.vehicles.push({carrier:8,id:'van-later',style:'van',capacity:2,availableAt:day});
  });
  const a=step(s,0,{demand:[...demand,{door:other,units:6,seq:1}]});
  assert.equal(a.sent,1);
  const b=step(restore(a),deliveryAt);
  assert.equal(b.nodes[door].fulfilled,6);
  assert.equal(b.nodes[other].shortage,6);
  assert.ok(b.vehicles.every(v=>!v.booking));
  const done=step(b,2*day);
  assert.equal(done.nodes[other].fulfilled,6);
  assert.equal(done.sent,3);
  assert.deepEqual(done,step(a,2*day));
  assert.ok(done.vehicles.every(v=>!v.booking&&!v.trip));
});

test('expired delivery shift releases a legacy production claim so the store can use another supplier',()=>{
  const s=start((w,o)=>{
    w.firms[6].material=1;
    w.firms[18]={...w.firms[6],city:1,stock:2,material:0};
    o.lanes.push({routeId:'backup',from:18,to:door,km:61});
    o.vehicles[1].until=hour;
    o.vehicles.push({carrier:20,id:'other',style:'van',capacity:2});
  });
  s.nodes[6].reservedFor=door;
  s.nodes[door].supplier=6;
  const done=step(step(s,0,{demand}),day);
  assert.equal(done.nodes[door].fulfilled,6);
  assert.equal(done.nodes[6].material,1);
  assert.equal(done.nodes[6].reservedFor,undefined);
  assert.equal(done.nodes[door].supplier,undefined);
  assert.equal(done.sent,1);
});
