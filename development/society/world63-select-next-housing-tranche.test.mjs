import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';import {roadPreservedHousingSites} from '../../site/city2d-district-infill.js';import {residentialCapacity} from '../../site/city2d-residential-units.js';
import {prepareDistrictInfill,verifyDistrictInfill} from './world63-pop-district-infill.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const geo=read(process.env.HOUSING_GEOGRAPHY_PROOF??'/tmp/r535-housing-next-sites.json'),plan=read(process.env.HOUSING_SCALE_PLAN??'/tmp/c38-scaled-housing-plan.json'),names=new Map(read(new URL('world63-pop-district-settlement-names.json',import.meta.url)));
test('next independent 20 highest admitted-household demand districts without formal listings, actual road/path/building proof',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),records=plan.admitted600k.records.filter(d=>d.existing.formalMarketListings===0&&d.actualSiteSearch.smallNeighborhoodSiteCandidates>0).sort((a,b)=>b.households-a.households||a.district.localeCompare(b.district));
 const used=new Set(),seenPlots=new Set(),sites=[],skipped=[];let tries=0,doors=0,paths=0,roads=0;
 for(const d of records){
  if(sites.length===20)break;
  let ok=false;
  for(const s of geo.sites.filter(s=>s.district===d.district)){
   const name=names.get(s.source);if(!name)continue;
   const spec={district:s.district,source:s.source,name:name+' · 扩建片区',point:s.point,i:s.i,j:s.j};
   tries++;const tiles=prepareDistrictInfill(map,spec);if(!tiles||[...tiles.keys()].some(k=>used.has(k)))continue;
   const proof=verifyDistrictInfill(map,tiles,spec);if(!proof)continue;
   const lots=[];
   for(const t of tiles.values()){
    const old=map.at(t.x+420,t.y+220);assert.ok(old.wilderness&&!old.lots.some(l=>l.use));assert.deepEqual(old.plotIds,t.plotIds);
    assert.ok(!used.has(t.key));used.add(t.key);
    for(const l of t.lots.filter(x=>x.use)){
     assert.ok(!seenPlots.has(l.plotId));seenPlots.add(l.plotId);
     if(l.use==='residential')assert.equal(residentialCapacity(l),0);
     lots.push({plotId:l.plotId,use:l.use,door:t.stops[l.plotId].slice(0,2),levels:l.levels,registeredUnits:l.use==='residential'?l.units:null});
    }
   }
   assert.equal(lots.length,18);assert.equal(proof.paths.length,5);assert.ok(proof.unmodifiedConnectedCountryRoadArms.length>0);
   doors+=18;paths+=proof.paths.length;roads+=proof.unmodifiedConnectedCountryRoadArms.length;
   sites.push({spec,siteReference:s.siteReference,admittedHouseholds:d.households,historicalHouseholds:plan.historical.records.find(x=>x.district===d.district).households,proof,lots});ok=true;break;
  }
  if(!ok)skipped.push(d.district);
 }
 assert.equal(sites.length,20);assert.equal(used.size,180);assert.equal(seenPlots.size,360);
 const stats={sites:sites.length,tiles:used.size,physicalHousingModels:180,mapFacilityModels:180,doors,paths,roads,tries,registeredUnits:0,formalRightsAssigned:0,formalDataWrites:0,baseMapInfillSites:districtInfillSites.length,roadPreservedSitesRetained:roadPreservedHousingSites().length};
 const out={definition:'next-housing-tranche-high-admitted-need-v1',scope:'20 independent districts with no existing market listings, rank by approved600k historical whole-household count; no admission or allocation',stats,skipped,sites};writeFileSync(process.env.NEXT_HOUSING_PROOF??'/tmp/c38-next-housing-tranche-20-proof.json',JSON.stringify(out));console.log(JSON.stringify(stats));
});
