import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {destinationDistanceLabel,walkShortcutIds,searchDestinations,bulkTransitModes} from '../site/city2d-destination-search.js';

test('folds old cross-district and new neighborhood shortcuts into one map list without losing IDs',()=>{
 const ids=walkShortcutIds(['shop','school','bank','bus'],['plot-ginkgo-124','plot-ginkgo-008'],['project-65','project-64'],['shop','metro-0','local-stair']);
 assert.deepEqual(ids,['shop','school','bank','bus','plot-ginkgo-124','plot-ginkgo-008','project-65','project-64','metro-0','local-stair']);
 assert.equal(searchDestinations(ids.map(key=>({key,name:key})),'plot-ginkgo-124')[0].key,'plot-ginkgo-124');
});
test('nearby stop distances look different in whole metres instead of rounding to 0 km',()=>{
 assert.equal(destinationDistanceLabel(0),'当前位置');
 assert.equal(destinationDistanceLabel(.4),'不足 1 米');
 assert.equal(destinationDistanceLabel(26.7),'26 米');
 assert.equal(destinationDistanceLabel(49.9),'49 米');
 assert.equal(destinationDistanceLabel(1965.17),'1.97 公里');
});
const build=flag=>{
 const r=spawnSync('python3',['tools/build-city2d-worker.py',flag],{encoding:'utf8',maxBuffer:16*1024*1024});
 assert.equal(r.status,0,r.stderr);
 const match=r.stdout.match(/"\/open-world.html"\s*:\s*"([^"]+)"/);
 assert.ok(match,'missing packed browser entry');
 return gunzipSync(Buffer.from(match[1],'base64')).toString()
};
test('formal map has one destination entry; development keeps its standalone controls',()=>{
 const owner=build('--world63-owner-rollout'),dev=build('--world63-play-fixture');
 assert.doesNotMatch(owner,/id="(?:far|mobility)"/);
 assert.match(dev,/id="far" aria-label="跨区步行"/);assert.match(dev,/id="mobility"/);
 for(const necessary of ['trip','travel','transport','vehicle','places','guide','publicWorks']){
  assert.ok(owner.includes('id="'+necessary+'"'),necessary);
 }
});

test('bulk transportation toggle alternates all usable modes and mixed means select all',()=>{
 assert.deepEqual(bulkTransitModes([]),{enabled:false,all:false,next:false});
 assert.deepEqual(bulkTransitModes([false,false]),{enabled:true,all:false,next:true});
 assert.deepEqual(bulkTransitModes([true,false]),{enabled:true,all:false,next:true});
 assert.deepEqual(bulkTransitModes([true,true]),{enabled:true,all:true,next:false});
});
