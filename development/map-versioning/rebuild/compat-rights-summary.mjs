// Trusted owner-process adapter for release-gate owner.readRights(scope).
// No HTTP entry, database access or signing. Receipts must already have
// independent domain-owner provenance; a matching count is never proof.
import {mapFormat,requirePin,requireId} from '../../../site/city2d-map-contract.js';
import {sameRecord as equal} from './json-equal.mjs';
import {migrationReviewAuthority} from './compat-owner.mjs';
import {reviewHolderMigration} from './compat-holders.mjs';
import {verifyRetiredParking,verifySupplementalInventory} from './release-gate.mjs';

const categories=Object.freeze(['poses','addresses','families','titles','leases','parking']);
const stages=Object.freeze(['source','verified','mapped','recoverable']);
const pinKeys=Object.freeze([...Object.keys(mapFormat),'revision','manifestDigest']);
const frameKeys=['epochId','epochAt','worldVersion','worldMs','geometryDigest'];
const receiptKeys=['count','identityDigest','evidenceDigest','complete'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const shape=(x,keys)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
// Only this aggregate boundary needs the strict shape. The game's shared
// requirePin deliberately accepts richer internal version objects.
const publicPin=p=>shape(p,pinKeys)&&requirePin(p)===p;
const frameOf=x=>Object.fromEntries(frameKeys.map(k=>[k,x?.[k]]));
const validFrame=f=>shape(f,frameKeys)&&requireId(f.epochId)===f.epochId&&nat(f.epochAt)&&
  nat(f.worldVersion)&&f.worldVersion>0&&nat(f.worldMs)&&digest(f.geometryDigest);
const districts=x=>Array.isArray(x)&&x.length===296&&new Set(x).size===296&&x.every(id=>requireId(id)===id);
const sameDistricts=(a,b)=>districts(a)&&districts(b)&&equal([...a].sort(),[...b].sort());
const empty=()=>Object.fromEntries(categories.map(c=>[c,Object.fromEntries(stages.map(s=>[s,null]))]));
const denial=(reason,counts=empty())=>({ok:false,complete:false,allPrivateSavesVerified:false,
  proceduralReferencesVerified:false,writes:0,authorizesWrite:false,reason,counts});
const select=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const topKeys=['frame','pin','direction','sourceRevision','districtIds','complete','allPrivateSavesVerified',
  'proceduralReferencesVerified','missingBuildings','unresolved','conflicts','sourceInventoryDigest',
  'recoveryInventoryDigest','categories','retiredParking','supplements'];
const parkingKeys=['basePin','bayDigest','verified','inventoryDigest','held','occupied','unresolved','verificationDigest'];
const supplementalKeys=['complete','sourceInventoryDigest','recoveryInventoryDigest','unindexed','retained','proposed',
  'vacantVerified','mapped','uniqueTargets','recoverable','reassigned','conflicts','unresolved','planDigest'];

function aggregateOnly(row){
  if(!shape(row?.categories,categories))return false;
  for(const item of Object.values(row.categories)){
    if(!shape(item,[...stages,'inventoryDigest']))return false;
    for(const stage of stages)if(item[stage]!=null&&!shape(item[stage],receiptKeys))return false;
  }
  return true;
}
function validEnvelope(row,scope,frame){
  return shape(row,topKeys)&&equal(row.frame,frame)&&equal(row.pin,scope.pin)&&
    row.direction===scope.direction&&row.sourceRevision===scope.sourceRevision&&
    sameDistricts(row.districtIds,scope.districtIds)&&aggregateOnly(row)&&
    (row.retiredParking==null||(shape(row.retiredParking,parkingKeys)&&publicPin(row.retiredParking.basePin)))&&
    (row.supplements==null||shape(row.supplements,supplementalKeys));
}
function stageValid(v){
  return shape(v,receiptKeys)&&nat(v.count)&&digest(v.identityDigest)&&digest(v.evidenceDigest)&&
    typeof v.complete==='boolean';
}
// Only call with envelope already authenticated by the original owner.
// Stage receipts identify the same canonical set of source records, not
// target IDs (an independently verified relocation may change a target).
function summarize(row,scope,frame){
  const counts=empty();
  let reason=null;
  for(const category of categories){
    const item=row.categories[category];
    if(!shape(item,[...stages,'inventoryDigest'])){
      reason??='unreconciled-'+category;continue;
    }
    const values=[];
    for(const stage of stages){
      const value=item[stage];
      if(!stageValid(value)){reason??='unreconciled-'+category;continue}
      counts[category][stage]=value.count;
      values.push(value);
    }
    if(values.length!==stages.length||values.some(v=>!v.complete||
        v.count!==values[0].count||v.identityDigest!==values[0].identityDigest)||
        !digest(item.inventoryDigest)){
      reason??='unreconciled-'+category;
    }else counts[category].inventoryDigest=item.inventoryDigest;
  }
  if(reason)return denial(reason,counts);
  if(row.complete!==true||row.allPrivateSavesVerified!==true||row.proceduralReferencesVerified!==true||
     row.missingBuildings!==0||row.unresolved!==0||row.conflicts!==0||
     !digest(row.sourceInventoryDigest)||!digest(row.recoveryInventoryDigest))
    return denial('incomplete-rights-or-recovery',counts);
  const summary={ok:true,complete:true,allPrivateSavesVerified:true,proceduralReferencesVerified:true,
    missingBuildings:0,unresolved:0,conflicts:0,writes:0,authorizesWrite:false,
    direction:scope.direction,pin:structuredClone(scope.pin),sourceRevision:scope.sourceRevision,
    districtIds:[...scope.districtIds].sort(),...frame,
    sourceInventoryDigest:row.sourceInventoryDigest,recoveryInventoryDigest:row.recoveryInventoryDigest,counts};
  // Reuse the release gate's existing supplemental/retired rights rules.
  const proof={...summary,retiredParking:row.retiredParking,supplements:row.supplements};
  try{
    const parking=verifyRetiredParking(proof,scope.regional);
    const supplements=verifySupplementalInventory(proof,scope.regional);
    if(parking)summary.retiredParking=parking;
    if(supplements)summary.supplements={...supplements,complete:true,
      sourceInventoryDigest:summary.sourceInventoryDigest,recoveryInventoryDigest:summary.recoveryInventoryDigest};
    return summary;
  }catch{return denial('unreconciled-supplemental-or-retired-inventory',counts)}
}

// readFrame(scope) is the existing trusted epoch/version/geometry read.
// readReceipts(frame,pin,scope) must read current, independently verified
// aggregate receipts only, including the original completeness/recovery
// proofs; it is not allowed to enumerate private records into this adapter.
// verifyReceipts must authenticate every supplied stage and coverage claim
// against the responsible original owner, not merely confirm its format.
// Neither dependency is provided by a public user, nor synthesized here.
// Lack of those capabilities means owner.readRights cannot authorize.
export function createOwnerRightsSummary({readFrame,authorizeRead,readReceipts,verifyReceipts}={},authority){
  if(authority!==migrationReviewAuthority)return null;
  if(![readFrame,authorizeRead,readReceipts,verifyReceipts].every(f=>typeof f==='function'))
    return async()=>denial('owner-receipts-unavailable');
  return async function readRights(scope){
    try{
      scope=structuredClone(scope);
      if(!scope||!['activate','rollback'].includes(scope.direction)||
         !requireId(scope.sourceRevision)||!districts(scope.districtIds)||!publicPin(scope.pin)||
         (scope.regional?.basePin!=null&&!publicPin(scope.regional.basePin)))
        return denial('invalid-release-scope');
      const frame=frameOf(await readFrame(scope));
      if(!validFrame(frame))return denial('invalid-owner-frame');
      if(await authorizeRead(frame,scope.pin)!==true)return denial('review-not-authorized');
      const read=async()=>{
        const row=structuredClone(await readReceipts(frame,scope.pin,scope));
        if(!validEnvelope(row,scope,frame))return null;
        // Do not expose even partial numeric claims from an unverified receipt.
        return await verifyReceipts(row,frame,scope.pin,scope)===true?row:null;
      };
      const first=await read();
      if(!first)return denial('owner-receipts-unverified');
      const second=await read();
      // Same-clock occupancy/rights changes can invalidate an inventory.
      // Re-read its complete authenticated receipt as well as the frame.
      const after=frameOf(await readFrame(scope));
      if(!second||!equal(first,second)||!equal(frame,after)||
         await authorizeRead(frame,scope.pin)!==true)
        return denial('owner-inventory-changed');
      return summarize(first,scope,frame);
    }catch{return denial('owner-source-unavailable')}
  };
}

// Existing holder review covers supplied records, not the nationwide source
// inventory. Count its actual verified/mapped plan inside the original
// authority, without exposing holder keys, homes, or rollback payloads.
// In particular coverage.reviewedReferences is not a distinct-address count.
export async function reviewSuppliedHolderCounts(options,authority){
  if(authority!==migrationReviewAuthority)return denial('owner-required');
  const review=await reviewHolderMigration(options,authority);
  if(!review.ok)return denial('supplied-holder-review-incomplete');
  try{
    const privatePlan=review.ownerPlan(authority);
    const {plan,holders,families}=privatePlan;
    const counts=empty();
    function keys(rows,key){
      if(!Array.isArray(rows))throw Error('missing reviewed records');
      const out=rows.map(r=>r[key]);
      if(out.some(id=>typeof id!=='string'||!id.length)||new Set(out).size!==out.length)
        throw Error('duplicate or invalid reviewed record');
      return out.sort();
    }
    const compare=(category,verified,mapped)=>{
      if(!equal(verified,mapped))throw Error('review identity mismatch');
      counts[category].verified=verified.length;
      counts[category].mapped=mapped.length;
    };
    const supplied=plan.rollback?.original;
    for(const [category,kind,field] of [['poses','actor','actors'],['titles','title','titles'],
        ['leases','lease','leases'],['parking','parking','parkingAssignments']])
      if(Array.isArray(supplied?.[field]))
        compare(category,keys(holders.filter(h=>h.kind===kind),'id'),keys(plan[field],'id'));
    // Mapped family/explicit address rows already passed the holder and
    // projection checks. A missing source is not a verified empty source.
    // Unknown external address references are never counted as addresses.
    if(Array.isArray(supplied?.addresses)){
      const addresses=keys(plan.addresses,'address');compare('addresses',addresses,addresses);
    }
    if(options?.families){
      const households=keys(families,'householdId');compare('families',households,households);
    }
    return {...denial('full-source-and-recovery-proofs-required',counts),scope:'supplied-holder-review-only',
      reviewedReferences:review.reviewedReferences};
  }catch{return denial('supplied-holder-plan-inconsistent')}
}
