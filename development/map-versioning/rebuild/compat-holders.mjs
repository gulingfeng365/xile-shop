// Internal, read-only join of the old domain owners. An address is not the
// identity of a holder. No browser, player database or release route imports
// this adapter. Only independently authorized results can be compared.
import {isDeepStrictEqual as same} from 'node:util';
import {expectRevision,requireId,requirePin} from '../../../site/city2d-map-contract.js';
import {housingAccess} from '../../society/home-market.mjs';
import {readRegisteredVehicleKey} from '../../society/world63-registered-vehicle-key.mjs';
import {createInitializedHouseholdHousingLink,initializedHouseholdHousingAuthority}
  from '../../society/world63-initialized-household-housing-link.mjs';
import {verifiedAliasCatalogue} from './compat-aliases.mjs';
import {reviewAddressCoverage} from './compat-coverage.mjs';
import {migrationReviewAuthority,reviewOwnerMigration} from './compat-owner.mjs';

const noWrite={writes:0,authorizesWrite:false,releaseApproved:false,allPrivateSavesVerified:false};
const groups=[['actor','actors'],['title','titles'],['lease','leases'],['parking','parkingAssignments']];
const frameKeys=['epochId','epochAt','worldVersion','worldMs','geometryDigest'];
const within=(a,b)=>frameKeys.every(k=>a?.[k]===b[k]);
const positive=n=>Number.isSafeInteger(n)&&n>0;
class Denied extends Error {}
function check(valid,reason) {
  if(!valid)throw new Denied(reason);
}
const denied=reason=>Object.freeze({ok:false,reason,...noWrite});

// Return no profile, name, wallet, conversation, credential or simulation
// state. The current source must bind a single UID / CID / life generation.
const subjectSQL=`SELECT w.version,json_extract(w.body,'$.tick') tick,
  json_extract(p.body,'$.homeTitle') title,json_extract(p.body,'$.homeRevision') homeRevision,
  json_extract(p.body,'$.lease') lease,json_extract(p.body,'$.caravan') vehicle
 FROM society_world w JOIN society_entities p
   ON p.kind=?1 AND p.entity_id=?2 AND p.revision=?3 AND p.revision<=w.version
 WHERE w.singleton=1 AND w.version=?4 AND json_extract(w.body,'$.format')=2
   AND json_extract(w.body,'$.now')=?5 AND json_extract(p.body,'$.cid')=?6
   AND coalesce(json_extract(p.body,'$.generation'),1)=?7
   AND coalesce(json_type(p.body,'$.generation'),'null') IN ('integer','null')
   AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
   AND coalesce(json_extract(p.body,'$.deceased'),0)=0
   AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead'
   AND 1=(SELECT count(*) FROM society_entities q WHERE q.kind IN ('people','npcs')
     AND json_extract(q.body,'$.cid')=?6 AND coalesce(json_extract(q.body,'$.generation'),1)=?7)`;
const vehicleSQL=`SELECT count(*) n FROM society_entities WHERE kind IN ('people','npcs') AND
  (json_extract(body,'$.caravan.vehicleInstanceId')=?1 OR
   (json_extract(body,'$.caravan.vehicleParking.status')='parked'
    AND json_extract(body,'$.caravan.vehicleParking.key')=?2))`;
const recordMatches=(r,source)=>source&&Object.entries(source).every(([key,value])=>same(r[key],value));
async function vehicleProof({db,holder,scope,clock,vehicle,record}) {
  const p=vehicle?.vehicleParking;
  check(holder.kind==='people'&&record&&p?.status==='parked'&&!p.pickup&&p.key===record.parkingId&&
    Number.isSafeInteger(p.at)&&p.at>=0&&p.at<=scope.worldMs&&same(p,record.vehicleParking)&&
    positive(p.revision)&&record.vehicleInstanceId===vehicle.vehicleInstanceId&&
    record.vehicleId===vehicle.vehicleInstanceId,'unbound-parking');
  const tick=await clock(scope);
  check(within(tick?.scope,scope)&&tick.clock?.worldMs===scope.worldMs&&tick.clock.paused===false,
    'vehicle-clock-unavailable');
  const frame={ok:true,actor:holder,expectedVersion:scope.worldVersion,
    epoch:{id:scope.epochId,at:scope.epochAt},clock:tick.clock};
  const key=await readRegisteredVehicleKey(db,frame);
  check(key&&key.vehicleInstanceId===record.vehicleId&&key.city===record.city&&key.model===record.model&&
    key.titleKey===record.titleKey&&key.tenure===record.tenure,'unverified-vehicle-holder');
  const peers=await db.prepare(vehicleSQL).bind(key.vehicleInstanceId,p.key).first();
  check(peers?.n===1,'conflicting-vehicle-or-bay');
  if(p.footHead){
    const expected=[holder.cid,holder.generation,record.vehicleId,vehicle.plate,vehicle.purchased,vehicle.model,vehicle.city];
    check(p.footHead.title===JSON.stringify(expected)&&p.footHead.parkingRevision===p.revision&&
      p.footHead.epochId===scope.epochId&&p.footHead.epochAt===scope.epochAt,'wrong-parking-identity');
  }
}

function actorAddress(record) {
  const p=record.pose;
  check(record.id===record.holder.cid&&p?.mode==='national-63'&&
    Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&
    (p.version===1&&p.scene==='street'||p.version===2&&['street','auto','indoor'].includes(p.scene)),
    'unbound-actor-pose');
  if(p.scene!=='indoor')return null;
  check(typeof p.locationId==='string'&&positive(p.floor),'invalid-indoor-address');
  const visit=p.locationId.startsWith('rural-visit/');
  const door=visit?p.locationId.slice('rural-visit/'.length):p.locationId;
  if(visit){
    check(door.endsWith('#101')&&p.floor<=2,'invalid-indoor-address');
    return door;
  }
  if(/^metro-\d+:1$/.test(door)&&p.floor===1)return door;
  check(!door.includes('#')&&!door.includes(':'),'invalid-indoor-address');
  return door+':'+p.floor;
}

async function checkNative({db,scope,pin,readRecord,readVehicleClock,catalogue},batch) {
  const subjects=new Map(),links=[],addresses=new Set(batch.addresses??[]),homes=new Map(),proofs=[];
  const keys=new Set();
  for(const [kind,field] of groups){
    const records=batch[field]??[];
    check(Array.isArray(records),'invalid-record-source');
    for(const row of records){
      const h=row.holder;
      check(['people','npcs'].includes(h?.kind)&&requireId(h.uid)&&requireId(h.cid)&&
        positive(h.generation)&&positive(h.revision)&&requireId(row.id),'holder-required');
      const key=kind+'/'+row.id;
      check(!keys.has(key),'duplicate-record');
      keys.add(key);
      const independent=await readRecord(kind,row.id,scope,pin);
      check(within(independent?.scope,scope)&&same(independent.record,row),'record-changed');
      if(!subjects.has(h.cid))subjects.set(h.cid,{holder:h});
      const subject=subjects.get(h.cid);
      check(same(subject.holder,h)&&!subject[kind],'conflicting-holder');
      subject[kind]=row;
      links.push({kind,id:row.id,holder:h});
      if(kind==='actor'){
        const address=actorAddress(row);
        if(address){
          const source=catalogue.lookup(address),p=row.pose;
          check(source&&(p.mapRevision==null||p.mapRevision===batch.sourceRevision),'unverified-original-door');
          if(!catalogue.indexed(source.id)||catalogue.aliasDoor?.(source.id)||p.streetX!=null||p.streetY!=null)
            check(Number.isFinite(p.streetX)&&Number.isFinite(p.streetY)&&
              Math.hypot(p.streetX-source.point[0],p.streetY-source.point[1])<29,'unverified-original-door');
          addresses.add(address);
        }
        if(row.home!=null)addresses.add(row.home);
      }
    }
  }
  for(const {holder:h,actor,title,lease,parking} of subjects.values()){
    const rows=await db.prepare(subjectSQL).bind(h.kind,h.uid,h.revision,scope.worldVersion,
      scope.worldMs,h.cid,h.generation).all();
    const r=rows.results?.[0];
    check(rows.results?.length===1&&Number.isSafeInteger(r.tick)&&r.tick>=0,'unverified-holder');
    const current={homeTitle:JSON.parse(r.title),lease:JSON.parse(r.lease),homeRevision:r.homeRevision};
    const active=current.lease?.until>r.tick?current.lease:null;
    check(!current.homeTitle||!active,'conflicting-tenure');
    check(!!title===!!current.homeTitle&&!!lease===!!active,'incomplete-tenure');
    if(title||lease){
      const claim=title??lease,native=title?current.homeTitle:active;
      check(requireId(claim.assetId)&&recordMatches(claim,native)&&housingAccess(current)&&
        ['home','door','room','floor','unit','city'].every(k=>claim[k]===native[k])&&
        (!title||title.homeRevision===current.homeRevision),'unverified-tenure');
      // An old lease that never identified a unit does not grant a room.
      if(native.home)homes.set(h.cid,native.home);
    }
    const vehicle=JSON.parse(r.vehicle);
    check(!!parking===!!vehicle?.vehicleParking,'incomplete-parking');
    if(parking)await vehicleProof({db,holder:h,scope,clock:readVehicleClock,vehicle,record:parking});
    if(actor?.home!=null)check(homes.get(h.cid)===actor.home,'unverified-actor-home');
    proofs.push(r);
  }
  return {links,addresses:[...addresses],homes,proofs};
}

// Use the existing initialized-household and tenure owners. Do not infer
// kinship from occupancy counts or promote simulation assignments to leases.
async function checkFamilies(env,scope,pin,families) {
  if(!families)return [];
  const reader=createInitializedHouseholdHousingLink(families);
  const source=await families.readQueries(scope,pin);
  check(reader&&within(source?.scope,scope)&&source.complete===true&&Array.isArray(source.queries),
    'household-source-unavailable');
  const homes=new Set(),ids=new Set(),out=[];
  for(const q of source.queries){
    const p=await reader(env,q,initializedHouseholdHousingAuthority);
    check(p.ok&&p.readOnly&&p.writes===0&&p.authorizesHousingRights===false&&p.authorizesPayment===false&&
      p.epochId===scope.epochId&&p.epochAt===scope.epochAt&&p.worldVersion===scope.worldVersion&&
      p.processedWorldMs===scope.worldMs&&!p.actorStatus.length&&!p.matchedReviewOnly&&p.households.length,
      'unverified-household');
    for(const h of p.households){
      check(h.actualHouseholdVerified&&h.actualHouseholdOccupancyVerified&&
        h.actualLifeMembers===h.memberCount&&positive(h.memberCount)&&h.memberCount<=h.actualBeds&&
        ['existing-public-occupancy-verified','existing-native-holder-right-verified'].includes(h.code)&&
        requireId(h.actualHouseholdId)&&requireId(h.actualHome)&&
        !homes.has(h.actualHome)&&!ids.has(h.actualHouseholdId),'conflicting-household');
      homes.add(h.actualHome);ids.add(h.actualHouseholdId);
      out.push({householdId:h.actualHouseholdId,homeId:h.actualHome,district:p.originDistrict,
        members:h.memberCount,tenure:h.currentTenure,linkDigest:p.linkDigest});
    }
  }
  return out;
}

// Every domain row must include holder:{kind,uid,cid,generation,revision}.
// Its original immutable id/assetId must be supplied by the same authorized
// owner in readBatch and readRecord, never synthesized from a street label.
// An independently approved parking target is part of that original input.
export async function reviewHolderMigration({env,catalogue,scope,sourceRevision,authorizeRead,
  readBatch,readRecord,readVehicleClock,families,authorize,...geometry}={},authority) {
  if(authority!==migrationReviewAuthority)return denied('owner-required');
  try {
    const frame=Object.freeze(Object.fromEntries(frameKeys.map(k=>[k,scope[k]])));
    check(!catalogue.aliasDoor||verifiedAliasCatalogue(catalogue),'unverified-address-aliases');
    const {readPin}=catalogue,pin=Object.freeze({...requirePin(catalogue.pin)});
    check(requireId(sourceRevision)&&sourceRevision===catalogue.sourceRevision&&sourceRevision!==pin.revision,
      'stale-source-revision');
    const available=async()=>{
      check(await authorizeRead(frame,pin)===true,'review-not-authorized');
      expectRevision(readPin(),pin);
    };
    async function snapshot(){
      await available();
      const input=await readBatch(frame,pin),batch=structuredClone(input?.batch);
      check(within(input?.scope,frame)&&batch?.sourceRevision===sourceRevision&&
        Array.isArray(batch.addresses??[]),'inventory-frame-mismatch');
      check(new Set(batch.addresses??[]).size===(batch.addresses?.length??0),'duplicate-address');
      const native=await checkNative({db:env.XILE_DB,scope:frame,pin,readRecord,readVehicleClock,catalogue},batch);
      const households=await checkFamilies(env,frame,pin,families);
      check(native.links.length+households.length>0,'empty-holder-inventory');
      return {batch,native,households};
    }
    const initial=await snapshot(),{native,households}=initial;
    const addresses=[...new Set([...native.addresses,...households.map(h=>h.homeId)])].sort();
    const coverage=await reviewAddressCoverage({env,scope:frame,catalogue,authorizeRead,
      readAdditionalAddresses:()=>({scope:frame,complete:true,addresses})},authority);
    if(!coverage.ok&&coverage.reason!=='supplement-required')return denied(coverage.reason);
    let plan;
    const mapped=[];
    if(coverage.ok){
      for(const h of households){
        const p=catalogue.resolve(h.district,h.homeId);
        check(p?.ok&&p.home===h.homeId&&p.district===h.district&&positive(p.plannedBeds)&&
          p.plannedBeds>=h.members,'insufficient-household-capacity');
        mapped.push({...h,door:p.door,level:p.level,point:p.point,
          ...(p.targetHome?{buildingId:p.buildingId,targetHome:p.targetHome}:{})});
      }
      plan=await reviewOwnerMigration({...geometry,env,scope:frame,pin,readPin,sourceRevision,authorizeRead,
        readRecord,readBatch:async()=>{
          const result=await readBatch(frame,pin);
          check(same(initial.batch,result?.batch),'inventory-changed');
          return result;
        },
        legacy:id=>catalogue.lookup(id),aliasDoor:catalogue.aliasDoor,
        locate:id=>{
          const lot=geometry.locate(id);
          return catalogue.matchesLot(lot)===true ? lot : null;
        },
        authorize:q=>q.actorId!=null&&
          (q.building.spec.kind!=='housing'||!!q.home&&native.homes.get(q.actorId)===q.home)&&authorize?.(q)===true
      },authority);
      if(!plan.ok)return denied(plan.reason);
    }
    check(same(initial,await snapshot()),'holder-source-changed');
    // Changing the claim of a different owner can invalidate the global
    // inventory without changing this batch or advancing the world clock.
    check(await coverage.unchanged(authority),'address-source-changed');
    await available();
    if(!coverage.ok)return coverage;
    // Raw proofs, holder identities and the rollback payload must remain in
    // the private owner scope, even if a caller serializes the audit summary.
    const result={plan,holders:native.links,families:mapped};
    return Object.freeze({ok:true,...noWrite,scope:'supplied-native-holders-and-verified-households',
      reviewedRecords:native.links.length,reviewedHouseholds:mapped.length,
      reviewedReferences:coverage.reviewedReferences,distinctBuildings:coverage.distinctBuildings,
      ownerPlan:key=>key===migrationReviewAuthority?structuredClone(result):null});
  }catch(e){return denied(e instanceof Denied?e.message:'holder-source-unavailable')}
}
