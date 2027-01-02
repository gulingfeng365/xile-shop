import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {actualEntryPin,actualFloorPins,actualNativePins} from './school-native-sanitary-fixture-concept.mjs';
import {expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export function verifySchoolNativeSanitaryEvidence(manifestRaw,wrapperRaw){
 const m=JSON.parse(manifestRaw);assert.equal(m.runtimeSourceEntry,actualEntryPin);assert.deepEqual(m.originalMapPin,expectedSchoolSourcePin);assert.deepEqual(m.actualFloorPins,actualFloorPins);assert.deepEqual(m.actualNativePins,actualNativePins);
 assert.equal(sha(wrapperRaw),m.wrapperSha);const bytes=gunzipSync(Buffer.from(JSON.parse(wrapperRaw).gzip,'base64'));assert.equal(bytes.length,m.rawBytes);assert.equal(sha(bytes),m.rawSha);
 const r=JSON.parse(bytes);assert.equal(r.rows.length,27);assert.equal(m.profiles,27);const seen=new Set(),signatures=new Set(),types=new Set(['school','primary-school','lower-secondary-school','upper-secondary-school']);
 const summary={schools:0,floors:0,teachingFloors:0,adminFloors:0,pupilSeats:0,workstations:0,originalBasins:0,proposedBasins:0,toilets:0,larger:0,screens:0,freeLoss:0,walkableLoss:0,checks:{}};
 for(const x of r.rows){assert.ok(/^[a-f0-9]{64}$/.test(x.specDigest)&&!seen.has(x.specDigest)&&types.has(x.type));seen.add(x.specDigest);
  assert.equal(x.originalCapacity.unit,'pupil-seats');assert.equal(x.originalCapacity.amount,850);assert.equal(x.floors.length,x.levels);assert.ok(Number.isSafeInteger(x.buildings)&&x.buildings>0);summary.schools+=x.buildings;let pupils=0,work=0;
  for(const [i,q] of x.floors.entries()){
   assert.equal(q.level,i+1);assert.equal(q.originalPupilSeats,i<4?[240,240,210,160][i]:0);assert.ok(/^[a-f0-9]{64}$/.test(q.exactGeometrySignature));signatures.add(q.exactGeometrySignature);
   const [u,v,w,h]=q.room.rect;assert.equal(h,192);assert.equal(w,i<4?192:584);assert.equal(q.originalBasins,2);
   assert.equal(q.stalls.length,i<4?5:2);assert.equal(q.stalls.filter(s=>s.kind==='larger').length,1);
   assert.equal(q.addedFixtures.filter(f=>f.kind==='privacy-screen').length,i<4?22:8);assert.equal(q.addedFixtures.filter(f=>f.kind==='toilet').length,q.stalls.length);assert.equal(q.addedFixtures.filter(f=>f.kind==='washbasin').length,i<4?2:0);
   for(const [j,a] of q.addedFixtures.entries()){const z=a.rect;assert.equal(a.room,q.room.id);assert.ok(z[0]>=u&&z[1]>=v&&z[0]+z[2]<=u+w&&z[1]+z[3]<=v+h&&z[2]>0&&z[3]>0);
    assert.ok(!q.addedFixtures.slice(0,j).some(f=>overlap(f.rect,z)));if(a.kind==='toilet')assert.deepEqual(z.slice(2),[12,18]);if(a.kind==='washbasin')assert.deepEqual(z.slice(2),[22,15]);}
   for(const s of q.stalls){assert.ok(s.openingU>=28&&s.openingRect[2]===s.openingU&&s.openingRect[3]===4);assert.equal(s.opaqueLatchablePrivacyDoorRequired,true);assert.equal(s.actualPrivacyDoorOperation,null);
    if(s.kind==='larger'){assert.equal(s.localTurnSquareM,1.5);assert.ok(s.turn&&s.openingU>=40);}else assert.equal(s.turn,null);}
   const c=q.checks;assert.equal(c.originalPupilWithApproach,q.originalPupilSeats);assert.equal(c.originalPupilWithoutApproach,0);assert.ok(c.originalPupilApproaches>=q.originalPupilSeats);
   assert.equal(c.originalWorkWithApproach,q.originalWorkstations);assert.equal(c.originalWorkWithoutApproach,0);assert.ok(c.originalWorkApproaches>=q.originalWorkstations);
   assert.equal(c.originalBasinApproaches,2);assert.equal(c.proposedBasinApproaches,i<4?2:0);assert.equal(c.proposedToiletApproaches,q.stalls.length);assert.equal(c.proposedLocalLargeTurn,1);
   assert.equal(q.originalArea.grossM2,q.proposedArea.grossM2);assert.equal(q.originalArea.usableM2,q.proposedArea.usableM2);assert.ok(q.originalArea.freeM2>q.proposedArea.freeM2&&q.originalArea.walkableM2>q.proposedArea.walkableM2);
   for(const k of ['actualTitle','actualToiletOperation','actualAccessibilityCertification','actualChildPrivacySafetyCertification'])assert.equal(q[k],null);assert.equal(q.formalWriteAuthorized,false);assert.equal(q.mayActivate,false);
   const n=x.buildings;summary.floors+=n;summary[q.originalPupilSeats?'teachingFloors':'adminFloors']+=n;summary.pupilSeats+=q.originalPupilSeats*n;summary.workstations+=q.originalWorkstations*n;summary.originalBasins+=q.originalBasins*n;summary.proposedBasins+=q.addedFixtures.filter(f=>f.kind==='washbasin').length*n;summary.toilets+=q.stalls.length*n;summary.larger+=n;summary.screens+=q.addedFixtures.filter(f=>f.kind==='privacy-screen').length*n;summary.freeLoss+=(q.originalArea.freeM2-q.proposedArea.freeM2)*n;summary.walkableLoss+=(q.originalArea.walkableM2-q.proposedArea.walkableM2)*n;
   for(const [k,v] of Object.entries(c)){assert.ok(Number.isSafeInteger(v)&&v>=0);summary.checks[k]=(summary.checks[k]??0)+v*n;}pupils+=q.originalPupilSeats;work+=q.originalWorkstations;
  }assert.equal(pupils,x.originalCapacity.amount);assert.equal(work,x.originalWorkstations);
 }
 assert.equal(signatures.size,7);assert.equal(m.exactGeometryPatterns,7);assert.equal(r.exactGeometryPatterns,7);
 assert.deepEqual(summary,m.summary);assert.equal(summary.schools,5214);assert.equal(summary.floors,22813);assert.equal(summary.pupilSeats,4431900);assert.equal(summary.toilets,108194);assert.equal(summary.proposedBasins,41712);
 for(const p of [m,r]){assert.equal(p.originalCampusCandidatesChanged,false);for(const k of ['actualFormalAdmission','actualTitle','actualAccessibilityCertification','actualChildPrivacySafetyCertification','actualToiletOperation'])assert.equal(p[k],null);
  assert.equal(p.privacyDoorOwnerRequired,true);assert.equal(p.rendererAndMapOwnerRequired,true);assert.equal(p.formalWriteAuthorized,false);assert.equal(p.mayActivate,false);}
 assert.equal(m.newFormalRooms,0);assert.equal(m.newFormalFixtures,0);return {rows:r.rows,summary};
}
