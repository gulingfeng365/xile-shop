// Source-map stable plot ID resolver for the existing development-site owner.
// No coordinate-derived new identity, ownership, occupancy, operating status,
// formal write, or all-building coverage claim.
import {createHash} from 'node:crypto';
import {byDoor,developmentEntrance} from '../../site/city2d-development.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm,national} from '../../site/city2d-grid.js';
import {seats} from '../../site/city2d-nation-data.js';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pinFor=m=>({sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest});
const equalPin=(a,b)=>a?.sourceRevision===b.sourceRevision&&a?.sourceGeometryVersion===b.sourceGeometryVersion&&a?.manifestDigest===b.manifestDigest;
const finitePt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const validBox=p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[2]>0&&p[3]>0;
// The caller is responsible for supplying the original map owner and its
// exact pin. A source pin cannot be treated as signed serving authority.
export function createDevelopmentMapObjectResolver({manifest,map,ownerPin}={}) {
  if(!national||typeof map?.at!=='function'||!manifest) throw Error('Existing national map source required');
  const pin=pinFor(manifest);
  if(!equalPin(ownerPin,pin)) throw Error('Existing map owner pin mismatch');
  const reader=createMapManifestReader(manifest);
  const world=manifest.world,queryBase={world,revision:pin.sourceRevision,manifestDigest:pin.manifestDigest};
  const districts=new Map(reader.readMapManifest(queryBase).shards.map(s=>[s.districtId,s]));
  const membership=createCandidateBoundaryLocator(manifest);
  return Object.freeze({
    resolveMapObject({id,world,revision,manifestDigest}={}) {
      if(world!==queryBase.world||revision!==pin.sourceRevision||manifestDigest!==pin.manifestDigest) return null;
      const site=byDoor.get(id),entrance=developmentEntrance(id);
      if(!site||site.id!==id||entrance?.room!=='street'||!finitePt([entrance.x,entrance.y]))return null;
      const tile=map.at(entrance.x,entrance.y);
      if(tile?.key!==site.key) return null;
      const lots=tile.lots?.filter(l=>l.plotId===id)??[];
      const stop=tile.stops?.[id],lot=lots[0];
      if(lots.length!==1||!finitePt(stop?.slice(0,2))||stop[0]!==entrance.x||stop[1]!==entrance.y||!validBox(stop[4]))return null;
      const districtId=districtAtKm([entrance.x/pixelsPerKm,entrance.y/pixelsPerKm]);
      const shard=districts.get(districtId);
      if(!shard||shard.cityId!==seats[site.city]?.id)return null;
      // Original map engine gives the exact stop box and footprint-related
      // attributes. They are not a validated whole-building polygon/floor
      // model, and a reserved/vacant site is not a completed building.
      const geometry={frame:'world-units',entrance:[entrance.x,entrance.y],stopBox:[...stop[4]],tileKey:tile.key};
      const consistency=membership.checkStopBox({...geometry,declaredDistricts:[districtId]});
      const contour=membership.checkRectangle({rectangle:geometry.stopBox,declaredDistricts:[districtId]});
      if(!consistency.sampledGeometryVerified||!contour.strictContainmentVerified)return null;
      return {id,kind:'development-site',scope:'source-map-development-site-only',world,
        pin:{...pin},districtId,cityId:shard.cityId,shardId:shard.shardId,shardDigest:shard.digest,
        geometry,geometryDigest:hash(geometry),candidateMembership:'sampled-points-consistent',stopBoxContainment:'strictly-contained-rectangle',stopBoxAreaM2:contour.rectangleAreaM2,fullFootprintVerified:false,sourceMapUse:lot.use??null,sourceMapSite:lot.site??null,
        registeredAddress:null,ownership:null,formalBuildStatus:null,actualCapacity:null,activationEligible:false};
    }
  });
}
// Only compare resolved original IDs. Unknown is not a removal, relocation,
// new built building or a reason to modify old saves/rights.
export function compareMapObjectRevisions(base,candidate) {
  if(!base||!candidate) return {status:'unknown',requiresOwnerReview:true,activationEligible:false};
  if(base.id!==candidate.id||base.kind!==candidate.kind||base.world!==candidate.world)
    return {status:'identity-mismatch',requiresOwnerReview:true,activationEligible:false};
  const identical=base.geometryDigest===candidate.geometryDigest&&base.districtId===candidate.districtId&&base.cityId===candidate.cityId&&base.sourceMapUse===candidate.sourceMapUse&&base.sourceMapSite===candidate.sourceMapSite;
  return {id:base.id,status:identical?'same-source-geometry':'source-geometry-or-use-change',
    requiresOwnerReview:true,baseRevision:base.pin.sourceRevision,candidateRevision:candidate.pin.sourceRevision,
    rightsCompatibility:null,activationEligible:false};
}
