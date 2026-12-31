// Read-only supply projection. No leases, occupants, vacancy or title are inferred.
// Inputs are city-wide totals. "familyHouseholds" counts multi-person households
// only. Rates are fractions. Urban household mix is estimated from city mix.
import {anchors, national, across, deep, pixelsPerKm} from '../../../site/city2d-grid.js';
import {seats} from '../../../site/city2d-nation-data.js';
import {areaAt, wards} from '../../../site/city2d-atlas.js';
import {readUrbanApartmentTileShard, urbanApartmentCatalogueAuthority} from '../../../site/city2d-urban-apartment-catalogue.js';

function demand({city, population, familyHouseholds, singleHouseholds, urbanRate, rentalShare,
                 urbanSingleHouseholds, urbanFamilyHouseholds}) {
  if (![city, population, familyHouseholds, singleHouseholds].every(n => Number.isSafeInteger(n) && n >= 0)
      || !seats[city] || ![urbanRate, rentalShare].every(n => Number.isFinite(n) && n >= 0 && n <= 1)
      || familyHouseholds * 2 + singleHouseholds > population) {
    throw new RangeError('Invalid city housing profile');
  }
  const total = familyHouseholds + singleHouseholds;
  const singles = urbanSingleHouseholds ?? Math.round(singleHouseholds * urbanRate);
  const families = urbanFamilyHouseholds ?? Math.round(total * urbanRate) - singles;
  if (![singles, families].every(n => Number.isSafeInteger(n) && n >= 0)
      || singles > singleHouseholds || families > familyHouseholds)
    throw new RangeError('Invalid urban household projection');
  const target = singles + families;
  return {city, cityId: seats[city].id, target, singleTarget: singles,
    familyTarget: target - singles, ruralTarget: total - target,
    populationTarget: Math.round(population * urbanRate), rentalShare};
}

// Visit named wards first. The envelope bound covers the largest stretch and
// perturbation of urbanFootprint. The catalogue still decides tile membership.
function* locations(city) {
  const districts = wards.filter(w => w.city === city);
  for (let y = -6; y < 6; y++) {
    for (let x = -6; x < 6; x++) {
      for (const w of districts) yield {i:w.i + x, j:w.j + ((y+6+w.n) % 12) - 6};
    }
  }
  const [a,b] = anchors[city];
  const extent = Math.ceil(2 * Math.sqrt(seats[city].area / Math.PI) * pixelsPerKm / 720) + 2;
  for (let j = Math.max(0,b-extent); j <= Math.min(deep-1,b+extent); j++) {
    for (let i = Math.max(0,a-extent); i <= Math.min(across-1,a+extent); i++) {
      if (!areaAt(i,j)) yield {i,j};
    }
  }
}

function addFloor(state, floor) {
  const {profile:p, rows} = state;
  if (floor.city !== p.city || state.floors.has(floor.floorKey)) return;
  const single = floor.alternatives.find(a => a.kind === 'independent-studios');
  const family = floor.alternatives.filter(a => a.kind === 'whole-floor-family')
    .sort((a,b) => b.bedPlaces - a.bedPlaces)[0];
  const wantSingle = single && state.singles < p.singleTarget;
  const wantFamily = family && state.families < p.familyTarget;
  if (!wantSingle && !wantFamily) return;
  // Keep partial shards representative without counting alternative floor
  // layouts twice. A whole split is retained even if the last studio is spare.
  const split = wantSingle && (!wantFamily || state.singles * p.familyTarget <= state.families * p.singleTarget);
  const layout = split ? single : family;
  state.floors.add(floor.floorKey);
  state.doors.add(floor.door);
  state.beds += layout.bedPlaces;
  if (split) state.singles += layout.unitCount;
  else state.families++;
  for (const unit of layout.units) {
    const rental = Math.round((rows.length+1) * p.rentalShare) > state.rental;
    if (rental) state.rental++;
    rows.push(Object.freeze({...unit, city:p.city, i:floor.i, j:floor.j,
      sourceProofSha:floor.sourceProofSha, tenure:rental ? 'rental' : 'owned',
      tenureIsPlan:true, familyBeds:layout.householdBedCapacity,
      reservedRoomKeys:layout.reservedRoomKeys && Object.freeze([...layout.reservedRoomKeys])}));
  }
}

export function createStock(profiles) {
  if (!national) throw new Error('National housing needs the 63-city map');
  const states = new Map();
  for (const input of profiles) {
    const profile = demand(input);
    const {city} = profile;
    if (states.has(city)) throw new Error('Duplicate city housing profile');
    const cursor = locations(city);
    states.set(city, {profile, cursor, next:cursor.next(), rows:[], doors:new Set(), floors:new Set(),
      beds:0, singles:0, families:0, rental:0, scanned:0, busy:false});
  }
  function get(city) {
    if (!states.has(city)) throw new RangeError('Missing city housing profile');
    return states.get(city);
  }
  function summary(city) {
    const s = get(city), p = s.profile;
    return {...p, units:s.rows.length, buildings:s.doors.size, floors:s.floors.size, beds:s.beds,
      rental:s.rental, owned:s.rows.length-s.rental, singles:s.singles, families:s.families,
      shortage:Math.max(0,p.singleTarget-s.singles) + p.familyTarget-s.families,
      bedShortage:Math.max(0,p.populationTarget-s.beds), scanned:s.scanned,
      exhausted:s.next.done, geometryOnly:true, mayAllocate:false};
  }
  async function expand(map, {city, tiles=4}) {
    const s = get(city);
    if (typeof map?.at !== 'function' || !Number.isInteger(tiles) || tiles < 1 || tiles > 256)
      throw new RangeError('Expected map and 1–256 tiles');
    if (s.busy) throw new Error('City expansion already in progress');
    s.busy = true;
    try {
      for (let n=0; n<tiles && !s.next.done && summary(city).shortage; n++) {
        let afterFloorKey = null;
        do {
          const page = await readUrbanApartmentTileShard(map, s.next.value,
            urbanApartmentCatalogueAuthority, {afterFloorKey});
          if (!page) throw new Error('Cannot read housing shard');
          for (const floor of page.groups) addFloor(s, floor);
          afterFloorKey = page.complete ? null : page.nextAfterFloorKey;
        } while (afterFloorKey);
        s.next = s.cursor.next();
        s.scanned++;
      }
      return summary(city);
    } finally { s.busy = false; }
  }
  return Object.freeze({expand, summary, units:(city, start=0, limit=Infinity) =>
    get(city).rows.slice(start, start + limit)});
}
if (typeof window !== 'undefined') window.XileStock = Object.freeze({createStock});
