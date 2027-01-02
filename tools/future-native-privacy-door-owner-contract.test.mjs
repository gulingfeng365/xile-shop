import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{join}from'node:path';import{createHash}from'node:crypto';
import{auditOriginalPrivacyDoorSource,checkFutureSignedPrivacyDoorShape,createFuturePrivacyDoorOwnerReview,futureSchema}from'./future-native-privacy-door-owner-contract.mjs';
const entryFile=process.env.XILE_R1260_ENTRY_FILE,root=process.env.XILE_ORIGINAL_MAP_ROOT,sha=x=>createHash('sha256').update(x).digest('hex');
const request={op:'open',requestId:'schema-test-request',district:'YD-TST-01-D01',buildingId:'schema-test-building',level:1,doorId:'xlpd-schema-test'};
const noAuthority=x=>{assert.equal(x.formalWriteAuthorized,false);assert.equal(x.mayActivate,false);assert.equal(x.actualDoorOperation,null);assert.equal(x.ordinaryPositionSyncMustRemainNonBlocking,true);};
test('actual original R1260 signed source: all 296 districts no privacy fixture-ID owner, no activation',{skip:!entryFile||!root},()=>{
 const entry=readFileSync(entryFile,'utf8'),manifestRaw=readFileSync(join(root,'manifest.json')),readDistrictRaw=id=>readFileSync(join(root,'districts',id+'.json'));
 const a=auditOriginalPrivacyDoorSource({entry,manifestRaw,readDistrictRaw});assert.equal(a.districts,296);assert.equal(a.actualSignedPrivacyDoorRecords,0);assert.equal(a.currentNativePrivacyDoorStop,false);noAuthority(a);
 assert.throws(()=>auditOriginalPrivacyDoorSource({entry,manifestRaw:Buffer.concat([manifestRaw,Buffer.from(' ')]),readDistrictRaw}));
});
test('no actual bound signed/scene owner, no request-supplied actor or floor point',async()=>{
 const absent=createFuturePrivacyDoorOwnerReview();const a=await absent.prepare(request);noAuthority(a);assert.equal(a.code,'future-signed-fixture-and-native-owner-not-bound');
 const b=await absent.prepare({...request,uid:'injected',point:[0,0]});assert.equal(b.code,'unavailable');noAuthority(b);
 assert.equal((await absent.consumeReview({})).code,'unavailable');
});
// Explicit schema-only placeholders, never a signed official record,
// building, player, child, session, authority or actual positive test.
const shape={schema:futureSchema,doorId:'xlpd-schema-test',fixtureId:'xlpf-schema-test',stallId:'xlps-schema-test',buildingId:'schema-test-building',district:'YD-TST-01-D01',level:1,roomId:'schema-test-room',floorDigest:'d'.repeat(64),geometryProofDigest:'c'.repeat(64),roomRect:[1086,266,192,192],stallRect:[1090,286,54,52],openingRect:[1103,286,28,4],closedLeafRect:[1103,286,28,4],openLeafRects:[[1101,290,2,14]],sweepRect:[1101,286,30,18],insidePoint:[1117,300],outsidePoint:[1117,276],privacyPolicy:'occupant-only-lock-emergency-egress-v1'};
test('schema-only stall geometry rejects wrong gap, fake fixture ID, out-of-room sweep and blocked egress point',()=>{
 assert.equal(checkFutureSignedPrivacyDoorShape(shape),true);
 for(const bad of [{...shape,fixtureId:'client-local'},{...shape,closedLeafRect:[1103,286,20,4]},{...shape,sweepRect:[0,0,40,40]},{...shape,openLeafRects:[[1103,286,28,4]]},{...shape,outsidePoint:[1117,300]},{...shape,insidePoint:[1101,291]}])assert.equal(checkFutureSignedPrivacyDoorShape(bad),false);
});
function schemaOnly({inside=false,mode=inside?'own-only':'vacant',statePosition='closed',locked=false,staleScene=false,staleDoor=false,extraSafety=false,tamperDistrict=false,duplicate=false,doorStateUnavailable=false,egressSecondScene,egressSecondHead}={}){
 const district=JSON.stringify({district:request.district,privacyDoors:duplicate?[shape,shape]:[shape]});
 const format={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24};
 const districts=[{id:request.district,digest:sha(district),bytes:Buffer.byteLength(district)},...Array.from({length:295},(_,i)=>({id:'YD-FUTURE-'+i+'-D01',digest:'0'.repeat(64),bytes:0}))];
 const manifestRaw=JSON.stringify({format,revision:'xl-map-schema-only-test',privacyDoorSchema:futureSchema,districts});
 const pin={...format,revision:'xl-map-schema-only-test',manifestDigest:sha(manifestRaw)},head={source:'verified-current-signed-map-owner',pin,releaseDigest:'e'.repeat(64),geometryEpoch:1,registryRevision:2};
 const context={source:'server-owned-current-authenticated-floor-motion',uid:'schema-test-not-a-user',actorCid:'schema-test-not-a-character',actorGeneration:1,epochId:'schema-test-epoch',epochAt:0,receiptId:'schema-test-receipt',motionRevision:3,scopeRevision:4,pin,scene:'indoor',district:request.district,buildingId:request.buildingId,level:1,point:inside?shape.insidePoint:shape.outsidePoint,originalFloorAccess:true};
 const count={district:0,scene:0,state:0,safety:0,floor:0,privateFieldReads:0};
 const owner={
  readAuthenticatedScene:async()=>{count.scene++;if(count.scene>1&&egressSecondScene)return egressSecondScene(context);return staleScene&&count.scene>2?{...context,motionRevision:4}:context;},
  readCurrentSignedMap:async()=>({head,manifestRaw}),
  readSignedDistrict:async()=>{count.district++;return district+(tamperDistrict?' ':'');},
  readVerifiedFloor:async()=>{count.floor++;return{source:'verified-current-native-floor-geometry-owner',buildingId:shape.buildingId,district:shape.district,level:shape.level,pin,geometryEpoch:head.geometryEpoch,registryRevision:head.registryRevision,districtDigest:sha(district),floorDigest:shape.floorDigest,roomId:shape.roomId,roomRect:shape.roomRect,doorId:shape.doorId,fixtureId:shape.fixtureId,geometryProofDigest:shape.geometryProofDigest,scopeRevision:context.scopeRevision,actorReceiptId:context.receiptId,actorMotionRevision:context.motionRevision,actorApproachVerified:true,originalFloorAccess:true,nativeClosedOpenEgressGeometryVerified:true};},
  readDoorState:async()=>{count.state++;if(doorStateUnavailable)throw Error('schema-only outage');return{source:'verified-native-privacy-door-state-owner',doorId:shape.doorId,fixtureId:shape.fixtureId,pin,geometryEpoch:head.geometryEpoch,registryRevision:head.registryRevision,doorRevision:staleDoor&&count.state>1?2:1,stateDigest:'a'.repeat(64),position:statePosition,locked};},
  readSafetySnapshot:async args=>{count.safety++;const o={source:'verified-native-privacy-door-safety-owner',...args,mode,sweepClear:true,safetyRevision:1,safetyDigest:'b'.repeat(64)};if(extraSafety)Object.defineProperty(o,'privateOtherUid',{enumerable:true,get(){count.privateFieldReads++;throw Error('must not read private field');}});return o;},
  readCurrentHead:async()=>egressSecondHead?egressSecondHead(head):head
 };
 return {owner,count,review:createFuturePrivacyDoorOwnerReview(owner)};
}
test('schema-only structural match is review capsule only, one use, no formal authorization or write',async()=>{
 const a=schemaOnly(),r=await a.review.prepare(request);assert.equal(r.code,'source-matched-owner-cas-still-required');noAuthority(r);assert.ok(r.reviewCapsule);assert.deepEqual(Object.keys(r.reviewCapsule),[]);
 const one=await a.review.consumeReview(r.reviewCapsule);assert.equal(one.code,'review-consumed-no-mutation');noAuthority(one);assert.equal((await a.review.consumeReview(r.reviewCapsule)).code,'unavailable');
 const again=await a.review.prepare({...request,requestId:'schema-test-another'});noAuthority(again);assert.equal(a.count.district,1);
});
test('schema-only outside opening and inside lock deny occupied/unknown safety, private extra fields, stale or tampered geometry',async()=>{
 for(const args of [{mode:'other-present'},{extraSafety:true},{staleScene:true},{staleDoor:true},{tamperDistrict:true},{duplicate:true},{locked:true}]){
  const a=schemaOnly(args),r=await a.review.prepare(request);assert.equal(r.code,'unavailable');noAuthority(r);assert.ok(!Object.hasOwn(r,'reviewCapsule')&&!Object.hasOwn(r,'mode'));assert.equal(a.count.privateFieldReads,0);
 }
 const outside=schemaOnly();const denied=await outside.review.prepare({...request,op:'lock'});assert.equal(denied.code,'unavailable');assert.equal(outside.count.safety,0);
 const inside=schemaOnly({inside:true});const r=await inside.review.prepare({...request,op:'lock'});assert.equal(r.code,'source-matched-owner-cas-still-required');noAuthority(r);
});
test('schema-only native emergency egress advisory cannot wait for private occupancy or door state outage',async()=>{
 const a=schemaOnly({inside:true,doorStateUnavailable:true});
 for(const op of ['egress','open','unlock']){const r=await a.review.prepare({...request,op});assert.equal(r.code,'source-review-egress-owner-required');assert.equal(r.egressMustRemainAvailable,true);assert.equal(r.requiresCurrentLocalIdentityContinuity,true);assert.equal(r.currentIdentityVerified,true);assert.equal(r.currentHeadVerified,true);noAuthority(r);}
 assert.equal(a.count.state,0);assert.equal(a.count.safety,0);
});

test('schema-only egress rechecks current readable CID, generation, scene, scope and map head after the async floor',async()=>{
 for(const args of [
  {egressSecondScene:c=>({...c,actorCid:'different-schema-character'})},
  {egressSecondScene:c=>({actorCid:'explicit-different-partial-character'})},
  {egressSecondScene:c=>({...c,actorGeneration:c.actorGeneration+1})},
  {egressSecondScene:c=>({...c,scene:'street'})},
  {egressSecondScene:c=>({...c,scopeRevision:c.scopeRevision+1})},
  {egressSecondScene:c=>({...c,originalFloorAccess:false})},
  {egressSecondScene:c=>({...c,point:shape.outsidePoint,motionRevision:c.motionRevision+1})},
  {egressSecondHead:h=>({...h,registryRevision:h.registryRevision+1})},
  {egressSecondScene:()=>null,egressSecondHead:h=>({...h,releaseDigest:'f'.repeat(64)})}
 ]){
  const a=schemaOnly({inside:true,...args}),r=await a.review.prepare({...request,op:'egress'});
  assert.equal(r.code,'unavailable');assert.ok(!Object.hasOwn(r,'egressMustRemainAvailable'));noAuthority(r);assert.equal(a.count.state,0);assert.equal(a.count.safety,0);
 }
 const moving=schemaOnly({inside:true,egressSecondScene:c=>({...c,point:[c.point[0]+1,c.point[1]],motionRevision:c.motionRevision+1,receiptId:'schema-later-receipt'})});
 const r=await moving.review.prepare({...request,op:'egress'});assert.equal(r.code,'source-review-egress-owner-required');assert.equal(r.currentIdentityVerified,true);noAuthority(r);assert.equal(moving.count.safety,0);
});
test('schema-only unavailable current identity/head is conditional local continuity, never a current permission',async()=>{
 for(const args of [{egressSecondScene:()=>null},{egressSecondScene:()=>({uid:'schema-test-not-a-user'})},{egressSecondHead:()=>null},{egressSecondScene:c=>({...c,motionRevision:c.motionRevision-1})},{egressSecondScene:c=>({...c,receiptId:'same-revision-different-schema-receipt'})},{egressSecondScene:()=>{throw Error('schema-only read gap');}}]){
  const a=schemaOnly({inside:true,...args}),r=await a.review.prepare({...request,op:'egress'});
  assert.equal(r.code,'source-review-egress-local-continuity-only');assert.equal(r.egressMustRemainAvailable,true);assert.equal(r.requiresCurrentLocalIdentityContinuity,true);assert.ok(!r.currentIdentityVerified||!r.currentHeadVerified);noAuthority(r);assert.equal(a.count.state,0);assert.equal(a.count.safety,0);
 }
 const hanging=schemaOnly({inside:true,egressSecondHead:()=>new Promise(()=>{})});
 const start=Date.now(),r=await hanging.review.prepare({...request,op:'egress'});assert.equal(r.code,'source-review-egress-local-continuity-only');assert.equal(r.currentHeadVerified,false);assert.ok(Date.now()-start<3000);assert.equal(hanging.count.state,0);assert.equal(hanging.count.safety,0);noAuthority(r);
});
