// Run only with an isolated candidate 253-site map/module graph; not a production acceptance step.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blockKey} from '../../site/city2d-grid.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtInfillCount} from '../../site/city2d-district-infill.js';
import {residentialCapacity} from '../../site/city2d-residential-units.js';
import {frontage} from '../../site/city2d-jobs.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {byDoor} from '../../site/city2d-development.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad} from '../../site/city2d-streets.js';
import {formalLocalSceneTileOrigin,formalSceneGeographyCoverage} from '../../development/society/world63-pop-formal-local-scene.mjs';
import {verifyDistrictInfill} from '../../development/society/world63-pop-district-infill.mjs';
const historical=JSON.parse(readFileSync(new URL('../../development/society/world63-next-housing-tranche-20-proof.json',import.meta.url),'utf8'));
const centre=(i,j)=>[i*width+width/2,originY(j)+220];
test('mounted 20 additions preserve canonical 233 anchors, actual access geometry and legal catalogue',()=>{
 const original=expand(region(simulate(0)),0,()=>{},true),map=expand(region(simulate(0)),0,()=>{});
 assert.equal(districtInfillSites.length,253);assert.equal(districtInfillCount(),2277);
 assert.deepEqual(districtInfillSites.slice(233),historical.sites.map(s=>s.spec));
 const targets=new Set(),allDoors=new Set();
 let doors=0,homes=0,paths=0,arms=0;
 for(const s of historical.sites){
  const {i,j,district,source}=s.spec,tiles=new Map();
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const p=centre(i+dx,j+dy),before=original.at(...p),now=map.at(...p);
   assert.ok(before.wilderness&&!before.lots.some(l=>l.use));assert.equal(now.districtSettlement?.district,district);assert.equal(now.districtSettlement?.id,source);
   assert.equal(now.districtSettlement.rightsAssigned,false);assert.equal(formalLocalSceneTileOrigin(now),null);
   assert.deepEqual(now.plotIds,before.plotIds);targets.add(now.key);for(const l of now.lots)allDoors.add(l.plotId);
   const road=t=>[t.roadTier,t.fourLane,t.avenue,t.network,t.busCourt,t.landscape];
   assert.deepEqual(road(now),road(before));tiles.set(now.key,now);
   for(const l of now.lots.filter(l=>l.use)){const v=s.lots.find(v=>v.plotId===l.plotId);assert.ok(v);
    assert.deepEqual(now.stops[l.plotId].slice(0,2),v.door);assert.equal(l.use,v.use);assert.equal(l.levels,v.levels);
    assert.equal(map.venues.get(l.plotId),l);assert.ok(!blocker('street',...v.door,map,true));assert.ok(blocker('street',now.x+l.u,now.y+l.v-l.footprint/2,map,true));doors++;
    if(l.use==='residential'){assert.equal(residentialCapacity(l),0);homes++}
   }
   for(let u=0;u<840;u+=24)for(let v=0;v<560+now.dy;v+=24)assert.equal(onRoad(now,now.x+u,now.y+v),onRoad(before,before.x+u,before.y+v));
  }
  const proof=verifyDistrictInfill(original,tiles,s.spec);assert.deepEqual(proof,s.proof);paths+=proof.paths.length;arms+=proof.unmodifiedConnectedCountryRoadArms.length;
 }
 assert.deepEqual([doors,homes,paths,arms,targets.size,allDoors.size],[360,180,100,90,180,720]);
 for(let city=0;city<63;city++)for(let n=0;n<648;n++){const f=frontage(city,n);assert.ok(!targets.has(blockKey(f.i,f.j)),'reserved commercial frontage conflict')}
 for(const [id] of byDoor)assert.ok(!allDoors.has(id),'formal development lot conflict');
 for(let n=0;n<wards.length;n++)assert.ok(!allDoors.has(apartment(n).id),'legacy listed apartment conflict');
 for(const spec of districtInfillSites.slice(0,233)){const t=map.at(...centre(spec.i,spec.j));assert.equal(formalLocalSceneTileOrigin(t)?.anchorKey,'infill:'+spec.source)}
 assert.equal(formalSceneGeographyCoverage(map).infillCenters,233);
 console.log(JSON.stringify({sites:20,doors,homes,paths,arms,originalAnchors:233,registeredUnits:0,plots:allDoors.size,frontageReservationsChecked:63*648,legacyListingsChecked:wards.length,formalDevelopmentSitesChecked:byDoor.size}));
});