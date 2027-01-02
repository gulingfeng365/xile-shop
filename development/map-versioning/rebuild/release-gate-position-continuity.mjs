import {isDeepStrictEqual as equal} from 'node:util';
import {hash} from './artifact.mjs';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(s);
const sameSet=(a,b)=>Array.isArray(a)&&equal([...a].sort(),[...b].sort());
const select=(row,fields)=>Object.fromEntries(fields.map(k=>[k,row[k]]));
export class PositionContinuityError extends Error {}
const check=(ok,reason)=>{if(!ok)throw new PositionContinuityError(reason)};
const freeze=x=>{
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){
    Object.freeze(x);
    for(const v of Object.values(x))freeze(v);
  }
  return x;
};

// Formal map replacement must preserve the original position owner's full
// save inventory. A public geometry review, sample of live motion heads,
// or a merely mapped/recoverable pose count is not that receipt. This
// validates an aggregate only; it has no save or publication authority.
export function verifyPositionContinuityReceipt(row,scope) {
  const fields=['format','scopeDigest','ownerEvidenceDigest','authenticatedPositionOwnerVerified',
    'complete','nonBlockingSaveVerified','counts','deferredGeometryEvidenceDigest'];
  const countFields=['source','verified','coordinatesExact','sceneFloorAnchorExact','stateExact',
    'compatibleGeometry','safeDeferredGeometry','relocated','reprojected','rejectedSaves',
    'frozenMovement','manualRecovery','unverified','pending'];
  const n=scope?.inventory?.counts?.poses?.source;
  const c=row?.counts;
  check(scope?.service==='xile-world63-official'&&scope.queue===32&&scope.direction==='activate'&&
    nat(n)&&digest(scope.inventory.counts.poses.inventoryDigest)&&
    id(scope.before?.version)&&id(scope.after?.version)&&scope.before.version!==scope.after.version&&
    digest(scope.bundleDigest)&&scope.pin&&
    sameSet(Object.keys(row??{}),fields)&&row.format==='world63-position-continuity-v1'&&
    row.scopeDigest===hash(scope)&&digest(row.ownerEvidenceDigest)&&
    row.authenticatedPositionOwnerVerified===true&&row.complete===true&&row.nonBlockingSaveVerified===true&&
    sameSet(Object.keys(c??{}),countFields)&&countFields.every(k=>nat(c[k])),
    'position-owner-continuity-required');
  check(['source','verified','coordinatesExact','sceneFloorAnchorExact','stateExact'].every(k=>c[k]===n)&&
    c.compatibleGeometry<=n&&c.safeDeferredGeometry===n-c.compatibleGeometry&&
    ['relocated','reprojected','rejectedSaves','frozenMovement','manualRecovery','unverified','pending'].every(k=>c[k]===0)&&
    (c.safeDeferredGeometry===0?row.deferredGeometryEvidenceDigest===null:digest(row.deferredGeometryEvidenceDigest)),
    'position-owner-continuity-incomplete');
  return freeze({...select(row,fields),counts:select(c,countFields)});
}

