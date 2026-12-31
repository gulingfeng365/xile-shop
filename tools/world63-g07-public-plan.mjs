import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {publicServiceDistrictReport} from '../development/society/world63-g07-public-capacity.mjs';
import {
  allocatePublicServiceAreaDemand, projectPublicServiceDemand
} from '../development/society/world63-g07-public-demand.mjs';
import {readIncomeAggregate} from '../development/society/world63-c38-income-read-runtime.mjs';

const root = new URL('../', import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(name, root), 'utf8'));
const files = 'site/city2d-g07-public-assets/';
const urbanSettlementTypes = new Set(['main', 'satellite', 'town']);
const emptyTransportArea = () => ({residentsModeled: 0, residentsOverEightKm: 0, personKm: 0, builtKm2: 0});

function transportProfile(area) {
  const {personKm, residentsModeled, residentsOverEightKm} = area;
  return {residentsModeled, residentsOverEightKm, meanRoadKm: residentsModeled ? personKm / residentsModeled : 0};
}

function feederDistanceByDistrict(districts, settlements, links) {
  const nodes = new Map(settlements.map(row => [row.id, row]));
  const regions = new Map(districts.map(row => [row.id, row]));
  const linkByOrigin = new Map();
  for (const link of links) {
    const origin = nodes.get(link.origin);
    const destination = nodes.get(link.destination);
    assert.ok(origin && destination?.districtId === origin.districtId && Number.isFinite(link.km) && link.km >= 0);
    assert.ok(!linkByOrigin.has(link.origin), '重复聚居点接驳记录');
    linkByOrigin.set(link.origin, link);
  }
  const lengthByOrigin = new Map(districts.map(row => [row.serviceHub, 0]));
  function assignedLength(origin) {
    const edges = [];
    const seen = new Set();
    let cursor = origin;
    // Add distances along the fixed feeder links. The original transport
    // data defines the sole next stop and the hub for each district.
    while (!lengthByOrigin.has(cursor)) {
      const edge = linkByOrigin.get(cursor);
      assert.ok(edge && !seen.has(cursor), '接驳档案缺段或成环');
      seen.add(cursor);
      edges.push(edge);
      cursor = edge.destination;
    }
    let length = lengthByOrigin.get(cursor);
    for (const edge of edges.reverse()) {
      length += edge.km;
      lengthByOrigin.set(edge.origin, length);
    }
    return length;
  }
  const totals = new Map();
  for (const node of settlements) {
    const district = regions.get(node.districtId);
    assert.ok(district && district.cityId === node.cityId);
    const kilometres = assignedLength(node.id);
    const total = totals.get(node.districtId) ?? {urban: emptyTransportArea(), rural: emptyTransportArea()};
    const area = total[urbanSettlementTypes.has(node.kind) ? 'urban' : 'rural'];
    area.residentsModeled += node.population;
    if (kilometres > 8) area.residentsOverEightKm += node.population;
    area.personKm += kilometres * node.population;
    area.builtKm2 += node.areaKm2;
    totals.set(node.districtId, total);
  }
  return totals;
}

export async function readNationalPublicServicePlan() {
  const incomeDir = 'development/society/';
  const [regions, settlements, links, ageArchive, encoded, index] = await Promise.all([
    read('design/world/regions.json'), read('design/world/settlements.json'), read('design/world/rural-links.json'),
    read(incomeDir + 'evidence/world63-c38-public-service-age-cohort-world3591.json'),
    readFile(new URL(incomeDir + 'world63-c38-income-projection.json.gz.b64', root), 'utf8'),
    read(files + 'index.json')
  ]);
  const [incomeModel, ...shards] = await Promise.all([
    readIncomeAggregate(encoded), ...index.shards.map(({path}) => read(files + path))
  ]);
  const districts = regions.filter(row => row.tier === 'district');
  assert.equal(districts.length, 296);
  assert.equal(districts.reduce((total, row) => total + row.population, 0), 25_000_000);
  assert.ok(incomeModel?.districts?.length === 296);
  assert.equal(ageArchive.districts.length, 296);
  assert.equal(ageArchive.scope, 'admitted-processed-world-age-planning-only');
  assert.equal(ageArchive.notLiveClockReceipt, true);
  const age = new Map(ageArchive.districts.map(row => [row.district, row]));
  const income = new Map(incomeModel.districts.map(row => [row.district, row]));
  const feeders = feederDistanceByDistrict(districts, settlements, links);
  const catalog = shards.flat();
  assert.equal(catalog.length, index.mappedFacilities);
  const perDistrict = new Map();
  for (const facility of catalog) {
    const list = perDistrict.get(facility.planningDistrict) ?? [];
    list.push(facility);
    perDistrict.set(facility.planningDistrict, list);
  }
  const reports = districts.map(row => {
    const ages = age.get(row.id);
    const incomes = income.get(row.id);
    assert.ok(ages && incomes);
    assert.equal(ages.city, incomes.city);
    assert.equal(incomes.urban.people + incomes.rural.people, row.population);
    const incomeGroups = incomes.urban.groups.map((group, i) => group.people + incomes.rural.groups[i].people);
    const area = feeders.get(row.id);
    assert.equal(area?.urban.residentsModeled, row.urban);
    assert.equal(area?.rural.residentsModeled, row.rural);
    const nationalDesignTransport = transportProfile({
      personKm: area.urban.personKm + area.rural.personKm,
      residentsModeled: row.population,
      residentsOverEightKm: area.urban.residentsOverEightKm + area.rural.residentsOverEightKm
    });
    const ageEvidence = {...ages, worldVersion: ageArchive.worldVersion, source: ageArchive.scope};
    const plan = projectPublicServiceDemand({
      ...row,
      populationSource: 'XL-GEO-1.0-rc1',
      ageEvidence,
      incomeGroups,
      transport: nationalDesignTransport
    });
    const areaInputs = Object.fromEntries(['urban', 'rural'].map(type => [type, {
      population: row[type], builtKm2: area[type].builtKm2, transport: transportProfile(area[type]),
      incomeGroups: incomes[type].groups.map(group => group.people)
    }]));
    return {
      ...publicServiceDistrictReport(plan, perDistrict.get(row.id) ?? []),
      name: row.name, stateId: row.stateId, settlementServices: allocatePublicServiceAreaDemand(plan, areaInputs, ageEvidence)
    };
  });
  return {
    version: reports[0].version,
    populationSource: 'XL-GEO-1.0-rc1',
    ageArchiveWorldVersion: ageArchive.worldVersion,
    archivedAgeSample: ageArchive.verifiedAdmitted,
    modeledIncomePopulation: incomeModel.population,
    mappedFacilities: index.mappedFacilities,
    mappedFloors: index.mappedFloors,
    districts: reports
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const district = args.length === 1 ? args[0] : null;
  if (args.length > 1) throw new Error('用法：node tools/world63-g07-public-plan.mjs [地区编号]');
  const result = await readNationalPublicServicePlan();
  const row = district ? result.districts.find(item => item.id === district) : result;
  if (!row) throw new Error('无此地区：' + district);
  console.log(JSON.stringify(row, null, 2));
}
