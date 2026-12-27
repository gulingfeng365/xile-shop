const assert = require('node:assert/strict');
const test = require('node:test');
process.env.CITY_NATIONAL = '1';
const {createStock} = require('../development/society/national-life/city2d-national-stock.js');
const {region,simulate} = require('../site/city2d-region.js');
const {expand} = require('../site/city2d-roam.js');
const {resolveUrbanApartmentAddress,urbanApartmentCatalogueAuthority} =
  require('../site/city2d-urban-apartment-catalogue.js');
const {seats} = require('../site/city2d-nation-data.js');
const map = expand(region(simulate(0)),0,()=>{});
// Isolated test household mix, with population and urban share from the archive
// when the full design checkout is available.
const profiles = seats.map(({id,main},city) => {
  const path = require('node:path').join(__dirname, '../design/world/cities/',id+'.json');
  const {population,urbanRate} = require('node:fs').existsSync(path)
    ? require(path).city : {population:main, urbanRate:1};
  return {city,population,urbanRate,singleHouseholds:Math.floor(population/5),
    familyHouseholds:Math.floor(population/4),rentalShare:0.35};
});

test('All national cities expose genuine, exclusive catalogue addresses', async () => {
  const stock = createStock(profiles), addresses = new Set(), groups = new Map();
  assert.equal(profiles.length,63);
  for (const {city} of profiles) {
    let s = await stock.expand(map,{city,tiles:4});
    if (!s.units) s = await stock.expand(map,{city,tiles:12});
    assert.ok(s.units > 0,'missing city '+city);
    const rows = stock.units(city);
    assert.equal(s.rental+s.owned,rows.length);
    assert.equal(s.rental,Math.round(rows.length*0.35));
    assert.equal(s.buildings,new Set(rows.map(r=>r.door)).size);
    assert.equal(s.floors,new Set(rows.map(r=>r.floorKey)).size);
    assert.equal(s.beds,rows.reduce((n,r)=>n+r.verifiedIndependentBeds,0));
    for (const unit of rows) {
      assert.equal(unit.mayAllocate,false);
      assert.equal(unit.actualOwnership,null);
      assert.equal(unit.actualTenancy,null);
      assert.ok(!addresses.has(unit.homeId));
      addresses.add(unit.homeId);
      if (groups.has(unit.floorKey)) assert.equal(groups.get(unit.floorKey),unit.layoutKind);
      groups.set(unit.floorKey,unit.layoutKind);
    }
    const verified = await resolveUrbanApartmentAddress(map,rows[0],urbanApartmentCatalogueAuthority);
    assert.equal(verified.geometrySha,rows[0].geometrySha);
  }
  console.log({cities:profiles.length,floors:groups.size,units:addresses.size});
});

test('Exact urban totals, batched replay, ownership and concurrent reads', async () => {
  const profile={...profiles[0],urbanFamilyHouseholds:24,urbanSingleHouseholds:8,rentalShare:1};
  const a=createStock([profile]), b=createStock([profile]);
  assert.equal(a.summary(0).target,32);
  const pending=a.expand(map,{city:0,tiles:2});
  await assert.rejects(a.expand(map,{city:0}),/already/);
  await pending;
  const s=await a.expand(map,{city:0,tiles:30});
  await b.expand(map,{city:0,tiles:32});
  assert.deepEqual(a.units(0),b.units(0));
  assert.equal(s.owned,0);
  assert.equal(s.shortage,0);
  assert.equal(s.families,24);
  assert.ok(s.singles>=8);
  assert.deepEqual(await a.expand(map,{city:0}),s);
  const owners=createStock([{...profile,rentalShare:0,urbanSingleHouseholds:0}]);
  const o=await owners.expand(map,{city:0,tiles:32});
  assert.equal(o.rental,0);
  assert.equal(o.units,24);
  assert.ok(owners.units(0).every(u=>u.layoutKind==='whole-floor-family'));
});

test('Reject inconsistent profiles and preserve rural-only demand', async () => {
  const p=profiles[0];
  assert.throws(()=>createStock([p,p]),/Duplicate/);
  assert.throws(()=>createStock([{...p,urbanRate:80}]),RangeError);
  assert.throws(()=>createStock([{...p,urbanFamilyHouseholds:p.familyHouseholds+1}]),RangeError);
  const a=createStock([{...p,urbanRate:0}]);
  const s=await a.expand(map,{city:0});
  assert.equal(s.scanned,0);
  assert.equal(s.ruralTarget,p.familyHouseholds+p.singleHouseholds);
});
