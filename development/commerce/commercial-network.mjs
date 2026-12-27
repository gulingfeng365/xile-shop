import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {summarizeIncomeRows} from '../society/world63-c38-income-distribution.mjs';

const ROAD_LINKS = new Set(['城乡客运', '乡村道路']);
const THROUGH_ROADS = new Set(['国家高速公路', '市际公路', '州内公路', '普通公路']);
const FACILITY_SIZES = ['shop', 'supermarket', 'mall'];
const LOCAL_COVERAGE_KM = 3;
const sizeNames = Object.freeze({
  shop: ['convenience', 'bakery', 'restaurant', 'fresh-food', 'clothing', 'pharmacy', 'bookstore', 'vehicle-repair'],
  supermarket: ['supermarket', 'furniture', 'appliances'],
  mall: ['shopping-centre', 'vehicle-sales']
});
const types = Object.values(sizeNames).flat();
const count = value => Number.isSafeInteger(value) && value >= 0;
const nonnegative = value => Number.isFinite(value) && value >= 0;
const plannedBook = () => Object.fromEntries(types.map(kind => [kind, 0]));
const capacityBook = () => Object.fromEntries(FACILITY_SIZES.map(size => [size, 0]));

function indexBy(rows, getKey) {
  const index = new Map();
  for (const row of rows) {
    const key = getKey(row);
    if (typeof key !== 'string' || !key || index.has(key)) throw new Error('Duplicate or missing planning reference');
    index.set(key, row);
  }
  return index;
}

function sumCounts(total, row) {
  for (const key of Object.keys(total)) total[key] += row[key];
}

// Keep the existing geography facility totals. Only the mix of uses changes.
function distribute(total, kinds, weights) {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const split = kinds.map((kind, index) => {
    const target = total * weights[index] / weightSum;
    return {kind, units: Math.floor(target), remainder: target - Math.floor(target), index};
  });
  let remainder = total - split.reduce((sum, row) => sum + row.units, 0);
  for (const row of split.slice().sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (remainder === 0) break;
    row.units++;
    remainder--;
  }
  return Object.fromEntries(split.map(({kind, units}) => [kind, units]));
}

function districtRoadLengths(settlements, links, hub) {
  const allowed = new Set(settlements.map(site => site.id));
  if (!allowed.has(hub)) throw new Error('District service hub has no matching settlement');
  const distances = new Map([[hub, 0]]);
  for (const site of settlements) {
    const journey = new Map();
    let id = site.id;
    while (!distances.has(id) && !journey.has(id)) {
      const leg = links.get(id);
      if (!allowed.has(leg?.destination) || !ROAD_LINKS.has(leg.mode) || !nonnegative(leg.km) || leg.km === 0) {
        distances.set(id, null);
        break;
      }
      journey.set(id, leg.km);
      id = leg.destination;
    }
    let distance = distances.get(id) ?? null;
    for (const [origin, km] of [...journey].reverse()) {
      if (distance !== null) distance += km;
      distances.set(origin, distance);
    }
  }
  return distances;
}

function outletDemand(site, district, roadKm, trunkRoads) {
  const isUrban = ['main', 'satellite', 'town'].includes(site.kind);
  const activity = Math.min(1.5, site.consumption / site.population);
  const branchedRoad = trunkRoads > 0 && roadKm !== null;
  const roadAccess = Number(branchedRoad);
  const remote = roadKm === null || roadKm > LOCAL_COVERAGE_KM ? 1 : 0;
  const settledCentre = Math.min(1, site.density / 1500);
  const {singleShare, multiShare, minorShare, upperIncomeShare, incomeIndex} = district;
  return {
    shop: [
      4 + 2 * singleShare + 2 * remote,
      1.5 + multiShare + settledCentre,
      0.8 + (isUrban ? 1.25 : 0) + activity * incomeIndex,
      1.25 + multiShare + Number(!isUrban),
      0.5 + multiShare * incomeIndex,
      1 + remote + 0.4 * multiShare,
      isUrban ? 0.25 + minorShare + upperIncomeShare : 0,
      roadAccess * (0.6 + incomeIndex)
    ],
    supermarket: [5 + singleShare + activity, Number(branchedRoad) * (multiShare + upperIncomeShare * incomeIndex),
      Number(branchedRoad) * (0.6 + multiShare + upperIncomeShare * incomeIndex)],
    mall: [3 + settledCentre + activity, Number(branchedRoad && isUrban) * (1 + 4 * upperIncomeShare * incomeIndex)]
  };
}

function compareIncome(district, reference, nationalMean) {
  const observed = summarizeIncomeRows(reference?.all);
  if (!observed || observed.people !== district.population || !observed.households || !nonnegative(observed.meanHousehold) ||
      !count(observed.minor) || observed.minor > observed.people) throw new Error(`Income/geography mismatch at ${district.id}`);
  return {
    households: observed.households, singleHouseholds: observed.singleHouseholds, multiHouseholds: observed.multiHouseholds,
    meanMonthlyDisposableIncome: observed.meanHousehold,
    singleShare: observed.singleHouseholds / observed.households,
    multiShare: observed.multiHouseholds / observed.households,
    minorShare: observed.minor / observed.people,
    upperIncomeShare: observed.groups.slice(3).reduce((sum, level) => sum + level.households, 0) / observed.households,
    incomeIndex: Math.min(2, observed.meanHousehold / nationalMean)
  };
}

function designDistrict(district, settlements, context) {
  const {links, trunkIds, incomeByDistrict, nationalMean} = context;
  const lengths = districtRoadLengths(settlements, links, district.serviceHub);
  const trunkRoads = new Set(district.routeIds.filter(id => trunkIds.has(id))).size;
  const household = compareIncome(district, incomeByDistrict.get(district.id), nationalMean);
  const byType = plannedBook();
  const facilityCapacity = capacityBook();
  const road = {trunkRoutes: trunkRoads, inhabitantsWithin3Km: 0, inhabitantsBeyond3Km: 0, inhabitantsWithoutRoadDistance: 0};
  let population = 0;
  const locations = settlements.map(site => {
    if (site.cityId !== district.cityId || !count(site.population) || site.population === 0 ||
        !nonnegative(site.density) || !nonnegative(site.consumption) ||
        FACILITY_SIZES.some(size => !count(site.facilities?.[size]))) throw new Error(`Invalid settlement: ${site.id}`);
    population += site.population;
    const km = lengths.get(site.id);
    const access = km === null ? 'inhabitantsWithoutRoadDistance' :
      km <= LOCAL_COVERAGE_KM ? 'inhabitantsWithin3Km' : 'inhabitantsBeyond3Km';
    road[access] += site.population;
    const mix = outletDemand(site, household, km, trunkRoads);
    const outlets = {};
    for (const size of FACILITY_SIZES) {
      facilityCapacity[size] += site.facilities[size];
      Object.assign(outlets, distribute(site.facilities[size], sizeNames[size], mix[size]));
    }
    sumCounts(byType, outlets);
    return {settlement: site.id, kind: site.kind, roadKmToDistrictHub: km === null ? null : Math.round(km * 1000) / 1000,
      outlets: Object.fromEntries(Object.entries(outlets).filter(([, units]) => units > 0))};
  });
  if (population !== district.population || FACILITY_SIZES.some(size => facilityCapacity[size] !== district.facilities[size]))
    throw new Error(`Existing geographic capacity does not reconcile at ${district.id}`);
  return {
    district: district.id, city: district.cityId, population, households: household.households,
    singleHouseholds: household.singleHouseholds, multiHouseholds: household.multiHouseholds,
    meanMonthlyDisposableIncome: Math.round(household.meanMonthlyDisposableIncome * 100) / 100,
    road, facilityCapacity, byType, locations
  };
}

function summarize(districts) {
  const total = {population: 0, households: 0, singleHouseholds: 0, multiHouseholds: 0,
    facilityCapacity: capacityBook(), byType: plannedBook()};
  for (const district of districts) {
    for (const metric of ['population', 'households', 'singleHouseholds', 'multiHouseholds']) total[metric] += district[metric];
    sumCounts(total.facilityCapacity, district.facilityCapacity);
    sumCounts(total.byType, district.byType);
  }
  return total;
}

export function planCommercialNetwork({regions, settlements, feederLinks, transport, income}) {
  if (transport?.status !== 'candidate' || !transport.version || !Array.isArray(income?.districts))
    throw new Error('Versioned geographical and household planning figures are required');
  const territories = indexBy(regions, row => row.id);
  const settlementIndex = indexBy(settlements, row => row.id);
  const links = indexBy(feederLinks, row => row.origin);
  const incomeByDistrict = indexBy(income.districts, row => row.district);
  const trunkIds = new Set(transport.routes.filter(route => THROUGH_ROADS.has(route.mode)).map(route => route.id));
  const nationalMean = summarizeIncomeRows(income.all)?.meanHousehold;
  if (!nonnegative(nationalMean) || nationalMean === 0 || income.target?.incomeBasis !== 'modeled-disposable-household-per-game-month')
    throw new Error('National household income baseline unavailable');
  const byDistrict = new Map();
  for (const site of settlementIndex.values()) {
    if (territories.get(site.districtId)?.tier !== 'district') throw new Error('Settlement has no district');
    if (!byDistrict.has(site.districtId)) byDistrict.set(site.districtId, []);
    byDistrict.get(site.districtId).push(site);
  }
  const context = {links, trunkIds, incomeByDistrict, nationalMean};
  const districts = [...territories.values()].filter(row => row.tier === 'district')
    .map(row => designDistrict(row, byDistrict.get(row.id) ?? [], context));
  const cities = [...territories.values()].filter(row => row.tier === 'city').map(city => {
    const totals = summarize(districts.filter(row => row.city === city.id));
    if (totals.population !== city.population) throw new Error(`City totals do not reconcile at ${city.id}`);
    return {city: city.id, ...totals};
  });
  const national = summarize(districts);
  if (national.population !== income.population || national.households !== income.households ||
      cities.reduce((sum, city) => sum + city.population, 0) !== national.population || incomeByDistrict.size !== districts.length)
    throw new Error('Commercial planning cannot reconcile national coverage');
  return {
    status: 'planning-candidate', geographyVersion: transport.version, incomeSource: 'C38 modeled disposable household income',
    roadBasis: 'candidate feeder road kilometres to district hub', roadCoverageKm: LOCAL_COVERAGE_KM,
    operatingOutlets: null, newOutletsRequired: null, national, cities, districts
  };
}

export function readCommercialPlanningSources() {
  const geography = file => JSON.parse(readFileSync(new URL(`../../design/world/${file}.json`, import.meta.url), 'utf8'));
  const incomeFile = new URL('../society/world63-c38-income-projection.json.gz.b64', import.meta.url);
  const income = JSON.parse(gunzipSync(Buffer.from(readFileSync(incomeFile, 'utf8'), 'base64')));
  return {regions: geography('regions'), settlements: geography('settlements'), feederLinks: geography('rural-links'),
    transport: geography('transport-network'), income};
}

if (import.meta.main) {
  const plan = planCommercialNetwork(readCommercialPlanningSources());
  const [kind, id, ...extra] = process.argv.slice(2);
  if ((kind && !['--city', '--district'].includes(kind)) || (kind && !id) || extra.length)
    throw new Error('Usage: node development/commerce/commercial-network.mjs [--city CITY | --district DISTRICT]');
  const {cities, districts, ...summary} = plan;
  const selected = kind === '--city' ? cities.find(city => city.city === id) :
    kind === '--district' ? districts.find(district => district.district === id) :
      {...summary, cities: cities.length, districts: districts.length};
  if (!selected) throw new Error('Unknown planning area');
  console.log(JSON.stringify(kind ? {status: plan.status, ...selected} : selected, null, 2));
}
