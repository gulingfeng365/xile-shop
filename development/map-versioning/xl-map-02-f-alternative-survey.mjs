// Source-only search of the existing 54 original blocks for alternatives to
// the selected 18 broad visual strips / 11 small original open samples.
// No new A object IDs, topology, traffic, land or formal placement operations.
import {createHash} from 'node:crypto';
import {buildMicrospaceVisualDesign} from './xl-map-02-f-microspace-design.mjs';
import {roadCross} from './xl-map-02-f-frontage.mjs';
import {inspectOriginalVisualCorridor} from './xl-map-02-f-segments.mjs';
import {inspectOriginalMicrospaceAlternatives} from './xl-map-02-f-public-space.mjs';
import {layout,roadCenter} from '../../site/city2d-streets.js';
import {metre} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),round=x=>Math.round(x*1000)/1000;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const overlapsArea=(a,b)=>Math.max(a[0],b[0])<Math.min(a[0]+a[2],b[0]+b[2])&&Math.max(a[1],b[1])<Math.min(a[1]+a[3],b[1]+b[3]);
function axisPoint(t,axis,along,across){return axis==='horizontal'?[t.x+along,t.y+across]:[t.x+across,t.y+along];}
function station(t,world,axis,along){
 const s=roadCross(t,axis,along);
 if(!s)return {along,point:axisPoint(t,axis,along,axis==='horizontal'?layout(t).cy:roadCenter(t,along)),status:'unverified-original-cross-section',sourceRoadWidthM:null,sourceFootwayWidthsM:[null,null],knownComponentSumM:null,originalFullStreetWidthM:null,lawfulRightOfWayM:null};
 const point=axisPoint(t,axis,along,s.centre),clear=world.at(...point)?.key===t.key&&!blocker('street',...point,world);
 const widths=[s.footways.negative?.widthM??null,s.footways.positive?.widthM??null];
 return {along,point,status:clear?'source-road-centre-clear-sample':'source-centre-collision-unverified',sourceRoadWidthM:s.roadWidthM,sourceFootwayWidthsM:widths,
  knownComponentSumM:widths.every(finite)?round(s.roadWidthM+widths[0]+widths[1]):null,originalFullStreetWidthM:null,lawfulRightOfWayM:null};
}
function stationRuns(samples){
 const runs=[];let run=null;
 for(const s of samples){
  if(s.status==='source-road-centre-clear-sample'&&s.sourceRoadWidthM<=10){
   if(!run)run={start:s.along,end:s.along,stations:[s]};
   else if(s.along-run.end===metre){run.end=s.along;run.stations.push(s);}
   else{runs.push(run);run={start:s.along,end:s.along,stations:[s]};}
  }else if(run){runs.push(run);run=null;}
 }
 if(run)runs.push(run);return runs.filter(r=>r.end-r.start>=3*metre);
}
function bEdgeLinks(t,axis,run,proofs){
 const links=[];
 for(const proof of proofs){
  if(proof.status!=='local-road-edge'||!proof.path?.length)continue;
  const endpoint=proof.path.at(-1),along=axis==='horizontal'?endpoint[0]-t.x:endpoint[1]-t.y,cross=axis==='horizontal'?endpoint[1]-t.y:endpoint[0]-t.x;
  if(along<run.start||along>run.end)continue;
  const s=roadCross(t,axis,along);
  if(!s||s.roadWidthM>10)continue;const distances=s.roadRange.map(v=>Math.abs(cross-v)),side=distances[0]<=distances[1]?-1:1;if(Math.min(...distances)>metre)continue;
  links.push({doorId:proof.id,origin:proof.origin,endpoint,alongWorldUnits:along,side,proofDigest:hash(proof),sourceRoadEdgeM:s.roadWidthM,scope:'original-B-local-edge-only',formalArrivalVerified:false});
 }
 return links;
}
function scanAxis({world,tile,geometry,axis,proofs}){
 const end=axis==='horizontal'?840:layout(tile).end,samples=[];
 for(let along=metre;along<=end-metre;along+=metre)samples.push(station(tile,world,axis,along));
 const runs=stationRuns(samples),corridors=runs.length?[-1,1].flatMap(side=>inspectOriginalVisualCorridor(tile,world,geometry,axis,side)):[];
 const possible=[];
 for(const run of runs){
  const bLinks=bEdgeLinks(tile,axis,run,proofs),compatible=[];
  for(const c of corridors){
   const begin=Math.max(c.start,run.start),finish=Math.min(c.end,run.end),stations=c.roadSections.filter(s=>s.along>=begin&&s.along<=finish);
   if(finish-begin<3*metre||!stations.length||!stations.every(s=>s.collisionFreeCenter&&finite(s.sampledWidthM)&&s.sampledWidthM<=10))continue;
   const originalSameSideEdges=bLinks.filter(link=>link.side===c.side&&link.alongWorldUnits>=begin&&link.alongWorldUnits<=finish);
   compatible.push({side:c.side,start:begin,end:finish,originalSameSideEdges,sourceFootwayMinM:c.sourceFootwayMinM,sourceFootwayMaxM:c.sourceFootwayMaxM,reservedVisualStripM:c.reservedVisualStripM,
    scope:'original-clear-footway-run-review-not-stage',physicalChanged:false,activationEligible:false});
  }
  possible.push({start:run.start,end:run.end,stationCount:run.stations.length,minKnownCarriagewayM:Math.min(...run.stations.map(s=>s.sourceRoadWidthM)),maxKnownCarriagewayM:Math.max(...run.stations.map(s=>s.sourceRoadWidthM)),
   bEdgeLinks:bLinks,compatibleSourceFootways:compatible,status:compatible.some(c=>c.originalSameSideEdges.length)?'source-narrow-carriageway-and-original-edge-visual-review-only':'narrow-sample-access-or-footway-unknown',originalFullStreetWidthM:null,formalPlacementEligible:false,activationEligible:false});
 }
 return {axis,sampleStepM:1,samples,possibleNarrowRuns:possible};
}
export function buildOriginalAlternativeSurveyRow({world,review,pack,b,boundary,districtId}={}){
 if(!world||!review||!pack||typeof b?.localDoorAccess!=='function'||typeof boundary?.checkRectangle!=='function'||!same(pack.aPin,review.aPin)||
    boundary.manifestDigest!==pack.aPin.manifestDigest||boundary.revision!==pack.aPin.sourceRevision)throw Error('A/B original source proof required');
 const r=review.rows.find(r=>r.districtId===districtId),l=pack.layers.find(l=>l.districtId===districtId);
 if(!r||!l||r.sourceDigest!==l.sourceDigest||r.geometryBlocks.length!==9)throw Error('original district source missing');
 const keys=new Set(r.geometryBlocks.map(g=>g.key)),blocks=r.geometryBlocks.map(geometry=>{
  const sourceGeometryDigest=hash(geometry),tile=world.at(geometry.x+420,geometry.y+220),source=r.blocks.find(x=>x.blockKey===geometry.key);
  if(!tile||tile.key!==geometry.key||!same(tile.boxes,geometry.boxes)||!l.sourceBlocks.some(x=>x.blockKey===geometry.key&&x.geometryDigest===sourceGeometryDigest)||
     source?.geometryDigest!==sourceGeometryDigest)throw Error('original survey block geometry mismatch');
  const proofs=geometry.lots.map(lot=>{
   const proof=b.localDoorAccess(world,tile,lot.id);
   if(!proof||proof.id!==lot.id||!same(proof.origin,lot.door)||proof.status!==source.sourceDoorStatus.find(x=>x.id===lot.id)?.status)throw Error('original B local door proof mismatch');
   return proof;
  });
  const axes=['horizontal','vertical'].map(axis=>scanAxis({world,tile,geometry,axis,proofs}));
  const service=source.services.filter(s=>s.staticRoadEdgeStatus==='local-road-edge').sort((a,b)=>Number(b.use==='civic')-Number(a.use==='civic')||a.id.localeCompare(b.id))[0]??null;
  const microspace=inspectOriginalMicrospaceAlternatives({world,tile,geometry,door:service,doorProofs:proofs,boundary,districtId,windowKeys:keys});
  if(microspace.sample){microspace.sample.overlappingOriginalReviewIDs=r.candidates.filter(c=>c.blockKey===geometry.key&&overlapsArea(c.groundRectangle,microspace.sample.originalRectangleWorld)).map(c=>c.id);microspace.sample.notAdditiveToPriorSourceSamples=true;}
  return {blockKey:geometry.key,sourceGeometryDigest,originalSceneScenery:source.scenery,axes,
   bDoorProofs:proofs.map(p=>({id:p.id,status:p.status,origin:p.origin,endpoint:p.path?.at(-1)??null,proofDigest:hash(p)})),originalServiceAnchor:service?.id??null,microspace};
 });
 const stations=blocks.flatMap(b=>b.axes.flatMap(a=>a.samples)),measured=stations.filter(s=>finite(s.sourceRoadWidthM)),narrow=measured.filter(s=>s.sourceRoadWidthM<=10),runs=blocks.flatMap(b=>b.axes.flatMap(a=>a.possibleNarrowRuns));
 const summary={originalBlocks:blocks.length,sourceStations:stations.length,measuredStationCount:measured.length,unknownStationCount:stations.length-measured.length,centreClearStationCount:measured.filter(s=>s.status==='source-road-centre-clear-sample').length,centreUnverifiedStationCount:measured.filter(s=>s.status!=='source-road-centre-clear-sample').length,
   minSourceCarriagewayM:measured.length?Math.min(...measured.map(s=>s.sourceRoadWidthM)):null,maxSourceCarriagewayM:measured.length?Math.max(...measured.map(s=>s.sourceRoadWidthM)):null,
   numericNarrowCarriagewayStations:narrow.length,numericNarrowClearCentreStations:narrow.filter(s=>s.status==='source-road-centre-clear-sample').length,numericKnownComponentsAtMost10M:measured.filter(s=>finite(s.knownComponentSumM)&&s.knownComponentSumM<=10).length,
   sampledNarrowRuns:runs.length,sourceNarrowVisualReviewRuns:runs.filter(r=>r.status==='source-narrow-carriageway-and-original-edge-visual-review-only').length,
   sourceBLocalDoorEdges:blocks.flatMap(b=>b.bDoorProofs).filter(p=>p.status==='local-road-edge').length,originalServiceAnchorBlocks:blocks.filter(b=>b.originalServiceAnchor).length,
   originalMicrospaceSamples:blocks.filter(b=>b.microspace.sample).length,alternativeOverlapsOriginalReviewCount:blocks.filter(b=>b.microspace.sample?.overlappingOriginalReviewIDs.length).length,originalReviewSamplesRetained:r.candidates.length,sourceMicrospaceBoundedUnknown:blocks.filter(b=>b.microspace.status==='bounded-source-search-unverified').length};
 const microspaceDesign=buildMicrospaceVisualDesign({districtId,sourceDigest:l.sourceDigest,blocks,worldUnitsPerMetre:metre});
 const body={schema:'xl-map-02-f-original-alternative-survey-v1',districtId,sourceDigest:l.sourceDigest,aPin:pack.aPin,shardDigest:l.shardDigest,blocks,summary,microspaceDesign,
   scope:'source-only-sampled-alternatives-not-staged',completeOriginalStreetWidthKnown:false,formalPlacementEligible:false,geometryChanged:false,activationEligible:false};
 return {...body,surveyDigest:hash(body)};
}
