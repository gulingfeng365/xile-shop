import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {road705Plan,occupancyParameters,validateOccupancy,patchClient,patchServer,undoRoad705} from '../world63-road-preserved-40-packed.mjs';
const proof=JSON.parse(readFileSync(new URL('./world63-road-preserved-40-r797-proof.json',import.meta.url),'utf8'));
const old=JSON.parse(readFileSync(new URL('../../development/society/world63-road-preserved-housing-proof-R538.json',import.meta.url),'utf8'));
test('fixed prior 40-site 160-building geometry and exact all-cadastral 640+640 keys; no formal claim',()=>{
 const plan=road705Plan(),[doors,roads]=occupancyParameters().map(JSON.parse),ids=new Set(doors.map(r=>r[1]));
 const expected=JSON.parse(readFileSync(new URL('./world63-road-preserved-40-occupancy-keys.json',import.meta.url),'utf8'));assert.deepEqual(doors,expected.doors);assert.deepEqual(roads,expected.roads);
 assert.equal(plan.length,40);assert.equal(new Set(plan.map(s=>s.district)).size,40);assert.equal(doors.length,640);assert.equal(ids.size,640);assert.equal(roads.length,640);assert.equal(new Set(roads.map(r=>r[1])).size,640);
 assert.equal(old.rows.length,160);assert.equal(new Set(old.rows.map(r=>r.plotId)).size,160);
 for(const r of old.rows){assert.ok(ids.has(r.plotId));assert.equal(r.levels,6);}
 const rowByDistrict=new Map(plan.map((p,i)=>[p.district,i+1])),doorSite=new Map(doors.map(([i,k])=>[k,i]));
 for(const r of old.rows)assert.equal(doorSite.get(r.plotId),rowByDistrict.get(r.district));
 assert.equal(proof.productionWrites,0);assert.equal(proof.formalOccupancy,null);assert.equal(proof.formalHousingRegistered,0);assert.equal(proof.actualPublicGeometry.conflicts.length,0);
});
test('exact all-or-nothing occupancy gate: stale, unknown, occupied, missing, duplicate or non-integer fails',()=>{
 const rows=road705Plan().map((_,i)=>({site:i+1,version:42,unknown:0,occupied:0,population:0,registered:0,development:0,works:0})),fresh={worldVersion:42,rows};assert.equal(validateOccupancy(fresh),42);
 for(const field of ['unknown','occupied','population','registered','development','works','version','site'])for(const value of [null,-1,1.5,99]){const bad=structuredClone(fresh);bad.rows[0][field]=value;assert.throws(()=>validateOccupancy(bad))}
 for(const field of ['unknown','occupied','population','registered','development','works']){const bad=structuredClone(fresh);bad.rows[0][field]=1;assert.throws(()=>validateOccupancy(bad))}
 for(const v of [null,{}, {...fresh,worldVersion:43},{...fresh,worldVersion:0},{...fresh,rows:rows.slice(1)},{...fresh,rows:[rows[1],...rows.slice(1)]}])assert.throws(()=>validateOccupancy(v));
});
test('pinned actual package proof and each synchronized runtime proof agree',()=>{
 assert.equal(proof.isolatedComposition.proof.mode,'isolated-fixture-not-authorized-for-release');
 assert.equal(proof.isolatedComposition.proof.worldVersion,null);
 const p=proof.isolatedComposition.proof;
 assert.equal(p.mainBefore,p.mainInverse);assert.equal(p.unchangedAssets,254);assert.equal(p.unchangedModules,30);assert.equal(p.assets.length,9);assert.equal(p.servers.length,5);
 assert.equal(proof.clientActualRuntime.buildings,160);assert.equal(proof.clientActualRuntime.roads,672000);assert.equal(proof.clientActualRuntime.walk,1120);assert.equal(proof.clientActualRuntime.oldOriginal,253);
 for(const r of proof.serverActualRuntime){assert.equal(r.actualServerMap,160);assert.equal(r.old,253);assert.equal(r.blocked,160);assert.equal(r.errors.length,0);assert.ok(r.fullParse&&r.inverse);assert.equal(r.newSha,p.servers.find(s=>s.name===r.name).newSha)}
 assert.throws(()=>patchClient('not-the-map'));assert.throws(()=>patchServer('unknown-runtime','abc'));assert.throws(()=>undoRoad705(new Map([['a','bad']]),[{name:'a',before:'before',after:'after'}]));
});

test('static map digest contract exact from verified 66 paths, not motion authority',()=>{
 const x=proof.staticMapRevision;
 const H=p=>createHash('sha256').update(JSON.stringify(['world63-static-map-v1',p])).digest('hex');
 for(const pairs of [x.old,x.next]){assert.equal(pairs.length,66);assert.deepEqual(pairs.map(p=>p[0]),pairs.map(p=>p[0]).sort());assert.equal(new Set(pairs.map(p=>p[0])).size,66);assert.ok(pairs.every(p=>/^[0-9a-f]{64}$/.test(p[1])));}
 assert.equal(H(x.old),x.oldDigest);assert.equal(H(x.next),x.newDigest);assert.notEqual(x.oldDigest,x.newDigest);
 assert.deepEqual(x.changedPairs,['/city2d-district-infill.js','/city2d-roam.js']);
 assert.ok(proof.publicationBlockedBy.some(s=>s.includes('topologyHash')));
});
