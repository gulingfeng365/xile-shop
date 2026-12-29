// Owner-only address coverage check, never a route, entitlement or writer.
// Read address fields without owner, actor, household, price or save data.
// Missing keys are not an instruction to repack existing allocations.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual as equalLot} from 'node:util';
import {apartment,wards} from '../../../site/city2d-atlas.js';
import {expectRevision,requirePin} from '../../../site/city2d-map-contract.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {verifyRegisteredFloorGeometry} from '../../society/world63-residential-geometry.mjs';
import {urbanRightsSQL} from '../../society/world63-urban-physical-stock.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority as G,
  residentialWorldGeometryFenceStatement,residentialWorldGeometryFenceFromRow
} from '../../society/world63-residential-live-topology.mjs';
import {readArtifact} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {checkedSource,migrationReviewAuthority} from './compat-owner.mjs';
import {collectSources,registrationCatalogue,resolveProceduralSource,sourceForAddress} from './sources.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const nat=n=>Number.isSafeInteger(n) && n>=0;
const frameKeys=['epochId','epochAt','worldVersion','worldMs','geometryDigest'];
const within=(x,s)=>!!x && frameKeys.every(k=>x[k]===s[k]);
const noWrite={writes:0,authorizesWrite:false,releaseApproved:false};
const denied=reason=>Object.freeze({ok:false,...noWrite,reason});
const ensure=ok=>{if (!ok) throw Error('unverified address coverage')};

// Only successful, independently read source inventories can seed a
// supplemental projection. Keep required capacities and IDs out of reports.
const supplements=new WeakMap();
export function supplementRequestsFor(result,catalogue,scope,authority){
  const saved=supplements.get(result);
  return authority===migrationReviewAuthority&&saved&&saved.catalogue===catalogue&&within(scope,saved.frame)
    ?structuredClone(saved.requests):null;
}

const schemaSQL=`SELECT
  EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='society_npc_economic_principals') typed,
  EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='world63_rural_registered_unit_v1') rural,
  EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='world63_rural_initial_tenancy_v1') tenancy`;

// The existing urbanRightsSQL covers native titles, leases, birth addresses,
// population homes, physical registrations and assignments. Separately check
// native field consistency and the optional typed NPC economy projection.
function actorSQL(typed) {
  return `WITH actors AS (
    SELECT 'native' origin,body,revision BETWEEN 1 AND ?1 current FROM society_entities WHERE kind IN ('people','npcs')
    ${typed ? "UNION ALL SELECT 'typed',actor_json,epoch_id=?2 AND epoch_at=?3 FROM society_npc_economic_principals" : ''}
  ), refs AS (
    SELECT origin,current,j.key field,body,CASE WHEN j.type='object' THEN j.value ELSE '{}' END r
    FROM actors JOIN json_each(json_object('title',json_extract(body,'$.homeTitle'),
      'lease',json_extract(body,'$.lease'),'birth',json_extract(body,'$.birthHome'))) j WHERE j.type<>'null'
  ) SELECT origin,field,json_extract(r,'$.home') home,json_extract(r,'$.door') door,
    json_extract(r,'$.floor') floor,json_extract(r,'$.room') room,json_extract(r,'$.unit') unit,
    json_extract(r,'$.city') city,
    CASE WHEN current<>1 OR r='{}' THEN 0
      WHEN field='title' THEN json_type(r,'$.serial')='integer' AND json_extract(r,'$.serial')>0
        AND json_type(body,'$.homeRevision')='integer' AND json_extract(r,'$.serial')=json_extract(body,'$.homeRevision')
      WHEN field='lease' THEN json_type(r,'$.until')='integer' AND json_extract(r,'$.until')>=0
      ELSE 1 END valid,
    CASE WHEN field='lease' THEN json_extract(r,'$.until')<=
      (SELECT json_extract(body,'$.tick') FROM society_world WHERE singleton=1) ELSE 0 END expired,count(*) n
    FROM refs GROUP BY 1,2,3,4,5,6,7,8,9,10 ORDER BY 1,2,3,4,5,6,7,8,9,10`;
}
const assignmentsSQL=`WITH households AS (
    SELECT json_extract(current_json,'$.homeId') home,json_extract(current_json,'$.household') household,count(*) n
    FROM society_pop_members WHERE epoch_id=?1 AND epoch_at=?2 AND json_extract(current_json,'$.homeId') IS NOT NULL
    GROUP BY 1,2
  ) SELECT a.home_id home,a.member_count members,a.world_version version,h.n matched
  FROM world63_residential_family_assignment_v1 a LEFT JOIN households h
    ON h.home=a.home_id AND h.household=a.household_id
  WHERE a.epoch_id=?1 AND a.epoch_at=?2 ORDER BY 1`;
const registrationsSQL=`SELECT home_id home,room,floor_key floorKey,district,city,legacy_market_unit legacyMarketUnit,
    legacy_market_floor legacyMarketFloor,geometry_sha geometrySha,catalogue_proof_sha proof,world_version version
  FROM world63_residential_unit_registration_v1 WHERE epoch_id=?1 AND epoch_at=?2 ORDER BY 1`;
const ruralSQL=`SELECT 'ruralRegistration' field,home_id home,door,district,1 n
  FROM world63_rural_registered_unit_v1 WHERE epoch_id=?1 AND epoch_at=?2
  UNION ALL SELECT 'ruralTenancy',home_id,door,district,1
  FROM world63_rural_initial_tenancy_v1 WHERE epoch_id=?1 AND epoch_at=?2 ORDER BY 1,2`;

async function readReferences(db,scope) {
  const optional=await db.prepare(schemaSQL).first();
  ensure(optional && [0,1].includes(optional.typed) && [0,1].includes(optional.rural) && optional.rural===optional.tenancy);
  const {worldVersion,epochId,epochAt}=scope;
  const args=optional.typed ? [worldVersion,epochId,epochAt] : [worldVersion];
  const statements=[db.prepare(schemaSQL),residentialWorldGeometryFenceStatement(db,G),db.prepare(urbanRightsSQL),
    db.prepare(actorSQL(optional.typed)).bind(...args),db.prepare(assignmentsSQL).bind(epochId,epochAt),
    db.prepare(registrationsSQL).bind(epochId,epochAt)];
  if (optional.rural) statements.push(db.prepare(ruralSQL).bind(epochId,epochAt));
  const rows=await db.batch(statements);
  ensure(rows.length===statements.length && rows.every(r=>r?.success===true && Array.isArray(r.results)));
  const [schema,fence,native,actors,assignments,registrations,rural=[]]=rows.map(r=>r.results);
  ensure(same(schema,[optional]) && fence.length===1 &&
    within(await residentialWorldGeometryFenceFromRow(fence[0],scope,G),scope));
  const head=native[0];
  ensure(native.length===1 && head.version===worldVersion && head.epochId===epochId &&
    head.epochAt===epochAt && nat(head.tick));
  const groups=JSON.parse(head.referenceGroups);
  let nativeCount=0;
  const refs=[...actors,...rural], assigned=new Map(assignments.map(r=>[r.home,r]));
  const registered=new Map(registrations.map(r=>[r.home,r]));
  ensure(assigned.size===assignments.length && registered.size===registrations.length);
  ensure([...assignments,...registrations].every(r=>nat(r.version) && r.version>=1 && r.version<=worldVersion));
  for (const r of groups) {
    ensure(nat(r.count) && r.count);
    if (['registered','assigned','popResidence'].includes(r.kind)) {
      const family=r.kind==='assigned' ? assigned.get(r.home) : null;
      const record=r.kind==='registered' ? registered.get(r.home) : null;
      if (r.kind==='assigned') ensure(assigned.delete(r.home) && nat(family.members) && family.members>0);
      if (r.kind==='registered') ensure(registered.delete(r.home) && nat(r.bedsAtRegistration) &&
        r.bedsAtRegistration>0 && nat(r.floor) && r.floor>0 && r.home===r.door+'#'+r.floor+'01');
      refs.push({field:r.kind,home:r.home,door:r.door,floor:r.floor,n:r.count,family,record,beds:r.bedsAtRegistration});
    } else {
      ensure(['title','activeLease','historicalOrUnverifiedLeaseHold','birth'].includes(r.kind));
      nativeCount+=r.count;
    }
  }
  ensure(!assigned.size && !registered.size && actors.every(r=>r.valid===1 && nat(r.n) && r.n>0) &&
    actors.reduce((n,r)=>r.origin==='native' ? n+r.n : n,0)===nativeCount);
  return {optional,tick:head.tick,refs};
}

// Verify the complete published directory against the original source. If a
// previous build introduced supplemental doors, retain them even after expiry.
export async function openCoverageCatalogue(root,expectedPin,authority) {
  if (authority!==migrationReviewAuthority) return null;
  const {pin,manifest,directory,district}=readArtifact(root,requirePin(expectedPin));
  const readPin=()=>JSON.parse(readFileSync(join(root,'pin.json')));
  const {base}=nationalIndex();
  ensure(manifest.sourceRevision===base.sourceRevision && manifest.sourceManifestDigest===base.manifestDigest);
  const {districts}=await collectSources(), doors=new Map(), sourceById=new Map();
  const entries=directory();
  ensure(entries.length===296 && new Set(entries.map(d=>d.id)).size===296);
  for (const d of entries) for (const id of d.doors) {
    ensure(!doors.has(id));
    doors.set(id,d.id);
  }
  for (const d of districts) for (const src of [...d.housing,...d.services]) {
    ensure(doors.get(src.id)===src.district);
    sourceById.set(src.id,src);
  }
  const original=expand(region(simulate(0)),0,()=>{}), prior=[];
  for (const [id,area] of doors) if (!sourceById.has(id)) {
    const src=resolveProceduralSource(original,id);
    ensure(src && src.district===area);
    prior.push(id);
    sourceById.set(id,src);
  }
  ensure(prior.length===manifest.sourceSurvey.suppliedBuildings);
  expectRevision(readPin(),pin);
  let current,reader,station;
  function open(id) {
    station=null;
    if (current?.district!==id) {
      current=openDistrict(district(id));
      const ground=streetGround(current,original);
      reader=createRebuildCompatibility({pin,sourceRevision:base.sourceRevision,legacy:key=>sourceById.get(key),
        locate:current.locate,floorPlan:housingFloor,terminal:key=>station=originalTerminal(original,key),
        streetClear:(x,y)=>blockClear(current.at(x,y),[x,y]) ||
          !!station && same(station.point,[x,y]) && ground.clear([x,y],[x,y],8)});
    }
  }
  function resolve(id,address) {
    open(id);
    const projected=reader.resolve(address);
    if (!projected.ok || !projected.home) return projected;
    const {spec}=current.locate(projected.door);
    return {...projected,plannedBeds:spec.bedsPerUnit};
  }
  // Independently check caller-supplied geometry against the pinned payload.
  // A stale scene can still contain the same IDs and valid-looking dimensions.
  function matchesLot(lot) {
    if (!lot?.district || !lot.id) return false;
    open(lot.district);
    return equalLot(current.locate(lot.id),lot);
  }
  return Object.freeze({pin:Object.freeze(pin),sourceRevision:base.sourceRevision,readPin,resolve,matchesLot,
    prior:Object.freeze(prior),
    lookup:address=>sourceForAddress(original,address,sourceById),indexed:id=>doors.has(id)});
}

function classify(ref,catalogue) {
  const listed=ref.field==='title' || ref.field==='lease';
  const unit=ref.unit;
  if (listed || unit!=null) ensure(nat(unit) && unit<wards.length);
  const market=unit==null ? null : apartment(unit);
  const value=ref.home??ref.door??market?.id;
  const source=catalogue.lookup(value);
  ensure(source && (!ref.district || ref.district===source.district) &&
    (!ref.door || ref.door===source.id) && (!market || market.id===source.id) &&
    (ref.field==='supplemental' || source.use==='residential'));
  const room=value.split('#')[1], level=room ? Number(room.slice(0,-2)) : Number(value.split(':')[1]??ref.floor??0);
  ensure(nat(level) && (ref.floor==null || level>0 && ref.floor===level) &&
    (ref.room==null || ref.room===room));
  if (listed) {
    const exact=source.marketHome===value && ref.door===source.id && ref.floor===level && ref.room===room;
    const buildingLease=ref.field==='lease' && ref.home==null && ref.door==null && ref.room==null && ref.floor==null;
    ensure(source.marketUnit===unit && source.marketCity===ref.city && (exact || buildingLease));
  }
  if (ref.field.startsWith('rural')) ensure(source.rural && room==='101');
  const address=level && value===source.id ? source.id+':'+level : value;
  ensure(catalogue.lookup(address)?.id===source.id);
  return {source,address,level,field:ref.expired ? 'expired' : ref.field,n:ref.n,family:ref.family,record:ref.record,beds:ref.beds};
}

function conflict(group) {
  const holds=new Set(['title','lease','assigned','ruralTenancy']);
  const active=group.filter(q=>holds.has(q.field));
  if (active.some((r,i)=>r.n!==1 || active.slice(0,i).some(p=>!r.level || !p.level || r.level===p.level))) return true;
  const registered=new Map();
  for (const r of group) if (r.field==='registered' || r.field==='ruralRegistration') {
    if (r.n!==1 || registered.has(r.level)) return true;
    registered.set(r.level,r);
  }
  for (const r of active) {
    if (r.field!=='assigned' && r.field!=='ruralTenancy') continue;
    const home=registered.get(r.level);
    if (home?.address!==r.address) return true;
    if (r.field==='assigned') {
      if (r.family.members>4 || r.family.members>home.beds || r.family.matched!==r.family.members ||
          r.family.version<home.record.version) return true;
      const sameFloor=group.filter(p=>!p.level || p.level===r.level);
      if (sameFloor.some(p=>['birth','expired'].includes(p.field))) return true;
      const people=sameFloor.filter(p=>p.field==='popResidence');
      if (people.length!==1 || people[0].address!==r.address || people[0].n!==r.family.members) return true;
    }
  }
  return false;
}

// The independently supplied address-only stream can include authenticated
// pose, workplace and other source references absent from residential SQL.
// Absence never implies that client-side or external saves were enumerated.
export async function reviewAddressCoverage({env,catalogue,scope,authorizeRead,readAdditionalAddresses}={},authority) {
  if (authority!==migrationReviewAuthority) return denied('owner-required');
  try {
    const {pin,readPin}=catalogue, frame=Object.freeze(Object.fromEntries(frameKeys.map(k=>[k,scope[k]])));
    if (await authorizeRead(frame,pin)!==true) return denied('review-not-authorized');
    if (catalogue.verifyAliases&&await catalogue.verifyAliases(frame,pin)!==true)
      return denied('changed-address-aliases');
    expectRevision(readPin(),pin);
    const scene=await readResidentialWorldGeometry(env,frame,G);
    ensure(within(scene,frame));
    const revision=scene.map.busGroundRevision(), receipt=await readReferences(env.XILE_DB,frame);
    const additionally=async()=>{
      if (!readAdditionalAddresses) return [];
      const list=await readAdditionalAddresses(frame,pin);
      ensure(within(list.scope,frame) && list.complete===true && Array.isArray(list.addresses));
      return list.addresses.map(home=>({field:'supplemental',home,n:1}));
    };
    const supplied=await additionally(), groups=new Map();
    let count=0;
    for (const ref of [...receipt.refs,...supplied]) {
      const row=classify(ref,catalogue);
      const {id}=row.source;
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(row);
      count+=row.n;
    }
    const missing=[], requests=[], sorted=[...groups.values()].sort((a,b)=>a[0].source.district.localeCompare(b[0].source.district));
    let registered;
    for (const list of sorted) {
      const {source}=list[0];
      if (conflict(list)) return denied('conflicting-rights');
      if (!checkedSource(scene.map,source)) return denied('unverified-live-geometry');
      for (const entry of list) if (entry.field==='registered') {
        registered??=await registrationCatalogue();
        const row=await registered.get(entry.address), record=entry.record;
        if (!row || record.proof!==registered.proofSha || row.door!==source.id || row.floor!==entry.level ||
            row.district!==source.district || ['room','floorKey','district','city','legacyMarketUnit',
              'legacyMarketFloor','geometrySha'].some(k=>record[k]!==row[k]))
          return denied('unverified-registration');
        const live=await verifyRegisteredFloorGeometry(scene.map,row,frame);
        const assigned=list.find(q=>q.field==='assigned' && q.address===entry.address);
        if (!live?.verified || live.sleepingPlacesVerified<(assigned?.family.members??1))
          return denied('unverified-live-geometry');
      }
      if (!catalogue.indexed(source.id)) {
        missing.push(source.id);
        requests.push({source:structuredClone(source),
          beds:list.reduce((max,r)=>Math.max(max,r.beds??0,r.family?.members??0),Math.max(1,source.sleepingCapacity??0))});
        continue;
      }
      for (const {address,family} of list) {
        const projection=catalogue.resolve(source.district,address);
        if (!projection?.ok || projection.door!==source.id || projection.district!==source.district)
          return denied('existing-address-mismatch');
        if (family && (!nat(projection.plannedBeds) || projection.plannedBeds<family.members))
          return denied('insufficient-home-capacity');
      }
    }
    // A registration can change without a world clock tick. Recheck the
    // complete address projection, as well as the public-geometry fence.
    async function unchanged(owner) {
      if (owner!==migrationReviewAuthority || await authorizeRead(frame,pin)!==true) return false;
      expectRevision(readPin(),pin);
      if (catalogue.verifyAliases&&await catalogue.verifyAliases(frame,pin)!==true)return false;
      if (!same(supplied,await additionally()) || !same(receipt,await readReferences(env.XILE_DB,frame)) ||
          revision!==scene.map.busGroundRevision() || await authorizeRead(frame,pin)!==true) return false;
      expectRevision(readPin(),pin);
      return true;
    }
    if (!await unchanged(authority)) return denied('inventory-changed');
    const extraAddresses=Object.freeze([...catalogue.prior,...missing].sort());
    ensure(new Set(extraAddresses).size===extraAddresses.length);
    const result=Object.freeze({ok:missing.length===0,...noWrite,reason:missing.length ? 'supplement-required' : 'covered',
      reviewedReferences:count,distinctBuildings:groups.size,missingBuildings:missing.length,
      scope:'current residential references and supplied address-only sources',
      externalSourcesSupplied:!!readAdditionalAddresses,allPrivateSavesVerified:false,unchanged,
      // Never serialize the relationship between individual claims and doors.
      // A fresh allocation is permitted only before a permanent ledger is
      // frozen. Use reviewSupplementalAliases on a sealed candidate instead.
      buildInput:owner=>owner===migrationReviewAuthority ? {extraAddresses} : null});
    if(missing.length)supplements.set(result,{frame,catalogue,requests});
    return result;
  } catch {return denied('incomplete-or-invalid-address-source')}
}
