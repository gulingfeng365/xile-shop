import assert from 'node:assert/strict';
import test from 'node:test';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {migrationReviewAuthority as authority} from './compat-owner.mjs';
import {createOwnerRightsSummary} from './compat-rights-summary.mjs';

// These are explicitly synthetic authenticated-receipt fixtures. The
// verifyReceipts stub is NOT a production owner or a signature verifier.
const domain=['poses','addresses','families','titles','leases','parking'];
const stages=['source','verified','mapped','recoverable'];
const H=n=>n.toString(16).padStart(64,'0');
const pin={...mapFormat,revision:'isolated-target',manifestDigest:H(1)};
const scope={direction:'activate',pin,sourceRevision:'isolated-source',
  districtIds:Array.from({length:296},(_,i)=>'YD-test-'+String(i+1).padStart(3,'0'))};
const frame={epochId:'isolated-epoch',epochAt:1,worldVersion:5,worldMs:2,geometryDigest:H(2)};
function fixture(){
  const categories=Object.fromEntries(domain.map((category,i)=>[category,{
    inventoryDigest:H(100+i),...Object.fromEntries(stages.map((stage,j)=>[stage,{
      count:i,identityDigest:H(200+i),evidenceDigest:H(300+i*4+j),complete:true}]))}]));
  return {frame:structuredClone(frame),pin:structuredClone(pin),direction:scope.direction,
    sourceRevision:scope.sourceRevision,districtIds:[...scope.districtIds],complete:true,
    allPrivateSavesVerified:true,proceduralReferencesVerified:true,missingBuildings:0,unresolved:0,conflicts:0,
    sourceInventoryDigest:H(10),recoveryInventoryDigest:H(20),categories};
}
function harness(patch={},owners={}){
  const receipt=fixture();Object.assign(receipt,patch);
  let reads=0,authorizations=0,validations=0;
  const read=createOwnerRightsSummary({
    readFrame:()=>structuredClone(frame),
    authorizeRead:()=>{authorizations++;return true},
    readReceipts:()=>{reads++;return structuredClone(receipt)},
    verifyReceipts:()=>{validations++;return true},
    ...owners
  },authority);
  return {read,receipt,stats:()=>({reads,authorizations,validations})};
}
test('owner capability is required before any inventory read',async()=>{
  let calls=0;
  assert.equal(createOwnerRightsSummary({readReceipts:()=>{calls++}}),null);
  assert.equal(calls,0);
  const missing=createOwnerRightsSummary({},authority);
  const denied=await missing(scope);
  assert.equal(denied.reason,'owner-receipts-unavailable');
  assert.equal(denied.counts.poses.source,null);
  const h=harness({}, {authorizeRead:()=>false});
  assert.equal((await h.read(scope)).reason,'review-not-authorized');
  assert.equal(h.stats().reads,0);
});
test('synthetic independent six-domain owner receipts reach exact existing gate shape',async()=>{
  const h=harness(),s=await h.read(scope);
  assert.equal(s.complete,true);assert.equal(s.allPrivateSavesVerified,true);
  assert.deepEqual(h.stats(),{reads:2,authorizations:2,validations:2});
  assert.deepEqual(s.counts.poses,{source:0,verified:0,mapped:0,recoverable:0,inventoryDigest:H(100)});
  assert.deepEqual(s.counts.parking,{source:5,verified:5,mapped:5,recoverable:5,inventoryDigest:H(105)});
  assert(!JSON.stringify(s).includes('identityDigest'));assert(!JSON.stringify(s).includes('evidenceDigest'));
  assert.equal(s.authorizesWrite,false);assert.equal(s.writes,0);
});
test('missing source, partial proof and equal counts with different source identity never reconcile',async()=>{
  const partial=harness();delete partial.receipt.categories.addresses.source;
  const x=await partial.read(scope);
  assert.equal(x.complete,false);assert.equal(x.allPrivateSavesVerified,false);
  assert.equal(x.counts.addresses.source,null);assert.equal(x.counts.addresses.verified,1);
  const mismatched=harness();mismatched.receipt.categories.poses.mapped.identityDigest=H(999);
  const y=await mismatched.read(scope);
  assert.equal(y.reason,'unreconciled-poses');assert.equal(y.complete,false);
  assert.equal(y.counts.poses.source,y.counts.poses.mapped);
  const subset=harness();subset.receipt.categories.families.verified.complete=false;
  const z=await subset.read(scope);
  assert.equal(z.reason,'unreconciled-families');assert.equal(z.complete,false);
});
test('unverified, different pin, changed rights receipt or changed owner frame fail closed',async()=>{
  const h=harness({}, {verifyReceipts:()=>false});
  const denied=await h.read(scope);
  assert.equal(denied.reason,'owner-receipts-unverified');assert.equal(denied.counts.titles.source,null);
  const wrong=harness();wrong.receipt.pin.revision='different';
  assert.equal((await wrong.read(scope)).reason,'owner-receipts-unverified');
  const raw=harness();raw.receipt.categories.poses.verified.records=[{private:'synthetic secret'}];
  const unsafe=await raw.read(scope);
  assert.equal(unsafe.reason,'owner-receipts-unverified');assert.equal(raw.stats().validations,0);
  assert(!JSON.stringify(unsafe).includes('synthetic secret'));
  let reads=0;const receipt=fixture();
  const changing=harness({}, {readReceipts:()=>{
    const r=structuredClone(receipt);
    if(++reads===2)r.categories.parking.recoverable.evidenceDigest=H(999);
    return r;
  }});
  assert.equal((await changing.read(scope)).reason,'owner-inventory-changed');
  let head=0;const stale=harness({}, {readFrame:()=>({...frame,worldVersion:frame.worldVersion+head++})});
  assert.equal((await stale.read(scope)).reason,'owner-inventory-changed');
});
test('missing nationwide completeness or existing retired/supplement proof remains blocked',async()=>{
  const noComplete=harness({allPrivateSavesVerified:false});
  assert.equal((await noComplete.read(scope)).reason,'incomplete-rights-or-recovery');
  const missingRegional=harness();
  assert.equal((await missingRegional.read({...scope,regional:{retiredParking:1,basePin:pin,newDoors:0,retiredParkingDigest:H(9)}})).reason,
    'unreconciled-supplemental-or-retired-inventory');
  const short=harness();assert.equal((await short.read({...scope,districtIds:scope.districtIds.slice(1)})).reason,'invalid-release-scope');
});

test('only the public map pin schema crosses the trusted rights-summary boundary',async()=>{
  // Rich internal pin objects are legitimate in other owner APIs but are
  // not the canonical release pin. No raw owner extension may be returned.
  const extended={...pin,sourceAnnotation:'test-fixture-only'};
  for(const scoped of [{...scope,pin:extended},{...scope,regional:{basePin:extended}}]){
    const h=harness({pin:scoped.pin});
    const result=await h.read(scoped);
    assert.equal(result.complete,false);assert.equal(result.reason,'invalid-release-scope');
    assert.equal(h.stats().reads,0);assert(!JSON.stringify(result).includes('test-fixture-only'));
  }
  const ordinary=fixture();
  const region={retiredParking:1,basePin:pin,newDoors:0,retiredParkingDigest:H(900)};
  const retirement={basePin:pin,bayDigest:H(900),verified:1,inventoryDigest:ordinary.categories.parking.inventoryDigest,
    held:0,occupied:0,unresolved:0,verificationDigest:H(901)};
  const zeroSupplement={complete:true,sourceInventoryDigest:ordinary.sourceInventoryDigest,
    recoveryInventoryDigest:ordinary.recoveryInventoryDigest,unindexed:0,retained:0,proposed:0,vacantVerified:0,
    mapped:0,uniqueTargets:0,recoverable:0,reassigned:0,conflicts:0,unresolved:0,planDigest:null};
  const canonical=await harness({retiredParking:retirement,supplements:zeroSupplement}).read({...scope,regional:region});
  assert.equal(canonical.complete,true);assert.deepEqual(canonical.retiredParking,retirement);
  const receipt=harness({retiredParking:{basePin:extended}});
  const result=await receipt.read(scope);
  assert.equal(result.reason,'owner-receipts-unverified');assert.equal(receipt.stats().validations,0);
  assert(!JSON.stringify(result).includes('test-fixture-only'));
});
