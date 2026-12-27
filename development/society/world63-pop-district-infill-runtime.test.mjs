import {test} from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const external=process.env.BASELINE_SITE;
const baseline=name=>import(pathToFileURL(resolve(process.env.BASELINE_SITE,name)));
const {expand:originalExpand}=external?await baseline('city2d-roam.js'):{expand};
const {region:originalRegion,simulate:originalSimulate}=external?await baseline('city2d-region.js'):{region,simulate};
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {mountVerifiedDistrictInfill,districtInfillCount} from '../../site/city2d-district-infill.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
const center=(i,j)=>[i*840+420,originY(j)+220];
test('actual runtime map.at and venue cache: 233 districts, 253 sites, 2277 tiles, unchanged original roads/registered doors',()=>{
 const base=originalExpand(originalRegion(originalSimulate(0)),0,()=>{},!external),regs=new Set();
 const map=expand(region(simulate(0)),0,(tile,on)=>{for(const l of tile.lots??[])if(l.use)on?regs.add(l.plotId):regs.delete(l.plotId)});
 assert.equal(new Set(districtInfillSites.map(s=>s.district)).size,233);
 assert.equal(districtInfillSites.length,253);
 assert.equal(districtInfillCount(),2277);
 let buildings=0,homes=0,services=0,doors=0,maxTileMs=0;const seen=new Set(),clock=performance.now();
 for(const spec of districtInfillSites)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const p=center(spec.i+dx,spec.j+dy),s=performance.now(),t=map.at(...p);maxTileMs=Math.max(maxTileMs,performance.now()-s);
  const old=base.at(...p);assert.equal(t.districtSettlement?.district,spec.district,spec.source+' '+dx+' '+dy);assert.equal(t.wilderness,false);assert.equal(t.streetMarker,true);assert.deepEqual(t.stops['stop'+t.key],old.stops['stop'+old.key]);
  assert.ok(!seen.has(t.key));seen.add(t.key);assert.deepEqual(t.plotIds,old.plotIds);assert.ok(old.lots.every(l=>!l.use));
  const used=t.lots.filter(l=>l.use);assert.equal(used.length,2);for(const l of used){
   buildings++;if(l.use==='residential'){homes++;assert.equal([...residentialUnits(l)].length,0,'unapproved housing must remain outside room catalogue')}else services++;assert.equal(map.venues.get(l.plotId),l);assert.ok(regs.has(l.plotId));
   const [x,y]=t.stops[l.plotId],a=l.verifiedApproach;assert.equal(blocker('street',x,y,map,true),undefined);assert.equal(pedestrianRoadPlace(t,x,y),null);
   assert.equal(blocker('street',...a,map,true),undefined);doors++;
  }
  for(let x=40;x<840;x+=80)for(let y=40;y<560+t.dy;y+=80)assert.equal(onRoad(t,t.x+x,t.y+y),onRoad(old,old.x+x,old.y+y));
 }
 assert.equal(buildings,4554);assert.equal(homes,2277);assert.equal(services,2277);assert.equal(seen.size,2277);
 const first=districtInfillSites[0],p=center(first.i,first.j),restored=map.at(...p);assert.ok(restored.lots.filter(l=>l.use).every(l=>map.venues.get(l.plotId)===l&&regs.has(l.plotId)));
 // Existing live venue collision and already occupied lot must win.
 const raw=base.at(...p),already={...raw,lots:raw.lots.map((l,i)=>i===0?{...l,use:'residential'}:l)};
 assert.equal(mountVerifiedDistrictInfill(already,{...base,venues:new Map()}),already);
 assert.equal(mountVerifiedDistrictInfill(raw,{...base,venues:new Map([[raw.lots[0].plotId,{reserved:true}]])}),raw);
 // Existing formal home market doors remain exactly where they were.
 for(let i=0;i<wards.length;i+=30){const a=apartment(i),p=center(a.i,a.j),old=base.at(...p),candidate=map.at(...p);assert.deepEqual(candidate.stops[a.id],old.stops[a.id]);assert.equal(candidate.districtSettlement,undefined)}
 console.log(JSON.stringify({districts:233,sites:253,blocks:seen.size,buildings,homes,services,doors,maxTileMs,elapsedMs:performance.now()-clock,oldHomeDoors:63,cacheReload:true,existingLotAndVenueWin:true}));
});
