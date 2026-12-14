import assert from 'node:assert/strict';
import test from 'node:test';
import {approvedSubdivisionDirectory,projectFrozenNationalSubdivision,MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
const scope='nationwide-referendum-only',version=MAP_VERSION;
test('128 parent catchments each have 8 unique children; player station is separate',()=>{
 const stations=approvedSubdivisionDirectory(scope,version);
 assert.equal(new Set(stations.map(x=>x.id)).size,1025);
 assert.equal(stations.filter(x=>x.id===ONLINE).length,1);
 for(let i=0;i<128;i++)assert.equal(stations.filter(x=>x.parentIndex===i).length,8);
 assert.throws(()=>approvedSubdivisionDirectory('assembly',version),/scope/);
 assert.throws(()=>approvedSubdivisionDirectory(scope,'v1'),/scope/);
});
test('assignment is stable within a frozen parent and insensitive to ballot preferences or shard',async()=>{
 const x={scope,version,cid:'PN000000003',parentIndex:0};
 const y=await projectFrozenNationalSubdivision(x);
 assert.match(y,/^c38-station-001-[1-8]$/);
 assert.equal(await projectFrozenNationalSubdivision({...x,preference:'opposed',part:299}),y);
 assert.match(await projectFrozenNationalSubdivision({...x,parentIndex:127}),/^c38-station-128-[1-8]$/);
 await assert.rejects(projectFrozenNationalSubdivision({...x,version:'old'}),/source/);
 await assert.rejects(projectFrozenNationalSubdivision({...x,parentIndex:128}),/parent/);
});
