import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pixelsPerKm,streetRow,blockCoords,metre} from '../../site/city2d-grid.js';
import {originY,width} from '../../site/city2d-region.js';
import {originalWaterfrontTile,originalWaterfrontPoint} from './xl-map-02-f-waterfront-source.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),rawHash=x=>createHash('sha256').update(x).digest('hex');
const stepKm=.1;
const waterBody=readFileSync(new URL('../../design/world/hydrology.json',import.meta.url));
const hydro=JSON.parse(waterBody);
const selectedRivers=hydro.rivers.filter(r=>['R0','R0.4'].includes(r.id));
export function buildOriginalWaterfrontReview({world,boundary,plan,layer,districtId}={}){
 if(!world||typeof boundary?.locatePoint!=='function'||!layer||boundary.revision!==layer.aPin?.sourceRevision||boundary.manifestDigest!==layer.aPin?.manifestDigest)throw Error('original A source pin required');
 const district=plan.rows.find(r=>r.districtId===districtId);if(!district||layer.districtId!==districtId||district.localNeighborhood.blocks.length!==9||!layer.sourceDigest)throw Error('original F district unavailable');
 const inside=p=>boundary.locatePoint(p).districtId===districtId,byTile=new Map(),centerKeys=new Set(),catalogueKeys=new Set(),points=[],rCounts=new Map(),nearPoints=[];
 function neighborhood(i,j,kind){
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const p=[(i+dx)*width+420,originY(j+dy)+220];if(!inside(p))continue;
   const t=world.at(...p);if(!t?.key)continue;
   (kind==='catalogue'?catalogueKeys:centerKeys).add(t.key);
   if(!byTile.has(t.key)){const projection=originalWaterfrontTile(t);byTile.set(t.key,{key:t.key,originalWaterFeatureFlag:projection.originalWaterFeatureFlag,flags:projection.flags,landscape:projection.landscape,scape:projection.scape,sourceDigest:hash(projection)});}
  }
 }
 for(const r of selectedRivers){let globalSamples=0,localSamples=0;
  for(let i=1;i<r.path.length;i++){
   const [x,y]=r.path[i-1],[u,v]=r.path[i],n=Math.ceil(Math.hypot(u-x,v-y)/stepKm);
   for(let j=0;j<=n;j++){globalSamples++;const point=[(x+(u-x)*j/n)*pixelsPerKm,(y+(v-y)*j/n)*pixelsPerKm];if(!inside(point))continue;
    localSamples++;const t=world.at(...point),q=originalWaterfrontPoint(world,point);if(!t?.key||!q)continue;
    neighborhood(Math.floor(point[0]/width),streetRow(point[1]),'catalogue');
    points.push({riverId:r.id,segmentIndex:i-1,sourceDesignSampleIndex:j,sourceDesignSampleCount:n+1,...q});
    // Pick closest-to-block-centre directory witness that is inside an
    // original tile whose centre is in this exact A administrative district.
    const local=[point[0]-t.x,point[1]-t.y],score=Math.hypot(local[0]-420,local[1]-280);
    if(catalogueKeys.has(t.key)&&local[0]>=6*metre&&local[0]<=840-6*metre&&local[1]>=6*metre&&local[1]<=originalWaterfrontTile(t).height-6*metre){
     const len=Math.hypot(u-x,v-y),direction=[(u-x)/len,(v-y)/len];
     nearPoints.push({riverId:r.id,point,tileKey:t.key,segmentIndex:i-1,sourceDesignSampleIndex:j,direction,score});
    }
   }
  }
  rCounts.set(r.id,{riverId:r.id,name:r.name,globalCatalogueSampleOccurrences:globalSamples,districtCataloguePointOccurrences:localSamples});
 }
 for(const s of district.settlementCoverage){const c=blockCoords(s.blockKey);if(c)neighborhood(c.i,c.j,'settlement');}
 const features=[...byTile.values()].filter(t=>t.originalWaterFeatureFlag);
 const candidates=[...nearPoints].sort((a,b)=>a.score-b.score||a.tileKey-b.tileKey),chosen=[];
 for(const r of district.plannedRivers){const hit=candidates.find(c=>c.riverId===r.id);if(hit)chosen.push(hit);}
 if(!chosen.length){const g=district.witness.geometry;chosen.push({riverId:null,point:[g.x+420,g.y+220],tileKey:g.key,segmentIndex:null,sourceDesignSampleIndex:null,direction:null});}
 const witnesses=chosen.map(({score,...x})=>{
  const t=world.at(...x.point),source=originalWaterfrontTile(t);if(t.key!==x.tileKey||!inside(x.point)||!inside([t.x+420,t.y+220]))throw Error('waterfront witness admin mismatch');
  const designDirection=x.direction?[-1,1].map(s=>x.point.map((v,i)=>v+s*4*metre*x.direction[i])):null;
  if(designDirection?.some(p=>world.at(...p)?.key!==t.key))throw Error('directory direction spills out of exact tile');
  return {...x,source,sourceDigest:hash(source),pointEvidence:originalWaterfrontPoint(world,x.point),directoryDirectionSegment:designDirection,originalShoreline:null,verifiedOppositeBankLink:null};
 });
 const rows=[...byTile.values()].sort((a,b)=>a.key-b.key),landscapes={};for(const t of rows)landscapes[t.landscape??'unknown']=(landscapes[t.landscape??'unknown']??0)+1;
 const body={schema:'xl-map-02-f-original-waterfront-review-v1',scope:'directory-and-original-source-sampling-not-water-construction',districtId,sourceDigest:layer.sourceDigest,aPin:layer.aPin,shardDigest:layer.shardDigest,hydrologySourceSha256:rawHash(waterBody),hydrologyCatalogueStatus:hydro.status,declaredRiverIds:district.plannedRivers.map(r=>r.id),sampleStepMaxKm:stepKm,candidateBoundaryScope:'original-A-administrative-centre-membership-not-rights',riverCounts:[...rCounts.values()],
  summary:{cataloguePointOccurrences:points.length,originalCatalogueNeighbourTiles:catalogueKeys.size,originalSettlementNeighbourTiles:centerKeys.size,settlementCatalogueCentres:district.settlementCoverage.length,originalUniqueSourceTiles:rows.length,waterFeatureFlaggedTiles:features.length,sourceWaterCollisionPoints:points.filter(p=>p.collision==='water').length,landscapes,verifiedContinuousShoreline:0,verifiedOppositeBankConnections:0},
  sampledTileSourceDigest:hash(rows),cataloguePointSourceDigest:hash(points),waterFeatureTiles:features,witnesses,formalLandRights:null,actualOperationalRoute:null,actualWaterExtent:null,geometryChanged:false,activationEligible:false};
 return {...body,waterfrontDigest:hash(body)};
}
