import assert from 'node:assert/strict';
import test from 'node:test';
import {readRecentLineage} from '../../development/freedom/shark/world-events.mjs';
import {readWorld63ContinuationStatus} from '../../development/society/world63-continuation-read.mjs';
import {makeIsolatedLineageMirrorMonitor} from './world63-lineage-mirror-monitor-isolated.mjs';

test('legacy history or isolated source readiness is not a confirmed owner-read annotation',async()=>{
 const mode='isolated-npc-mirror-observer-v1',expectedBuild='fixture-pinned-v1',gate='verified-owner-continuation-read-v1';
 const legacy=Object.freeze({worldEventRelay:Object.freeze({archivedThrough:0,events:Object.freeze([Object.freeze({
  kind:'life.succeeded',actor:'fixture-owner',worldMs:1500,data:Object.freeze({fromGeneration:1,generation:2,method:'new'})
 })])})});
 const history=await readRecentLineage({prepare(){throw Error('snapshot has no archive DB')}},legacy,'fixture-owner');
 assert.equal(history.length,1);
 const paused=await readWorld63ContinuationStatus({enabled:gate,ownerId:'fixture-owner',player:{cid:'fixture-cid',generation:2},
  version:9,epoch:{request_id:'fixture-epoch',world_ms:900},policy:{mortality:'disabled'},
  reader:c=>({...c,source:gate,readOnly:true,verified:true,state:'eligible-preview'})});
 assert.equal(paused.status,'development-paused');
 let evidence={scope:mode,build:expectedBuild,readOnly:true,kind:'legacy-snapshot',snapshot:{
  lineageHistory:history,continuationPreview:paused // Same shape copied into the wrong provenance.
 }};
 let ready=false;
 const probe=makeIsolatedLineageMirrorMonitor({mode,expectedBuild,readPinnedMirror:()=>evidence,
  readPrivateReadiness:()=>ready?{readOnly:true,canExecute:false,status:'ready-for-isolated-review'}:null});
 assert.deepEqual(await probe(),{readOnly:true,canExecute:false,legacyHistoryOnMirror:true,
  ownerAnnotation:'not-observed',isolatedSource:'not-connected'});
 ready=true;
 assert.deepEqual(await probe(),{readOnly:true,canExecute:false,legacyHistoryOnMirror:true,
  ownerAnnotation:'not-observed',isolatedSource:'ready-for-isolated-review'});
 evidence={...evidence,kind:'owner-read-projection',snapshot:{readOnly:true}};
 assert.equal((await probe()).ownerAnnotation,'not-observed');
 evidence.snapshot.continuationPreview=paused;
 assert.equal((await probe()).ownerAnnotation,'paused-annotation-observed');
 evidence.build='fixture-stale-v0';
 assert.equal((await probe()).ownerAnnotation,'unverified-mirror');
});
