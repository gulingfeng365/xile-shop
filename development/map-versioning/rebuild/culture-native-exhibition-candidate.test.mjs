import assert from 'node:assert/strict';import test from 'node:test';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {buildOriginalCultureExhibitionProof} from './culture-native-exhibition-candidate.mjs';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
const folder=new URL('./evidence/culture-native-auditorium-1472-v1/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8'));
const raw=gunzipSync(Buffer.from(manifest.parts.map(x=>fs.readFileSync(new URL(x.path.split('/').at(-1),folder),'utf8')).join(''),'base64'));
const map='./development/map-versioning/rebuild/rail-map';
export let verifiedExhibition;
await test('original culture exact source and two-profile combined physical proposal keep native counters and original uses',()=>{
 const r=buildOriginalCultureExhibitionProof(map,raw);verifiedExhibition=r;assert.equal(r.sourceRows,1472);assert.equal(r.nativeExactSpecProfilesReconstructed,2);assert.equal(r.sourceRowBindings.length,1472);assert.equal(new Set(r.sourceRowBindings.map(x=>x.sourceId)).size,1472);
 assert.equal(r.originalExhibitionRoomsByExactProfileBinding,2944);assert.equal(r.originalCounterFixturesByExactProfileBinding,5888);assert.equal(r.proposedDisplayCasesByExactProfileBinding,11776);
 for(const p of r.profileProofs){const s=p.originalSpec;assert.equal(p.levels.length,2);assert.equal(p.originalCountersRetained,4);assert.equal(p.proposedDisplayCases,8);
 for(const l of p.levels){const old=l.originalPlan,proposed=l.proposedPlan,combined=l.combinedAuditoriumAndExhibitionConcept;
  assert.deepEqual(proposed.fixtures.slice(0,old.fixtures.length),old.fixtures);assert.equal(l.originalCounters.length,2);assert.equal(l.proposedDisplayApproaches.length,4);
  for(const q of [proposed,combined]){assert.deepEqual(q.rooms,old.rooms);assert.deepEqual(q.walls,old.walls);assert.deepEqual(q.entry,old.entry);assert.deepEqual(q.core,old.core);assert.deepEqual(q.corridor,old.corridor);
   assert.equal(measureFloor(s,q).grossM2,l.originalMetrics.grossM2);assert.equal(measureFloor(s,q).usableM2,l.originalMetrics.usableM2);assert.ok(measureFloor(s,q).walkableM2<l.originalMetrics.walkableM2);
   for(const route of [...l.originalCounterApproaches,...l.proposedDisplayApproaches.map(x=>x.points)])for(let i=0;i<route.length;i++){const a=route[Math.max(0,i-1)],b=route[i];assert.ok(floorClear(s,q,a,b)&&floorClear(s,q,b,a));}
  }
 }
 assert.equal(p.actualNewCapacity,0);assert.equal(p.actualExhibitInventory,null);assert.equal(p.actualExhibitionOpening,null);assert.equal(p.actualLandRights,null);assert.equal(p.mayActivate,false);assert.equal(p.formalWriteAuthorized,false);}
});
await test('modified prior proof not accepted',()=>assert.throws(()=>buildOriginalCultureExhibitionProof(map,Buffer.concat([raw,Buffer.from(' ')])),/exact #2628/));
