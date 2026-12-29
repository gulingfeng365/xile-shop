// CITY_NATIONAL=1 node development/map-versioning/rebuild/compatibility-audit.mjs <bundle> [--pin FILE]
// Exhaustive for the verified, indexed source and any supplied extra addresses.
// Test poses are synthetic. Never read an account, persist a pose, accept an
// access grant or print an address, vehicle, lease or title in this report.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expectRevision,parkingSpaces,requirePin} from '../../../site/city2d-map-contract.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {readArtifact} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {collectSources} from './sources.mjs';

function ensure(condition,message) {
  if (!condition) throw Error(message);
}
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const blank = () => ({doors:0,oldFloors:0,oldHomeKeys:0,marketListings:0,oldRuralBuildings:0,
  movedDoors:0,reorientedDoors:0,syntheticRoundTrips:0,designBaysAtLegacyBuildings:0,
  retainedStationEntrances:0,stationFacadeOnlyFloors:0,restorableFloors:0});

function cachedPlans() {
  const cache = new WeakMap();
  return (spec,level)=>{
    let floors=cache.get(spec);
    if (!floors) cache.set(spec,floors=new Map());
    if (!floors.has(level)) {
      const build = spec.kind==='housing' ? housingFloor : serviceFloor;
      floors.set(level,build(spec,level));
    }
    return floors.get(level);
  };
}

export function auditCompatibilityDistrict({pin,sourceRevision,shard,sources,map}) {
  const district = openDistrict(shard), stats=blank();
  const entries = [...sources.housing,...sources.services];
  const indexed = new Map(entries.map(source=>[source.id,source]));
  ensure(district.district===sources.id && indexed.size===entries.length &&
    district.info().legacy===entries.length,'legacy district inventory mismatch');
  const floorPlan=cachedPlans();
  let block,station;
  const ground=map?streetGround(district,map):null;
  const geometry = {
    pin,sourceRevision,floorPlan,legacy:id=>indexed.get(id),locate:district.locate,
    terminal:id=>originalTerminal(map,id),
    streetClear:(x,y)=>blockClear(block,[x,y]) ||
      !!station && same(station.point,[x,y]) && ground.clear([x,y],[x,y],8)
  };
  const publicView = createRebuildCompatibility(geometry);
  const probe = createRebuildCompatibility({...geometry,authorize:()=>true,authorizeTerminal:()=>true});
  function roundTrip(reader,pose,options,scene) {
    const result = reader.restore(pose,options);
    ensure(result.ok && result.pose.scene===scene && same(reader.undo(result.rollback),pose),
      'synthetic pose or rollback failed ('+(result.reason??'unknown')+')');
    if (station) {
      const p=result.pose;
      ensure(scene==='street'?same([p.x,p.y],station.point):
        p.kind==='station' && p.locationId===station.id && p.floor===1 &&
        p.x===pose.x && p.y===pose.y && same([p.streetX,p.streetY],station.point),'station pose collision');
    }
    stats.syntheticRoundTrips++;
  }
  for (const src of entries) {
    const b=district.locate(src.id);
    ensure(b && b.id===src.id && b.district===src.district && b.spec.use===src.use &&
      (!src.keys?.length || b.spec.units===src.keys.length),'lost building, use, district or old room count');
    block=district.at(...b.point);
    ensure(block?.lots.some(l=>l.id===src.id) && blockClear(block,b.point,b.sidewalk) &&
      blockClear(block,b.sidewalk,b.corner),'blocked original doorway');
    station=src.terminalMode?originalTerminal(map,src.id):null;
    if (src.terminalMode) {
      ensure(station && !ground.lookup(station.i,station.j).changed && same(station.point,src.point),
        'original passenger gate unavailable');
      stats.retainedStationEntrances++;
    }
    const address=publicView.resolve(src.id);
    ensure(address.ok && same(address.point,station?.point??b.point) &&
      (!station || address.kind==='station' && address.buildingId===null),'unresolved original door');
    const bays=parkingSpaces(b);
    ensure(new Set(bays.map(q=>q.id)).size===bays.length &&
      bays.every(q=>q.buildingId===b.id && q.district===src.district && q.occupied===null && q.assignedTo===null),
      'ambiguous or preassigned design parking');
    stats.designBaysAtLegacyBuildings+=bays.length;
    stats.doors++;
    if (!same(src.point,b.point)) stats.movedDoors++;
    if (src.facing && src.facing!==b.facing) stats.reorientedDoors++;
    if (src.rural) stats.oldRuralBuildings++;
    const pose = {version:2,mode:'national-63',scene:'indoor',x:420,y:490,
      locationId:src.id,floor:1,streetX:src.point[0],streetY:src.point[1]};
    roundTrip(publicView,pose,{},'street');
    for (let level=1;level<=Math.max(src.levels??0,src.accessibleLevels??0);level++) {
      const floor=publicView.resolve(src.id+':'+level);
      stats.oldFloors++;
      if (station && level>src.accessibleLevels) {
        // Two storeys were drawn, but subway() exposed only room :1. Check
        // the new structural storey without inventing an old passenger pose.
        const saved={...pose,floor:level},denied=probe.restore(saved);
        ensure(!floor.ok && !denied.ok && same(probe.undo(denied.rollback),saved) &&
          b.spec.levels>=level && floorPlan(b.spec,level).core,'invalid historical station storey');
        stats.stationFacadeOnlyFloors++;
        continue;
      }
      ensure(floor.ok && floor.level===level && floor.home===null,'lost floor alias');
      roundTrip(probe,{...pose,floor:level},station?{actorId:'offline-station-probe'}:{},'indoor');
      stats.restorableFloors++;
    }
    for (const home of src.keys??[]) {
      const room=publicView.resolve(home);
      ensure(room.ok && room.home===home && room.door===src.id,'reassigned legacy room');
      roundTrip(probe,{...pose,floor:room.level},{home},'indoor');
      stats.oldHomeKeys++;
      if (src.marketHome===home) stats.marketListings++;
    }
  }
  return stats;
}

export async function auditCompatibilityBundle(root,{expectedPin,extraAddresses=[],map}={}) {
  const readPin=()=>requirePin(JSON.parse(readFileSync(join(root,'pin.json'))));
  const {pin,manifest,district,directory}=readArtifact(root,expectedPin);
  const {sourceRevision,sourceManifestDigest}=manifest;
  const {base:original}=nationalIndex();
  ensure(original.manifestDigest===sourceManifestDigest && original.sourceRevision===sourceRevision &&
    original.sourceGeometryVersion===manifest.sourceGeometryVersion && original.seams.length===manifest.seams,
    'legacy manifest mismatch');
  const listing=directory(), directoryById=new Map(listing.map(d=>[d.id,d]));
  ensure(listing.length===296 && directoryById.size===296,'missing or duplicate district in address directory');
  const lineage=new Map(original.shards.map(s=>[s.districtId,s]));
  map??=expand(region(simulate(0)),0,()=>{});
  const {districts,summary}=await collectSources({extraAddresses,map});
  ensure(same(manifest.sourceSurvey,summary),'legacy source coverage changed');
  const references=new Map(manifest.districts.map(r=>[r.id,r]));
  ensure(districts.length===296 && references.size===296 && manifest.districts.length===296,
    'expected all 296 districts once');
  const totals=blank();
  for (const sources of districts) {
    expectRevision(readPin(),pin);
    const ref=references.get(sources.id);
    ensure(ref && references.delete(sources.id),'missing legacy district');
    const shard=district(sources.id), old=lineage.get(shard.district);
    ensure(old && ref.adminDigest===old.digest && shard.city===old.cityId && shard.state===old.stateId,
      'legacy district lineage changed');
    const row=directoryById.get(sources.id);
    ensure(row && same(row.doors,[...sources.housing,...sources.services].map(x=>x.id).sort()) &&
      same(row.places,shard.places.map(p=>p.id).sort()),'address directory mismatch');
    const counts=auditCompatibilityDistrict({pin,sourceRevision,shard,sources,map});
    for (const key of Object.keys(totals)) totals[key]+=counts[key];
    expectRevision(readPin(),pin);
  }
  ensure(!references.size && totals.doors===summary.housing+summary.services &&
    totals.oldFloors===totals.restorableFloors+totals.stationFacadeOnlyFloors &&
    totals.oldRuralBuildings===summary.rural && totals.oldHomeKeys===summary.homeKeys &&
    totals.marketListings===summary.marketListings,'legacy reconciliation failed');
  return {pin,externalPinMatched:!!expectedPin,sourceRevision,sourceManifestDigest,districts:districts.length,...totals,
    scope:summary.scope,completeProceduralEnumeration:summary.completeProceduralEnumeration,
    verifiedLivePositions:null,verifiedTitles:null,verifiedLeases:null,verifiedVehicleAssignments:null,
    writes:0,authorizesWrite:false};
}

if (import.meta.main) {
  const [root,flag,file]=process.argv.slice(2);
  ensure(root&&(process.argv.length===3||process.argv.length===5&&flag==='--pin'&&file),
    'pass one candidate map directory and optional --pin FILE');
  const expectedPin=file&&requirePin(JSON.parse(readFileSync(file)));
  console.log(JSON.stringify(await auditCompatibilityBundle(root,{expectedPin})));
}
