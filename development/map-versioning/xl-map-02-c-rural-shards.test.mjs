import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRuralDistrictShardLoader} from '../../site/city2d-rural-district-shard-loader.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {censusRuralShardCandidates} from './xl-map-02-c-rural-shards.mjs';
test('all resident-limited digest checked rural shard receipt areas and addresses',async()=>{
 const allowed=new Set(ruralDistrictShards.map(s=>s.asset));
 const loader=createRuralDistrictShardLoader(ruralDistrictShards,{origin:'https://isolated.example',maxResident:2,fetchImpl:async u=>{
  assert.ok(allowed.has(u.pathname));
  return new Response(readFileSync(new URL('../../site/'+u.pathname.split('/').at(-1),import.meta.url)));
 }});
 const result=await censusRuralShardCandidates(loader,ruralDistrictShards);
 assert.equal(result.districts.length,ruralDistrictShards.length);
 assert.equal(result.distinctCandidateAddresses,ruralDistrictShards.reduce((n,d)=>n+d.homes,0));
 assert.equal(result.currentMapVerified,false);assert.equal(result.actualAvailable,null);
 assert.ok(loader.metrics().resident.length<=2);
 console.log({districts:result.districts.length,candidateAddresses:result.distinctCandidateAddresses,grossCandidateM2:result.districts.reduce((n,d)=>n+d.grossCandidateM2,0),candidateBeds:result.districts.reduce((n,d)=>n+d.bedCandidates,0),requests:loader.metrics().requests,maxResident:2});
});
