import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {performance} from 'node:perf_hooks';
import {region,simulate,originY,column,row} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {pixelsPerKm,blockKey} from '../../site/city2d-grid.js';
import {roadTier,inland} from '../../site/city2d-nation.js';import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {proposeUrbanSuperblock,urbanFloorTemplates,surveyedRoadAnchor} from './world63-c38-urban-superblock.mjs';
const design=JSON.parse(readFileSync(new URL('world63-c38-urban-design-sites.json',import.meta.url),'utf8')),bySource=new Map(design.map(x=>[x[1],x]));
const geo=JSON.parse(readFileSync(process.env.HOUSING_SITES_PROOF??'/tmp/r535-housing-next-sites.json','utf8')),rows=JSON.parse(readFileSync(new URL('world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
test('actual greenfield superblock alternatives, large physical parcels, 4/6 explicit floor units and real exterior road connections',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),sites=[],miss=[],seen=new Set(),start=performance.now();let attempts=0;
 const candidates=geo.districts.filter(d=>['urban-core','satellite'].includes(d.kind));
 assert.equal(candidates.length,94);
 const templates=urbanFloorTemplates();assert.deepEqual([templates.mixed.unitCount,templates.mixed.capacity,templates.compact.unitCount,templates.compact.capacity],[4,12,6,12]);
 assert.equal(templates.mixed.stairCores.length,2);assert.ok([...templates.mixed.paths,...templates.compact.paths].every(p=>p.metres>0));
 for(const d of candidates){
  const current=districtInfillSites.find(s=>s.district===d.district),extra=geo.sites.filter(s=>s.district===d.district);
  const planned=rows.find(r=>r[0]===d.district)?.[8]??[];
  const anchors=[];
  const add=(i,j,id)=>{const q=bySource.get(id);if(!q)return;const t=map.at(i*840+420,originY(j)+220);
   if(!t||t.lake||t.water||t.network?.tunnel)return;
   const survey=Number.isInteger(t.roadTier)&&t.roadTier>=0&&t.roadTier<=2?{i,j,tier:t.roadTier}:surveyedRoadAnchor(map,d.district,q[4],1.5);
   anchors.push({i,j,source:id,kind:q[3],population:q[5],surveyed:survey});
  };
  if(current)add(current.i,current.j,current.source);
  for(const s of extra)add(s.i,s.j,s.source);
  for(const [district,id,name,kind,point,population] of design.filter(x=>x[0]===d.district).slice(0,12)){
   if(!inland(...point)||districtAtKm(point)!==d.district)continue;
   add(column(point[0]*pixelsPerKm),row(point[1]*pixelsPerKm),id);
  }
  // Prefer truly urban/satellite rank. Smaller real secondary towns use 6
  // or 8 rather than twelve storeys even in a metropolitan district.
  anchors.sort((a,b)=>b.population-a.population);
  let selected=null;
  for(const a of anchors.slice(0,8)){
   const anchorTile=map.at(a.i*840+420,originY(a.j)+220);if(!anchorTile||anchorTile.water||anchorTile.lake)continue;
   // Search bounded ring positions off the actual surveyed road. Only
   // two-by-two vacant internal local-grid blocks may be reconsidered.
   for(const radius of [4,6,8,10,12,16]){
    if(selected)break;
    for(const [dx,dy] of [[radius,radius],[-radius,radius],[radius,-radius],[-radius,-radius],[radius,0],[-radius,0],[0,radius],[0,-radius]]){
     const i=a.i+dx,j=a.j+dy;if(i<2||j<2)continue;
     if([blockKey(i,j),blockKey(i+1,j),blockKey(i,j+1),blockKey(i+1,j+1)].some(k=>seen.has(k)))continue;
     attempts++;const p=proposeUrbanSuperblock(map,{district:d.district,parentSettlement:a.source,anchor:a,surveyedAnchor:a.surveyed,i,j,storeys:a.kind==='satellite'||a.population>=10000?12:a.population>=5000?8:6,designSettlementKind:a.kind,designSettlementPopulation:a.population});
     if(!p)continue;
     for(const k of p.localRoadGridTilesRequiringReview){assert.ok(!seen.has(k));seen.add(k)}
     assert.equal(p.towers.length,4);assert.ok(p.towers.every(t=>t.footprintM2===396&&t.dwellingFloors.length===p.gradeStoreys-2&&t.registeredUnits===0));
     assert.ok(p.roadConnections.length>=1);assert.equal(p.existingRoadsChanged,0);assert.equal(p.requiresLocalProceduralRoadReconfigurationApproval,true);
     selected=p;sites.push(p);break
    }
   }
   if(selected)break;
  }
  if(!selected)miss.push(d.district);
 }
 assert.ok(sites.length>0);assert.equal(sites.length+miss.length,94);assert.equal(seen.size,sites.length*4);
 const stats={urbanDistricts:94,verifiedGreenfieldSuperblockSites:sites.length,unverifiedDistricts:miss.length,largeBuildingSitesIfApproved:sites.length*4,urbanHousingUnitsIfAllCompact:sites.reduce((n,s)=>n+4*(s.gradeStoreys-2)*6,0),urbanHousingUnitsIfAllMixed:sites.reduce((n,s)=>n+4*(s.gradeStoreys-2)*4,0),proposedPeopleCapacity:sites.reduce((n,s)=>n+4*(s.gradeStoreys-2)*12,0),byStoreys:Object.fromEntries([6,8,12].map(f=>[f,sites.filter(s=>s.gradeStoreys===f).length])),actualRoadConnections:sites.reduce((n,s)=>n+s.roadConnections.length,0),surveyedNationalRoadConnections:sites.reduce((n,s)=>n+s.surveyedRoadConnections.length,0),sitesWithSurveyedNationalRoad:sites.filter(s=>!s.nationalConnectorPending).length,sitesLocalGridOnly:sites.filter(s=>s.nationalConnectorPending).length,reservedLocalRoadTilesReviewed:seen.size,attempts,elapsedMs:performance.now()-start,constructed:false,registeredUnits:0,formalDataWrites:0};
 console.log(JSON.stringify(stats));if(process.env.URBAN_SITE_PROOF)writeFileSync(process.env.URBAN_SITE_PROOF,JSON.stringify({stats,templates,sites,unverifiedDistricts:miss}));
});
