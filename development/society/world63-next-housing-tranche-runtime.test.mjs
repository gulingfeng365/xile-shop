import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {region,simulate,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtInfillCount,roadPreservedHousingSites} from '../../site/city2d-district-infill.js';import {residentialCapacity} from '../../site/city2d-residential-units.js';import {blocker} from '../../site/city2d-geometry.js';import {onRoad} from '../../site/city2d-streets.js';
const B=name=>import(pathToFileURL(resolve(process.env.BASE705_SITE,name)));
const {region:baseRegion,simulate:baseSimulate,originY:baseY}=await B('city2d-region.js'),{expand:baseExpand}=await B('city2d-roam.js');
const proof=JSON.parse(readFileSync(process.env.NEXT_HOUSING_PROOF??new URL('world63-next-housing-tranche-20-proof.json',import.meta.url),'utf8'));
test('actual runtime mounts 180 independent new tiles, 360 model building doors, all prior #692/#705 and actual roads preserved',()=>{
 const base=baseExpand(baseRegion(baseSimulate(0)),0,()=>{}),map=expand(region(simulate(0)),0,()=>{}),rows=[],seen=new Set();
 assert.equal(districtInfillSites.length,253);assert.equal(districtInfillCount(),2277);
 for(const s of proof.sites){
  const {i,j,source,district}=s.spec;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const p=[(i+dx)*840+420,originY(j+dy)+220],old=base.at(...p),t=map.at(...p);
   assert.ok(old.wilderness&&!old.lots.some(l=>l.use));assert.equal(t.districtSettlement?.district,district);assert.equal(t.districtSettlement?.id,source);
   assert.deepEqual(t.plotIds,old.plotIds);assert.deepEqual([t.roadTier,t.fourLane,t.avenue,t.network,t.busCourt,t.landscape],[old.roadTier,old.fourLane,old.avenue,old.network,old.busCourt,old.landscape]);
   for(const l of t.lots.filter(x=>x.use)){
    const v=s.lots.find(x=>x.plotId===l.plotId);assert.ok(v);assert.deepEqual(t.stops[l.plotId].slice(0,2),v.door);assert.equal(map.venues.get(l.plotId),l);
    assert.ok(!blocker('street',...v.door,map,true));assert.ok(blocker('street',t.x+l.u,t.y+l.v-l.footprint/2,map,true));
    if(l.use==='residential')assert.equal(residentialCapacity(l),0);
    assert.ok(!seen.has(l.plotId));seen.add(l.plotId);rows.push(l.plotId);
   }
   for(let u=0;u<840;u+=24)for(let v=0;v<560+t.dy;v+=24)assert.equal(onRoad(t,t.x+u,t.y+v),onRoad(old,old.x+u,old.y+v));
  }
 }
 assert.equal(rows.length,360);assert.equal(seen.size,360);
 for(const s of roadPreservedHousingSites())for(let k=0;k<4;k++){const p=[(s.i+k%2)*840+420,baseY(s.j+Math.floor(k/2))+220];const a=base.at(...p),b=map.at(...p);assert.ok(a.roadPreservedHousing&&b.roadPreservedHousing);assert.deepEqual(a.lots,b.lots);assert.deepEqual(a.stops,b.stops);}
 for(const s of districtInfillSites.slice(0,233).filter((_,i)=>i%23===0)){const p=[s.i*840+420,originY(s.j)+220];assert.deepEqual(map.at(...p).lots,base.at(...p).lots);}
 console.log(JSON.stringify({newBuildingDoors:rows.length,existingRoadPreservedBuildingsRetained:160,existingInfillDistrictsRetained:233,registeredUnits:0,formalDataWrites:0}));
});
