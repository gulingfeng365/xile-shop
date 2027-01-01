// Private, read-only supplemental plans for a frozen allocation. A missing
// procedural address may refer to a previously saved room. A same-use lot
// is not evidence of vacancy or authority to take over that lot.
import {isDeepStrictEqual as same} from 'node:util';
import {expectRevision,requirePin,verifyLot,unitId} from '../../../site/city2d-map-contract.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {housingFloor,housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {hash} from './artifact.mjs';
import {supplementRequestsFor} from './compat-coverage.mjs';
import {migrationReviewAuthority} from './compat-owner.mjs';
import {legacyProfile} from './housing-design.mjs';
import {serviceType} from './services.mjs';

const projections=new WeakMap(),verified=new WeakSet();
export const verifiedAliasCatalogue=catalogue=>verified.has(catalogue);
const noWrite={writes:0,authorizesWrite:false,releaseApproved:false,allPrivateSavesVerified:false};
const frameKeys=['epochId','epochAt','worldVersion','worldMs','geometryDigest'];
const within=(s,frame)=>s&&frameKeys.every(k=>s[k]===frame[k]);
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const count=n=>Number.isSafeInteger(n)&&n>0;
class Denied extends Error {}
const check=(ok,reason)=>{if(!ok)throw new Denied(reason)};
const reject=reason=>Object.freeze({ok:false,...noWrite,reason});

// A whole-lot vacancy check is intentionally independent of the source
// references. A present-tense lease count does not cover a held parking
// space, a pending transfer, a private save or a previously committed alias.
const claims=['residents','families','titles','leases','registrations','holds','parking',
  'vehicles','aliases','saves','operations','pending'];
function verifyCapacity(row,lot,vacancy) {
  const {source,beds}=row,{spec}=lot;
  const levels=Math.max(source.levels??0,source.accessibleLevels??0);
  check(count(levels)&&spec.levels>=levels&&source.use===spec.use&&
    (!source.settlementId||source.settlementId===lot.settlementId),'incompatible-address-use');
  if(source.use!=='residential'){
    const {sourceCapacity:c}=vacancy;
    check(spec.kind==='service'&&spec.type===serviceType(source)&&c?.unit===spec.capacity.unit&&
      count(c.amount)&&c.amount<=spec.capacity.amount,'insufficient-service-capacity');
    return;
  }
  const profile=legacyProfile(source),category=type=>['lowrise','midrise'].includes(type)?'apartments':type;
  check(spec.kind==='housing'&&category(spec.type)===category(profile.type)&&!spec.unnumbered&&
    source.keys.length>0&&count(vacancy.requiredBedsPerUnit)&&vacancy.requiredBedsPerUnit>=beds&&
    spec.bedsPerUnit>=vacancy.requiredBedsPerUnit,'insufficient-dwelling-capacity');
  // Every source room, including a currently unoccupied one, must exist
  // under the same floor and slot. Do not issue keys for extra floors.
  const rooms=new Set();
  for(let level=1;level<=source.levels;level++){
    const actual=housingSlots(spec,level);
    const expected=housingSlots({...profile,kind:'housing'},level);
    check(same(expected.map(u=>u.room),actual.map(u=>u.room)),'incompatible-room-layout');
    for(const unit of actual)rooms.add(unitId(source.id,unit.room));
  }
  check(rooms.size===source.keys.length&&source.keys.every(k=>rooms.has(k)),'incompatible-room-layout');
}

export async function reviewSupplementalAliases({catalogue,coverage,scope,authorizeRead,readBatch,
  readVacancy,locate,streetClear}={},authority) {
  if(authority!==migrationReviewAuthority)return reject('owner-required');
  try{
    const frame=Object.freeze(Object.fromEntries(frameKeys.map(k=>[k,scope[k]])));
    const pin=Object.freeze({...requirePin(catalogue.pin)}),requests=supplementRequestsFor(coverage,catalogue,frame,authority);
    check(requests?.length&&!catalogue.aliasDoor,'verified-supplement-required');
    const required=new Map(requests.map(q=>[q.source.id,q]));
    async function available(){
      expectRevision(catalogue.readPin(),pin);
      check(await authorizeRead(frame,pin)===true,'review-not-authorized');
      check(await coverage.unchanged(authority)===true,'address-source-changed');
    }
    async function snapshot(){
      await available();
      const batch=structuredClone(await readBatch(frame,pin));
      check(within(batch?.scope,frame)&&same(batch.pin,pin)&&batch.complete===true&&
        digest(batch.inventoryDigest)&&digest(batch.proposalDigest)&&
        Array.isArray(batch.bindings)&&batch.bindings.length===required.size,'incomplete-alias-inventory');
      const doors=new Set(),targets=new Set(),receipts=[];
      for(const {door,buildingId} of batch.bindings){
        const row=required.get(door);
        check(row&&!doors.has(door)&&typeof buildingId==='string'&&buildingId.startsWith('xlb-')&&
          !targets.has(buildingId),'conflicting-aliases');
        doors.add(door);targets.add(buildingId);
        const {source}=row;
        check(/^(?:road|front)-/.test(door)&&!source.rural&&!source.marker&&!source.terminalMode&&
          same(source,catalogue.lookup(door))&&!catalogue.indexed(door)&&!locate(door),
          'existing-or-unsupported-source');
        const lot=locate(buildingId);
        check(lot?.id===buildingId&&lot.plotId===buildingId&&lot.district===source.district&&
          !lot.source&&catalogue.matchesLot(lot)===true&&streetClear(...lot.point)===true,'unknown-supplemental-lot');
        verifyLot(lot);
        const query=Object.freeze({door,buildingId,district:lot.district,scope:frame,pin,
          inventoryDigest:batch.inventoryDigest,proposalDigest:batch.proposalDigest,
          lotDigest:hash(lot),sourceDigest:hash(source)});
        const proof=structuredClone(await readVacancy(query));
        check(proof&&Object.keys(query).every(key=>same(proof[key],query[key]))&&proof.complete===true&&
          proof.exclusiveVacancyVerified===true&&digest(proof.vacancyDigest)&&
          proof.bays===lot.bays.length&&proof.units===(lot.spec.units??0)&&
          claims.every(k=>proof.claims?.[k]===0),'unverified-whole-lot-vacancy');
        verifyCapacity(row,lot,proof);
        receipts.push(proof);
      }
      await available();
      return {batch,receipts};
    }
    const original=await snapshot();
    check(same(original,await snapshot()),'changed-supplemental-plan');
    const {batch,receipts}=original;
    const pairs=new Map(receipts.map(r=>[r.door,r]));
    let invalid=false;
    function aliasDoor(door){
      const row=pairs.get(door);
      if(!row)return null;
      const lot=locate(row.buildingId);
      check(!invalid&&lot&&catalogue.matchesLot(lot)===true&&hash(lot)===row.lotDigest&&
        same(catalogue.lookup(door),required.get(door).source),'changed-supplemental-plan');
      return row.buildingId;
    }
    const verifyAliases=async(s,p)=>{
      if(invalid||!within(s,frame)||!same(pin,p))return false;
      try{invalid=!same(original,await snapshot())}catch{invalid=true}
      return !invalid;
    };
    const reader=createRebuildCompatibility({pin,readPin:catalogue.readPin,sourceRevision:catalogue.sourceRevision,
      aliasDoor,legacy:id=>catalogue.lookup(id),locate,streetClear,floorPlan:housingFloor});
    // Recheck every historical key against the measured rooms, not merely
    // the count in the design. The owner can discard this plan to restore
    // the original catalogue. No private source or map is ever mutated.
    for(const {source} of requests){
      for(const key of [source.id,...source.keys??[]]){
        const p=reader.resolve(key);
        check(p.ok&&p.door===source.id&&p.buildingId===aliasDoor(source.id),'unresolvable-supplemental-key');
      }
    }
    const decorated=Object.freeze({...catalogue,aliasDoor,verifyAliases,
      indexed:id=>pairs.has(id)||catalogue.indexed(id),
      resolve(district,address) {
        const src=catalogue.lookup(address);
        if(!pairs.has(src?.id))return catalogue.resolve(district,address);
        if(src.district!==district)return null;
        const p=reader.resolve(address);
        if(!p.ok||!p.home)return p;
        return {...p,plannedBeds:locate(p.buildingId).spec.bedsPerUnit};
      }
    });
    const rows=receipts.map(({door,buildingId,district,lotDigest,sourceDigest,vacancyDigest})=>
      ({door,buildingId,district,lotDigest,sourceDigest,vacancyDigest}));
    const privatePlan={scope:frame,pin,inventoryDigest:batch.inventoryDigest,proposalDigest:batch.proposalDigest,rows};
    const report=Object.freeze({ok:true,...noWrite,buildings:rows.length,
      ownerPlan:key=>!invalid&&key===authority?structuredClone({...privatePlan,planDigest:hash(privatePlan)}):null});
    verified.add(decorated);
    projections.set(report,{catalogue,decorated});
    return report;
  }catch(error){return reject(error instanceof Denied?error.message:'supplemental-evidence-unavailable')}
}

export function withSupplementalAliases(catalogue,report,authority) {
  const held=projections.get(report);
  return authority===migrationReviewAuthority&&held&&held.catalogue===catalogue?held.decorated:null;
}
