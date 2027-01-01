import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {performance} from 'node:perf_hooks';
import {region,simulate,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {generateSuperblockPreview} from './world63-c38-superblock-preview-map.mjs';
const proof=JSON.parse(readFileSync(process.env.URBAN_SITE_PROOF??'/tmp/c38-urban-superblock-proof.json','utf8'));
test('on-demand 91 real large proposals, 364 preview tower geometries and physical collisions; no base map mutation',()=>{
 const base=expand(region(simulate(0)),0,()=>{}),start=performance.now();let towers=0,rooms=0,tiles=0;
 const ids=new Set();
 for(const q of proof.sites){
  const p=generateSuperblockPreview(base,q);assert.ok(p,q.proposalId);assert.equal(p.getTileCount(),0);
  const v=p.verify();assert.ok(v,q.proposalId);assert.equal(v.generatedTiles,4);assert.equal(v.registeredUnits,0);assert.equal(v.officialMapMutated,false);
  for(const d of v.doors){assert.equal(d.widthM,22);assert.equal(d.depthM,18);assert.ok(!ids.has(d.proposalId));ids.add(d.proposalId);assert.ok(p.walkable(...d.entry));assert.equal(p.roadPolicy(...d.entry),'proposed-pedestrian-courtyard');towers++}
  for(const t of q.towers)for(const floor of t.dwellingFloors){const m=p.room(t.proposalId,floor,'mixed'),c=p.room(t.proposalId,floor,'compact');assert.deepEqual([m.rooms.length,c.rooms.length],[4,6]);assert.equal(m.officialHousingRights,false);rooms+=m.rooms.length+c.rooms.length}
  tiles+=p.getTileCount();
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const t=base.at((q.i+dx)*840+420,originY(q.j+dy)+220);assert.ok(t.wilderness&&t.lots.every(l=>!l.use));assert.equal(t.superblockCandidateOnly,undefined)}
 }
 assert.equal(towers,proof.stats.largeBuildingSitesIfApproved);assert.equal(tiles,towers);assert.equal(base.venues.has([...ids][0]),false);
 console.log(JSON.stringify({sites:proof.sites.length,previewTowers:towers,lazyTiles:tiles,checkedAlternativeFloorRoomReferences:rooms,roadAndBaseMapMutations:0,officialRegisteredUnits:0,elapsedMs:performance.now()-start}));
});
