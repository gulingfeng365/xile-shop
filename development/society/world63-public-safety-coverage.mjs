// Server-only city projection. A user cannot supply observations, budget,
// hireable candidates, attendance or the meaning of a district identifier.
import {shiftMs} from '../../site/city2d-jobs.js';
import {readAuthorizedOccupationCity} from './world63-occupation-city-feed.mjs';
import {readDistrictOccupationFlow} from './world63-occupation-district-flow.mjs';
import {readOfficialOccupationEmployerShadow} from './world63-occupation-economy-shadow.mjs';
import {proposeOccupationStaffing, staffingInputScope} from './world63-occupation-economy-planning.mjs';
import {readRegisteredEmployerRoster} from './world63-occupation-identity.mjs';
import {policeCapacityPlan} from './world63-police-roster-plan.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';

const kinds = ['police','fire'];
const whole = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
const key = k => typeof k === 'string' && k.trim() === k && k.length > 0 && k.length <= 128;
const sum = (rows, name) => rows.reduce((n,r) => n + r[name], 0);
const fail = reason => ({ok: false, reason, readOnly: true, dispatchEligible: false});
const requireEvidence = ok => { if (!ok) throw TypeError('inconsistent unit observation'); };
const policeExtras = ['extra:traffic-officer','extra:dispatch-operator','extra:community-officer'];
export function safetyRoleKind(k) {
  if (!safetyRole(k)) return null;
  if (/^base:[0-4]$/.test(k) || policeExtras.includes(k)) return 'police';
  if (['extra:firefighter','extra:rescue-worker','extra:fire-inspector'].includes(k)) return 'fire';
  if (['extra:security-guard','extra:guard-supervisor'].includes(k)) return 'security';
  return null;
}

// The unit owner apportions one physical institution's headcount across its
// catchments. An observation includes its entire allocation. The five legacy
// police positions are protected even if their NPC records are incomplete.
// roles[] covers expansion seats ONLY. A qualification pool is the career
// owner's disjoint, currently uncommitted subset of the district seeking pool.
function indexApprovals(frame, observations) {
  const {flows, scope, stations, office, retainedDistrict, retained} = frame;
  requireEvidence(Array.isArray(observations) && observations.length <= 2 * flows.length);
  const refs = new Set(), qualifiedPools = new Set(), districts = new Map(), employers = new Map();
  const promised = new Map();
  for (const record of observations) {
    const {kind, districtId, employer: e, service, finance, roles} = record ?? {};
    const district = flows.find(f => f.districtId === districtId);
    const own = kind === 'police', fixed = own && districtId === retainedDistrict ? retained : 0;
    const id = districtId + '/' + kind;
    requireEvidence(district && kinds.includes(kind) && !districts.has(id) &&
      record.epochId === scope.epochId && record.epochAt === scope.epochAt &&
      record.worldVersion === scope.worldVersion && record.city === scope.city &&
      record.approved === true && !record.synthetic && stations[kind] &&
      e?.kind === 'public' && e.sector === 1 && e.existing === true &&
      e.plotId === stations[kind].plotId && e.city === scope.city && e.districtId === districtId &&
      key(e.id) && whole(e.revision,1) && e.window === scope.window &&
      whole(e.stationCapacity,1) && whole(e.capacity,fixed,e.stationCapacity) &&
      whole(e.staff,0,e.capacity) && whole(e.wagePerShift,1) &&
      typeof e.open === 'boolean' && typeof e.hiring === 'boolean');
    if (own) {
      requireEvidence(office?.ok && office.appointmentIntegrity === 'consistent' &&
        e.id === office.employerId && e.revision === office.source.firmRevision &&
        e.stationCapacity <= (office.registeredPositionCeiling ?? retained) &&
        e.stationCapacity >= retained && (!e.open || office.open));
    } else {
      requireEvidence(e.id !== office?.employerId && e.branch === 2);
    }
    const unit = employers.get(kind) ?? {id:e.id,revision:e.revision,ceiling:e.stationCapacity,
      open:e.open,allocated:own ? retained : 0};
    requireEvidence(unit.id === e.id && unit.revision === e.revision &&
      unit.ceiling === e.stationCapacity && unit.open === e.open);
    unit.allocated += e.capacity - fixed;
    requireEvidence(unit.allocated <= unit.ceiling);
    employers.set(kind,unit);
    requireEvidence(service?.scope === staffingInputScope && service.verified === true &&
      service.employerId === e.id && service.districtId === districtId &&
      service.window === scope.window && service.catchmentPopulation === district.population &&
      whole(service.minimumStaff,0,e.capacity) && whole(service.served) && whole(service.waiting) &&
      whole(service.served + service.waiting) && whole(service.casesPerPost,1) &&
      whole(service.residentsPerPost,1) &&
      finance?.employerId === e.id && finance.districtId === districtId &&
      key(finance.sourceRef) && !refs.has(finance.sourceRef));
    refs.add(finance.sourceRef);
    requireEvidence(Array.isArray(roles) && roles.length <= 8 && new Set(roles.map(v => v.key)).size === roles.length);
    for (const r of roles) {
      // A city has one police chief. Existing office and shadow data cannot
      // be used to mint another director, a licence, or a paid position.
      requireEvidence(r.key !== 'base:4' && safetyRoleKind(r.key) === kind && r.approved === true &&
        r.wagePerShift === e.wagePerShift && whole(r.capacity,1,e.capacity - fixed) &&
        whole(r.filled,0,r.capacity));
      if (r.qualified == null) continue;
      requireEvidence(r.qualificationVerified === true && key(r.poolRef) &&
        !qualifiedPools.has(r.poolRef) && whole(r.qualified,0,district.savedSimulation.seeking));
      qualifiedPools.add(r.poolRef);
      const total = (promised.get(districtId) ?? 0) + r.qualified;
      requireEvidence(total <= district.savedSimulation.seeking);
      promised.set(districtId, total);
    }
    requireEvidence(sum(roles,'capacity') + fixed === e.capacity &&
      sum(roles,'filled') + fixed === e.staff);
    districts.set(id, record);
  }
  return districts;
}

function estimate(kind, flow, fixed, envelope, vacancies, observation) {
  const police = kind === 'police';
  const reference = Math.max(police ? 10 : 0, Math.ceil(flow.population / (police ? 500 : 2500)));
  const s = observation?.service;
  const demand = s ? Math.max(fixed,s.minimumStaff,Math.ceil(s.catchmentPopulation / s.residentsPerPost),
    Math.ceil((s.served + s.waiting) / s.casesPerPost)) : reference;
  const target = Math.min(envelope,demand);
  const r = {reference, demand, modelTarget:target, reservedFixed:fixed, approvedCapacity:null,
    fundedPlan:null, filledExpansion:null, qualifiedOpenings:0, roles:[], reason:'no-unit-approval',
    actualAttendance:null, dispatchEligible:false};
  if (!observation) return r;
  const {employer:e,roles} = observation, proposal = proposeOccupationStaffing(observation);
  r.approvedCapacity = e.capacity;
  r.filledExpansion = e.staff - fixed;
  r.reason = proposal.reason;
  if (proposal.proposedStaff != null) r.fundedPlan = Math.min(target,proposal.proposedStaff);
  // Count prospective seats once, after currently filled and protected
  // seats, never turn a proposed reduction into a termination.
  let free = Math.max(0,Math.min(vacancies,proposal.hire, (r.fundedPlan ?? 0) - e.staff));
  r.roles = roles.map(role => {
    const eligible = Math.min(free,role.capacity - role.filled,role.qualified ?? 0);
    free -= eligible;
    r.qualifiedOpenings += eligible;
    return {role:safetyRole(role.key).title, seats:role.capacity, filled:role.filled,
      qualificationKnown:role.qualified != null, qualifiedOpenings:eligible};
  });
  return r;
}

function summarize(frame, observations) {
  const {office, roster, flows, scope, stations, retained, retainedDistrict, group} = frame;
  const allocated = indexApprovals(frame, observations);
  const districts = flows.map(flow => {
    const fixed = flow.districtId === retainedDistrict ? retained : 0, row = flow.sectors[1];
    const ceiling = Math.min(row.modelJobs,row.modelEmployed);
    const at = kind => allocated.get(flow.districtId + '/' + kind);
    const p = at('police'), f = at('fire');
    const vacancies = row.modelJobs - row.modelEmployed;
    // A filled or reserved seat survives a fall in target demand. Both
    // institutions draw on the SAME remaining district employment capacity.
    const floor = Math.max(fixed, p?.employer.staff ?? 0);
    const police = estimate('police',flow,fixed,Math.max(0,ceiling - (f?.employer.staff ?? 0)),vacancies,p);
    const fire = estimate('fire',flow,0,Math.max(0,ceiling - Math.max(floor,police.modelTarget)),
      vacancies - police.qualifiedOpenings,f);
    return {districtId:flow.districtId,name:group.districts.find(d => d.id === flow.districtId).name,
      population:flow.population,sectorJobs:row.modelJobs,sectorWorkers:row.modelEmployed,
      employmentDelta:row.employmentDelta,police,fire};
  });
  return {ok:true,readOnly:true,proposalOnly:true,dispatchEligible:false,addedPopulation:0,
    wagesPaid:0,newRosterRecords:0,actualAttendance:null,city:scope.city,version:scope.worldVersion,
    processedMs:scope.processedMs,population:sum(districts,'population'),
    stations:{police:stations.police?.name ?? null,fire:stations.fire?.name ?? null},
    headquarters:{retained,storedRecords:roster?.ok ? roster.verifiedStored : null,
      completeCivilFields:roster?.ok ? roster.records.filter(r => !r.blocked.length).length : null,
      verifiedEmployment:null,playerAppointments:office?.legacyPlayerAppointments ?? null,
      registeredPositionCeiling:office?.registeredPositionCeiling ?? null,
      open:office?.ok ? office.open : null,districtId:office?.districtId ?? null,
      // An unattributed HQ reservation uses a single accounting offset.
      // Its actual geographic district remains unknown.
      reserveBasis:office?.districtId ? 'verified-workplace-market' : 'city-accounting-only'},
    districts};
}

// Bind inspectUnit only inside the server with permission to read the unit's
// occupation shadow. Never pass a request object or a client-supplied callback.
// The shadow's cash and general government treasury do not finance proposals.
export function createSafetyCityReader({db,map,inspectUnit = false,readApprovedAllocations} = {}) {
  if (!db?.prepare || !map?.at || typeof inspectUnit !== 'boolean' ||
      readApprovedAllocations != null && (typeof readApprovedAllocations !== 'function' || !inspectUnit))
    throw TypeError('trusted occupation readers required');
  const groups = policeCapacityPlan().cities;
  return async function read({uid,city,version,processedMs} = {}) {
    if (!whole(city,0,62) || !key(uid) || !whole(version,1) || !whole(processedMs)) return fail('invalid-scope');
    try {
      const group = groups[city], q = {uid,city,version,processedMs};
      const header = await readAuthorizedOccupationCity(db,q);
      if (!header?.ok || header.city !== city || header.population !== group.population ||
          header.districtCount !== group.districts.length) return fail('snapshot-unavailable');
      const scope = Object.freeze({city,worldVersion:version,processedMs,epochId:header.epochId,
        epochAt:header.epochAt,window:Math.floor(processedMs/shiftMs)});
      const base = {city,expectedVersion:version,epochId:scope.epochId};
      const firmId = city * 12 + 1;
      const [roster, office, observations, ...flows] = await Promise.all([
        readRegisteredEmployerRoster(db,{...base,firmId}),
        inspectUnit ? readOfficialOccupationEmployerShadow(db,{firmId,expectedWorldVersion:version}) : null,
        readApprovedAllocations ? readApprovedAllocations(scope) : [],
        ...group.districts.map(d => readDistrictOccupationFlow(db,{...base,districtId:d.id}))
      ]);
      const expected = header.sectors[1];
      if (flows.some((f,i) => !f.ok || f.epochAt !== scope.epochAt || f.population !== group.districts[i].population) ||
          sum(flows.map(f=>f.sectors[1]),'modelJobs') !== expected.modelJobs ||
          sum(flows.map(f=>f.sectors[1]),'modelEmployed') !== expected.modelEmployed ||
          roster.ok && (roster.verifiedStored !== expected.roster.fixed.storedRecords ||
            roster.records.some(r => r.city !== city || r.sector !== 1 || r.epochAt !== scope.epochAt)) ||
          office?.ok && (office.city !== city || office.sector !== 1 || office.source.worldVersion !== version))
        return fail('inconsistent-city');
      const after = await readAuthorizedOccupationCity(db,q);
      if (!after?.ok || after.epochId !== header.epochId || after.epochAt !== header.epochAt)
        return fail('snapshot-changed');
      const retainedDistrict = office?.districtId ?? flows[0].districtId;
      const stations = Object.fromEntries(kinds.map(k => [k,safetyStation(map,city,k)]));
      return summarize({office,roster,flows,scope,stations,retained:group.reservedExistingFixed,
        retainedDistrict,group}, observations);
    } catch { return fail('unverified-coverage'); }
  };
}
