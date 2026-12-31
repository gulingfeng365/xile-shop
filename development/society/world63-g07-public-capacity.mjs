export const publicCapacityAuthority = Symbol('public service owner capacity and transport evidence');
const natural = value => Number.isSafeInteger(value) && value >= 0;
const verifiedCount = value => natural(value) ? value : null;
const minute = 60_000;
const readCapacityVersion = 'world63-public-service-capacity-v1';
const classSize = {
  kindergarten: 20, 'primary-school': 28, 'lower-secondary-school': 30,
  'upper-secondary-school': 32, 'vocational-school': 24, university: 36
};
const canonicalKind = {
  'community-clinic': 'clinic', 'public-university': 'university'
};

function limit(...values) {
  if (values.includes(0)) return 0;
  return values.every(natural) ? Math.min(...values) : null;
}

function multiply(value, ratio) {
  return natural(value) ? verifiedCount(value * ratio) : null;
}

function divide(value, ratio) {
  return natural(value) ? Math.floor(value / ratio) : null;
}

function result(capacity, concurrent = null, beds = null) {
  return {capacity, concurrent, beds};
}

function visitCapacity(snapshot, staff, resources, type) {
  const slot = type === 'social-welfare' ? limit(staff.socialWorker, staff.administrator, resources.receptionDesks) :
    limit(staff.doctor, staff.nurse, resources.consultationRooms, resources.examKits);
  const rate = type === 'community-hospital' || type === 'social-welfare' ? 20 : 15;
  // An instantaneous shift report can establish concurrent service only.
  // Daily capacity requires complete, verified service minutes for the day.
  const minutes = snapshot.serviceDayComplete === true && natural(snapshot.verifiedServiceMinutes) &&
    snapshot.verifiedServiceMinutes <= 1440 ? snapshot.verifiedServiceMinutes : null;
  const daily = natural(minutes) && natural(slot) ? Math.floor(minutes / rate) * slot : null;
  return result(
    type === 'social-welfare' || daily === null ? daily : limit(daily, resources.treatmentStock),
    limit(slot, type === 'social-welfare' ? slot : resources.treatmentStock),
    type === 'hospital' || type === 'community-hospital' ?
      limit(resources.beds, resources.equippedBeds, multiply(staff.nurse, 10)) : null
  );
}

export function effectivePublicFacilityCapacity(facility, evidence, at, authority) {
  const empty = result(null);
  if (authority !== publicCapacityAuthority || !natural(at) || !facility ||
      evidence?.scope !== readCapacityVersion || evidence.verified !== true ||
      evidence.id !== facility.id || evidence.kind !== facility.kind ||
      evidence.observedAt !== at || typeof evidence.open !== 'boolean') return empty;
  const type = canonicalKind[facility.kind] ?? facility.kind;
  // Normalise absent or malformed fields before comparing equipment and staffing.
  const staff = evidence.staffing ?? {};
  const resources = evidence.resources ?? {};
  const s = key => verifiedCount(staff[key]);
  const r = key => verifiedCount(resources[key]);
  if (Object.hasOwn(classSize, type)) {
    const size = classSize[type];
    const seats = limit(r('seats'), multiply(r('classrooms'), size), multiply(s('teacher'), size));
    // Enrollment capacity continues to exist outside teaching hours. A
    // verified staffing reading is still required for the seat bound.
    return result(seats, evidence.open ? seats : 0);
  }
  if (['hospital', 'community-hospital', 'clinic', 'social-welfare'].includes(type)) {
    const measured = visitCapacity(evidence, {
      doctor: s('doctor'), nurse: s('nurse'), socialWorker: s('socialWorker'), administrator: s('administrator')
    }, {
      consultationRooms: r('consultationRooms'), examKits: r('examKits'), treatmentStock: r('treatmentStock'),
      beds: r('beds'), equippedBeds: r('equippedBeds'), receptionDesks: r('receptionDesks')
    }, type);
    return evidence.open ? measured : {...measured, concurrent: 0};
  }
  if (type === 'eldercare-home') {
    const beds = limit(r('beds'), r('equippedBeds'), multiply(s('caregiver'), 6), multiply(s('nurse'), 20));
    return result(beds, evidence.open ? beds : 0, beds);
  }
  if (type === 'eldercare-center') {
    const seats = limit(r('seats'), multiply(s('caregiver'), 12), multiply(s('nurse'), 40));
    return result(evidence.open ? seats : 0);
  }
  if (type === 'fire-station' || type === 'emergency-station') {
    const crew = type === 'fire-station' ? divide(s('firefighter'), 5) :
      limit(divide(s('paramedic'), 2), s('nurse'));
    return result(evidence.open ? limit(crew, r('vehicleBays'), r('equipmentSets')) : 0);
  }
  if (type === 'public-safety-center' || type === 'police-station') {
    return result(evidence.open ? limit(s('administrator'), r('receptionDesks')) : 0);
  }
  return empty;
}

/** Compare a planning district with contemporaneous facility and travel evidence. */
export function publicServiceDistrictReport(plan, catalog, observation = {}, authority) {
  const {at, capacityEvidence = [], completeDistrictKinds = [], travel = null} = observation;
  const trusted = authority === publicCapacityAuthority && natural(at);
  const proofById = new Map();
  const duplicateProof = new Set();
  if (trusted) for (const evidence of capacityEvidence) {
    if (proofById.has(evidence.id)) duplicateProof.add(evidence.id);
    proofById.set(evidence.id, evidence);
  }
  const facilities = new Map();
  for (const row of catalog) {
    if (row.planningDistrict !== plan.id || row.cityId !== plan.cityId) continue;
    if (facilities.has(row.id)) throw new Error('公共设施门牌重复：' + row.id);
    facilities.set(row.id, row);
  }
  const fullyCounted = new Set(trusted ? completeDistrictKinds : []);
  const services = {};
  const {needs: districtNeeds, ...district} = plan;
  const verifiedTravel = trusted && travel?.scope === 'world63-transport-owner-service-coverage-v1' &&
    travel.verified === true && travel.observedAt === at && travel.districtId === plan.id &&
    travel.population === plan.population;
  function coverage(reachable) {
    if (!verifiedTravel || !natural(reachable) || reachable > plan.population) return null;
    return {reachable, population: plan.population,
      share: plan.population ? Math.round(reachable / plan.population * 10_000) / 10_000 : null};
  }
  for (const [kind, needs] of Object.entries(districtNeeds)) {
    const local = [...facilities.values()].filter(row => (canonicalKind[row.kind] ?? row.kind) === kind);
    const measured = local.map(row => effectivePublicFacilityCapacity(
      row, duplicateProof.has(row.id) ? null : proofById.get(row.id), at, authority
    ));
    const capacity = measured.map(row => row.capacity).filter(natural);
    const beds = measured.map(row => row.beds).filter(natural);
    const total = values => values.reduce((a, b) => a + b, 0);
    const complete = fullyCounted.has(kind) && capacity.length === local.length;
    const observed = complete ? total(capacity) : null;
    const bedDemand = needs.resources.beds;
    const observedBeds = natural(bedDemand) && fullyCounted.has(kind) && beds.length === local.length ?
      total(beds) : null;
    const activity = local.flatMap(row => {
      const proof = duplicateProof.has(row.id) ? null : proofById.get(row.id);
      return proof?.scope === readCapacityVersion && proof.verified === true && proof.kind === row.kind &&
        proof.observedAt === at ? [proof] : [];
    });
    const visits = activity.filter(proof => proof.waitPeriod === 'last-game-day' && natural(proof.waitCount) &&
      natural(proof.waitTotalMinutes) && (proof.waitCount > 0 || proof.waitTotalMinutes === 0));
    const outstanding = activity.map(proof => proof.unservedRequests).filter(natural);
    const waitCount = total(visits.map(row => row.waitCount));
    services[kind] = {
      ...needs,
      mappedBuildings: local.length,
      planningSitingGap: natural(needs.buildings) ? Math.max(0, needs.buildings - local.length) : null,
      effectiveCurrentCapacity: observed,
      measuredFacilities: capacity.length,
      partialMeasuredCapacity: capacity.length ? total(capacity) : null,
      capacityShortfallAgainstPlan: natural(observed) && natural(needs.capacity) ?
        Math.max(0, needs.capacity - observed) : null,
      beds: {planned: bedDemand ?? null, confirmed: observedBeds,
        shortfallAgainstPlan: natural(observedBeds) ? Math.max(0, bedDemand - observedBeds) : null},
      wait: {observations: visits.length ? waitCount : null,
        meanGameMinutes: waitCount ? Math.round(total(visits.map(row => row.waitTotalMinutes)) / waitCount) : null},
      observedUnservedRequests: outstanding.length ? total(outstanding) : null,
      verifiedCoverage: coverage(travel?.byKind?.[kind])
    };
  }
  return {...district, services, verifiedCoverage: coverage(travel?.reachable)};
}
