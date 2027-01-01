// CITY_NATIONAL=1 node development/map-versioning/rebuild/interior-visit-audit.mjs <bundle>
// Replay the real controller against every distinct sealed building plan.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {housingSlots} from '../../../site/city2d-rebuild-housing.js';

function same(a,b) {
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7,'unexpected position '+a+' vs '+b);
}

export function walk(visit,point) {
  const {spec,plan,x,y}=visit.pose();
  const route=visit.planTo(...point);
  assert.ok(route,'unreachable '+point);
  same(route[0],[x,y]);
  same(route.at(-1),point);
  for(const next of route.slice(1)) {
    const p=visit.pose();
    assert.ok(floorClear(spec,plan,[p.x,p.y],next),'blocked segment');
    visit.move(next[0]-p.x,next[1]-p.y);
    const q=visit.pose();
    same([q.x,q.y],next);
  }
  return route.length-1;
}

export function visitTemplate(spec,counts={}) {
  const add=(key,n=1)=>counts[key]=(counts[key]??0)+n;
  const home=spec.kind==='housing',detached=spec.type==='detached';
  const lot={spec};
  const visibleUnits=home?Array.from({length:spec.levels},(_,i)=>
    housingSlots(spec,i+1).map(u=>u.room??'home')).flat():[];
  const visit=createFloorVisit({lot,visibleUnits});
  assert.equal(visit.near()?.kind,'exit');
  add('buildings');
  for(let level=1;level<=spec.levels;level++) {
    const pose=visit.pose(),{plan}=pose;
    assert.equal(pose.level,level);
    add(home?'residentialLevels':'serviceLevels');
    if(home) {
      const visitor=createFloorVisit({lot,level});
      if(detached)assert.equal(visitor,null);
      else {
        const guest=visitor.pose().plan;
        assert.equal(guest.units.length,0);
        assert.ok(guest.rooms.every(q=>!Object.hasOwn(q,'unit')));
        assert.ok(guest.fixtures.every(q=>!Object.hasOwn(q,'unit')));
        for(const unit of plan.units) {
          assert.equal(visitor.planTo(...unit.entry),null);
          add('deniedUnits');
        }
        if(plan.core)add('segments',walk(visitor,plan.core));
        if(plan.auxCore)add('segments',walk(visitor,plan.auxCore));
      }
    }
    for(const room of plan.rooms) {
      if(room.door) {
        add('segments',walk(visit,room.door));
        assert.equal(visit.near()?.room,room.id);
        add('serviceDoors');
      }
      add('segments',walk(visit,room.point));
      add('rooms');
    }
    for(const unit of plan.units??[]) {
      add('segments',walk(visit,unit.entry));
      add('units');
    }
    if(plan.auxCore) {
      add('segments',walk(visit,plan.auxCore));
      assert.equal(visit.near()?.kind,'stairs');
      add('auxLandings');
    }
    if(plan.core) {
      add('segments',walk(visit,plan.core));
      assert.equal(visit.near()?.kind,'stairs');
    }
    if(level<spec.levels) {
      assert.ok(visit.change(level+1));
      add('up');
    }
  }
  if(spec.levels>1) {
    assert.ok(visit.change(1));
    add('returns');
  }
  add('segments',walk(visit,visit.pose().plan.entry));
  assert.equal(visit.near()?.kind,'exit');
  return counts;
}

export function auditVisits(root) {
  const artifact=readArtifact(root),specs=new Map();
  for(const {id} of artifact.manifest.districts)
    for(const spec of artifact.district(id).specs)specs.set(JSON.stringify(spec),spec);
  const counts={revision:artifact.pin.revision,districts:artifact.manifest.districts.length};
  for(const spec of specs.values()) {
    try {visitTemplate(spec,counts)}
    catch(error){throw Error(JSON.stringify(spec),{cause:error})}
  }
  return counts;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(auditVisits(process.argv[2])));
