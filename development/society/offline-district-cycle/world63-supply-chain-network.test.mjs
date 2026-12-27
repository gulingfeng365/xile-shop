import test from 'node:test';
import assert from 'node:assert/strict';

const oldMode=process.env.CITY_NATIONAL;
process.env.CITY_NATIONAL='1';
const {advanceSupplyChain,checkSupplyChain,supplyChainTraffic}=await import('./world63-supply-chain.mjs');
const {createNationalSupplyChain}=await import('./world63-supply-chain-network.mjs');
const {address}=await import('../../../site/city2d-jobs.js');
const {streetTop}=await import('../../../site/city2d-grid.js');
const {byDoor}=await import('../../../site/city2d-development.js');
const {travelKm}=await import('../../../site/city2d-nation.js');
if (oldMode===undefined) delete process.env.CITY_NATIONAL;
else process.env.CITY_NATIONAL=oldMode;

function fixture(cities) {
  const firms=[],development={},enterprises={},shops=[],vehicles=[];
  for(let city=0;city<cities;city++){
    const i=city*12;
    for(const sector of [6,7,8]) firms[i+sector]={
      sector,city,open:true,cash:6000,stock:sector===7 ? 5 : 0
    };
    firms[i+6].contract=((city+1)%cities)*12+7;
    const door=[...byDoor.values()].find(x=>x.city===city).id;
    development[door]={phase:'open',kind:1};
    enterprises[door]={kind:1,cash:120,stock:0,open:true};
    shops.push({door,target:6});
    vehicles.push({id:'truck-'+city,carrier:i+8,style:'truck',capacity:1},
      {id:'van-'+city,carrier:i+8,style:'van',capacity:2});
  }
  return {world:{now:0,tick:0,firms,development,enterprises},options:{shops,vehicles}};
}

test('national address and registered door use existing road lookup, not a straight line',()=>{
  const {world,options}=fixture(2);
  options.shops.length=1;
  world.firms[18].open=false;
  const source=address(1,7), bakery=address(0,6), door=options.shops[0].door;
  const distance=(a,b)=>travelKm(a.i*840+300,streetTop(a.j)+360,b);
  const km=distance(source,bakery);
  const state=createNationalSupplyChain(world,options);
  assert.deepEqual(state.lanes.map(q=>[q.routeId,q.km]),[
    ['supply:6:'+door,distance(bakery,byDoor.get(door))],['supply:19:6',km]
  ]);
  const mid=advanceSupplyChain(state,{now:300000+Math.floor(km*30000)});
  const [vehicle]=supplyChainTraffic(mid);
  assert.equal(vehicle.routeId,'supply:19:6');
  assert.equal(vehicle.due,300000+Math.ceil(km*60000));
  assert.ok(Math.abs(vehicle.progress-.5)<.000001);
  assert.equal(advanceSupplyChain(mid,{now:86400000}).nodes[door].stock,6);
  world.development[door].phase='building';
  assert.throws(()=>createNationalSupplyChain(world,options),/actual food store/);
});

test('63 primary bakeries, mills, carriers and real map doors, simulated inventory only',()=>{
  const {world,options}=fixture(63);
  const state=createNationalSupplyChain(world,options);
  const ready=advanceSupplyChain(state,{now:0});
  assert.equal(ready.sent,63);
  assert.equal(supplyChainTraffic(advanceSupplyChain(ready,{now:300000})).length,63);
  const after=advanceSupplyChain(ready,{now:7*86400000});
  assert.equal(checkSupplyChain(after).meals,378);
  assert.equal(after.arrived,126);
  assert.ok(options.shops.every(({door})=>after.nodes[door].stock===6));
  assert.ok(Object.values(world.enterprises).every(q=>q.stock===0));
});
