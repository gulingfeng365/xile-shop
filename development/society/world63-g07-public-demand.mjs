export const publicDemandVersion = 'world63-public-service-provision-v1';
export const ageBands = [
  'age0to5', 'age6to11', 'age12to14', 'age15to17', 'age18to22', 'age23to64', 'age65plus', 'unknown'
];
const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const integer = value => Number.isSafeInteger(value) && value >= 0;
const sum = values => values.reduce((total, value) => total + value, 0);
const divideUp = (value, size) => value === null ? null : Math.ceil(value / size);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rounded = value => Math.round(value * 10_000) / 10_000;

function ageEvidence(evidence) {
  if (!evidence) return null;
  const row = evidence.age;
  if (!row || !ageBands.every(band => integer(row[band])) ||
      !integer(evidence.admitted) || sum(ageBands.map(band => row[band])) !== evidence.admitted ||
      !evidence.admitted) return null;
  return {
    admitted: evidence.admitted, known: evidence.admitted - row.unknown, unknown: row.unknown,
    share: Object.fromEntries(ageBands.map(band => [band, row[band] / evidence.admitted])),
    worldVersion: evidence.worldVersion ?? null, source: evidence.source ?? null
  };
}

function incomeEvidence(groups) {
  if (!Array.isArray(groups) || groups.length !== 6 || !groups.every(integer)) return null;
  const people = sum(groups);
  if (!people) return null;
  const weights = [1.35, 1.16, 1, 0.95, 0.88, 0.82];
  return {
    modelPopulation: people,
    lowerIncomeShare: (groups[0] + groups[1]) / people,
    effectiveAccessFactor: sum(groups.map((n, i) => n * weights[i])) / people,
    groups: [...groups], formalIncome: null
  };
}

function transportEvidence(transport, population) {
  if (!transport || !integer(transport.residentsModeled) || transport.residentsModeled > population ||
      !integer(transport.residentsOverEightKm) || transport.residentsOverEightKm > transport.residentsModeled ||
      !number(transport.meanRoadKm) || !transport.residentsModeled) return null;
  return {
    modeledResidents: transport.residentsModeled, remoteResidents: transport.residentsOverEightKm,
    meanRoadKm: rounded(transport.meanRoadKm),
    remoteShare: transport.residentsOverEightKm / transport.residentsModeled, verifiedTransitAccess: null
  };
}

function requirement(unit, capacity, perBuilding, resources, jobs) {
  return {
    unit,
    capacity,
    buildings: divideUp(capacity, perBuilding),
    resources,
    jobs,
    effectiveCurrentCapacity: null
  };
}

function outpatient(visits, beds, perBuilding) {
  return requirement('visits-per-game-day', visits, perBuilding, {
    consultationRooms: divideUp(visits, 36), examKits: divideUp(visits, 36), beds
  }, {
    doctor: divideUp(visits, 24), nurse: beds === null ?
      divideUp(visits, 36) : divideUp(visits, 36) + divideUp(beds, 10),
    administrator: divideUp(visits, 56)
  });
}

function education(seats, studentsPerClass, seatsPerBuilding) {
  const classrooms = divideUp(seats, studentsPerClass);
  return requirement('school-seats', seats, seatsPerBuilding, {
    classrooms, seats
  }, {
    teacher: classrooms, administrator: divideUp(seats, 250)
  });
}

/** A regional planning projection. Inputs are already aggregated by their owners. */
export function projectPublicServiceDemand(district) {
  const {id, cityId, population, urban, rural, areaKm2} = district ?? {};
  if (typeof id !== 'string' || !id || typeof cityId !== 'string' ||
      !integer(population) || !integer(urban) || !integer(rural) || urban + rural !== population ||
      !number(areaKm2) || areaKm2 === 0) throw new TypeError('地区面积或城乡人口未守恒');
  const age = ageEvidence(district.ageEvidence);
  const income = incomeEvidence(district.incomeGroups);
  const transport = transportEvidence(district.transport, population);
  const ruralShare = population > 0 ? rural / population : 0;
  const density = population / areaKm2;
  const remoteShare = transport?.remoteShare ?? 0;
  const denseLoad = clamp(density / 10_000, 0, 0.2);
  const accessFactor = income?.effectiveAccessFactor ?? 1;
  const ruralAccess = 1 + ruralShare * 0.2 + remoteShare * 0.35;
  const ageDemand = age && age.known > 0 ? age.share : null;
  const people = (band, rate = 1) => ageDemand ? Math.ceil(population * ageDemand[band] * rate) : null;
  const elders = people('age65plus');
  const underSix = people('age0to5');
  const seniorStudents = people('age15to17', 0.72);
  const vocationalStudents = ageDemand ?
    Math.ceil(population * (ageDemand.age15to17 * 0.28 + ageDemand.age18to22 * 0.16)) : null;
  const appointments = Math.ceil((population * 2.3 + (elders ?? 0) * 3.3 + (underSix ?? 0) * 1.4) *
    accessFactor * (1 + denseLoad / 2) / 365);
  const hospitalVisits = Math.round(appointments * (0.52 - ruralShare * 0.18));
  const communityVisits = Math.round(appointments * (0.28 - ruralShare * 0.06));
  const clinicVisits = appointments - hospitalVisits - communityVisits;
  const beds = elders === null ? null : Math.ceil(population / 550 + elders / 95);
  const hospitalBeds = beds === null ? null : Math.ceil(beds * 0.78);
  const nursingPlaces = people('age65plus', 0.03 * accessFactor);
  const homeCare = people('age65plus', 0.14 * accessFactor * ruralAccess);
  const welfareVisits = income ? Math.ceil(population * income.lowerIncomeShare * 0.005 * ruralAccess) : null;
  const emergencyCrews = Math.ceil(population * ruralAccess / 42_000);
  const fireCrews = Math.max(divideUp(population, 48_000),
    population ? Math.ceil(areaKm2 * (ruralShare + remoteShare) / 500) : 0);
  const safetyCounters = Math.ceil(population * ruralAccess / 35_000);
  const policeCounters = Math.ceil(population / 49_000);

  const needs = {
    hospital: outpatient(hospitalVisits, hospitalBeds, 500),
    'community-hospital': outpatient(communityVisits, beds === null ? null : beds - hospitalBeds, 190),
    clinic: outpatient(clinicVisits, null, Math.max(30, Math.floor(68 / ruralAccess))),
    'emergency-station': requirement('response-crews', emergencyCrews, 2, {
      vehicleBays: emergencyCrews, equipmentSets: emergencyCrews
    }, {paramedic: emergencyCrews * 2, nurse: emergencyCrews, administrator: divideUp(emergencyCrews, 2)}),
    kindergarten: education(people('age0to5', 0.5 * 0.85), 20, 120),
    'primary-school': education(people('age6to11'), 28, Math.floor(560 / ruralAccess)),
    'lower-secondary-school': education(people('age12to14', 0.99), 30, Math.floor(600 / ruralAccess)),
    'upper-secondary-school': education(seniorStudents, 32, 750),
    'vocational-school': education(vocationalStudents, 24, 500),
    university: education(people('age18to22', 0.40), 36, 2800),
    'eldercare-home': requirement('residential-care-beds', nursingPlaces, 80, {
      beds: nursingPlaces
    }, {caregiver: divideUp(nursingPlaces, 6), nurse: divideUp(nursingPlaces, 20),
      administrator: divideUp(nursingPlaces, 45)}),
    'eldercare-center': requirement('day-care-places', homeCare, Math.floor(96 / ruralAccess), {
      seats: homeCare
    }, {caregiver: divideUp(homeCare, 12), nurse: divideUp(homeCare, 40),
      administrator: divideUp(homeCare, 48)}),
    'social-welfare': requirement('visits-per-game-day', welfareVisits, 120, {
      receptionDesks: divideUp(welfareVisits, 32)
    }, {socialWorker: divideUp(welfareVisits, 18), administrator: divideUp(welfareVisits, 32)}),
    'fire-station': requirement('response-crews', fireCrews, 2, {
      vehicleBays: fireCrews, equipmentSets: fireCrews
    }, {firefighter: fireCrews * 5, administrator: divideUp(fireCrews, 2)}),
    'public-safety-center': requirement('public-counters', safetyCounters, 3, {
      receptionDesks: safetyCounters
    }, {administrator: safetyCounters}),
    'police-station': requirement('public-counters', policeCounters, 4, {
      receptionDesks: policeCounters
    }, {administrator: policeCounters})
  };
  return {
    version: publicDemandVersion, scope: 'planning', id, cityId, population, urban, rural,
    populationDensity: rounded(density), areaKm2, ruralShare: rounded(ruralShare),
    evidence: {age, income, transport, population: district.populationSource ?? null},
    assumptions: {
      aging: ageDemand ? 'archived-cohort-share-applied-to-planning-population' : 'age-demand-unavailable',
      income: income ? 'c38-modeled-income' : 'neutral-income-scenario',
      transport: transport ? 'design-feeder-road-length' : 'district-rural-share-only'
    },
    needs
  };
}

/** Allocate district demand across the existing settlement types. */
export function allocatePublicServiceAreaDemand(plan, input, ageEvidence) {
  const sides = ['urban', 'rural'];
  const profiles = Object.fromEntries(sides.map(area => {
    const source = input[area];
    const population = plan[area];
    if (source?.population !== population || !number(source.builtKm2) ||
        (population > 0 && source.builtKm2 === 0)) {
      throw new TypeError('城乡服务范围人口或建成区口径不一致：' + area);
    }
    const projected = projectPublicServiceDemand({
      id: plan.id, cityId: plan.cityId, population, ageEvidence,
      urban: area === 'urban' ? population : 0, rural: area === 'rural' ? population : 0,
      areaKm2: source.builtKm2 || 1, incomeGroups: source.incomeGroups, transport: source.transport
    });
    return [area, {
      population, builtKm2: rounded(source.builtKm2), densityOnBuiltLand: projected.populationDensity,
      income: projected.evidence.income, transport: projected.evidence.transport,
      demand: Object.fromEntries(Object.entries(projected.needs).map(([kind, service]) => [kind, service.capacity])),
      verifiedCoverage: null
    }];
  }));
  for (const [kind, service] of Object.entries(plan.needs)) {
    const districtCapacity = service.capacity;
    if (districtCapacity === null) {
      profiles.urban.demand[kind] = null;
      profiles.rural.demand[kind] = null;
      continue;
    }
    const urbanProjection = profiles.urban.demand[kind] ?? 0;
    const ruralProjection = profiles.rural.demand[kind] ?? 0;
    const forecast = urbanProjection + ruralProjection;
    const share = forecast ? urbanProjection / forecast : plan.population ? plan.urban / plan.population : 0;
    const urban = Math.round(share * districtCapacity);
    profiles.urban.demand[kind] = urban;
    profiles.rural.demand[kind] = districtCapacity - urban;
  }
  return profiles;
}
