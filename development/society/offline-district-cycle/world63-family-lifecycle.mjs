// Private NPC projection. A registered marriage is not housing permission,
// a modeled household is not kinship, and an eligible retiree still has a job
// until the labor owner confirms release. No production writer or HTTP route.
import {ageFromC38Birth} from '../world63-c38-origin-identity-read.mjs';
import {equivalenceScale} from '../world63-c38-income-distribution.mjs';
import {ownerReplayBefore,ownerReplayAfter,ownerReplayRecord,validOwnerAnchor} from './world63-family-lifecycle-owner-contract.mjs';

export const familyLifecycleAuthority = Symbol('isolated household lifecycle owner');
export const familyOwnerReplayAuthority = Symbol('isolated verified committed lifecycle relay');
const scope = 'isolated-world63-family-lifecycle-v1';
const nat = (v,min=0) => Number.isSafeInteger(v) && v>=min;
const key = v => typeof v==='string' && v.length>0 && v.length<=160 &&
  !/[\u0000-\u001f]/.test(v) && v.trim()===v;
const lifeStates = ['active','injured','recovering','incapacitated'];
const tenures = ['public-occupancy','owner','renter'];
const ageOf = (m,ms) => m.sourceBirthMs===null ? null : ageFromC38Birth(m.sourceBirthMs,ms);
const person = (s,id) => s.people.find(m=>m.cid===id);
const members = (s,id) => s.people.filter(m=>m.household===id);
const household = (s,id) => s.homes.find(h=>h.household===id);
const failure = code => ({ok:false,code,formal:false});
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v==='object'
  ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])) : v;
const serial = v => JSON.stringify(canon(v));
const sameSet = (a,b) => Array.isArray(a) && a.length===b.length &&
  new Set(a).size===a.length && new Set(b).size===b.length && b.every(id=>a.includes(id));
function requireProof(ok,code) {
  if(!ok) throw Object.assign(new Error(code),{familyCode:code});
}
function samePeople(rows,people) {
  return Array.isArray(rows) && sameSet(rows.map(r=>r?.cid),people.map(m=>m.cid)) &&
    rows.every(r=>people.some(m=>r.cid===m.cid && r.generation===m.generation));
}
function isolated(s) {
  return s?.synthetic===true && s.formal===false && key(s.epochId) &&
    s.epochId.startsWith('synthetic.') && nat(s.epochAt) && nat(s.worldVersion,1) &&
    nat(s.processedWorldMs,s.epochAt);
}
function validate(s) {
  requireProof(isolated(s) && s.scope===scope && nat(s.revision) && nat(s.retirementAge,19) &&
    s.retirementAge<=120 && s.people.length>0 && s.people.length<=512,'invalid-scope');
  const ids=new Set(), ordinals=new Set(), jobs=new Set(), homes=new Set(), families=new Set();
  for(const m of s.people) {
    const age=ageOf(m,s.processedWorldMs);
    requireProof(key(m.cid) && !ids.has(m.cid) && nat(m.generation,1) &&
      nat(m.ordinal,1) && !ordinals.has(m.ordinal) && lifeStates.includes(m.lifeState) &&
      (m.sourceBirthMs===null || nat(age)) && typeof m.retired==='boolean','invalid-member');
    requireProof(m.spouseCid===null || (m.spouseCid!==m.cid && person(s,m.spouseCid)?.spouseCid===m.cid &&
      age>=18),'incomplete-marriage');
    if(m.occupation!==null) {
      const id=m.occupation?.assignmentId;
      requireProof(key(id) && !jobs.has(id) && !m.retired && (age===null || age>=18) &&
        (!m.attendance || m.attendance.assignmentId===id),'conflicting-assignment');
      jobs.add(id);
    } else requireProof(!m.attendance,'orphan-attendance');
    if(s.ownerReplay===true) requireProof(validOwnerAnchor(m),'unverified-owner-anchor');
    ids.add(m.cid);
    ordinals.add(m.ordinal);
  }
  for(const h of s.homes) {
    const roster=members(s,h.household);
    requireProof(key(h.homeId) && !homes.has(h.homeId) && key(h.household) &&
      !families.has(h.household) && roster.length>0 && roster.length<=128 && key(h.district) &&
      tenures.includes(h.tenure) && nat(h.beds,1) && h.covered.length<=h.beds &&
      new Set(h.covered).size===h.covered.length && h.covered.every(id=>roster.some(m=>m.cid===id)),
      'invalid-occupancy');
    homes.add(h.homeId);
    families.add(h.household);
  }
  requireProof(s.people.every(m=>families.has(m.household)),'household-missing');
}

// Join the existing #987 link to the current #778/#966 canonical overlays.
// Birth dates, retired status and civil status are separate owner evidence.
// Unknown dates stay unknown. No inference from adult bitmaps or headcounts.
function initial(seed) {
  requireProof(isolated(seed) && seed.rosterVerified===true && Array.isArray(seed.members) &&
    seed.members.length<=512 && Array.isArray(seed.housingLinks),'unverified-seed');
  const {epochId,epochAt,worldVersion,processedWorldMs,retirementAge}=seed;
  const s={scope,synthetic:true,formal:false,epochId,epochAt,worldVersion,processedWorldMs,
    retirementAge,revision:0,people:[],homes:[],...(seed.ownerReplay===true?{ownerReplay:true}:{})};
  for(const p of seed.members) {
    const c=p.current;
    requireProof(p.materialized===true && p.epochId===epochId && p.epochAt===epochAt &&
      p.sourceKind==='generated-npc' && p.registeredGeneration===1 && nat(p.overlayRevision,1) &&
      p.worldVersion===worldVersion && p.processedWorldMs===processedWorldMs && c &&
      key(c.household) && key(c.homeId) && key(c.district),'current-overlay-required');
    s.people.push({cid:p.registeredCid,generation:p.registeredGeneration,ordinal:p.ordinal,
      household:c.household,lifeState:c.lifeState,sourceBirthMs:p.sourceBirthMs,
      occupation:c.occupation,attendance:c.attendance??null,retired:p.retired,spouseCid:p.spouseCid,
      ...(s.ownerReplay===true?{ownerAnchor:{revision:p.overlayRevision,hash:p.stateHash}}:{})});
  }
  for(const link of seed.housingLinks) {
    requireProof(link?.ok===true && link.contract==='initialized-household-existing-housing-link-v1' &&
      link.epochId===epochId && link.epochAt===epochAt && link.worldVersion===worldVersion &&
      link.processedWorldMs===processedWorldMs && link.readOnly===true && link.writes===0 &&
      link.authorizesHousingRights===false && link.actorStatus?.length===0,
      'housing-snapshot-changed');
    for(const h of link.households) {
      const roster=seed.members.filter(m=>m.current.household===h.actualHouseholdId);
      requireProof(h.actualHouseholdVerified===true && h.actualHouseholdOccupancyVerified===true &&
        h.basis==='canonical-current-registered-household' && h.reference===h.actualHouseholdId &&
        h.memberCount===roster.length && h.actualLifeMembers===roster.length && !h.matchCandidate &&
        roster.every(m=>m.current.homeId===h.actualHome && m.current.district===link.originDistrict),
        'current-occupancy-required');
      s.homes.push({household:h.reference,homeId:h.actualHome,beds:h.actualBeds,district:link.originDistrict,
        tenure:h.currentTenure,covered:roster.map(m=>m.registeredCid)});
    }
  }
  validate(s);
  return s;
}

const totals = () => ({people:0,households:0,adults:0,minors:0,unknownAge:0,underSix:0,
  schoolAge:0,employed:0,retired:0,retirementEligible:0,pendingHousing:0,bedShortfall:0,
  equivalentTenths:0,unknownScaleHouseholds:0});
function add(a,b) { for(const k of Object.keys(a)) a[k]+=b[k]; }
function project(s) {
  const national=totals(), districts=new Map(), households=[];
  for(const h of s.homes) {
    const residents=members(s,h.household), t=totals();
    t.households=1;
    t.people=residents.length;
    t.pendingHousing=t.people-h.covered.length;
    t.bedShortfall=Math.max(0,t.people-h.beds);
    let older=0;
    const list=residents.map(m=>{
      const age=ageOf(m,s.processedWorldMs);
      if(age===null) t.unknownAge++;
      else {
        if(age>=14) older++;
        if(age>=18) t.adults++;
        else { t.minors++; if(age<6) t.underSix++; else t.schoolAge++; }
        if(age>=s.retirementAge && !m.retired) t.retirementEligible++;
      }
      if(m.retired) t.retired++;
      if(m.occupation) t.employed++;
      return {...m,age,homeId:h.covered.includes(m.cid)?h.homeId:null};
    });
    if(t.unknownAge) t.unknownScaleHouseholds=1;
    else t.equivalentTenths=Math.round(10*equivalenceScale(older,t.people-older));
    if(!districts.has(h.district)) districts.set(h.district,totals());
    add(districts.get(h.district),t);
    add(national,t);
    // Private per-household demand, in persons / planning round. No school
    // enrollment, trip, license, grant, purchase, shared wallet or pension.
    households.push({householdId:h.household,district:h.district,homeId:h.homeId,
      members:list,counts:t,equivalenceScale:t.unknownAge?null:t.equivalentTenths/10,
      basket:{key:h.household,count:1,wallet:null,needs:{food:t.people,housing:t.pendingHousing,
        education:t.schoolAge,transport:t.employed}}});
  }
  return {scope,formal:false,authorizesHousingRights:false,authorizesPayment:false,
    revision:s.revision,epochId:s.epochId,epochAt:s.epochAt,worldVersion:s.worldVersion,
    processedWorldMs:s.processedWorldMs,national,districts:Object.fromEntries(districts),households};
}

function adult(s,id) {
  const m=person(s,id);
  requireProof(m && ageOf(m,s.processedWorldMs)>=18,'adult-required');
  return m;
}
function consent(s,e,roster) {
  requireProof(samePeople(e.consents,roster) && e.consents.every(r=>r.consented===true &&
    r.eventId===e.eventId && r.expectedRevision===s.revision && r.worldMs===s.processedWorldMs &&
    person(s,r.cid).lifeState!=='incapacitated'),'voluntary-consent-required');
}
// A post-change approval must cover exactly the current people at this
// address. No match candidate, sole holder's lease or freed slot is enough.
function housing(s,e,id,grant=e.housing) {
  const roster=members(s,id);
  requireProof(grant?.actualHouseholdOccupancyVerified===true && grant.actualHouseholdId===id &&
    grant.eventId===e.eventId && grant.worldVersion===s.worldVersion && grant.epochId===s.epochId &&
    grant.processedWorldMs===s.processedWorldMs && samePeople(grant.members,roster) &&
    nat(grant.actualBeds,roster.length) && !grant.matchCandidate && tenures.includes(grant.currentTenure) &&
    key(grant.actualHome) && key(grant.district),'full-housing-approval-required');
  return {household:id,homeId:grant.actualHome,beds:grant.actualBeds,tenure:grant.currentTenure,
    district:grant.district,covered:roster.map(m=>m.cid)};
}
function renew(s,e,h,grant) {
  const verified=housing(s,e,h.household,grant);
  requireProof(verified.homeId===h.homeId && verified.district===h.district &&
    verified.tenure===h.tenure,'renewal-cannot-relocate');
  Object.assign(h,verified);
}
function relocate(s,e) {
  const split=e.type==='form', id=e.householdId;
  requireProof(key(id) && (split?!household(s,id):!!household(s,id)) && e.departureVerified===true,
    'invalid-household-change');
  const group=split ? e.members?.map(p=>person(s,p.cid)) : members(s,id);
  requireProof(group?.length && group.every(Boolean) && samePeople(e.members,group),
    'exact-moving-party-required');
  const adults=group.filter(m=>ageOf(m,s.processedWorldMs)>=18);
  requireProof(adults.length && group.every(m=>ageOf(m,s.processedWorldMs)!==null) &&
    (adults.length===group.length || e.dependentTransferVerified===true),'dependent-transfer-unverified');
  consent(s,e,adults);
  const old=new Set(group.map(m=>m.household));
  if(split) requireProof(old.size>1 || group.length<members(s,group[0].household).length,
    'no-new-household');
  const prior=s.homes.filter(h=>old.has(h.household));
  for(const m of group) m.household=id;
  if(split) {
    // A departing holder cannot leave the rest of the family with
    // automatically presumed rights under the old all-member proof.
    const remaining=prior.filter(h=>members(s,h.household).length);
    for(const h of remaining) {
      const left=members(s,h.household);
      requireProof(left.some(m=>ageOf(m,s.processedWorldMs)>=18),'dependent-left-alone');
      if(left.some(m=>ageOf(m,s.processedWorldMs)<18))
        requireProof(e.dependentCareVerified===true,'dependent-care-unverified');
    }
    const retained=e.retainedHousing??[];
    requireProof(sameSet(retained.map(r=>r.actualHouseholdId),remaining.map(h=>h.household)),
      'remaining-coverage-required');
    for(const h of remaining)
      renew(s,e,h,retained.find(r=>r.actualHouseholdId===h.household));
    s.homes=s.homes.filter(h=>members(s,h.household).length);
  } else s.homes=s.homes.filter(h=>h.household!==id);
  const target=housing(s,e,id);
  requireProof(!prior.some(h=>h.homeId===target.homeId),'same-address');
  s.homes.push(target);
}

function apply(s,e) {
  requireProof(isolated(e) && e.epochId===s.epochId && e.epochAt===s.epochAt &&
    e.expectedRevision===s.revision && e.worldVersion>=s.worldVersion &&
    e.processedWorldMs>=s.processedWorldMs &&
    (e.worldVersion>s.worldVersion || e.processedWorldMs===s.processedWorldMs),'stale-world');
  const claims=s.ownerReplay===true?ownerReplayBefore(s,e):null;
  requireProof(s.ownerReplay===true?!!claims:e.ownerEvidence===undefined,'unverified-committed-owner-event');
  const before=project(s), prior=s.processedWorldMs;
  s.worldVersion=e.worldVersion;
  s.processedWorldMs=e.processedWorldMs;
  const adulthood=s.people.filter(m=>{
    const age=ageOf(m,prior);
    return age!==null && age<18 && ageOf(m,s.processedWorldMs)>=18;
  }).map(m=>m.cid);
  switch(e.type) {
    case 'advance':
      requireProof(s.processedWorldMs>prior,'clock-not-advanced');
      break;
    case 'marry': {
      const a=adult(s,e.partners?.[0]?.cid), b=adult(s,e.partners?.[1]?.cid);
      requireProof(a!==b && !a.spouseCid && !b.spouseCid && samePeople(e.partners,[a,b]) &&
        e.marriageEligibleVerified===true,'marriage-unverified');
      consent(s,e,[a,b]);
      a.spouseCid=b.cid;
      b.spouseCid=a.cid;
      break;
    }
    case 'form':
    case 'move':
      relocate(s,e);
      break;
    case 'birth': {
      const h=household(s,e.householdId), baby=e.child;
      requireProof(h && e.birthRegistrationVerified===true && baby?.generation===1 &&
        key(baby.cid) && nat(baby.ordinal,1) && baby.sourceBirthMs===s.processedWorldMs &&
        !s.people.some(m=>m.cid===baby.cid || m.ordinal===baby.ordinal) &&
        [1,2].includes(e.parents?.length),'birth-registration-required');
      const parents=e.parents.map(p=>adult(s,p.cid));
      requireProof(samePeople(e.parents,parents) && parents.some(m=>m.household===h.household),
        'parent-membership-required');
      s.people.push({cid:baby.cid,ordinal:baby.ordinal,generation:1,sourceBirthMs:baby.sourceBirthMs,
        household:h.household,parents:parents.map(p=>p.cid),lifeState:'active',
        spouseCid:null,occupation:null,attendance:null,retired:false});
      // Absence of legal sleeping capacity records unmet housing demand.
      // It must never erase a verified birth or grant a new tenancy.
      if(e.housing) renew(s,e,h,e.housing);
      break;
    }
    case 'confirmHousing': {
      const h=household(s,e.householdId);
      requireProof(h && h.covered.length<members(s,h.household).length,'no-pending-occupancy');
      renew(s,e,h,e.housing);
      break;
    }
    case 'retire': {
      const m=adult(s,e.member?.cid);
      requireProof(e.member.generation===m.generation && ageOf(m,s.processedWorldMs)>=s.retirementAge &&
        !m.retired && e.retirementConfirmed===true &&
        e.releasedAssignmentId===(m.occupation?.assignmentId??null),'retirement-unverified');
      m.occupation=null;
      m.attendance=null;
      m.retired=true;
      break;
    }
    default: requireProof(false,'unknown-event');
  }
  s.revision++;
  if(s.ownerReplay===true) requireProof(ownerReplayAfter(s,e),'owner-postcondition-mismatch');
  validate(s);
  const after=project(s);
  requireProof(after.national.people===before.national.people+Number(e.type==='birth'),
    'population-mismatch');
  const areas=new Set([...Object.keys(before.districts),...Object.keys(after.districts)]);
  const delta=Object.fromEntries(Array.from(areas,k=>{
    const a=Object.hasOwn(before.districts,k)?before.districts[k]:totals();
    const b=Object.hasOwn(after.districts,k)?after.districts[k]:totals();
    return [k,Object.fromEntries(Object.keys(totals()).map(f=>[f,b[f]-a[f]]))];
  }));
  return {eventId:e.eventId,revision:s.revision,adulthood,delta,counts:after.national};
}

// Dedicated synthetic SQLite only. Wire callers cannot supply an authority.
// Each immutable owner event consumes one sourceRef and one revision; reopens
// pin the original seed, not a newly sampled collection of residents.
export function isolatedFamilyLifecycle(db,seed,authority) {
  requireProof(authority===familyLifecycleAuthority,'isolated-authority-required');
  const first=initial(seed), baseline=serial(first);
  function isolatedDb() {
    const names=db.prepare("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all();
    const expected=['family_projection','family_events',...(first.ownerReplay===true?['family_owner_source_claims']:[])];
    requireProof(names.every(r=>expected.includes(r.name)),'dedicated-store-required');
    if(first.ownerReplay===true && names.length)requireProof(names.length===expected.length,'incomplete-owner-store');
    return names.length;
  }
  function setup() {
  const existed=isolatedDb();
  db.exec(`CREATE TABLE IF NOT EXISTS family_projection(
    id INTEGER PRIMARY KEY CHECK(id=1), seed TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS family_events(
    event_id TEXT PRIMARY KEY, source_ref TEXT UNIQUE NOT NULL, payload TEXT NOT NULL, result TEXT NOT NULL);`);
  if(first.ownerReplay===true) db.exec(`CREATE TABLE IF NOT EXISTS family_owner_source_claims(
    source_ref TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES family_events(event_id));`);
  if(first.ownerReplay===true && existed)requireProof(db.prepare('SELECT id FROM family_projection WHERE id=1').get()?.id===1,'missing-owner-checkpoint');
  else db.prepare('INSERT OR IGNORE INTO family_projection VALUES(1,?,0,?)').run(baseline,baseline);
  }
  if(first.ownerReplay===true) {
    db.exec('BEGIN IMMEDIATE');
    try{setup();verifyRestored();db.exec('COMMIT');}
    catch(error){db.exec('ROLLBACK');throw error;}
  } else setup();
  function load() {
    isolatedDb();
    const row=db.prepare('SELECT * FROM family_projection WHERE id=1').get();
    requireProof(row?.seed===baseline,'seed-changed');
    const s=JSON.parse(row.body);
    requireProof(row.revision===s.revision && s.ownerReplay===first.ownerReplay,'checkpoint-mismatch');
    validate(s);
    return s;
  }
  function verifyRestored() {
    const restored=load(), replay=JSON.parse(baseline);
    const rows=db.prepare("SELECT * FROM family_events ORDER BY json_extract(result,'$.revision')").all();
    requireProof(rows.length===restored.revision,'owner-history-length-mismatch');
    const claims=new Map();
    for(const r of db.prepare('SELECT source_ref,event_id FROM family_owner_source_claims').all()) {
      const list=claims.get(r.event_id)??[];list.push(r.source_ref);claims.set(r.event_id,list);
    }
    let total=0;
    for(const row of rows) {
      const e=JSON.parse(row.payload);
      requireProof(row.event_id===e.eventId&&row.source_ref===e.sourceRef&&serial(apply(replay,e))===row.result,'owner-history-replay-mismatch');
      const refs=(claims.get(row.event_id)??[]).sort();claims.delete(row.event_id);
      requireProof(serial(refs)===serial(e.ownerEvidence.claims),'owner-source-history-mismatch');
      total+=refs.length;
    }
    requireProof(claims.size===0 && db.prepare('SELECT count(*) n FROM family_owner_source_claims').get().n===total&&serial(replay)===serial(restored),'owner-checkpoint-history-mismatch');
  }
  if(first.ownerReplay!==true)load();
  return {read:()=>project(load()),apply(e,permit) {
    if(permit!==familyLifecycleAuthority || !key(e?.eventId) || !key(e.sourceRef) ||
      e.verified!==true) return failure('verified-event-required');
    try {
      const payload=serial(e);
      db.exec('BEGIN IMMEDIATE');
      try {
        const s=load(), prev=db.prepare('SELECT * FROM family_events WHERE event_id=?').get(e.eventId);
        if(prev) {
          db.exec('ROLLBACK');
          return prev.payload===payload ? {ok:true,replay:true,receipt:JSON.parse(prev.result)}
            : failure('event-id-conflict');
        }
        requireProof(!db.prepare('SELECT 1 FROM family_events WHERE source_ref=?').get(e.sourceRef),
          'source-already-used');
        const receipt=apply(s,e);
        requireProof(db.prepare('UPDATE family_projection SET revision=?,body=? WHERE id=1 AND revision=?')
          .run(s.revision,serial(s),e.expectedRevision).changes===1,'stale-world');
        db.prepare('INSERT INTO family_events VALUES(?,?,?,?)')
          .run(e.eventId,e.sourceRef,payload,serial(receipt));
        if(s.ownerReplay===true) for(const ref of e.ownerEvidence.claims) {
          requireProof(!db.prepare('SELECT 1 FROM family_owner_source_claims WHERE source_ref=?').get(ref),
            'source-already-used');
          db.prepare('INSERT INTO family_owner_source_claims VALUES(?,?)').run(ref,e.eventId);
        }
        db.exec('COMMIT');
        return {ok:true,replay:false,receipt};
      } catch(error) {
        db.exec('ROLLBACK');
        return failure(error.familyCode??'invalid-owner-event');
      }
    } catch { return failure('isolated-store-unavailable'); }
  }};
}

// No production reader, writer, route or activation. Only the selected
// dedicated synthetic fixture and a server-owned committed-event reader.
// The reader (not a browser or event request) supplies verified complete
// BEFORE and AFTER snapshots of the existing canonical owners.
export function createIsolatedFamilyOwnerReplay({db,seed,readCommittedLifecycleEvent}={},authority) {
  if(authority!==familyOwnerReplayAuthority||seed?.synthetic!==true||seed?.formal!==false||
    typeof readCommittedLifecycleEvent!=='function')
    return Object.freeze({available:false,replay:async()=>failure('committed-owner-source-unavailable')});
  const store=isolatedFamilyLifecycle(db,{...seed,ownerReplay:true},familyLifecycleAuthority);
  const fixed={epochId:seed.epochId,epochAt:seed.epochAt};
  return Object.freeze({available:true,read:store.read,async replay(eventRef) {
    if(!key(eventRef)) return failure('invalid-owner-event-reference');
    try {
      // Retrieval by immutable reference allows replay even after a later
      // event advances the roster. The existing transactional CAS handles
      // stale new events and exact replay without consuming any new source.
      const record=await readCommittedLifecycleEvent(Object.freeze({...fixed,eventRef}));
      const e=ownerReplayRecord(record,fixed,eventRef);
      return e?store.apply(e,familyLifecycleAuthority):failure('committed-owner-evidence-required');
    } catch { return failure('committed-owner-source-unavailable'); }
  }});
}
