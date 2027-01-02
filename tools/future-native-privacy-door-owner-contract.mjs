// Future-only privacy stall door source-review contract. No writer, D1,
// game action, mount, authority grant, private activity log or actual fixture.
// Current R1260 has no signed privacy-door registry. A future actual owner
// must republish a signed geometry schema and bind its normal authoritative
// scene/motion, occupancy-safety and atomic door state. This file never
// turns even a structurally matched review into permission or activation.
import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
const sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),
 id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x),integer=x=>Number.isSafeInteger(x)&&x>=0,
 point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite),rect=x=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite)&&x[2]>0&&x[3]>0,
 same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),within=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],
 inRect=(p,r,m=0)=>p[0]>=r[0]+m&&p[1]>=r[1]+m&&p[0]<=r[0]+r[2]-m&&p[1]<=r[1]+r[3]-m,
 overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1],
 allKeys=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export const futureSchema='xl-signed-privacy-stall-door-v1';
export const currentPin=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
export const actualR1260SourcePins=Object.freeze({entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',
 'city2d-map-contract.js':'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14',
 'city2d-rebuild-services.js':'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9',
 'city2d-rebuild-interior.js':'7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343',
 'city2d-rebuild-floor.js':'b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3',
 'city2d-rebuild-session.js':'999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a'});
const noEffects=Object.freeze({formalWriteAuthorized:false,mayActivate:false,actualDoorOperation:null,actualSchoolChildPrivacySafety:null,ordinaryPositionSyncMustRemainNonBlocking:true});
function result(code,extra={}){return Object.freeze({code,...extra,...noEffects});}
function pinValid(p){return allKeys(p,['world','major','minor','frame','unitsPerMetre','revision','manifestDigest'])&&p.world==='YD'&&integer(p.major)&&integer(p.minor)&&p.frame==='XL-KM-SE-1'&&p.unitsPerMetre===24&&id(p.revision)&&hex(p.manifestDigest);}
const freezePin=p=>Object.freeze({world:p.world,major:p.major,minor:p.minor,frame:p.frame,unitsPerMetre:p.unitsPerMetre,revision:p.revision,manifestDigest:p.manifestDigest});
const pinKey=p=>[p.world,p.major,p.minor,p.frame,p.unitsPerMetre,p.revision,p.manifestDigest];
function pinEqual(a,b){return pinValid(a)&&pinValid(b)&&Object.keys(a).every(k=>a[k]===b[k]);}
function packedLeaf(entry,name){
 const p=JSON.stringify('/'+name)+':"',a=entry.indexOf(p);if(a<0||entry.indexOf(p,a+1)!==-1)throw Error('actual packed privacy source anchor');
 const start=a+p.length,end=entry.indexOf('"',start),encoded=entry.slice(start,end);if(!/^[A-Za-z0-9+/=]+$/.test(encoded))throw Error('actual packed privacy source encoding');
 const s=gunzipSync(Buffer.from(encoded,'base64')).toString('utf8');if(sha(s)!==actualR1260SourcePins[name])throw Error('actual privacy source mismatch');return s;
}
// Pure read-only audit of the actual original signed artifact, not a game
// runtime nor a fabricated future owner. Reader returns original district
// bytes. No actor records are accessed.
export function auditOriginalPrivacyDoorSource({entry,manifestRaw,readDistrictRaw}){
 if(sha(entry)!==actualR1260SourcePins.entry||sha(manifestRaw)!==currentPin.manifestDigest)throw Error('actual original R1260/source manifest required');
 const original=Object.fromEntries(Object.keys(actualR1260SourcePins).filter(k=>k!=='entry').map(k=>[k,packedLeaf(entry,k)]));
 const m=JSON.parse(manifestRaw);assert.ok(!Object.hasOwn(m,'privacyDoorSchema')&&!Object.hasOwn(m,'privacyDoorRegistry'));
 assert.equal(m.revision,currentPin.revision);assert.equal(m.districts.length,296);const seen=new Set();let districts=0;
 for(const d of m.districts){assert.ok(!seen.has(d.id));seen.add(d.id);const bytes=readDistrictRaw(d.id);assert.equal(Buffer.byteLength(bytes),d.bytes);assert.equal(sha(bytes),d.digest);
  const raw=JSON.parse(bytes);assert.equal(raw.district,d.id);assert.ok(!Object.hasOwn(raw,'privacyDoors')&&!Object.hasOwn(raw,'privacyDoorRegistry'));districts++;}
 const service=original['city2d-rebuild-services.js'],interior=original['city2d-rebuild-interior.js'],floor=original['city2d-rebuild-floor.js'];
 assert.ok(service.includes('fixtures.push({kind:object, room:room.id, rect:')&&interior.includes('function openings(plan,spec,level,allowed)')&&interior.includes('of plan.walls)'));
 assert.ok(floor.includes("kind:'stairs'")&&floor.includes("kind:'unit'")&&floor.includes("kind:'room'")&&!floor.includes("kind:'privacy-door'"));
 return result('signed-privacy-door-registry-and-native-owner-absent',{sourcePin:currentPin,districts,actualSourcePins:actualR1260SourcePins,actualSignedPrivacyDoorRecords:0,currentRegistryField:false,currentFixtureIdOwner:false,currentNativePrivacyDoorStop:false});
}
const requestKeys=['op','requestId','district','buildingId','level','doorId'],
 doorKeys=['schema','doorId','fixtureId','stallId','buildingId','district','level','roomId','floorDigest','geometryProofDigest','roomRect','stallRect','openingRect','closedLeafRect','openLeafRects','sweepRect','insidePoint','outsidePoint','privacyPolicy'];
const operations=new Set(['open','close','lock','unlock','egress']);
function validRequest(q){return allKeys(q,requestKeys)&&operations.has(q.op)&&id(q.requestId)&&id(q.district)&&id(q.buildingId)&&id(q.doorId)&&Number.isSafeInteger(q.level)&&q.level>=1&&q.level<=99;}
// Exact future geometry shape schema. Passing this pure validation is
// NOT signed authority; actual manifest/district and native owner proofs
// are separately required below. No fixture identities are invented here.
export function checkFutureSignedPrivacyDoorShape(d){
 if(!allKeys(d,doorKeys)||d.schema!==futureSchema||d.privacyPolicy!=='occupant-only-lock-emergency-egress-v1'||!['doorId','fixtureId','stallId','buildingId','district','roomId'].every(k=>id(d[k]))||
    new Set([d.doorId,d.fixtureId,d.stallId,d.buildingId,d.roomId]).size!==5||
    !d.doorId.startsWith('xlpd-')||!d.fixtureId.startsWith('xlpf-')||!d.stallId.startsWith('xlps-')||
    !Number.isSafeInteger(d.level)||d.level<1||d.level>99||!hex(d.floorDigest)||!hex(d.geometryProofDigest)||
    !['roomRect','stallRect','openingRect','closedLeafRect','sweepRect'].every(k=>rect(d[k]))||
    !Array.isArray(d.openLeafRects)||d.openLeafRects.length<1||d.openLeafRects.length>4||!d.openLeafRects.every(rect)||!point(d.insidePoint)||!point(d.outsidePoint))return false;
 if(!within(d.stallRect,d.roomRect)||!within(d.openingRect,d.stallRect)||!same(d.closedLeafRect,d.openingRect)||!within(d.sweepRect,d.roomRect)||
    !within(d.closedLeafRect,d.sweepRect)||d.openLeafRects.some((x,i)=>!within(x,d.sweepRect)||!within(x,d.roomRect)||overlap(x,d.openingRect)||d.openLeafRects.slice(0,i).some(z=>overlap(x,z))))return false;
 const [x,y,w,h]=d.openingRect,[u,v,a,b]=d.stallRect;
 const horizontal=w>=24&&h<=4&&(y===v||y+h===v+b),vertical=h>=24&&w<=4&&(x===u||x+w===u+a);
 if(horizontal===vertical||!inRect(d.insidePoint,d.stallRect,8)||!inRect(d.outsidePoint,d.roomRect,8)||inRect(d.outsidePoint,d.stallRect))return false;
 const centre=[x+w/2,y+h/2],distance=p=>Math.hypot(p[0]-centre[0],p[1]-centre[1]);
 if(distance(d.insidePoint)>48||distance(d.outsidePoint)>48||d.openLeafRects.some(r=>inRect(d.insidePoint,r,-8)||inRect(d.outsidePoint,r,-8)))return false;
 // Approach points must actually lie on opposite sides of the same
 // centreline. Do not infer inside from an arbitrary client point.
 if(horizontal?(d.insidePoint[1]-centre[1])*(d.outsidePoint[1]-centre[1])>=0:(d.insidePoint[0]-centre[0])*(d.outsidePoint[0]-centre[0])>=0)return false;
 return true;
}
function sourceDistrictReference(head,manifestRaw,district){
 if(!head||head.source!=='verified-current-signed-map-owner'||!pinValid(head.pin)||!hex(head.releaseDigest)||!integer(head.geometryEpoch)||!integer(head.registryRevision)||
    !(typeof manifestRaw==='string'||Buffer.isBuffer(manifestRaw))||Buffer.byteLength(manifestRaw)>8*1024*1024||sha(manifestRaw)!==head.pin.manifestDigest)return null;
 const m=JSON.parse(manifestRaw);if(m.privacyDoorSchema!==futureSchema||m.revision!==head.pin.revision||!allKeys(m.format,['world','major','minor','frame','unitsPerMetre'])||
    !Object.keys(m.format).every(k=>head.pin[k]===m.format[k])||!Array.isArray(m.districts)||m.districts.length!==296)return null;
 const rows=m.districts.filter(x=>x.id===district);if(rows.length!==1||!hex(rows[0].digest)||!integer(rows[0].bytes)||rows[0].bytes>64*1024*1024)return null;
 return {digest:rows[0].digest,bytes:rows[0].bytes,district};
}
function signedDoorIndex(districtRaw,ref){
 if(!(typeof districtRaw==='string'||Buffer.isBuffer(districtRaw))||Buffer.byteLength(districtRaw)!==ref.bytes||sha(districtRaw)!==ref.digest)return null;
 const raw=JSON.parse(districtRaw);if(raw.district!==ref.district||!Array.isArray(raw.privacyDoors)||raw.privacyDoors.length>32768)return null;
 const ids=new Map(),fixtures=new Set(),stalls=new Set();for(const d of raw.privacyDoors){
  if(!checkFutureSignedPrivacyDoorShape(d)||d.district!==ref.district||ids.has(d.doorId)||fixtures.has(d.fixtureId)||stalls.has(d.stallId))return null;
  // Only immutable signed physical geometry here, never an actor or private
  // door state. JSON bytes were already bound to the current signed ref.
  ids.set(d.doorId,d);fixtures.add(d.fixtureId);stalls.add(d.stallId);
 }return ids;
}
function contextValid(c,q){
 return c?.source==='server-owned-current-authenticated-floor-motion'&&id(c.uid)&&id(c.actorCid)&&integer(c.actorGeneration)&&id(c.epochId)&&integer(c.epochAt)&&id(c.receiptId)&&integer(c.motionRevision)&&integer(c.scopeRevision)&&pinValid(c.pin)&&
  c.scene==='indoor'&&c.district===q.district&&c.buildingId===q.buildingId&&c.level===q.level&&point(c.point)&&c.originalFloorAccess===true;
}
function snapshotContext(c){return Object.freeze({source:c.source,uid:c.uid,actorCid:c.actorCid,actorGeneration:c.actorGeneration,epochId:c.epochId,epochAt:c.epochAt,receiptId:c.receiptId,motionRevision:c.motionRevision,scopeRevision:c.scopeRevision,pin:freezePin(c.pin),scene:c.scene,district:c.district,buildingId:c.buildingId,level:c.level,point:Object.freeze([...c.point]),originalFloorAccess:c.originalFloorAccess});}
function snapshotHead(h){return Object.freeze({source:h.source,pin:freezePin(h.pin),releaseDigest:h.releaseDigest,geometryEpoch:h.geometryEpoch,registryRevision:h.registryRevision});}
function contextKey(c){return JSON.stringify([c.uid,c.actorCid,c.actorGeneration,c.epochId,c.epochAt,c.receiptId,c.motionRevision,c.scopeRevision,pinKey(c.pin),c.scene,c.district,c.buildingId,c.level,c.point]);}
function stateValid(s,d,head){
 return allKeys(s,['source','doorId','fixtureId','pin','geometryEpoch','registryRevision','doorRevision','stateDigest','position','locked'])&&s.source==='verified-native-privacy-door-state-owner'&&s.doorId===d.doorId&&s.fixtureId===d.fixtureId&&pinEqual(s.pin,head.pin)&&s.geometryEpoch===head.geometryEpoch&&s.registryRevision===head.registryRevision&&
  integer(s.doorRevision)&&hex(s.stateDigest)&&['open','closed'].includes(s.position)&&typeof s.locked==='boolean'&&!(s.position==='open'&&s.locked);
}
function floorMatches(f,d,c,head,record){
 return f?.source==='verified-current-native-floor-geometry-owner'&&f.buildingId===d.buildingId&&f.district===d.district&&f.level===d.level&&pinEqual(f.pin,head.pin)&&
  f.geometryEpoch===head.geometryEpoch&&f.registryRevision===head.registryRevision&&f.districtDigest===record.districtDigest&&f.floorDigest===d.floorDigest&&
  f.roomId===d.roomId&&same(f.roomRect,d.roomRect)&&f.doorId===d.doorId&&f.fixtureId===d.fixtureId&&f.geometryProofDigest===d.geometryProofDigest&&
  f.scopeRevision===c.scopeRevision&&f.actorReceiptId===c.receiptId&&f.actorMotionRevision===c.motionRevision&&f.originalFloorAccess===true&&f.nativeClosedOpenEgressGeometryVerified===true;
}
const needed=['readAuthenticatedScene','readCurrentSignedMap','readSignedDistrict','readVerifiedFloor','readDoorState','readSafetySnapshot','readCurrentHead'];
// This is only a source review boundary. There is no current actual
// production owner binding for these required future reads. Even if a
// reviewed owner adapter later supplies all reads, results cannot commit,
// open/lock, move/teleport or grant admission. No public occupancy details.
// A future owner must use a real atomic revision/state/geometry/safety CAS.
export function createFuturePrivacyDoorOwnerReview(owner=null){
 const complete=needed.every(k=>typeof owner?.[k]==='function'),capsules=new WeakMap(),geometryCache=new Map();
 async function readRecord(head,manifestRaw,q){
  const ref=sourceDistrictReference(head,manifestRaw,q.district);if(!ref)return null;
  const key=JSON.stringify([pinKey(head.pin),head.releaseDigest,head.geometryEpoch,head.registryRevision,q.district,ref.digest]);let index=geometryCache.get(key);
  if(!index){index=signedDoorIndex(await owner.readSignedDistrict(q.district,head),ref);if(!index)return null;if(geometryCache.size>=4)geometryCache.delete(geometryCache.keys().next().value);geometryCache.set(key,index);}
  const d=index.get(q.doorId);return d&&d.buildingId===q.buildingId&&d.level===q.level?{door:d,districtDigest:ref.digest}:null;
 }
 async function stable(c,head,q){
  const [n,h]=await Promise.all([owner.readAuthenticatedScene(),owner.readCurrentHead()]);
  return contextValid(n,q)&&contextKey(n)===contextKey(c)&&h?.source==='verified-current-signed-map-owner'&&pinEqual(h.pin,head.pin)&&h.releaseDigest===head.releaseDigest&&h.geometryEpoch===head.geometryEpoch&&h.registryRevision===head.registryRevision;
 }
 // Explicit egress review reads current identity/head only. A temporary
 // read gap is never current authorization; it leaves ordinary local
 // continuity advisory conditional. An actually readable contradiction
 // (different CID, generation, scene, original access or signed head)
 // must not advise a former occupant. No occupancy/door state read.
 async function boundedEgressRead(read){
  let timer;
  try{return await Promise.race([Promise.resolve().then(read).then(value=>({value}),()=>({gap:true})),new Promise(resolve=>{timer=setTimeout(()=>resolve({gap:true}),750);})]);}
  finally{clearTimeout(timer);}
 }
 function presentDiff(value,expected,keys){
  return value&&typeof value==='object'&&keys.some(k=>Object.hasOwn(value,k)&&value[k]!==expected[k]);
 }
 function pinContradiction(value,expected){
  return value&&typeof value==='object'&&Object.keys(expected).some(k=>Object.hasOwn(value,k)&&value[k]!==expected[k]);
 }
 async function emergencyReview(c,head,q,d){
  const [cr,hr]=await Promise.all([boundedEgressRead(()=>owner.readAuthenticatedScene()),boundedEgressRead(()=>owner.readCurrentHead())]),n=cr.value,h=hr.value;
  const identityKeys=['uid','actorCid','actorGeneration','epochId','epochAt','scopeRevision','scene','district','buildingId','level','originalFloorAccess'];
  if(presentDiff(n,c,identityKeys)||pinContradiction(n?.pin,c.pin)||presentDiff(h,head,['releaseDigest','geometryEpoch','registryRevision'])||pinContradiction(h?.pin,head.pin))return result('unavailable');
  const currentIdentityVerified=contextValid(n,q)&&pinEqual(n.pin,c.pin)&&!presentDiff(n,c,identityKeys)&&n.motionRevision>=c.motionRevision&&(n.motionRevision!==c.motionRevision||n.receiptId===c.receiptId);
  if(currentIdentityVerified&&!inRect(n.point,d.stallRect))return result('unavailable');
  const currentHeadVerified=h?.source==='verified-current-signed-map-owner'&&pinEqual(h.pin,head.pin)&&h.releaseDigest===head.releaseDigest&&h.geometryEpoch===head.geometryEpoch&&h.registryRevision===head.registryRevision;
  // Both current reads verified: advisory for the same legitimate local
  // current actor. A newer movement receipt in the same stall is allowed
  // without re-freezing input, but any actual operation remains prohibited.
  const code=currentIdentityVerified&&currentHeadVerified?'source-review-egress-owner-required':'source-review-egress-local-continuity-only';
  return result(code,{egressMustRemainAvailable:true,requiresNativeOwner:true,requiresNoPrivateOccupancyRead:true,requiresCurrentLocalIdentityContinuity:true,currentIdentityVerified:!!currentIdentityVerified,currentHeadVerified:!!currentHeadVerified});
 }
 async function prepare(q){
  if(!validRequest(q))return result('unavailable');q=Object.freeze({...q});
  if(!complete)return result('future-signed-fixture-and-native-owner-not-bound');
  try{
   const got=await owner.readAuthenticatedScene();if(!contextValid(got,q))return result('unavailable');const c=snapshotContext(got);
   const signed=await owner.readCurrentSignedMap(),h=signed?.head;if(!h||!pinEqual(h.pin,c.pin))return result('unavailable');const head=snapshotHead(h);
   const record=await readRecord(head,signed.manifestRaw,q);if(!record)return result('unavailable');
   const d=record.door,floor=await owner.readVerifiedFloor({district:q.district,buildingId:q.buildingId,level:q.level,doorId:q.doorId},c,head);
   if(!floorMatches(floor,d,c,head,record))return result('unavailable');
   const inside=inRect(c.point,d.stallRect);
   // An already verified current occupant may emergency-exit from inside.
   // This branch must not wait for another person's occupancy state or
   // require a manual position-sync action. It is an advisory to the future
   // native owner, never a movement, lock release or authority mutation.
   if(inside&&['egress','open','unlock'].includes(q.op)){
    return await emergencyReview(c,head,q,d);
   }
   if(q.op==='egress'||q.op==='unlock'||!inside&&q.op!=='open'||!inRect(c.point,d.roomRect)||floor.actorApproachVerified!==true||!await stable(c,head,q))return result('unavailable');
   const centre=[d.openingRect[0]+d.openingRect[2]/2,d.openingRect[1]+d.openingRect[3]/2];
   if(Math.hypot(c.point[0]-centre[0],c.point[1]-centre[1])>36)return result('unavailable');
   const oldState=await owner.readDoorState(d.doorId,head);if(!stateValid(oldState,d,head))return result('unavailable');const state=Object.freeze({...oldState,pin:freezePin(oldState.pin)});
   if(q.op==='open'&&(state.position!=='closed'||state.locked)||q.op==='close'&&state.position!=='open'||q.op==='lock'&&(state.position!=='closed'||state.locked))return result('unavailable');
   // Minimal coarse authoritative safety proof only. No other UID, CID,
   // timestamps or personal trajectory is requested, returned or persisted.
   const gotSafety=await owner.readSafetySnapshot({doorId:d.doorId,fixtureId:d.fixtureId,doorRevision:state.doorRevision,geometryProofDigest:d.geometryProofDigest,actorCurrentProof:c.receiptId,releaseDigest:head.releaseDigest,geometryEpoch:head.geometryEpoch,registryRevision:head.registryRevision,mapManifestDigest:head.pin.manifestDigest},head);
   const safetyKeys=['source','doorId','fixtureId','doorRevision','geometryProofDigest','actorCurrentProof','releaseDigest','geometryEpoch','registryRevision','mapManifestDigest','mode','sweepClear','safetyRevision','safetyDigest'];
   if(!allKeys(gotSafety,safetyKeys))return result('unavailable');const safety=Object.freeze(Object.fromEntries(safetyKeys.map(k=>[k,gotSafety[k]])));
   if(
      safety.source!=='verified-native-privacy-door-safety-owner'||safety.doorId!==d.doorId||safety.fixtureId!==d.fixtureId||safety.doorRevision!==state.doorRevision||
      safety.geometryProofDigest!==d.geometryProofDigest||safety.actorCurrentProof!==c.receiptId||safety.releaseDigest!==head.releaseDigest||safety.geometryEpoch!==head.geometryEpoch||safety.registryRevision!==head.registryRevision||safety.mapManifestDigest!==head.pin.manifestDigest||safety.mode!==(inside?'own-only':'vacant')||safety.sweepClear!==true||!integer(safety.safetyRevision)||!hex(safety.safetyDigest)||
      !await stable(c,head,q))return result('unavailable');
   const newer=await owner.readDoorState(d.doorId,head);if(!stateValid(newer,d,head)||newer.doorRevision!==state.doorRevision||newer.stateDigest!==state.stateDigest||!await stable(c,head,q))return result('unavailable');
   const capsule=Object.freeze({});capsules.set(capsule,{q:{...q},contextKey:sha(contextKey(c)),head:{pin:head.pin,releaseDigest:head.releaseDigest,geometryEpoch:head.geometryEpoch,registryRevision:head.registryRevision},
    doorId:d.doorId,fixtureId:d.fixtureId,doorRevision:state.doorRevision,stateDigest:state.stateDigest,safetyRevision:safety.safetyRevision,safetyDigest:safety.safetyDigest});
   return result('source-matched-owner-cas-still-required',{reviewCapsule:capsule,requiresNativeAtomicCAS:true});
  }catch{return result('unavailable');}
 }
 // One use only; no operation performed here, no private capsule fields
 // returned to client/UI. Future actual owner must re-read all authority
 // and safety inside its atomic mutation, not write from this check.
 async function consumeReview(capsule){
  const x=capsules.get(capsule);if(!x)return result('unavailable');capsules.delete(capsule);
  try{const c=await owner.readAuthenticatedScene(),h=await owner.readCurrentHead();
   if(!contextValid(c,x.q)||sha(contextKey(c))!==x.contextKey||h?.source!=='verified-current-signed-map-owner'||!pinEqual(h.pin,x.head.pin)||h.releaseDigest!==x.head.releaseDigest||h.geometryEpoch!==x.head.geometryEpoch||h.registryRevision!==x.head.registryRevision)return result('unavailable');
   const s=await owner.readDoorState(x.doorId,h);if(!stateValid(s,{doorId:x.doorId,fixtureId:x.fixtureId},h)||s.doorRevision!==x.doorRevision||s.stateDigest!==x.stateDigest)return result('unavailable');
   return result('review-consumed-no-mutation',{requiresNativeAtomicCAS:true,requiresFreshSafetyProofInsideCommit:true});
  }catch{return result('unavailable');}
 }
 return Object.freeze({prepare,consumeReview,currentProductionBindingPresent:false,formalWriteAuthorized:false,mayActivate:false});
}
