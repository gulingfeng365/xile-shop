// CITY_NATIONAL=1 node development/map-versioning/rebuild/walkers-audit.mjs <bundle>
// Inspect actual street samples, never identities or entitlement rows.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {readArtifact} from './artifact.mjs';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {createRebuildWalkers} from '../../../site/city2d-rebuild-walkers.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {contains} from '../../../site/city2d-rebuild-block.js';

export function checkWalkers(block,people,ground) {
  const ids=new Set();
  for(const p of people) {
    assert.ok(!ids.has(p.id)&&p.id.startsWith('xl-walk-'));
    ids.add(p.id);
    const from=block.lots.find(l=>l.id===p.originDoor),to=block.lots.find(l=>l.id===p.destinationDoor);
    assert.ok(from&&to&&from!==to);
    assert.equal(from.name,p.origin);
    assert.equal(to.name,p.destination);
    assert.equal(p.intent==='shop',isRetailStore(to.spec));
    assert.deepEqual(to.point,p.door);
    assert.equal(p.home,null);
    assert.equal(p.workplace,null);
    assert.ok(p.modelOnly&&!p.formalPresence&&!p.actualDuty&&!p.worker&&!p.npcMobility);
    assert.ok(p.progress>=0&&p.progress<=1);
    const pos=[p.x,p.y];
    assert.ok(ground.clear(pos));
    assert.ok(contains(block.envelope,...pos,8));
    assert.ok([...block.walks,from.approach,to.approach].some(r=>contains(r,...pos)));
    for(const lot of block.lots)assert.ok(!lot.bays.some(r=>clip(r,pos,pos,8)));
    for(const other of people)if(p!==other)assert.ok(Math.hypot(p.x-other.x,p.y-other.y)>=16);
  }
}

export function auditWalkers(root) {
  const artifact=readArtifact(root);
  const counts={districts:0,blocks:0,stations:0,retail:0,poses:0,day:0,night:0};
  for(const {id} of artifact.manifest.districts) {
    const shard=artifact.district(id),view=openDistrict(shard),ground=streetGround(view);
    const samplers=createRebuildWalkers({ground}),byType=new Map();
    search:for(const place of shard.places)for(const row of place.blocks) {
      const codes=[...row[5],...row[6]];
      if(codes.length<2)continue;
      const specs=codes.map(n=>shard.specs[n<0?shard.legacy[-n-1][1]:n]);
      const kind=row[9]?'station':specs.some(isRetailStore)?'retail':specs.some(s=>s.kind==='housing')?'housing':null;
      if(kind&&!byType.has(kind))byType.set(kind,readBlock(shard,place,row));
      if(byType.size===3)break search;
    }
    assert.ok(byType.has('housing'));
    for(const [kind,block] of byType) {
      if(kind==='station')counts.stations++;
      if(kind==='retail')counts.retail++;
      counts.blocks++;
      const tile={rebuild:{blocks:[block],bounds:block.envelope}};
      for(const scale of [1,1.5/50]) {
        let seen=0;
        for(let hour=0;hour<24;hour++) {
          const ms=((hour+16)%24)*72000;
          const people=samplers.sample(tile,ms,hour,scale);
          checkWalkers(block,people,ground);
          counts.poses+=people.length;
          counts[hour<6||hour>=22?'night':'day']+=people.length;
          seen+=people.length;
        }
        assert.ok(seen>0,'no valid walk in '+id+' '+block.i+','+block.j);
      }
    }
    counts.districts++;
  }
  assert.equal(counts.districts,296);
  return {revision:artifact.pin.revision,...counts};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(auditWalkers(process.argv[2])));
