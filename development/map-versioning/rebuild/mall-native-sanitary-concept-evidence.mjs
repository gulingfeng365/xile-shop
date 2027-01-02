import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{gunzipSync}from'node:zlib';
import{actualEntryPin,actualFloorPins,actualNativePins}from'./mall-native-sanitary-fixture-concept.mjs';
import{expectedSchoolSourcePin}from'./school-campus-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export function verifyMallNativeSanitaryEvidence(manifestRaw,wrapperRaw){
 const m=JSON.parse(manifestRaw);assert.equal(m.runtimeSourceEntry,actualEntryPin);assert.deepEqual(m.originalMapPin,expectedSchoolSourcePin);assert.deepEqual(m.actualFloorPins,actualFloorPins);assert.deepEqual(m.actualNativePins,actualNativePins);
 assert.equal(sha(wrapperRaw),m.wrapperSha);const bytes=gunzipSync(Buffer.from(JSON.parse(wrapperRaw).gzip,'base64'));assert.equal(bytes.length,m.rawBytes);assert.equal(sha(bytes),m.rawSha);
 const r=JSON.parse(bytes);assert.equal(r.rows.length,4);assert.equal(m.profiles,4);const seen=new Set(),signatures=new Set();
 const summary={malls:0,floors:0,northFloors:0,southFloors:0,visitorPlaces:0,tenants:0,originalBasins:0,proposedBasins:0,toilets:0,larger:0,screens:0,freeLoss:0,walkableLoss:0,checks:{}};
 for(const x of r.rows){assert.ok(/^[a-f0-9]{64}$/.test(x.specDigest)&&!seen.has(x.specDigest));seen.add(x.specDigest);assert.equal(x.originalCapacity.unit,'visitor-places');
  assert.deepEqual(x.originalDimensionsM,[1276/24,596/24]);assert.equal(x.footprintM2,1276*596/576);assert.ok(Math.abs(x.originalGrossM2-x.footprintM2*x.levels)<1e-6);assert.equal(x.originalUsableM2,x.levels*960);
  assert.equal(x.floors.length,x.levels);assert.ok(Number.isSafeInteger(x.buildings)&&x.buildings>0);summary.malls+=x.buildings;let cap=0;
  for(const [i,q] of x.floors.entries()){
   assert.equal(q.level,i+1);assert.equal(q.north,i===0);assert.equal(q.originalVisitorPlaces,i===0?120:180);assert.equal(q.originalTenants,i===0?4:6);assert.equal(q.originalBasins,2);
   assert.ok(/^[a-f0-9]{64}$/.test(q.exactGeometrySignature));signatures.add(q.exactGeometrySignature);const [u,v,w,h]=q.room.rect;assert.equal(w,288);assert.equal(h,240);
   assert.equal(q.stalls.length,6);assert.equal(q.stalls.filter(s=>s.kind==='larger').length,1);
   assert.equal(q.addedFixtures.filter(f=>f.kind==='privacy-screen').length,26);assert.equal(q.addedFixtures.filter(f=>f.kind==='toilet').length,6);assert.equal(q.addedFixtures.filter(f=>f.kind==='washbasin').length,2);
   for(const [j,a] of q.addedFixtures.entries()){const z=a.rect;assert.equal(a.room,q.room.id);assert.ok(z[0]>=u&&z[1]>=v&&z[0]+z[2]<=u+w&&z[1]+z[3]<=v+h&&z[2]>0&&z[3]>0);
    assert.ok(!q.addedFixtures.slice(0,j).some(f=>overlap(f.rect,z)));if(a.kind==='toilet'){assert.deepEqual(z.slice(2),[12,18]);assert.equal(a.bowlFacing,q.north?'S':'N');}if(a.kind==='washbasin')assert.deepEqual(z.slice(2),[22,15]);}
   for(const s of q.stalls){assert.ok(s.openingU>=32&&s.openingRect[2]===s.openingU&&s.openingRect[3]===4);assert.equal(s.bowlFacing,q.north?'S':'N');assert.ok(q.addedFixtures.some(f=>f.kind==='toilet'&&JSON.stringify(f.rect)===JSON.stringify(s.toilet)&&f.bowlFacing===s.bowlFacing));
    assert.equal(s.opaqueLatchablePrivacyDoorRequired,true);assert.equal(s.actualPrivacyDoorOperation,null);if(s.kind==='larger'){assert.equal(s.localTurnSquareM,1.5);assert.ok(s.turn&&s.openingU>=40);}else assert.equal(s.turn,null);}
   const c=q.checks;assert.equal(c.originalTenantDoors,q.originalTenants);assert.equal(c.originalTenantRoomPoints,q.originalTenants);assert.equal(c.originalRetailWithApproach,c.originalRetailFixtures);assert.equal(c.originalRetailWithoutApproach,0);assert.ok(c.originalRetailApproaches>=c.originalRetailFixtures);
   assert.equal(c.originalBasinApproaches,2);assert.equal(c.proposedBasinApproaches,2);assert.equal(c.proposedToiletApproaches,6);assert.equal(c.proposedLocalLargeTurn,1);
   assert.equal(q.originalArea.grossM2,q.proposedArea.grossM2);assert.equal(q.originalArea.usableM2,q.proposedArea.usableM2);assert.ok(q.originalArea.freeM2>q.proposedArea.freeM2&&q.originalArea.walkableM2>q.proposedArea.walkableM2);
   for(const k of ['actualTenantTitle','actualVisitorAdmission','actualToiletOperation','actualAccessibilityCertification','actualPrivacyDoorOperation'])assert.equal(q[k],null);assert.equal(q.formalWriteAuthorized,false);assert.equal(q.mayActivate,false);
   const n=x.buildings;summary.floors+=n;summary[q.north?'northFloors':'southFloors']+=n;summary.visitorPlaces+=q.originalVisitorPlaces*n;summary.tenants+=q.originalTenants*n;summary.originalBasins+=q.originalBasins*n;summary.proposedBasins+=2*n;summary.toilets+=6*n;summary.larger+=n;summary.screens+=26*n;summary.freeLoss+=(q.originalArea.freeM2-q.proposedArea.freeM2)*n;summary.walkableLoss+=(q.originalArea.walkableM2-q.proposedArea.walkableM2)*n;
   for(const [k,v] of Object.entries(c)){assert.ok(Number.isSafeInteger(v)&&v>=0);summary.checks[k]=(summary.checks[k]??0)+v*n;}cap+=q.originalVisitorPlaces;
  }assert.equal(cap,x.originalCapacity.amount);
 }
 assert.equal(signatures.size,2);assert.equal(r.exactGeometryPatterns,2);assert.equal(m.exactGeometryPatterns,2);
 assert.deepEqual(summary,m.summary);assert.equal(summary.malls,156);assert.equal(summary.floors,579);assert.equal(summary.visitorPlaces,94860);assert.equal(summary.toilets,3474);
 assert.deepEqual(r.unmodified,m.unmodified);assert.deepEqual(r.unmodified,{shop:{buildings:27106,firstFloorsWithoutSanitary:27106,otherFloorsWithSanitary:11701},supermarket:{buildings:2371,firstFloorsWithoutSanitary:2371,otherFloorsWithSanitary:0}});
 for(const p of [m,r]){assert.equal(p.largerMallCandidateChanged,false);assert.equal(p.originalTenantAuthorityChanged,false);for(const k of ['actualTenantTitle','actualVisitorAdmission','actualToiletOperation','actualAccessibilityCertification','actualPrivacyDoorOperation'])assert.equal(p[k],null);
  assert.equal(p.privacyDoorOwnerRequired,true);assert.equal(p.rendererOrientationAndMapOwnerRequired,true);assert.equal(p.formalWriteAuthorized,false);assert.equal(p.mayActivate,false);}
 assert.equal(m.newFormalRooms,0);assert.equal(m.newFormalFixtures,0);return {rows:r.rows,summary,unmodified:r.unmodified};
}
