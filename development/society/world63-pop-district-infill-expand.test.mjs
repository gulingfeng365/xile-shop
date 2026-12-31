import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
if(!process.env.BASELINE_SITE)throw Error('BASELINE_SITE must reference exact R530 public site checkout');
const baseline=name=>import(pathToFileURL(resolve(process.env.BASELINE_SITE,name)));
const {expand}=await baseline('city2d-roam.js');const {region,simulate,column,row}=await baseline('city2d-region.js');
import {pixelsPerKm} from '../../site/city2d-grid.js';import {roadTier} from '../../site/city2d-nation.js';import {onRoad} from '../../site/city2d-streets.js';
import {prepareDistrictInfill,verifyDistrictInfill} from './world63-pop-district-infill.mjs';
const report=JSON.parse(readFileSync(process.env.SETTLEMENT_SURVEY_OUTPUT??'/tmp/r530-district-place-report.json','utf8'));
const names=new Map(JSON.parse(readFileSync(new URL('world63-pop-district-settlement-names.json',import.meta.url),'utf8')));
const prior=new Map(JSON.parse(readFileSync(new URL('world63-pop-district-infill-manifest.json',import.meta.url),'utf8')).map(x=>[x.district,x]));
test('incremental 233-district extension on actual vacant parcels and existing country roads',()=>{
 const base=expand(region(simulate(0)),0,()=>{}),built=new Set(),selected=[],failed=[];
 let attempts=0,geometryReject=0,routeReject=0,maxBuildMs=0;
 const start=performance.now(),districts=report.districts.filter(d=>!d.existingAtlasCenters);
 for(const d of districts){
  const prev=prior.get(d.district),candidates=d.designExpansion.filter(x=>x.roadHint?.tier===0&&x.roadHint.distanceKm<.03&&roadTier(...x.point)===0).sort((a,b)=>(b.source===prev?.source)-(a.source===prev?.source)||(b.source===d.hub)-(a.source===d.hub)||b.modelPopulation-a.modelPopulation);
  let hit=null,last=null;
  for(const s of candidates){
   const [x,y]=s.point.map(v=>v*pixelsPerKm),name=names.get(s.source);
   if(!name)continue;const spec={district:d.district,source:s.source,name,point:s.point,i:column(x),j:row(y)};
   attempts++;const timer=performance.now(),tiles=prepareDistrictInfill(base,spec);maxBuildMs=Math.max(maxBuildMs,performance.now()-timer);
   if(!tiles||[...tiles.keys()].some(k=>built.has(k))){geometryReject++;last='geometry-or-overlap';continue}
   const proof=verifyDistrictInfill(base,tiles,spec);if(!proof){routeReject++;last='pedestrian-or-country-road';continue}
   for(const t of tiles.values()){
    const old=base.at(t.x+420,t.y+220);assert.deepEqual(old.plotIds,t.plotIds);assert.ok(old.lots.every(l=>!l.use));
    for(let a=40;a<840;a+=80)for(let b=40;b<560+t.dy;b+=80)assert.equal(onRoad(old,t.x+a,t.y+b),onRoad(t,t.x+a,t.y+b));
    built.add(t.key);
   }
   hit={spec,proof};selected.push(hit);break;
  }
  if(!hit)failed.push({district:d.district,candidates:candidates.length,last});
 }
 const stats={scope:districts.length,selected:selected.length,failed:failed.length,blocks:built.size,attempts,geometryReject,routeReject,residentialBuildings:selected.reduce((n,r)=>n+r.proof.residentialBuildings,0),facilityBuildings:selected.reduce((n,r)=>n+r.proof.facilityBuildings,0),verifiedDoorApproaches:selected.reduce((n,r)=>n+r.proof.approachesVerified,0),routes:selected.reduce((n,r)=>n+r.proof.paths.length,0),connectedCountryRoadArms:selected.reduce((n,r)=>n+r.proof.unmodifiedConnectedCountryRoadArms.length,0),maxBuildMs,elapsedMs:performance.now()-start};
 console.log(JSON.stringify({stats,failed}));if(process.env.INFILL_OUTPUT)writeFileSync(process.env.INFILL_OUTPUT,JSON.stringify({stats,selected,failed}));
 assert.equal(selected.length+failed.length,233);assert.equal(built.size,selected.length*9);
});
