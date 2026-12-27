import assert from 'node:assert/strict';
import test from 'node:test';
import {planCommercialNetwork, readCommercialPlanningSources} from './commercial-network.mjs';

const sources = readCommercialPlanningSources();
const plan = planCommercialNetwork(sources);
const xile = 'YD-XL-XLC';
const ginkgo = 'YD-XL-XLC-YX';
const region = id => sources.regions.find(row => row.id === id);
const district = id => plan.districts.find(row => row.district === id);

test('all 63 cities, 296 districts and existing geographic facilities reconcile exactly', () => {
  assert.equal(plan.status, 'planning-candidate');
  assert.equal(plan.cities.length, 63);
  assert.equal(plan.districts.length, 296);
  assert.equal(plan.national.population, 25_000_000);
  assert.equal(plan.national.households, 13_227_834);
  const nationwide = region('YD');
  const {shop, supermarket, mall} = nationwide.facilities;
  assert.deepEqual(plan.national.facilityCapacity, {shop, supermarket, mall});
  assert.equal(Object.values(plan.national.byType).reduce((sum, n) => sum + n, 0), shop + supermarket + mall);
  assert.equal(plan.operatingOutlets, null);
  assert.equal(plan.newOutletsRequired, null);
  const allLocations = plan.districts.flatMap(row => row.locations.map(location => location.settlement));
  assert.equal(allLocations.length, 18_138);
  assert.equal(new Set(allLocations).size, allLocations.length);
  const bySettlement = new Map(sources.settlements.map(row => [row.id, row]));
  for (const row of plan.districts) {
    assert.equal(row.households, row.singleHouseholds + row.multiHouseholds);
    const {road, population} = row;
    assert.equal(road.inhabitantsWithin3Km + road.inhabitantsBeyond3Km + road.inhabitantsWithoutRoadDistance, population);
    for (const site of row.locations) {
      const baseline = bySettlement.get(site.settlement);
      assert.equal(baseline.districtId, row.district);
      const total = Object.values(site.outlets).reduce((sum, n) => sum + n, 0);
      assert.equal(total, baseline.facilities.shop + baseline.facilities.supermarket + baseline.facilities.mall);
      assert.ok(Object.values(site.outlets).every(n => Number.isSafeInteger(n) && n > 0));
    }
  }
  const capital = plan.cities.find(row => row.city === xile);
  assert.equal(capital.population, 3_000_000);
  assert.equal(capital.facilityCapacity.shop, region(xile).facilities.shop);
  assert.ok(Object.values(plan.national.byType).every(n => n > 0));
});

test('road coverage follows the existing feeder itinerary, and a ferry is not substituted for a freight road', () => {
  const roads = new Map(sources.feederLinks.map(road => [road.origin, road]));
  const settlements = new Map(sources.settlements.map(site => [site.id, site]));
  const central = district(ginkgo);
  const hub = region(ginkgo).serviceHub;
  assert.equal(central.locations.find(site => site.settlement === hub).roadKmToDistrictHub, 0);
  const branch = central.locations.find(site => site.roadKmToDistrictHub > 0 && roads.get(site.settlement)?.destination !== hub);
  assert.ok(branch);
  let id = branch.settlement;
  let km = 0;
  for (let depth = 0; id !== hub && depth < 1000; depth++) {
    const leg = roads.get(id);
    km += leg.km;
    id = leg.destination;
  }
  assert.equal(id, hub);
  assert.equal(branch.roadKmToDistrictHub, Math.round(km * 1000) / 1000);
  const ferry = sources.feederLinks.find(leg => leg.mode === '渡轮');
  const island = district(settlements.get(ferry.origin).districtId).locations.find(site => site.settlement === ferry.origin);
  assert.equal(island.roadKmToDistrictHub, null);
  assert.equal(island.outlets['vehicle-sales'], undefined);
});

test('the same geography yields a different local assortment when household resources change', () => {
  const baseline = district(ginkgo);
  const bands = sources.income.districts.map(row => row.district === ginkgo ? {
    ...row, all: {...row.all, householdTotal: row.all.householdTotal / 3,
      groups: row.all.groups.map(group => ({...group, householdTotal: group.householdTotal / 3}))}
  } : row);
  const changed = planCommercialNetwork({...sources, income: {...sources.income, districts: bands}})
    .districts.find(row => row.district === ginkgo);
  assert.deepEqual(changed.road, baseline.road);
  assert.deepEqual(changed.facilityCapacity, baseline.facilityCapacity);
  assert.equal(changed.households, baseline.households);
  assert.ok(changed.meanMonthlyDisposableIncome < baseline.meanMonthlyDisposableIncome);
  assert.ok(changed.byType.furniture < baseline.byType.furniture);
  assert.ok(changed.byType.convenience > baseline.byType.convenience);
});

test('mismatched population or duplicated source locations cannot produce a second commercial allocation', () => {
  const invalid = sources.income.districts.map(row => row.district === ginkgo ? {...row, all: {...row.all, people: 1}} : row);
  assert.throws(() => planCommercialNetwork({...sources, income: {...sources.income, districts: invalid}}), /Income\/geography mismatch/);
  assert.throws(() => planCommercialNetwork({...sources, settlements: [...sources.settlements, sources.settlements[0]]}),
    /Duplicate or missing planning reference/);
});
