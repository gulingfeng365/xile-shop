import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtInfillCount} from '../../site/city2d-district-infill.js';
import {residentialCapacity} from '../../site/city2d-residential-units.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad} from '../../site/city2d-streets.js';
import {formalLocalSceneTileOrigin} from './world63-pop-formal-local-scene.mjs';
import {districtInfillView} from './world63-pop-district-infill.mjs';
import {housingExpansion20Plan,buildHousingExpansion20} from './world63-housing-expansion-20.mjs';
const historical=JSON.parse(readFileSync(new URL('./world63-next-housing-tranche-20-proof.json',import.meta.url),'utf8'));
const centre=(i,j)=>[i*width+width/2,originY(j)+220];
const make=()=>expand(region(simulate(0)),0,()=>{});
test('exact original 20 sites are detached, disjoint from all 233 original anchors, and have real walkable doors',()=>{
 const base=make(),plan=housingExpansion20Plan(),original=structuredClone(districtInfillSites);
 assert.deepEqual(plan,historical.sites.map(s=>({...s.spec,extensionReference:s.siteReference})));
 assert.equal(original.length,233);assert.equal(districtInfillCount(),2097);
 const result=buildHousingExpansion20(base);
 assert.deepEqual(result.rejected,[]);
 assert.equal(result.accepted.length,20);
 let homes=0,doors=0,paths=0,arms=0;
 const seen=new Set();
 for(const entry of result.accepted){
  const {spec,tiles,proof,extensionReference}=entry,h=historical.sites.find(s=>s.siteReference===extensionReference);
  assert.ok(h);assert.deepEqual(proof,h.proof);
  const view=districtInfillView(base,tiles);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const p=centre(spec.i+dx,spec.j+dy),old=base.at(...p),tile=view.at(...p);
   assert.ok(old.wilderness);assert.notEqual(tile,old);assert.equal(tile.districtSettlement.rightsAssigned,false);
   assert.equal(formalLocalSceneTileOrigin(tile),null,'extension is not a new population anchor');
   assert.deepEqual(tile.plotIds,old.plotIds);
   for(const lot of tile.lots.filter(l=>l.use)){
    const originalLot=h.lots.find(l=>l.plotId===lot.plotId);
    assert.ok(originalLot);assert.equal(lot.use,originalLot.use);assert.equal(lot.levels,originalLot.levels);
    assert.deepEqual(tile.stops[lot.plotId].slice(0,2),originalLot.door);
    assert.ok(!blocker('street',...originalLot.door,view,true));
    assert.ok(blocker('street',tile.x+lot.u,tile.y+lot.v-lot.footprint/2,view,true));
    assert.equal(base.venues.has(lot.plotId),false);
    assert.ok(!seen.has(lot.plotId));seen.add(lot.plotId);doors++;
    if(lot.use==='residential'){assert.equal(residentialCapacity(lot),0);homes++}
   }
   for(let u=0;u<840;u+=24)for(let v=0;v<560+tile.dy;v+=24)assert.equal(onRoad(tile,tile.x+u,tile.y+v),onRoad(old,old.x+u,old.y+v));
  }
  paths+=proof.paths.length;arms+=proof.unmodifiedConnectedCountryRoadArms.length;
 }
 assert.deepEqual([doors,homes,paths,arms],[360,180,100,90]);
 assert.equal(result.formalHousingUnits,0);assert.equal(result.formalRightsAssigned,0);assert.equal(result.formalPopulationWrites,0);
 assert.deepEqual(districtInfillSites,original);assert.equal(districtInfillCount(),2097);
 for(const spec of original){
  const tile=base.at(...centre(spec.i,spec.j));
  assert.equal(formalLocalSceneTileOrigin(tile)?.anchorKey,'infill:'+spec.source);
 }
 console.log(JSON.stringify({sites:result.accepted.length,residentialModels:homes,otherFacilityModels:doors-homes,doors,paths,arms,originalAnchors:233,formalHousingUnits:0,formalRightsAssigned:0,formalPopulationWrites:0}));
});
test('a newly occupied tile rejects its entire site without overwriting existing geometry or venue',()=>{
 const original=make(),spec=housingExpansion20Plan()[0],p=centre(spec.i,spec.j),old=original.at(...p);
 const occupied=Object.create(Object.getPrototypeOf(old),Object.getOwnPropertyDescriptors(old));
 occupied.lots=old.lots.map(l=>({...l}));occupied.lots[0].use='retail';
 const existing=occupied.lots[0],venues=new Map([[existing.plotId,existing]]);
 // A durable occupied-parcel fixture must survive ordinary 256-tile cache eviction.
 // Retain the exact current geometry; only the synthetic occupation is injected.
 const base={...original,venues,at(x,y){
  const t=original.at(x,y);return t?.key===occupied.key?occupied:t;
 }};
 const r=buildHousingExpansion20(base);
 assert.equal(r.accepted.some(v=>v.extensionReference===spec.extensionReference),false);
 assert.ok(r.rejected.some(x=>x.extensionReference===spec.extensionReference&&x.reason==='occupied-or-changed-parcel'));
 assert.equal(base.at(...p).lots[0].use,'retail');
 assert.equal(base.venues.get(existing.plotId),existing);
 assert.equal(r.formalRightsAssigned,0);
});
