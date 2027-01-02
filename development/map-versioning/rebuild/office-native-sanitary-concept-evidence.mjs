import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {actualEntryPin,actualFloorPins,actualNativePins} from './office-native-sanitary-fixture-concept.mjs';
import {expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export function verifyOfficeNativeSanitaryEvidence(manifestRaw,wrapperRaw){
 const m=JSON.parse(manifestRaw);assert.equal(m.runtimeSourceEntry,actualEntryPin);assert.deepEqual(m.originalMapPin,expectedSchoolSourcePin);assert.deepEqual(m.actualFloorPins,actualFloorPins);assert.deepEqual(m.actualNativePins,actualNativePins);
 assert.equal(sha(wrapperRaw),m.wrapperSha);const b=gunzipSync(Buffer.from(JSON.parse(wrapperRaw).gzip,'base64'));assert.equal(b.length,m.rawBytes);assert.equal(sha(b),m.rawSha);
 const r=JSON.parse(b);assert.equal(r.rows.length,38);assert.equal(m.profiles,38);
 const summary={buildings:0,floors:0,work:0,basins:0,toilets:0,larger:0,screens:0,oldRoomDoors:0,oldRoomPoints:0,oldWorkApproaches:0,oldWorkWithApproach:0,oldVerticalStops:0,freeLoss:0,walkableLoss:0},seen=new Set();
 for(const x of r.rows){
  assert.ok(/^[a-f0-9]{64}$/.test(x.specDigest)&&!seen.has(x.specDigest));seen.add(x.specDigest);assert.equal(x.floors.length,x.levels);assert.equal(x.originalCapacity.unit,'workstations');
  assert.ok(Number.isSafeInteger(x.buildings)&&x.buildings>0);summary.buildings+=x.buildings;let totalWork=0;
  for(const [i,q] of x.floors.entries()){
   assert.equal(q.level,i+1);const [u,v,w,h]=q.room.rect;assert.equal(h,168);assert.ok(w===192||w===388);
   assert.equal(q.originalWorkstations,w===192?35:7);assert.equal(q.originalWorkWithApproach,q.originalWorkstations);assert.ok(q.originalWorkApproaches>=q.originalWorkstations);assert.equal(q.originalBasins,2);assert.equal(q.basinTargets.length,2);
   assert.equal(q.stalls.length,w===192?3:2);assert.equal(q.stalls.filter(s=>s.kind==='larger').length,1);
   assert.equal(q.addedFixtures.filter(f=>f.kind==='privacy-screen').length,q.stalls.length*4);assert.equal(q.addedFixtures.filter(f=>f.kind==='toilet').length,q.stalls.length);
   for(const [j,a] of q.addedFixtures.entries()){
    const z=a.rect;assert.equal(a.room,q.room.id);assert.ok(z[0]>=u&&z[1]>=v&&z[0]+z[2]<=u+w&&z[1]+z[3]<=v+h&&z[2]>0&&z[3]>0);
    assert.ok(!q.addedFixtures.slice(0,j).some(f=>overlap(f.rect,z)));
    if(a.kind==='toilet')assert.deepEqual(z.slice(2),[12,18]);
   }
   for(const s of q.stalls){assert.ok(s.openingU>=28);if(s.kind==='larger'){assert.equal(s.localTurnSquareM,1.5);assert.ok(s.turn&&s.openingU>=40);}else assert.equal(s.turn,null);}
   assert.equal(q.originalArea.grossM2,q.proposedArea.grossM2);assert.equal(q.originalArea.usableM2,q.proposedArea.usableM2);assert.ok(q.originalArea.freeM2>q.proposedArea.freeM2&&q.originalArea.walkableM2>q.proposedArea.walkableM2);
   for(const k of ['actualTitle','actualToiletOperation','actualAccessibilityCertification'])assert.equal(q[k],null);assert.equal(q.formalWriteAuthorized,false);assert.equal(q.mayActivate,false);
   const n=x.buildings;summary.floors+=n;summary.work+=q.originalWorkstations*n;summary.basins+=q.originalBasins*n;summary.toilets+=q.stalls.length*n;summary.larger+=n;summary.screens+=q.addedFixtures.filter(f=>f.kind==='privacy-screen').length*n;summary.oldRoomDoors+=q.originalRoomDoors*n;summary.oldRoomPoints+=q.originalRoomPoints*n;summary.oldWorkApproaches+=q.originalWorkApproaches*n;summary.oldWorkWithApproach+=q.originalWorkWithApproach*n;summary.oldVerticalStops+=q.originalVerticalStops*n;summary.freeLoss+=(q.originalArea.freeM2-q.proposedArea.freeM2)*n;summary.walkableLoss+=(q.originalArea.walkableM2-q.proposedArea.walkableM2)*n;totalWork+=q.originalWorkstations;
  }assert.equal(totalWork,x.originalWorkstations);assert.equal(totalWork,x.originalCapacity.amount);
 }
 assert.deepEqual(summary,m.summary);assert.equal(summary.buildings,42898);assert.equal(summary.floors,118990);assert.equal(summary.work,3365502);assert.equal(summary.toilets,328429);
 for(const p of [m,r]){for(const k of ['actualFormalCapacity','actualTitle','actualAccessibilityCertification','actualToiletOperation'])assert.equal(p[k],null);assert.equal(p.rendererIntegrationRequired,true);assert.equal(p.formalWriteAuthorized,false);assert.equal(p.mayActivate,false);}
 assert.equal(m.newFormalRooms,0);assert.equal(m.newFormalFixtures,0);return {rows:r.rows,summary};
}
