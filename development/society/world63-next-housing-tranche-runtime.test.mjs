import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtInfillCount,roadPreservedHousingSites} from '../../site/city2d-district-infill.js';
import {residentialCapacity} from '../../site/city2d-residential-units.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad} from '../../site/city2d-streets.js';
import {verifyDistrictInfill} from './world63-pop-district-infill.mjs';

const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const proof=read('world63-next-housing-tranche-20-proof.json');
const original=read('world63-pop-district-infill-all233-manifest.json');
const roads=read('world63-road-preserved-housing-proof-R538.json');
async function referenceMap(){
 if(!process.env.BASE705_SITE)return expand(region(simulate(0)),0,()=>{},true);
 const B=name=>import(pathToFileURL(resolve(process.env.BASE705_SITE,name)));
 const {region:baseRegion,simulate:baseSimulate}=await B('city2d-region.js');
 const {expand:baseExpand}=await B('city2d-roam.js');
 return baseExpand(baseRegion(baseSimulate(0)),0,()=>{});
}
const center=(i,j)=>[i*840+420,originY(j)+220];
const roadShape=t=>[t.roadTier,t.fourLane,t.avenue,t.network,t.busCourt,t.landscape];

test('180 new residential and 180 facility doors, original districts, pedestrian and country roads preserved',async()=>{
 const base=await referenceMap(),map=expand(region(simulate(0)),0,()=>{}),seen=new Set();
 assert.equal(original.length,233);
 assert.deepEqual(districtInfillSites,[...original,...proof.sites.map(s=>s.spec)]);
 assert.equal(districtInfillCount(),2277);
 assert.equal(new Set(proof.sites.map(s=>s.spec.district)).size,20);
 let homes=0,paths=0,connections=0;
 for(const s of proof.sites){
  const {i,j,source,district}=s.spec,tiles=new Map();
  assert.ok(original.some(o=>o.source===source&&o.district===district));
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const p=center(i+dx,j+dy),old=base.at(...p),t=map.at(...p);
   assert.ok(old.wilderness&&!old.lots.some(l=>l.use));
   assert.equal(t.districtSettlement?.district,district);
   assert.equal(t.districtSettlement.id,source);
   assert.equal(t.districtSettlement.rightsAssigned,false);
   assert.deepEqual(t.plotIds,old.plotIds);
   assert.deepEqual(roadShape(t),roadShape(old));
   tiles.set(t.key,t);
   for(const l of t.lots.filter(x=>x.use)){
    const v=s.lots.find(x=>x.plotId===l.plotId);
    assert.equal(l.use,v.use);
    assert.equal(l.levels,v.levels);
    assert.deepEqual(t.stops[l.plotId].slice(0,2),v.door);
    assert.equal(map.venues.get(l.plotId),l);
    assert.ok(!blocker('street',...v.door,map,true));
    assert.ok(blocker('street',t.x+l.u,t.y+l.v-l.footprint/2,map,true));
    if(l.use==='residential'){
     assert.equal(residentialCapacity(l),0);
     homes++;
    }
    assert.ok(!seen.has(l.plotId));
    seen.add(l.plotId);
   }
   for(let u=0;u<840;u+=24)for(let v=0;v<560+t.dy;v+=24)
    assert.equal(onRoad(t,t.x+u,t.y+v),onRoad(old,old.x+u,old.y+v));
  }
  const verified=verifyDistrictInfill(base,tiles,s.spec);
  assert.deepEqual(verified,s.proof);
  paths+=verified.paths.length;
  connections+=verified.unmodifiedConnectedCountryRoadArms.length;
 }
 assert.deepEqual([seen.size,homes,paths,connections],[360,180,100,90]);
 assert.equal(roadPreservedHousingSites().length,40);
 assert.equal(roads.rows.length,160);
 for(const {plotId,entry} of roads.rows){
  const t=map.at(...entry);
  assert.equal(t.roadPreservedHousing?.rightsAssigned,false);
  assert.deepEqual(t.stops[plotId].slice(0,2),entry);
  assert.equal(map.venues.get(plotId)?.units,0);
  if(process.env.BASE705_SITE){
   const before=base.at(...entry);
   assert.deepEqual(t.lots,before.lots);
   assert.deepEqual(t.stops,before.stops);
  }
 }
 for(const s of original){
  const p=center(s.i,s.j);
  assert.equal(map.at(...p).districtSettlement?.id,s.source);
  if(process.env.BASE705_SITE)assert.deepEqual(map.at(...p).lots,base.at(...p).lots);
 }
 console.log(JSON.stringify({newBuildingDoors:seen.size,homes,paths,connections,
  existingRoadPreservedBuildingsRetained:roads.rows.length,existingInfillDistrictsRetained:original.length,
  registeredUnits:0}));
});
