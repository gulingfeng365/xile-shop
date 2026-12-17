import test from 'node:test';
import assert from 'node:assert/strict';
const [{proposeInitialStreetAnchor},{simulate,region},{expand},{streetStops,blocker}]=await Promise.all([
 import('./world63-initial-placement.mjs'),import('../../site/city2d-region.js'),
 import('../../site/city2d-roam.js'),import('../../site/city2d-geometry.js')
]);
const world=expand(region(simulate(12)),12,()=>{});
const actor={cid:'fixture-cid',generation:1,worldEpoch:'formal-v1:100'};
const clock={paused:false,rate:50,worldMs:200,revision:3};
const topologyVersion='fixture-national-topology';
const creation={...actor,source:'verified-initial-character-creation',receiptId:'fixture-creation',topologyVersion,
 worldMs:clock.worldMs,clockRevision:clock.revision};
const args={creation,actor,world,topologyVersion,clock};

test('fixture placement reuses the actual clear starting sidewalk without making a boarding claim',()=>{
 const anchor=proposeInitialStreetAnchor({...args,creation:{...creation,x:9,y:9,room:'next-stop'}});
 assert.ok(anchor);
 assert.deepEqual([anchor.x,anchor.y],streetStops.home.slice(0,2));
 assert.equal(blocker('street',anchor.x,anchor.y,world,true),undefined);
 assert.equal(anchor.fromReceipt,creation.receiptId);
 assert.equal(anchor.sequence,0);
 assert.equal(anchor.admission,undefined);
 assert.equal(anchor.stop,undefined);
});

test('needs this life and its first empty placement with the same epoch',()=>{
 for(const extra of [{cid:'other-character'},{generation:2},{worldEpoch:'former-world'},{anchor:{sequence:0}}])
  assert.equal(proposeInitialStreetAnchor({...args,actor:{...actor,...extra}}),null);
 assert.equal(proposeInitialStreetAnchor({...args,creation:{...creation,source:'presence'}}),null);
 assert.equal(proposeInitialStreetAnchor({...args,creation:{...creation,generation:2},actor:{...actor,generation:2}}),null);
});

test('stale frontier, paused clock, topology drift, and blocked sidewalk fail closed',()=>{
 for(const changes of [{paused:true},{rate:1},{worldMs:199},{worldMs:201},{revision:2}])
  assert.equal(proposeInitialStreetAnchor({...args,clock:{...clock,...changes}}),null);
 assert.equal(proposeInitialStreetAnchor({...args,topologyVersion:'different-map'}),null);
 // Outside the audited walkable region.
 assert.equal(proposeInitialStreetAnchor({...args,world:{...world,w:20}}),null);
});
