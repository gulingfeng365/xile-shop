// Entirely isolated. Historical signed PATH NAMES only. All module contents,
// inventory tallies, service IDs and operator responses are test-local. No
// signing, remote calls, trusted production receipts, cookies or live entries.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {releasedWorld63Floor,inspectWorld63Artifact,diffWorld63Artifacts}
  from '../../../tools/world63-artifact-preservation.mjs';
import paths from '../../../tools/fixtures/r849-prestatic-nine-pr-proof.json' with {type:'json'};
import {hash,sha,put} from './artifact.mjs';
import {appendVersionedAssets,reviewWorkerArtifacts} from './worker-bundle-artifact.mjs';
import {createReleaseGate,verifyRetiredParking,verifySupplementalInventory} from './release-gate.mjs';

const zip=s=>gzipSync(s).toString('base64');
const signed=paths.proof.signed66.assets.map(x=>x.path);
const original=Object.fromEntries([...new Set([...releasedWorld63Floor.assets,...signed])]
  .map(name=>[name,zip('isolated resource '+name)]));
const modules=new Map(releasedWorld63Floor.modules.filter(k=>k!=='worker.js')
  .map(k=>[k,'/* isolated '+k+' */']));
const entries=files=>new Map([['worker.js','const fixtures='+JSON.stringify(files)+';'],...modules]);

async function proposal(root,bundle) {
  const parentEntries=entries(original),before=await inspectWorld63Artifact(parentEntries);
  const input={root,bundle,bundleDigest:hash(bundle),entries:parentEntries,expectedParentDigest:before.manifestSha256};
  const result=await appendVersionedAssets(input);
  assert.equal(result.integratedRuntime,false);
  assert.equal(result.releaseApproved,false);
  assert.deepEqual(parentEntries,entries(original));
  assert(result.proposedDelta.assets.every(a=>a.before===null));
  const candidateEntries=result.entries;
  const after=await inspectWorld63Artifact(candidateEntries);
  const codeOnly={parentEntries,candidateEntries,reviewedDelta:await diffWorld63Artifacts(before,after),
    expectedParentMainSha:before.modules.find(x=>x.name==='worker.js').sha256,
    signedAssetPins:signed.map(path=>{
      const item=before.assets.find(r=>r.path===path);
      return {path,sourceSha:item.sha256,gzipSha:item.packedSha256};
    })};
  return {input,before,after,codeOnly};
}

test('unsigned copy preserves all #1250 baseline entries and gzip bytes and blocks any overwrite',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'xl-asset-check-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const pin={revision:'local-example'},key='/national/local-example/client.js',raw='isolated new resource';
  const packed=zip(raw),browser=put(join(dir,'owner-assets.json'),{[key]:packed});
  const bundle={pin,browser:{...browser,count:1,
    assetTreeDigest:hash([{path:key,sha256:sha(raw),packedSha256:sha(Buffer.from(packed,'base64'))}])}};
  const {input,codeOnly,before,after}=await proposal(dir,bundle);
  const result=await reviewWorkerArtifacts(bundle,codeOnly);
  assert.equal(result.after.signedAssets,66);
  assert.equal(result.before.signedAssetsDigest,result.after.signedAssetsDigest);
  await assert.rejects(appendVersionedAssets({...input,entries:codeOnly.candidateEntries,
    expectedParentDigest:after.manifestSha256}),/already allocated/);
  await assert.rejects(appendVersionedAssets({...input,expectedParentDigest:'1'.repeat(64)}),/unexpected original/);
  for(const path of [signed[0],Object.keys(original).find(k=>!signed.includes(k))]){
    const candidateEntries=entries({...original,[key]:packed,[path]:zip('other')});
    const reviewedDelta=await diffWorld63Artifacts(before,await inspectWorld63Artifact(candidateEntries));
    await assert.rejects(reviewWorkerArtifacts(bundle,{...codeOnly,candidateEntries,reviewedDelta}));
  }
  await assert.rejects(reviewWorkerArtifacts(bundle,{...codeOnly,reviewedDelta:null}));
  await assert.rejects(reviewWorkerArtifacts(bundle,{...codeOnly,signedAssetPins:[]}));
});

test('an incomplete package never reaches the owner',async()=>{
  const gate=createReleaseGate({owner:{compareAndSwap:assert.fail}});
  const blocked=await gate.activate();
  assert.equal(blocked.reason,'bundle-unverified');
  assert.equal(blocked.attempted,false);
  assert.equal((await gate.rollback()).reason,'confirmed-activation-required');
});

test('the slot owner verifies every actual loss at the same inventory head, with no extra requirement for intact bays',()=>{
  const basePin={revision:'survey'},inventoryDigest=sha('isolated parking');
  const regional={basePin,retiredParking:2,retiredParkingDigest:sha('isolated retired parking')};
  const counts={parking:{inventoryDigest}};
  const p={basePin,bayDigest:regional.retiredParkingDigest,inventoryDigest,held:0,occupied:0,
    unresolved:0,verified:2,verificationDigest:sha('isolated vacancy')};
  const check=value=>verifyRetiredParking({counts,retiredParking:value},regional);
  assert.equal(verifyRetiredParking(null),null);
  assert.equal(verifyRetiredParking(null,{retiredParking:0}),null);
  assert.deepEqual(check(p),p);
  assert.throws(()=>check(),/unverified-retired-parking/);
  for(const patch of [{verified:1},{held:1},{occupied:1},{unresolved:1},{verificationDigest:null},
    {basePin:null},{inventoryDigest:sha('different')},{bayDigest:sha('different')}]){
    assert.throws(()=>check({...p,...patch}),/unverified-retired-parking/);
  }
});

const inventory={sourceInventoryDigest:sha('isolated source'),recoveryInventoryDigest:sha('isolated recovery')};
const emptyAliases={...inventory,complete:true,unindexed:0,retained:0,proposed:0,vacantVerified:0,mapped:0,
  uniqueTargets:0,recoverable:0,reassigned:0,conflicts:0,unresolved:0,planDigest:null};

test('regional owner must reconcile every unindexed key with a unique approved target and a return path',()=>{
  const verify=(supplements,direction='activate',source=2)=>verifySupplementalInventory({
    ...inventory,supplements,direction,counts:{addresses:{source}}},{newDoors:2});
  assert.equal(verifySupplementalInventory({},null),null);
  assert.equal(verify(emptyAliases).unindexed,0);
  assert.throws(()=>verify(),/unreconciled-supplemental/);
  const extra={...emptyAliases,unindexed:2,retained:1,proposed:1,vacantVerified:1,mapped:2,
    uniqueTargets:2,recoverable:2,planDigest:sha('isolated alias list'),door:'never expose'};
  assert.equal(verify(extra).door,undefined);
  assert.throws(()=>verify(extra,'activate',1),/unreconciled-supplemental/);
  assert.throws(()=>verify(extra,'rollback'),/unreconciled-supplemental/);
  assert.equal(verify({...extra,retained:2,proposed:0,vacantVerified:0},'rollback').retained,2);
  for(const patch of [{complete:false},{uniqueTargets:1},{reassigned:1},{vacantVerified:0},{conflicts:1},
    {unresolved:1},{planDigest:null},{proposed:0},{mapped:1},{recoverable:0},{sourceInventoryDigest:sha('stale')}]){
    assert.throws(()=>verify({...extra,...patch}),/unreconciled-supplemental/);
  }
});

const root=process.env.WORKER_BUNDLE;
const files=root&&{
  root,expected:JSON.parse(readFileSync(process.env.WORKER_PIN)),bundleDigest:process.env.WORKER_DIGEST,
  regionalBase:process.env.REGIONAL_BASE,
  geometry:readFileSync(process.env.WORKER_GEOMETRY),compatibility:readFileSync(process.env.WORKER_COMPAT)
};
const enabled={skip:!root};
const bundle=root&&JSON.parse(readFileSync(join(root,'handoff.json')));
let trial;
async function isolation(){
  trial??=await proposal(root,bundle);
  const {codeOnly}=trial;
  const checked=await reviewWorkerArtifacts(bundle,codeOnly);
  const shape={bindings:1,bindingsDigest:sha('isolated bindings'),signedAssetsVerified:true,
    activeResourcesVerified:true,resourcesDigest:sha('isolated active resources')};
  const before={...shape,...checked.before,version:'isolated-first',pin:null,bundleDigest:null,
    routesDigest:sha('isolated routes')};
  const after={...shape,...checked.after,version:'isolated-second',pin:bundle.pin,bundleDigest:files.bundleDigest,
    routesDigest:sha('isolated revised routes')};
  let live=before;
  const swaps=[];
  const targets={rollback:before,candidate:after,rollbackRestorable:true,candidateStaged:true,
    sameOriginRoutesVerified:true,untouchedCodeVerified:true,sceneOwnerVerified:true,
    sceneOwnerDigest:sha('isolated scene'),authoritativeSaveRecoveryVerified:true,
    stagedAssets:bundle.resources.map(r=>({...r,path:bundle.prefix+r.path})),
    recoveryDigest:sha('isolated reversal'),codeOnly};
  const owner={
    readOfficial:()=>({service:'isolated-memory',versions:[{version_id:live.version,percentage:100}],worker:live}),
    readTargets:()=>targets,
    readRights:({direction,districtIds,pin,sourceRevision,regional})=>({
      ...(regional?{supplements:emptyAliases}:{}),
      ...(regional?.retiredParking?{retiredParking:{basePin:regional.basePin,bayDigest:regional.retiredParkingDigest,
        verified:regional.retiredParking,held:0,occupied:0,unresolved:0,inventoryDigest:sha('test parking'),
        verificationDigest:sha('isolated vacancy')}}:{}),
      direction,complete:true,allPrivateSavesVerified:true,pin,sourceRevision,districtIds,
      missingBuildings:0,conflicts:0,unresolved:0,proceduralReferencesVerified:true,epochId:'isolated',
      epochAt:123,worldVersion:4,worldMs:8520,geometryDigest:sha('isolated streets'),
      sourceInventoryDigest:sha('isolated source'),recoveryInventoryDigest:sha('isolated recovery'),
      counts:Object.fromEntries(['poses','addresses','families','titles','leases','parking'].map(k=>
        [k,{source:1,mapped:1,verified:1,recoverable:1,inventoryDigest:sha('test '+k)}]))
    }),
    verifyReview:scope=>({status:'isolated-rehearsal',queue:32,direction:scope.direction,scopePinDigest:hash(scope),
      exclusiveSlot:true,slotDigest:sha('in memory'),receiptDigest:sha('test only'),
      browserAcceptanceVerified:true,publicationScopeVerified:true,specialReviewVerified:true,
      districtIds:scope.districtIds,authorities:['map-owner','B','C','D','E','F','rights-holder','H','publisher']}),
    compareAndSwap:({operationId,expected,destination,evidence})=>{
      assert.equal(evidence.service,'isolated-memory');
      assert.equal(live.version,expected.version);
      assert(!swaps.includes(operationId));swaps.push(operationId);
      live=evidence.direction==='activate'?after:before;
      assert.equal(live.version,destination.version);
      return {operationId,confirmed:true,version:live.version};
    }
  };
  const gate=patch=>createReleaseGate({...files,owner:{...owner,...patch},rehearsal:true});
  return {owner,targets,swaps,gate};
}

test('real map reports do not certify a live head or permit a partial review',enabled,async()=>{
  const check=await createReleaseGate(files).inspect();
  assert.equal(check.reason,'live-head-unconfirmed');
  assert(!check.attempted);
  const {owner,targets,swaps,gate}=await isolation();
  const original=owner.readOfficial();
  const rejected=async(patch,reason)=>{
    const outcome=await gate(patch).activate();
    assert.equal(outcome.reason,reason);assert.equal(outcome.attempted,false);
  };
  await rejected({readOfficial:()=>({...original,versions:[{...original.versions[0],percentage:95}]})},
    'live-head-unconfirmed');
  await rejected({readTargets:()=>({...targets,rollbackRestorable:false})},'rollback-or-staged-target-unavailable');
  const stale=structuredClone(targets.stagedAssets);
  stale.at(-1).digest=sha('stale district');
  await rejected({readTargets:()=>({...targets,stagedAssets:stale})},'staged-map-mismatch');
  await rejected({readTargets:()=>({...targets,stagedAssets:stale.slice(1)})},'map-readback-missing');
  await rejected({readTargets:()=>({...targets,candidate:{...targets.candidate,bindingsDigest:sha('changed')}})},
    'worker-target-drift');
  await rejected({readTargets:()=>({...targets,candidate:{...targets.candidate,resourcesDigest:sha('new timer')}})},
    'worker-target-drift');
  await rejected({readOfficial:()=>({...original,worker:{...original.worker,resourcesDigest:null}})},
    'active-resources-unconfirmed');
  let observations=0;
  await rejected({readOfficial:()=>({...original,worker:{...original.worker,activeResourcesVerified:++observations===1}})},
    'active-resources-unconfirmed');
  assert.equal(observations,2);
  await rejected({readRights:q=>({...owner.readRights(q),allPrivateSavesVerified:false})},'incomplete-rights-or-recovery');
  if(JSON.parse(files.geometry).streets.regionalLines){
    const noBase=await createReleaseGate({...files,regionalBase:undefined}).inspect();
    assert.equal(noBase.reason,'regional-baseline-required');
    const missingBaseline=JSON.parse(files.geometry);
    missingBaseline.baselineVerified=false;
    const incomplete=await createReleaseGate({...files,geometry:Buffer.from(JSON.stringify(missingBaseline))}).inspect();
    assert.equal(incomplete.reason,'incomplete-geometry-review');
    await rejected({readRights:q=>({...owner.readRights(q),supplements:null})},'unreconciled-supplemental-addresses');
    const missingPin=JSON.parse(files.compatibility);
    delete missingPin.externalPinMatched;
    const denied=await createReleaseGate({...files,compatibility:Buffer.from(JSON.stringify(missingPin))}).inspect();
    assert.equal(denied.reason,'incomplete-compatibility-review');
  }
  await rejected({readRights:q=>{const r=owner.readRights(q);r.counts.parking.mapped=0;return r}},'unreconciled-parking');
  for(const patch of [{queue:31},{exclusiveSlot:false},{specialReviewVerified:false},
    {publicationScopeVerified:false},{browserAcceptanceVerified:false}]){
    await rejected({verifyReview:q=>({...owner.verifyReview(q),...patch})},'unverified-release-scope');
  }
  await rejected({verifyReview:q=>({...owner.verifyReview(q),districtIds:q.districtIds.slice(1)})},'unverified-release-scope');
  await rejected({verifyReview:q=>({...owner.verifyReview(q),scopePinDigest:sha('old')})},'unverified-release-scope');
  for(const field of ['oldHomeKeys','syntheticRoundTrips','retainedStationEntrances','verifiedTitles']){
    const wrong=JSON.parse(files.compatibility);
    wrong[field]=field==='verifiedTitles'?0:wrong[field]-1;
    assert.equal((await createReleaseGate({...files,compatibility:Buffer.from(JSON.stringify(wrong))}).inspect()).reason,
      'incomplete-compatibility-review');
  }
  let reads=0;
  await rejected({readRights:q=>({...owner.readRights(q),worldVersion:++reads})},'release-evidence-changed');
  assert.deepEqual(swaps,[]);
});

test('isolated owner performs one guarded switch then one independently checked rollback',enabled,async()=>{
  const {gate,swaps,targets}=await isolation();
  let observed=targets;
  const control=gate({readTargets:()=>observed});
  const dry=await control.inspect();
  assert(dry.ok,dry.reason);assert(!dry.attempted);
  const call=control.activate();
  assert.equal((await control.activate()).reason,'release-pending');
  const result=await call;
  assert(result.ok,result.reason);
  assert(result.rehearsal&&result.confirmed&&result.attempted);
  assert.equal(result.scopePinDigest,dry.scopePinDigest);
  assert.equal(result.version,'isolated-second');
  assert.equal((await control.activate()).reason,'already-attempted');
  const fresh=gate();
  assert.equal((await fresh.inspectRollback()).reason,'confirmed-activation-required');
  const restored=gate({readConfirmedActivation:context=>{
    const pair={before:context.before,after:context.after,reviewedDeltaDigest:context.reviewedDeltaDigest,
      sceneOwnerDigest:context.sceneOwnerDigest,recoveryDigest:context.recoveryDigest};
    return {status:'isolated-activation',service:'isolated-memory',bundleDigest:files.bundleDigest,
      operationId:result.scopePinDigest,pairDigest:hash(pair)};
  }});
  const fromRecord=await restored.inspectRollback();
  assert(fromRecord.ok,fromRecord.reason);
  observed={...targets,rollback:{...targets.rollback,activeResourcesVerified:false}};
  const expired=await control.rollback();
  assert.equal(expired.reason,'active-resources-unconfirmed');
  assert.equal(expired.attempted,false);
  observed={...targets,rollback:{...targets.rollback,resourcesDigest:sha('retired controls')}};
  assert.equal((await control.rollback()).reason,'worker-target-drift');
  assert.equal(swaps.length,1);
  observed=targets;
  const reversal=await control.inspectRollback();
  assert.equal(fromRecord.scopePinDigest,reversal.scopePinDigest);
  assert(reversal.ok,reversal.reason);
  assert.notEqual(reversal.scopePinDigest,dry.scopePinDigest);
  const undo=await control.rollback();
  assert(undo.ok,undo.reason);
  assert.equal(undo.version,'isolated-first');
  assert.equal((await control.rollback()).reason,'already-attempted');
  assert.equal(swaps.length,2);
});

test('a missing post-switch receipt cannot be retried or treated as installed',enabled,async()=>{
  const {gate,owner,swaps}=await isolation();
  const stale=gate({compareAndSwap:request=>{owner.compareAndSwap(request);throw Error('lost reply')}});
  const result=await stale.activate();
  assert(!result.ok&&result.attempted&&!result.confirmed);
  assert.equal(result.reason,'outcome-unconfirmed');
  assert.equal((await stale.activate()).reason,'outcome-unconfirmed');
  assert.equal((await stale.rollback()).reason,'outcome-unconfirmed');
  assert.equal(swaps.length,1);
});
