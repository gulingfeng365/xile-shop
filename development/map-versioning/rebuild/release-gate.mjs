// #32 owner adapter. No network client, signatures, credentials, activation
// route or default publisher. The CLI below is a local preflight only.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual as equal} from 'node:util';
import {requirePin} from '../../../site/city2d-map-contract.js';
import {districtPath,hash,readArtifact,sha} from './artifact.mjs';
import {reviewWorkerArtifacts} from './worker-bundle-artifact.mjs';
import {verifyWorkerBundle} from './worker-bundle.mjs';
import {reviewRegionalIdentity} from './compat-ledger.mjs';
import {PositionContinuityError,verifyPositionContinuityReceipt} from './release-gate-position-continuity.mjs';

const categories=['poses','addresses','families','titles','leases','parking'];
const owners=['map-owner','B','C','D','E','F','rights-holder','H','publisher'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(s);
const ordered=list=>[...list].sort();
const sameSet=(a,b)=>Array.isArray(a)&&equal(ordered(a),ordered(b));
const freeze=x=>{
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){
    Object.freeze(x);
    for(const v of Object.values(x))freeze(v);
  }
  return x;
};
class Blocked extends Error {}
const check=(ok,code)=>{if(!ok)throw new Blocked(code)};
const fail=(reason,attempted=false)=>freeze({ok:false,reason,attempted,confirmed:false,
  releaseApproved:false,authorizesWrite:false});
const select=(row,fields)=>Object.fromEntries(fields.map(k=>[k,row[k]]));

// A roster is the original holder's exact code and binding observation.
// Only digests and counts enter this process, never the private settings.
// Reuse the owner handoff's retained signed assets requirement. A public
// version label, truncated script hash or local branch is insufficient.
function worker(row) {
  const hashes=['modulesDigest','bindingsDigest','routesDigest','assetTreeDigest','signedAssetsDigest'];
  check(row&&id(row.version)&&positive(row.modules)&&positive(row.bindings)&&
    hashes.every(k=>digest(row[k]))&&row.signedAssets===66&&row.signedAssetsVerified===true,
    'unverified-worker-or-bindings');
  // A stored main module (or the last uploaded settings) says nothing about
  // the effective schedules and expiring controls. The existing publisher
  // must verify these against the active resource owner on every observation,
  // including a rollback. Never recreate an expired control from a snapshot.
  check(row.activeResourcesVerified===true&&digest(row.resourcesDigest),
    'active-resources-unconfirmed');
  check(row.bundleDigest===null&&row.pin===null||digest(row.bundleDigest)&&row.pin,
    'unverified-worker-map');
  if(row.pin)requirePin(row.pin);
  return select(row,['version','modules','bindings','signedAssets',...hashes,'resourcesDigest','bundleDigest','pin']);
}
function current(outcome,service) {
  const live=outcome?.versions;
  check(outcome?.service===service&&Array.isArray(live)&&live.length===1&&live[0]?.percentage===100&&
    live[0].version_id===outcome.worker?.version,'live-head-unconfirmed');
  return worker(outcome.worker);
}
async function pair(source,bundle,bundleDigest,undo) {
  check(source?.rollbackRestorable===true&&source?.candidateStaged===true,'rollback-or-staged-target-unavailable');
  // A manifest in storage does not prove the district objects arrived.
  // The staging owner must report actual readbacks, not expected hashes.
  // Loss of a new resource must not disable a known-good rollback.
  if(!undo){
    const rows=source.stagedAssets;
    check(Array.isArray(rows)&&rows.length===bundle.resources.length,'map-readback-missing');
    const files=new Map(rows.map(row=>[row.path,row]));
    for(const ref of bundle.resources){
      const path=bundle.prefix+ref.path,row=files.get(path);
      check(row&&files.delete(path)&&row.digest===ref.digest&&row.bytes===ref.bytes,'staged-map-mismatch');
    }
    check(!files.size,'unexpected-staged-map');
  }
  const before=worker(source.rollback),after=worker(source.candidate);
  check(after.version!==before.version&&equal(after.pin,bundle.pin)&&after.bundleDigest===bundleDigest&&
    after.signedAssetsDigest===before.signedAssetsDigest&&
    after.bindingsDigest===before.bindingsDigest&&after.bindings===before.bindings&&
    after.resourcesDigest===before.resourcesDigest,'worker-target-drift');
  check(source.sceneOwnerVerified===true&&source.sameOriginRoutesVerified===true&&
    source.untouchedCodeVerified===true&&source.authoritativeSaveRecoveryVerified===true&&
    digest(source.sceneOwnerDigest)&&digest(source.recoveryDigest),'formal-integration-unavailable');
  let checked;
  try {checked=await reviewWorkerArtifacts(bundle,source.codeOnly)}
  catch {throw new Blocked('original-artifact-review-failed')}
  for(const [record,verified] of [[before,checked.before],[after,checked.after]])
    check(equal(select(record,Object.keys(verified)),verified),'unexpected-worker-artifact');
  return {before,after,reviewedDeltaDigest:checked.reviewedDeltaDigest,
    sceneOwnerDigest:source.sceneOwnerDigest,recoveryDigest:source.recoveryDigest};
}

// The full verifier sums integer geometry before converting to square
// metres. Use that reader's rounding tolerance for area fields ONLY.
// Source bytes and both review reports remain pinned exactly.
function sameSummary(a,b,key='') {
  if(a&&typeof a==='object')return !!b&&typeof b==='object'&&
    sameSet(Object.keys(a),Object.keys(b))&&Object.keys(a).every(k=>sameSummary(a[k],b[k],k));
  return key.endsWith('M2')?Number.isFinite(a)&&Number.isFinite(b)&&
    Math.abs(a-b)<=.00001+Math.abs(a)*1e-11:a===b;
}
function reports(geometry,compatibility,bundle,manifest) {
  check(geometry instanceof Uint8Array,'geometry-report-required');
  const g=JSON.parse(geometry);
  const {districts,cities,states,settlements,housing,services,streets}=g;
  check(g.ok===true&&g.externalPinMatched===true&&equal(g.pin,bundle.pin)&&g.unitsPerMetre===24&&
    (!manifest.summary.streets.regionalLines||g.baselineVerified===true)&&
    districts===296&&cities===63&&states===12&&settlements===18138&&
    g.parcels===streets?.buildings&&g.entrances===g.parcels&&g.newDoors+g.oldDoors===g.parcels&&
    g.parking===streets?.parking&&g.blocks===streets?.blocks&&positive(g.oldHomeKeys)&&
    g.oldHomeKeys===manifest.sourceSurvey.homeKeys&&g.oldDoors===manifest.sourceSurvey.housing+manifest.sourceSurvey.services&&
    g.liveRightsVerified===false&&g.releaseApproved===false&&g.writes===0&&g.authorizesWrite===false&&
    hash(manifest.summary)===bundle.summaryDigest&&equal(g.sourceSurvey,manifest.sourceSurvey)&&
    sameSummary({districts,cities,states,settlements,housing,services,streets},manifest.summary),
    'incomplete-geometry-review');
  check(compatibility instanceof Uint8Array,'compatibility-report-required');
  const c=JSON.parse(compatibility);
  check(equal(c.pin,bundle.pin)&&c.districts===296&&c.sourceRevision===bundle.sourceRevision&&
    (!manifest.summary.streets.regionalLines||c.externalPinMatched===true)&&
    c.sourceManifestDigest===bundle.sourceManifestDigest&&c.doors===g.oldDoors&&c.oldHomeKeys===g.oldHomeKeys&&
    nat(c.restorableFloors)&&c.restorableFloors>=c.doors&&nat(c.stationFacadeOnlyFloors)&&
    c.oldFloors===c.restorableFloors+c.stationFacadeOnlyFloors&&
    c.syntheticRoundTrips===c.doors+c.restorableFloors+c.oldHomeKeys&&
    nat(c.designBaysAtLegacyBuildings)&&c.designBaysAtLegacyBuildings>=c.doors&&c.designBaysAtLegacyBuildings<=g.parking&&
    c.retainedStationEntrances===(streets.terminalDoors??0)&&
    c.marketListings===g.sourceSurvey?.marketListings&&c.oldRuralBuildings===g.sourceSurvey?.rural&&
    c.completeProceduralEnumeration===g.sourceSurvey.completeProceduralEnumeration&&
    c.verifiedLivePositions===null&&c.verifiedTitles===null&&c.verifiedLeases===null&&c.verifiedVehicleAssignments===null&&
    c.writes===0&&c.authorizesWrite===false,'incomplete-compatibility-review');
  return {geometryDigest:sha(geometry),compatibilityDigest:sha(compatibility)};
}

// reviewAddressCoverage and reviewHolderMigration explicitly cover supplied
// records only. The original owners must reconcile their complete native,
// external and procedural sources and the recovery inventory at ONE head.
function rights(row,bundle,action,regional) {
  check(row?.direction===action&&row.complete===true&&row.allPrivateSavesVerified===true&&
    equal(row.pin,bundle.pin)&&row.sourceRevision===bundle.sourceRevision&&sameSet(row.districtIds,bundle.districtIds)&&
    row.missingBuildings===0&&row.unresolved===0&&row.conflicts===0&&row.proceduralReferencesVerified===true&&
    id(row.epochId)&&nat(row.epochAt)&&positive(row.worldVersion)&&nat(row.worldMs)&&
    digest(row.geometryDigest)&&digest(row.sourceInventoryDigest)&&digest(row.recoveryInventoryDigest),
    'incomplete-rights-or-recovery');
  const counts={};
  for(const category of categories){
    const v=row.counts?.[category];
    check(nat(v?.source)&&v.source===v.verified&&v.source===v.mapped&&v.source===v.recoverable&&
      digest(v.inventoryDigest),'unreconciled-'+category);
    counts[category]=select(v,['source','verified','mapped','recoverable','inventoryDigest']);
  }
  const retired=verifyRetiredParking(row,regional),supplements=verifySupplementalInventory(row,regional);
  return {...select(row,['epochId','epochAt','worldVersion','worldMs','geometryDigest',
    'sourceInventoryDigest','recoveryInventoryDigest']),counts,...(retired?{retiredParking:retired}:{}),
    ...(supplements?{supplements}:{})};
}

// The national rights holder accounts for the union of procedural source
// references and all previously reserved aliases, including expired tenures.
// No private door, unit, title, save or vehicle record enters release scope.
export function verifySupplementalInventory(row,regional) {
  const s=row?.supplements;
  if(!regional&&s==null)return null;
  check(s?.complete===true&&s.sourceInventoryDigest===row.sourceInventoryDigest&&
    s.recoveryInventoryDigest===row.recoveryInventoryDigest&&
    digest(s.sourceInventoryDigest)&&digest(s.recoveryInventoryDigest)&&
    nat(s.unindexed)&&s.unindexed<=row.counts?.addresses?.source&&
    (!regional||s.unindexed<=regional.newDoors)&&nat(s.retained)&&nat(s.proposed)&&
    s.unindexed===s.retained+s.proposed&&
    s.vacantVerified===s.proposed&&s.mapped===s.unindexed&&s.uniqueTargets===s.unindexed&&
    s.recoverable===s.unindexed&&s.reassigned===0&&s.conflicts===0&&s.unresolved===0&&
    (row.direction!=='rollback'||s.proposed===0)&&
    (s.unindexed===0?s.planDigest===null:digest(s.planDigest)),'unreconciled-supplemental-addresses');
  return select(s,['unindexed','retained','proposed','vacantVerified','mapped','uniqueTargets','recoverable',
    'reassigned','conflicts','unresolved','planDigest']);
}

// A station is not occupancy evidence. If the physical check finds no lost
// ordinal, the ordinary nationwide parking reconciliation is sufficient.
export function verifyRetiredParking(row,regional) {
  if(!regional||regional.retiredParking===0)return null;
  const p=row?.retiredParking;
  check(positive(regional.retiredParking)&&equal(p?.basePin,regional.basePin)&&
    p?.bayDigest===regional.retiredParkingDigest&&p.verified===regional.retiredParking&&
    p.inventoryDigest===row.counts?.parking?.inventoryDigest&&digest(p.inventoryDigest)&&
    p.held===0&&p.occupied===0&&p.unresolved===0&&digest(p.verificationDigest),'unverified-retired-parking');
  return select(p,['basePin','bayDigest','verified','inventoryDigest','held','occupied','unresolved','verificationDigest']);
}

const invoke=async(fn,scope,reason)=>{
  check(typeof fn==='function',reason);
  try{return structuredClone(await fn(scope))}catch{throw new Blocked(reason)}
};

// The owner verifies the EXISTING #32 slot and the original review receipts.
// Scope binds every reviewed byte, complete inventories and both Worker
// versions. Never accept a receipt merely because it is self-consistent.
async function approval(owner,scope,rehearsal) {
  const proof=await invoke(owner.verifyReview,scope,'owner-review-required');
  check(proof?.status===(rehearsal?'isolated-rehearsal':'formal-acceptance-verified')&&
    proof.scopePinDigest===hash(scope)&&proof.direction===scope.direction&&proof.queue===32&&
    proof.exclusiveSlot===true&&digest(proof.slotDigest)&&digest(proof.receiptDigest)&&
    proof.specialReviewVerified===true&&proof.browserAcceptanceVerified===true&&
    proof.publicationScopeVerified===true&&sameSet(proof.districtIds,scope.districtIds)&&
    sameSet(proof.authorities,owners),'unverified-release-scope');
  // The authenticated owner must explicitly bind the original owner's
  // aggregate to the same formal review and durable position-inventory fence.
  if(scope.positionContinuity)check(proof.positionContinuityFenceVerified===true&&
    proof.positionContinuityDigest===hash(scope.positionContinuity),'unverified-position-continuity-fence');
  return select(proof,['scopePinDigest','slotDigest','receiptDigest',
    ...(scope.positionContinuity?['positionContinuityDigest','positionContinuityFenceVerified']:[])]);
}

// Rehearse, inspect and activate can repeat the same physical comparison.
// The Worker verifier rechecks every target byte on each attempt. Reuse
// the comparison only after authenticating the full source again too.
let priorComparison;
function checkRegional(baseRoot,root,expected){
  const book=JSON.parse(readFileSync(new URL('./regional-ledger.json',import.meta.url)));
  if(equal(expected,priorComparison?.pin)&&hash(book)===priorComparison.ledgerDigest){
    const base=readArtifact(baseRoot,priorComparison.basePin);
    base.directory();
    for(const ref of base.manifest.districts){
      const raw=readFileSync(districtPath(baseRoot,ref.id));
      check(raw.length===ref.bytes&&sha(raw)===ref.digest,'regional-identity-unconfirmed');
    }
    return priorComparison;
  }
  return priorComparison=freeze(reviewRegionalIdentity({baseRoot,root,expected,book}));
}

// No arguments to activate or rollback can override a reviewed target.
// The injected compareAndSwap is the existing authenticated release owner.
// It must recheck the current head, exclusive slot, scope, immutable recovery
// point, rights fence, and formal activation's position-inventory fence in
// its single, durable, idempotent operation. An
// ambiguous outcome is never retried or silently reversed.
export function createReleaseGate({root,expected,bundleDigest,geometry,compatibility,regionalBase,owner,
  rehearsal=false}={}) {
  const pinned=freeze(structuredClone(expected));
  const reportGeometry=geometry&&Buffer.from(geometry),reportCompatibility=compatibility&&Buffer.from(compatibility);
  const service=rehearsal?'isolated-memory':'xile-world63-official';
  const target={root,expected:pinned,bundleDigest};
  const attempted=new Set();
  let busy=false,applied=null,uncertain=false;
  async function readHead(scope) {
    return current(await invoke(owner?.readOfficial,scope,'live-head-unconfirmed'),service);
  }
  async function run(direction,apply) {
    if(busy)return fail('release-pending');
    if(uncertain)return fail('outcome-unconfirmed');
    if(attempted.has(direction))return fail('already-attempted');
    busy=true;
    let sent=false;
    try{
      check(['activate','rollback'].includes(direction),'invalid-direction');
      const undo=direction==='rollback';
      // A confirmed known-good rollback must still be possible after loss
      // of a candidate file. Keep the checked scope, not copies of user data.
      check(!undo||applied||typeof owner?.readConfirmedActivation==='function','confirmed-activation-required');
      let bundle,checks;
      if(undo&&applied)({bundle,checks}=applied);
      else{
        try{bundle=await verifyWorkerBundle(target)}catch{throw new Blocked('bundle-unverified')}
        const {manifest}=readArtifact(join(root,'map'),pinned);
        checks=reports(reportGeometry,reportCompatibility,bundle,manifest);
        const lines=manifest.districts.flatMap(d=>d.lines??[]).filter(id=>id.startsWith('xlr-'));
        if(lines.length||manifest.summary.streets.regionalLines){
          check(lines.length===manifest.summary.streets.regionalLines&&regionalBase,'regional-baseline-required');
          try{
            checks.regional=checkRegional(regionalBase,join(root,'map'),pinned);
          }catch{throw new Blocked('regional-identity-unconfirmed')}
        }
      }
      const scope=freeze({service,queue:32,direction,pin:bundle.pin,bundleDigest,mapDigest:bundle.mapDigest,
        directoryDigest:bundle.directoryDigest,districtDigest:bundle.districtDigest,
        districtIds:ordered(bundle.districtIds),sourceRevision:bundle.sourceRevision,...checks});
      const observe=async()=>{
        const live=await readHead(scope);
        const pairRecord=await pair(await invoke(owner?.readTargets,scope,'worker-targets-required'),bundle,bundleDigest,undo);
        const {before,after}=pairRecord;
        check(equal(live,undo?after:before),'unexpected-live-version');
        // After a process restart the original publisher can supply its
        // acknowledged activation, bound to this exact reviewed pair. A
        // local history file or a newly chosen rollback target cannot.
        let priorOperation;
        if(undo){
          if(applied){
            check(equal(applied.pairRecord,pairRecord),'rollback-target-drift');
            priorOperation=applied.operationId;
          }else{
            const ack=await invoke(owner.readConfirmedActivation,freeze({...scope,...pairRecord}),
              'confirmed-activation-required');
            check(ack?.status===(rehearsal?'isolated-activation':'verified-confirmed-activation')&&
              ack.service===service&&ack.bundleDigest===bundleDigest&&ack.pairDigest===hash(pairRecord)&&
              digest(ack.operationId),'confirmed-activation-required');
            priorOperation=ack.operationId;
          }
        }
        const inventory=rights(await invoke(owner?.readRights,scope,'rights-owner-required'),bundle,direction,checks.regional);
        const ownerScope=freeze({...scope,...pairRecord,inventory,...(undo?{priorOperation}:{})});
        // This blocks only an unproved NEW map activation, never a normal
        // character save, movement, or the existing known-good rollback.
        // Both before/after observations independently verify the receipt.
        const positionContinuity=!rehearsal&&!undo?verifyPositionContinuityReceipt(
          await invoke(owner?.readPositionContinuity,ownerScope,'position-owner-continuity-required'),
          ownerScope):null;
        const evidence=positionContinuity?freeze({...ownerScope,positionContinuity}):ownerScope;
        const proof=await approval(owner,evidence,rehearsal);
        return freeze({evidence,proof,pairRecord});
      };
      const first=await observe();
      check(typeof owner.compareAndSwap==='function','original-publisher-required');
      if(!apply)return freeze({ok:true,attempted:false,confirmed:false,scopePinDigest:first.proof.scopePinDigest,
        rehearsal,releaseApproved:false,authorizesWrite:false});
      if(!undo){
        try{
          await verifyWorkerBundle(target);
          if(checks.regional)check(equal(checkRegional(regionalBase,join(root,'map'),pinned),checks.regional),
            'regional-identity-unconfirmed');
        }catch{throw new Blocked('bundle-changed')}
      }
      check(equal(first,await observe()),'release-evidence-changed');
      const {pairRecord,evidence,proof}=first;
      const destination=undo?pairRecord.before:pairRecord.after;
      attempted.add(direction);sent=true;
      const receipt=await owner.compareAndSwap(freeze({evidence,proof,expected:undo?pairRecord.after:pairRecord.before,
        destination,operationId:proof.scopePinDigest}));
      check(receipt?.confirmed===true&&receipt.operationId===proof.scopePinDigest&&
        receipt.version===destination.version&&
        (!evidence.positionContinuity||(receipt.positionContinuityFenceVerified===true&&
          receipt.positionContinuityDigest===proof.positionContinuityDigest))&&
        equal(await readHead(scope),destination),'outcome-unconfirmed');
      if(!undo)applied={bundle,checks,pairRecord,operationId:proof.scopePinDigest};
      return freeze({ok:true,confirmed:true,attempted:true,direction,rehearsal,
        version:destination.version,pin:destination.pin,scopePinDigest:proof.scopePinDigest,
        requiresOfficialAcceptance:!rehearsal,authorizesWrite:false});
    }catch(e){
      if(sent)uncertain=true;
      return fail(sent?'outcome-unconfirmed':(e instanceof Blocked||e instanceof PositionContinuityError)?e.message:'unavailable-evidence',sent);
    }finally{busy=false}
  }
  return Object.freeze({inspect:()=>run('activate',false),activate:()=>run('activate',true),
    inspectRollback:()=>run('rollback',false),rollback:()=>run('rollback',true)});
}

// Local inspection accepts no executable adapter and cannot invoke a switch.
if(import.meta.main){
  const [root,file,bundleDigest,g,c,regionalBase]=process.argv.slice(2);
  check(root&&file&&digest(bundleDigest),'DIRECTORY PIN_FILE BUNDLE_DIGEST [GEOMETRY_REPORT COMPATIBILITY_REPORT REGIONAL_BASE]');
  const gate=createReleaseGate({root,expected:JSON.parse(readFileSync(file)),bundleDigest,
    geometry:g&&readFileSync(g),compatibility:c&&readFileSync(c),regionalBase});
  const result=await gate.inspect();
  console.log(JSON.stringify(result,null,2));
  if(!result.ok)process.exitCode=2;
}
