// Static geometric siting review against the existing sealed public source.
// No game runtime or production DB, no signing/deployment or mutation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metre as m,national,streetRow} from '../../../../site/city2d-grid.js';
import {airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {remoteAirportCampusCandidate} from '../../../../site/city2d-rebuild-air-campus-candidate.js';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {onRoad,pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {readArtifact} from '../artifact.mjs';
import {retainedWorld,surveyTiles} from '../settlement-audit.mjs';
import {surface} from '../land.mjs';
import {deckLand,protectedLand,supportPlan,underground} from './airfield-land.mjs';

function groundScreen(ground,[x,y,w,h]){
  // Actual native road / footway owner sampled for positive conflict clues.
  // A missing or negative sample does NOT prove clearance or grant title.
  let sampled=0,unknown=0,roadSamples=0,pedestrianSamples=0;
  for(let u=m/2;u<w;u+=m)for(let v=m/2;v<h;v+=m){
    const a=x+u,b=y+v;sampled++;
    const info=ground.lookup(Math.floor(a/840),streetRow(b));
    if(!info?.tile||info.changed){unknown++;continue;}
    if(onRoad(info.tile,a,b))roadSamples++;
    const kind=pedestrianRoadPlace(info.tile,a,b);
    if(kind!=null)pedestrianSamples++;
  }
  return {sampled,unknown,roadSamples,pedestrianSamples,actualClearance:null};
}

export function reviewRemoteCampusSites(mapRoot){
  assert.ok(national&&m===24,'CITY_NATIONAL=1 required');
  // This expected pin is the existing native airport owner pin, not a
  // self-declared value from a proposed map or candidate.
  const artifact=readArtifact(mapRoot,airPin),retained=retainedWorld(artifact);
  const original=Object.assign(Object.create(retained),surveyTiles(retained));
  const boundaries=JSON.parse(readFileSync(new URL('../../../../design/world/administrative-boundaries.geojson',import.meta.url))).features;
  const protectedSource=protectedLand();
  const results=[];
  for(const site of airports){
    const candidate=remoteAirportCampusCandidate(site.id),shard=artifact.district(site.fieldDistrict);
    const view=openDistrict(shard),ground=streetGround(view,original);
    const boundary=boundaries.find(f=>f.id===site.fieldDistrict);
    if(!boundary)throw Error('missing original field district');
    const under=underground(shard),area={shard,view,ground,underground:under,
      district:surface(boundary.geometry),land:protectedSource.land};
    const shapes={terminal:candidate.terminal.footprint,plaza:candidate.landside.plaza,
      localStreet:candidate.landside.localStreet,portalShaft:candidate.landside.portalShaft,
      publicParkingReserve:candidate.futureSideReservations.publicTransportAndParking,
      serviceReserve:candidate.futureSideReservations.serviceAndLogistics};
    const reservations=Object.entries(shapes).map(([kind,rect])=>({kind,
      insideOriginalDistrict:area.district.contains(rect),measuredBlocksTouching:view.around(rect).length,
      passesOriginalProtectedLandScreen:area.land(rect)}));
    const tiles=deckLand(area,candidate.terminal.footprint);
    // Existing elevated deck support screening is reused for the adjacent
    // proposed elevated terminal; a positive result is not engineering signoff.
    const supportGeometry=tiles?supportPlan(tiles,candidate.terminal.footprint,site.dock.point):null;
    const positiveBlockConflict=reservations.some(q=>q.measuredBlocksTouching>0);
    const knownConflict=candidate.siteReview.state==='blocked-known-measured-block-overlap';
    results.push({airportId:site.id,fieldDistrict:site.fieldDistrict,reservations,
      reviewState:knownConflict||positiveBlockConflict?'blocked-measured-block-overlap':'pending-title-structure-and-road-authority',
      knownCoreBlockConflicts:candidate.siteReview.knownCoreBlockConflicts,
      existingElevatedDeckScreen:tiles!==null,proposedSupportGeometry:supportGeometry,
      plazaNativeSurface:groundScreen(ground,candidate.landside.plaza),
      streetNativeSurface:groundScreen(ground,candidate.landside.localStreet),
      // Original small-lift probe is not a clearance proof for the proposed
      // larger shaft, and cannot authorize the new public entrance.
      originalSmallShaftCenterUndergroundScreen:under.clear(candidate.landside.groundPortal),
      originalSmallShaftCenterWalkScreen:under.walkClear(view,ground,candidate.landside.groundPortal),
      actualTitle:null,actualStructure:null,actualGroundRoadConnection:null,
      actualPublicEntry:null,actualPlacement:null,mayActivate:false});
  }
  assert.equal(results.length,20);
  readArtifact(mapRoot,airPin);
  return {scope:'remote-airport-campus-existing-signed-source-screen-only-v1',
    revision:airPin.revision,manifestDigest:airPin.manifestDigest,results,
    actualPlacedCount:0,actualOperatingCapacity:null,formalWriteAuthorized:false,mayActivate:false};
}
if(import.meta.main){
  if(process.argv.length!==3)throw Error('usage: CITY_NATIONAL=1 node air-campus-site-review.mjs SEALED_MAP');
  console.log(JSON.stringify(reviewRemoteCampusSites(process.argv[2]),null,2));
}
