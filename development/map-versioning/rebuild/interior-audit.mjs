// CITY_NATIONAL=1 node development/map-versioning/rebuild/interior-audit.mjs <bundle>
// Plan identity, not building count, determines the ceiling, doors and props.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {interiorLayout} from '../../../site/city2d-rebuild-interior.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {contains,overlaps} from '../../../site/city2d-rebuild-block.js';

export function auditInteriors(root) {
  const artifact=readArtifact(root),specs=new Map(),kinds=new Set();
  const counts={districts:0,housingFloors:0,serviceFloors:0,entrances:0,windows:0,serviceDoors:0,unitDoors:0};
  for(const {id} of artifact.manifest.districts) {
    const shard=artifact.district(id);
    for(const spec of shard.specs)specs.set(JSON.stringify(spec),spec);
    counts.districts++;
  }
  for(const spec of specs.values())for(let level=1;level<=spec.levels;level++) {
    const home=spec.kind==='housing',detached=spec.type==='detached';
    const plan=(home?housingFloor:serviceFloor)(spec,level);
    const visibleUnits=detached?[spec.unnumbered?'home':'101']:plan.units?.map(u=>u.room);
    const view=interiorLayout({spec,plan,level,visibleUnits});
    assert.equal(view.walls,plan.walls);
    assert.equal(view.rooms.length,plan.rooms.length);
    assert.equal(view.fixtures.length,plan.fixtures.length);
    for(const fixture of view.fixtures)kinds.add(fixture.kind);
    for(const {rect} of view.windows) {
      const [x,y,w,h]=rect;
      assert.ok(plan.walls.some(r=>contains(r,x,y)&&contains(r,x+w,y+h)));
      assert.ok(!view.doors.some(d=>overlaps(rect,d.rect)));
      counts.windows++;
    }
    const exits=view.doors.filter(d=>d.main);
    assert.equal(exits.length,Number(level===1));
    if(level===1)assert.equal(exits[0].x,plan.entry[0]);
    counts.entrances+=exits.length;
    if(home) {
      const privateView=interiorLayout({spec,plan,level,visibleUnits:[]});
      assert.equal(privateView.rooms.some(r=>Object.hasOwn(r,'unit')),false);
      assert.equal(privateView.fixtures.some(f=>Object.hasOwn(f,'unit')),false);
      const units=detached?[]:plan.units;
      assert.equal(privateView.doors.filter(d=>d.hidden).length,units.length);
      for(const u of units)assert.equal(view.doors.filter(d=>d.label===u.room).length,1);
      counts.unitDoors+=units.length;
      counts.housingFloors++;
    } else {
      for(const room of view.rooms)
        assert.equal(view.doors.filter(d=>d.x===room.door[0]&&d.y===room.door[1]&&d.label===room.label).length,1);
      counts.serviceDoors+=plan.rooms.length;
      counts.serviceFloors++;
    }
  }
  return {revision:artifact.pin.revision,templates:specs.size,fixtureTypes:kinds.size,...counts};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(auditInteriors(process.argv[2])));
