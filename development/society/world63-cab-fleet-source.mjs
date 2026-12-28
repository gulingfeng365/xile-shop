// Server-only, read-only evidence adapter for #627. The caller must supply
// a previously authenticated current actor frame, never a request body.
// R850 stores personal titles, not a taxi-company fleet licence. These
// observations expressly do not create an operational grant or a vehicle.
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {fleet} from '../../site/city2d-fleet.js';
import {licences} from '../../site/city2d-enterprise.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const clean=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/\s/.test(s);
const epochs=['national-initial-world.formal.v1','national-initial-world.formal.v2'];
const unknown=Object.freeze({operatorLicence:null,enterpriseVehicleTitle:null,driverAssignment:null,liveDispatchLease:null,authoritativePickup:null,formalFareReceipt:null});
const close=(code,evidence={})=>Object.freeze({ok:false,code,scope:'private-cab-fleet-source-observation-v1',readOnly:true,dispatchEligible:false,bookingEnabled:false,canBoard:false,canCharge:false,authority:unknown,evidence:Object.freeze(evidence)});
const frameValid=f=>f?.ok===true&&clean(f.actor?.uid)&&clean(f.actor.cid)&&nat(f.actor.generation)&&f.actor.generation>0&&nat(f.expectedVersion)&&f.expectedVersion>0&&epochs.includes(f.epoch?.id)&&nat(f.epoch.at)&&nat(f.clock?.worldMs)&&f.clock.paused===false;
// Two PK-bound rows (actor and actual employer) plus the existing two epoch
// receipt keys. No national vehicle/people scan, arbitrary lookup or write.
// Explicit generation is required here even if a legacy title reader accepts 1.
const sql=`WITH latest AS (
 SELECT request_id,command,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
SELECT w.version, json_extract(p.body,'$.caravan') AS title,
 json_extract(p.body,'$.work') AS work,
 json_extract(p.body,'$.role') AS role,
 CASE WHEN f.entity_id IS NOT NULL AND f.revision<=w.version AND json_type(f.body)='object'
   AND json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.sealed'),0)=0
   AND EXISTS(SELECT 1 FROM json_each(f.body,'$.staff') WHERE value=p.entity_id AND type='text')
   THEN json_extract(f.body,'$.sector') END AS workplaceSector,
 json_extract(f.body,'$.city') AS workplaceCity,
 json_extract(p.body,'$.suspended') AS suspended
FROM society_world w CROSS JOIN latest e
JOIN society_entities p ON p.kind='people' AND p.entity_id=? AND p.revision<=w.version
LEFT JOIN society_entities f ON f.kind='firms' AND json_type(p.body,'$.firm')='integer'
 AND f.entity_id=CAST(json_extract(p.body,'$.firm') AS TEXT)
WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2
 AND json_extract(w.body,'$.now')<=? AND e.command='initial-national-world' AND e.request_id=? AND e.world_ms=?
 AND json_extract(p.body,'$.cid')=? AND json_type(p.body,'$.generation')='integer'
 AND json_extract(p.body,'$.generation')=? AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.incident.stage'),'')!='dead'`;
export async function observeCabFleetSource(db,frame){
 if(!db?.prepare||!frameValid(frame))return close('authenticated-current-frame-required');
 // Snapshot the scalar authenticated frame before awaiting any reader.
 const f={ok:true,actor:{...frame.actor},expectedVersion:frame.expectedVersion,clock:{...frame.clock},epoch:{...frame.epoch}};
 const args=[f.actor.uid,f.expectedVersion,f.clock.worldMs,f.epoch.id,f.epoch.at,f.actor.cid,f.actor.generation];
 try{
  const r=await db.prepare(sql).bind(...args).first();
  if(!r||r.version!==f.expectedVersion)return close('current-actor-source-unverified');
  const key=await readRegisteredVehicleKey(db,f);
  // The key reader uses the same CAS version; re-read these bounded facts
  // afterwards. An owner head change or vanished identity means no evidence.
  const again=await db.prepare(sql).bind(...args).first();
  if(!again||JSON.stringify(r)!==JSON.stringify(again))return close('source-changed');
  let car=null;
  try{car=JSON.parse(r.title??'null')}catch{return close('invalid-personal-title')}
  const personal=!!(key&&car?.vehicleInstanceId===key.vehicleInstanceId&&car.city===key.city&&car.model===key.model&&fleet[key.model]);
  const park=car?.vehicleParking;
  // An actual stored marker is explicitly only a personal parking record,
  // not a currently empty taxi rank, occupied road pose or pickup receipt.
  const marker=personal&&park?.status==='parked'&&nat(park.revision)&&park.revision>0&&nat(park.at)&&park.at<=f.clock.worldMs&&
    ['depot','marked-street'].includes(park.kind)&&clean(park.key)&&Number.isSafeInteger(park.pose?.x)&&Number.isSafeInteger(park.pose?.y)&&Number.isFinite(park.pose?.angle);
  const employment=r.workplaceSector===8&&nat(r.role)&&r.role<5&&nat(r.workplaceCity)&&r.workplaceCity<63&&!r.suspended;
  let work=null;try{work=JSON.parse(r.work??'null')}catch{}
  const shift=employment&&work?.done===false&&nat(work.last)&&work.last<=f.clock.worldMs;
  // A roster / active work object is not a licensed assignment to a specific
  // vehicle; the actual enterprise catalogue contains only these unrelated
  // licences. No mutable extra JSON keys are accepted as a taxi licence.
  return close('formal-taxi-operator-fleet-authority-unavailable',{
   personalRegisteredTitle:personal?'verified-personal-title':'unknown',
   personalTenure:personal?key.tenure:null,
   storedPersonalParking:marker?'recorded-personal-marker':'unknown',
   transportWorkplace:employment?'recorded-active-employer-membership':'unknown',
   shiftRecord:shift?'recorded-work-object-not-duty-proof':'unknown',
   currentRegistryLicenceOffices:Object.freeze(licences.map(x=>x.office)),
   taxiOperatorRegistry:'not-implemented-in-current-owner-schema'
  });
 }catch{return close('source-unavailable')}
}
