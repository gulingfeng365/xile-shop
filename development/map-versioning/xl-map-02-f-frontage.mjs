// Source-game visual elevation/section, not a new map/building renderer or
// change to physical walking, doors, roofs, roads, ownership or signed data.
import {createHash} from 'node:crypto';
import {buildNanjingScaleComparison} from './xl-map-02-f-nanjing-reference.mjs';
import {buildingSolid} from '../../site/city2d-perspective.js';
import {metre} from '../../site/city2d-grid.js';
import {layout,roadCenter,localFootwaySpan,onRoad} from '../../site/city2d-streets.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),round=x=>Math.round(x*1000)/1000;
const finite=x=>Number.isFinite(x);
const designs={
 'YD-QL-01-D01':{pattern:'narrow-bay-brick-tone',zh:'老城短街巷：窄分格、温暖墙面与低位门楣色带',rhythmM:2.1,band:'vertical',accent:1},
 'YD-QL-01-D02':{pattern:'steel-vertical-panels',zh:'产业服务街：冷色竖向分格，保留原服务门',rhythmM:3.4,band:'vertical',accent:2},
 'YD-QL-01-D03':{pattern:'green-slender-panels',zh:'滨水敏感街：低饱和绿与细竖色带，不新增水岸实体',rhythmM:1.8,band:'vertical',accent:1},
 'YD-QL-01-D04':{pattern:'warm-horizontal-industrial',zh:'产业生活街：暖灰横向层带，保持原装卸门与街廓',rhythmM:4.2,band:'horizontal',accent:2},
 'YD-QL-01-D05':{pattern:'subcentre-horizontal-glass-tone',zh:'现代次中心：浅色层间线与清晰原服务门标识',rhythmM:3.0,band:'horizontal',accent:1},
 'YD-QL-01-D06':{pattern:'wetland-low-band-earth',zh:'生态生活街：浅土色与低位绿带，不新增树木或滨水构筑',rhythmM:2.5,band:'low-horizontal',accent:2}
};
export function roadCross(t,axis,along){
 const c=axis==='horizontal'?layout(t).cy:roadCenter(t,along);
 const at=(q)=>axis==='horizontal'?[t.x+along,t.y+q]:[t.x+q,t.y+along];
 if(!finite(c)||!onRoad(t,...at(c)))return null;
 let lo=c,hi=c;
 for(let k=1;k<=300&&onRoad(t,...at(c-k));k++)lo=c-k;
 for(let k=1;k<=300&&onRoad(t,...at(c+k));k++)hi=c+k;
 if(lo===c-300||hi===c+300)return null;
 const walk=side=>{const span=localFootwaySpan(t,axis,along,side);return span&&span.every(finite)?{span,widthM:round((span[1]-span[0])/metre)}:null;};
 return {centre:c,roadRange:[lo,hi],roadWidthM:round((hi-lo)/metre),footways:{negative:walk(-1),positive:walk(1)}};
}
function frontage(t,raw,lot,g,segments,visualObjects,roadEvidence){
 const solid=buildingSolid(t,raw),face=lot.facing??raw.facing??null,door=t.stops?.[lot.id]?.slice(0,2);
 if(!solid||!same(door,lot.door)||![solid.x,solid.y,solid.width,solid.depth,solid.height].every(finite)||solid.width<=0||solid.depth<=0||solid.height<=0)
  throw Error('source model footprint/door unavailable '+lot.id);
 const axis=['N','S'].includes(face)?'horizontal':['E','W'].includes(face)?'vertical':null;
 const footprint=[solid.x,solid.y,solid.width,solid.depth],width=(axis==='vertical'?solid.depth:solid.width)/metre,height=solid.height/metre;
 const along=axis==='horizontal'?door[0]-t.x:axis==='vertical'?door[1]-t.y:null;
 const wall=face==='N'?solid.y:face==='S'?solid.y+solid.depth:face==='W'?solid.x:face==='E'?solid.x+solid.width:null;
 const across=axis==='horizontal'?wall-t.y:axis==='vertical'?wall-t.x:null;
 const doorAlong=axis==='horizontal'?door[0]-solid.x:axis==='vertical'?door[1]-solid.y:null;
 const side=face==='S'||face==='E'?-1:face==='N'||face==='W'?1:null;
 const cross=axis&&finite(along)&&along>=0&&along<=(axis==='horizontal'?840:layout(t).end)?roadCross(t,axis,along):null;
 const aligned=!!cross&&((side===-1&&across<=cross.roadRange[0])||(side===1&&across>=cross.roadRange[1]));
 const matching=segments.filter(s=>aligned&&s.blockKey===g.key&&s.axis===axis&&s.side===side&&along>=s.start&&along<=s.end);
 const longitudinalRange=axis==='horizontal'?[solid.x-t.x,solid.x-t.x+solid.width]:axis==='vertical'?[solid.y-t.y,solid.y-t.y+solid.depth]:null;
 const overlap=segments.filter(s=>aligned&&s.blockKey===g.key&&s.axis===axis&&s.side===side&&longitudinalRange&&Math.min(s.end,longitudinalRange[1])>=Math.max(s.start,longitudinalRange[0]));
 // Use original visual rectangle coordinates, not a parsed slot ID or display
 // name, to bind existing paint patches to this source frontage interval.
 const paint=visualObjects.filter(o=>{
  if(!aligned||o.kind!=='paving-visual-only'||o.blockKey!==g.key)return false;
  const [x,y,w,h]=o.localBounds,patchAxis=w>h?'horizontal':h>w?'vertical':null;
  if(patchAxis!==axis)return false;
  const start=axis==='horizontal'?x:y,end=start+(axis==='horizontal'?w:h),mid=(start+end)/2,
   across=axis==='horizontal'?y+h/2:x+w/2,p=roadCross(t,axis,mid);
  return p&&(across<p.centre?-1:1)===side&&Math.min(end,longitudinalRange[1])>=Math.max(start,longitudinalRange[0]);
 });
 return {id:lot.id,blockKey:g.key,use:lot.use,name:lot.name,facing:face,sourceFootprintWorld:footprint,
  sourceModelHeightM:round(height),sourceModelLevels:solid.levels,sourceLotLevels:lot.levels,modelFloorConflict:lot.levels!==null&&lot.levels!==solid.levels,frontWidthM:round(width),
  sourceDoorWorld:door,doorProjectionM:axis&&doorAlong>=0&&doorAlong<=width*metre?round(doorAlong/metre):null,
  originalCollisionFootprint:lot.collisionFootprint,sourceDoorRoadEdgeStatus:roadEvidence??'unknown',
  roadFacingStatus:aligned?'source-facing-road-side':'frontage-alignment-unverified',
  wallToSampledRoadEdgeM:aligned?round(Math.abs(across-(side===-1?cross.roadRange[0]:cross.roadRange[1]))/metre):null,
  legalSetback:null,actualHeight:null,existingVisualSegmentIds:overlap.map(s=>s.id),existingVisualPavingIds:paint.map(o=>o.id),doorWithinExistingStripSegment:matching.map(s=>s.id),
  formalPlacementEligible:false};
}
// Same source block and facing only: a projected elevation is not a route or a
// proof of sidewalk continuity. Maintain original along-street world offsets.
function sourceStreetGroups(facades){
 const groups=new Map();
 for(const f of facades){
  if(f.roadFacingStatus!=="source-facing-road-side")continue;
  const id=f.blockKey+":"+f.facing,axis=["N","S"].includes(f.facing)?"horizontal":"vertical",i=axis==="horizontal"?0:1;
  if(!groups.has(id))groups.set(id,{id,blockKey:f.blockKey,facing:f.facing,axis,sourceGeometryDigest:f.sourceGeometryDigest,members:[]});
  const group=groups.get(id),start=f.sourceFootprintWorld[i],length=f.sourceFootprintWorld[i+2];
  group.members.push({id:f.id,worldRange:[start,start+length]});
 }
 return [...groups.values()].filter(g=>g.members.length>1).map(g=>{
  const members=g.members.sort((a,b)=>a.worldRange[0]-b.worldRange[0]||a.id.localeCompare(b.id));
  const from=members[0].worldRange[0],to=Math.max(...members.map(m=>m.worldRange[1])),gaps=[];let frontier=from;
  for(const m of members){const [a,b]=m.worldRange;
   if(a>frontier)gaps.push({worldRange:[frontier,a],offsetM:round((frontier-from)/metre),lengthM:round((a-frontier)/metre)});
   m.offsetM=round((a-from)/metre);m.widthM=round((b-a)/metre);m.overlapsPreviousProjection=a<frontier;frontier=Math.max(frontier,b);
  }
  return {...g,members,gaps,startWorld:from,endWorld:to,lengthM:round((to-from)/metre),
   projectionOverlap:members.some(m=>m.overlapsPreviousProjection),walkContinuity:null,physicalChange:false};
 });
}
export function buildFFrontageReview({world,review,pack}={}){
 if(!world||!review||!pack||!same(review.aPin,pack.aPin))throw Error('exact original scene and visual package required');
 const rows=review.rows.map(row=>{
  const l=pack.layers.find(x=>x.districtId===row.districtId),design=designs[row.districtId];
  if(!l||!design||l.sourceDigest!==row.sourceDigest)throw Error('frontage district pin mismatch');
  const facades=[],sections=[];
  for(const g of row.geometryBlocks){
   const tile=world.at(g.x+420,g.y+220);
   if(!tile||tile.key!==g.key||!same(tile.boxes,g.boxes))throw Error('original street geometry mismatch');
   const source=l.sourceBlocks.find(x=>x.blockKey===g.key);if(!source||source.geometryDigest!==hash(g))throw Error('original block digest mismatch');
   const b=row.blocks.find(b=>b.blockKey===g.key);
   for(const lot of g.lots){
    const raw=tile.lots.find(x=>x.plotId===lot.id);if(!raw)throw Error('original lot source missing');
    facades.push({...frontage(tile,raw,lot,g,l.segments,l.objects,b?.sourceDoorStatus?.find(d=>d.id===lot.id)?.status),sourceGeometryDigest:source.geometryDigest});
   }
   for(const seg of l.segments.filter(s=>s.blockKey===g.key)){
    const station=seg.roadSections.reduce((best,x)=>Math.abs(x.along-(seg.start+seg.end)/2)<Math.abs(best.along-(seg.start+seg.end)/2)?x:best);
    const sample=roadCross(tile,seg.axis,station.along);
    if(!sample||!same(station.sampledWidthM,sample.roadWidthM))throw Error('existing road section mismatch');
    const stripSide=seg.side===-1?'negative':'positive',foot=sample.footways[stripSide];if(!foot||foot.widthM<seg.reservedVisualStripM)throw Error('existing visual strip outside footway');
    sections.push({segmentId:seg.id,blockKey:g.key,axis:seg.axis,side:seg.side,stationWorldUnits:station.along,sourceGeometryDigest:source.geometryDigest,
     roadWidthM:sample.roadWidthM,footwayWidthM:{negative:sample.footways.negative?.widthM??null,positive:sample.footways.positive?.widthM??null},
     visualStripSide:stripSide,visualStripWidthM:seg.reservedVisualStripM,remainingUnpaintedWidthM:round(foot.widthM-seg.reservedVisualStripM),
     candidatePhysicalRoadWidthChanged:false,actualTravelCapacity:null});
   }
  }
  const streetGroups=sourceStreetGroups(facades),nanjingScale=buildNanjingScaleComparison({districtId:row.districtId,facades,sections,publicSpaces:row.candidates??[]});
  const body={districtId:row.districtId,role:row.role,sourceDigest:row.sourceDigest,aPin:review.aPin,design,
   facades,sections,streetGroups,nanjingScale,coverage:{originalBlocks:row.geometryBlocks.length,originalFacades:facades.length,roadAlignedFacades:facades.filter(x=>x.roadFacingStatus==='source-facing-road-side').length,
    facadesWithExistingVisualSegment:facades.filter(x=>x.existingVisualSegmentIds.length).length,facadesWithExistingVisualPaving:facades.filter(x=>x.existingVisualPavingIds.length).length,modelFloorConflicts:facades.filter(x=>x.modelFloorConflict).length,sourceSections:sections.length,multiBuildingStreetGroups:streetGroups.length},
   sourceModelOnly:true,geometryChanged:false,formalActivationEligible:false};
  return {...body,frontageDigest:hash(body)};
 });
 return {scope:'F-source-visual-frontage-review-only',rows,activationEligible:false};
}
