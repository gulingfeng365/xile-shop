// CITY_NATIONAL=1 node development/map-versioning/rebuild/compatibility-audit.mjs <bundle>
// Exhaustive for the verified, indexed source and any supplied extra addresses.
// Test poses are synthetic. Never read an account, persist a pose, accept an
// access grant or print an address, vehicle, lease or title in this report.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expectRevision,mapFormat,parkingSpaces,requireId,requirePin} from '../../../site/city2d-map-contract.js';
import {createRebuildCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {ruralDistrictShards} from '../../../site/city2d-rural-shard-index.js';
import {createMapManifest} from '../xl-map-02-a-manifest.mjs';
import {collectSources} from './sources.mjs';

function ensure(condition,message) {
  if (!condition) throw Error(message);
}
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const blank = () => ({doors:0,oldFloors:0,oldHomeKeys:0,marketListings:0,oldRuralBuildings:0,
  movedDoors:0,reorientedDoors:0,syntheticRoundTrips:0,designBaysAtLegacyBuildings:0});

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

export function auditCompatibilityDistrict({pin,sourceRevision,shard,sources}) {
  const district = openDistrict(shard), stats=blank();
  const entries = [...sources.housing,...sources.services];
  const indexed = new Map(entries.map(source=>[source.id,source]));
  ensure(district.district===sources.id && indexed.size===entries.length &&
    district.info().legacy===entries.length,'legacy district inventory mismatch');
  const floorPlan=cachedPlans();
  let block;
  const geometry = {
    pin,sourceRevision,floorPlan,legacy:id=>indexed.get(id),locate:district.locate,
    streetClear:(x,y)=>blockClear(block,[x,y])
  };
  const publicView = createRebuildCompatibility(geometry);
  const probe = createRebuildCompatibility({...geometry,authorize:()=>true});
  function roundTrip(reader,pose,options,scene) {
    const result = reader.restore(pose,options);
    ensure(result.ok && result.pose.scene===scene && same(reader.undo(result.rollback),pose),
      'synthetic pose or rollback failed ('+(result.reason??'unknown')+')');
    stats.syntheticRoundTrips++;
  }
  for (const src of entries) {
    const b=district.locate(src.id);
    ensure(b && b.id===src.id && b.district===src.district && b.spec.use===src.use &&
      (!src.keys?.length || b.spec.units===src.keys.length),'lost building, use, district or old room count');
    block=district.at(...b.point);
    ensure(block?.lots.some(l=>l.id===src.id) && blockClear(block,b.point,b.sidewalk) &&
      blockClear(block,b.sidewalk,b.corner),'blocked original doorway');
    const address=publicView.resolve(src.id);
    ensure(address.ok && same(address.point,b.point),'unresolved original door');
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
      ensure(floor.ok && floor.level===level && floor.home===null,'lost floor alias');
      roundTrip(probe,{...pose,floor:level},{},'indoor');
      stats.oldFloors++;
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

const digest = value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
function verifiedJson(path,expected) {
  const bytes=readFileSync(path);
  ensure(digest(expected) && createHash('sha256').update(bytes).digest('hex')===expected,'mixed or corrupt map bytes');
  return JSON.parse(bytes);
}

export async function auditCompatibilityBundle(root,{expectedPin,expectedSourceDigest,extraAddresses=[],map}={}) {
  const readPin=()=>requirePin(JSON.parse(readFileSync(join(root,'pin.json'))));
  const pin=readPin();
  if (expectedPin) expectRevision(pin,expectedPin);
  const manifest=verifiedJson(join(root,'manifest.json'),pin.manifestDigest);
  const {sourceRevision,sourceManifestDigest}=manifest;
  ensure(manifest.revision===pin.revision && requireId(sourceRevision)!==pin.revision &&
    digest(sourceManifestDigest) && (!expectedSourceDigest || expectedSourceDigest===sourceManifestDigest) &&
    Object.entries(mapFormat).every(([k,v])=>manifest.format?.[k]===v),'incompatible source or target map');
  const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url)));
  const original=createMapManifest({revision:sourceRevision,regions:read('regions.json'),
    boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),
    ruralIndex:ruralDistrictShards});
  ensure(original.manifestDigest===sourceManifestDigest,'legacy manifest digest mismatch');
  const lineage=new Map(original.shards.map(s=>[s.districtId,s]));
  const {districts,summary}=await collectSources({extraAddresses,map});
  const references=new Map(manifest.districts.map(r=>[r.id,r]));
  ensure(districts.length===296 && references.size===296 && manifest.districts.length===296,
    'expected all 296 districts once');
  const totals=blank();
  for (const sources of districts) {
    expectRevision(readPin(),pin);
    const ref=references.get(sources.id);
    ensure(ref && references.delete(sources.id),'missing legacy district');
    const shard=verifiedJson(join(root,'districts',sources.id+'.json'),ref.digest);
    const old=lineage.get(shard.district);
    ensure(old && shard.city===old.cityId && shard.state===old.stateId,'legacy district lineage changed');
    const counts=auditCompatibilityDistrict({pin,sourceRevision,shard,sources});
    for (const key of Object.keys(totals)) totals[key]+=counts[key];
    expectRevision(readPin(),pin);
  }
  ensure(!references.size && totals.doors===summary.housing+summary.services &&
    totals.oldRuralBuildings===summary.rural && totals.oldHomeKeys===summary.homeKeys &&
    totals.marketListings===summary.marketListings,'legacy reconciliation failed');
  return {pin,sourceRevision,sourceManifestDigest,districts:districts.length,...totals,
    scope:summary.scope,completeProceduralEnumeration:summary.completeProceduralEnumeration,
    verifiedLivePositions:null,verifiedTitles:null,verifiedLeases:null,verifiedVehicleAssignments:null,
    writes:0,authorizesWrite:false};
}

if (import.meta.main) {
  ensure(process.argv.length===3,'pass one candidate map directory');
  console.log(JSON.stringify(await auditCompatibilityBundle(process.argv[2])));
}
