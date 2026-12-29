// Server-only preflight. Supply the original owners' authenticated readers,
// never a browser POST body. A successful comparison is private, read-only
// and limited to these records. It cannot activate the map or grant access.
import {apartment} from '../../../site/city2d-atlas.js';
import {fleet} from '../../../site/city2d-fleet.js';
import {streetStops} from '../../../site/city2d-geometry.js';
import {expectRevision,requireId,requirePin} from '../../../site/city2d-map-contract.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {residentialUnits} from '../../../site/city2d-residential-units.js';
import {models} from '../../../site/city2d-vehicles.js';
import {vehicleInstanceId} from '../../society/world63-registered-vehicle-key.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from '../../society/world63-residential-live-topology.mjs';
import {legalRegisteredPark} from '../../society/world63-vehicle-parking.mjs';

export const migrationReviewAuthority=Symbol('internal read-only migration review');
const denied=reason=>({ok:false,reason,writes:0,authorizesWrite:false});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fields=['epochId','epochAt','worldVersion','worldMs','geometryDigest'];
const atScope=(value,scope)=>fields.every(k=>value?.[k]===scope[k]);
const groups=[['actor','actors'],['title','titles'],['lease','leases'],['parking','parkingAssignments']];

// Check source-reader results against actual current works, frontages and
// development. A mounted rural source must still be present on the live map.
export function checkedSource(map,source) {
  if (!source || !Array.isArray(source.point)) return null;
  const {id,point}=source;
  if (source.core) return same(point,streetStops[id]?.slice(0,2)) ? source : null;
  const tile=map.at(...point);
  if (!same(point,tile?.stops?.[id]?.slice(0,2))) return null;
  if (source.marker===true) return tile.terminal || tile.avenue?.station || tile.subway ? source : null;
  const matches=tile.lots.filter(l=>l.plotId===id), lot=matches[0];
  if (matches.length!==1 || lot.closed || lot.site || lot.use!==(source.originalUse??source.use) ||
      lot.facing!==source.facing || (lot.tower?.floors??lot.residentialFloors??lot.levels??null)!==source.levels ||
      !same(source.rect,[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint])) return null;
  if (source.use==='residential' && !same([...residentialUnits(lot)].map(u=>u.home),source.keys)) return null;
  return source;
}

function originalParking(map,row) {
  const p=row.vehicleParking;
  if (!vehicleInstanceId(row.vehicleId) || row.vehicleId!==row.vehicleInstanceId ||
      !Number.isSafeInteger(row.model) || !Number.isSafeInteger(row.city) || row.city<0 || row.city>62 ||
      p?.status!=='parked' || p.pickup || !p.pose) return false;
  const old=legalRegisteredPark(map,row,p.pose);
  return old?.kind===p.kind && old?.key===p.key && old?.key===row.parkingId;
}

// readBatch(scope,pin) and readRecord(kind,id,scope,pin) are independent,
// already authorized domain reads. Each must return {scope,batch} or
// {scope,record}, respectively. The parking owner's record must bind both
// the old key and the approved proposed target key on this revision.
export async function reviewOwnerMigration({env,scope,pin,readPin,sourceRevision,
  authorizeRead,readBatch,readRecord,legacy,...geometry}={},authority) {
  if (authority!==migrationReviewAuthority) return denied('owner-required');
  try {
    const expected=Object.freeze(structuredClone(requirePin(pin)));
    const frame=Object.freeze(Object.fromEntries(fields.map(k=>[k,scope[k]])));
    if (!requireId(sourceRevision) || typeof readPin!=='function' ||
        await authorizeRead(frame,expected)!==true) return denied('review-not-authorized');
    expectRevision(readPin(),expected);
    const readWorld=()=>readResidentialWorldGeometry(env,frame,residentialWorldGeometryAuthority);
    const before=await readWorld();
    if (!before || !atScope(before,frame)) return denied('source-frame-mismatch');
    const {map}=before, topology=map.busGroundRevision();
    const result=await readBatch(frame,expected);
    if (!atScope(result?.scope,frame) || result.batch?.sourceRevision!==sourceRevision)
      return denied('inventory-frame-mismatch');
    const batch=structuredClone(result.batch), verified=new Map();
    for (const [kind,field] of groups) {
      const rows=batch[field]??[];
      if (!Array.isArray(rows)) return denied('invalid-inventory');
      for (const row of rows) {
        const key=kind+'/'+requireId(row?.id);
        if (verified.has(key)) return denied('duplicate-record');
        const current=await readRecord(kind,row.id,frame,expected);
        if (!atScope(current?.scope,frame) || !same(row,current?.record))
          return denied('record-changed');
        if (kind==='parking' && !originalParking(map,row)) return denied('old-parking-unverified');
        verified.set(key,JSON.stringify(row));
      }
    }
    const reader=createRebuildCompatibility({...geometry,pin:expected,readPin,sourceRevision,
      marketDoor:n=>apartment(n).id,
      legacy:id=>checkedSource(map,legacy(id,map)),terminal:id=>originalTerminal(map,id),
      verifyRecord:(kind,r)=>verified.get(kind+'/'+r.id)===JSON.stringify(r),
      vehicleSize:r=>models[fleet[r.model]?.[4]]?.slice(0,2)
    });
    const plan=reader.planMigration(batch);
    if (!plan.ok) return plan;
    // A parking owner, registration or lease can change without a tick of
    // the public world. Re-read independent records and the complete batch,
    // including additions/deletions, before exposing even a read-only plan.
    for (const [kind,field] of groups) for (const row of batch[field]??[]) {
      const current=await readRecord(kind,row.id,frame,expected);
      if (!atScope(current?.scope,frame) || !same(row,current?.record)) return denied('record-changed');
    }
    const latest=await readBatch(frame,expected);
    if (!atScope(latest?.scope,frame) || !same(batch,latest.batch)) return denied('inventory-changed');
    if (await authorizeRead(frame,expected)!==true) return denied('review-not-authorized');
    const after=await readWorld();
    expectRevision(readPin(),expected);
    if (!after || !atScope(after,frame) || map.busGroundRevision()!==topology) return denied('source-frame-changed');
    return Object.freeze({...plan,scope:frame,coverage:'supplied-records-only'});
  } catch {return denied('owner-source-unavailable')}
}
