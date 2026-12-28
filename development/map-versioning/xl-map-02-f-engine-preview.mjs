// Browser-only isolated adapter for original public renderers. No world writes,
// no new sprite placement, no authoritative runtime route. Local server maps
// these imports to the exact original site sources.
import {buildFrontagePatternPlan,facadePatternLine} from './xl-map-02-f-frontage-pattern.mjs';
import {originalWaterfrontTile,originalWaterfrontPoint} from './xl-map-02-f-waterfront-source.mjs';
import {buildMicrospaceVisualDesign} from './xl-map-02-f-microspace-design.mjs';
import {blockArt,cityBackdrops,frontStamp,treeStamp,trees} from '../../site/city2d-art.js';
import {camera,streetscape} from '../../site/city2d-orbit.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {buildingSolid} from '../../site/city2d-perspective.js';
import {metre} from '../../site/city2d-grid.js';
import {layout,roadCenter,onRoad} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const hex=s=>{if(!/^#[0-9a-f]{6}$/i.test(s))throw Error('original candidate colour invalid');return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16));};
let world,sourceResources=null;
export function clearOriginalEngineResources(){
 if(sourceResources)for(const [,img] of sourceResources.ground)img.width=0;sourceResources=null;
}
function readTiles(geometry,frontage){
 if(!geometry||!frontage||geometry.id!==frontage.districtId||geometry.blocks.length!==9)throw Error('selected source geometry unavailable');
 world??=expand(region(simulate(0)),0,()=>{});
 return geometry.blocks.map(g=>{
  const b=world.at(g.x+420,g.y+220);
  if(!b||b.key!==g.key||!same(b.boxes,g.boxes))throw Error('original rendered tile geometry differs');
  for(const f of frontage.facades.filter(f=>f.blockKey===g.key)){
   const l=b.lots.find(l=>l.plotId===f.id),s=l&&buildingSolid(b,l);
   if(!s||!same(f.sourceFootprintWorld,[s.x,s.y,s.width,s.depth])||!same(f.sourceDoorWorld,b.stops[f.id]?.slice(0,2)))throw Error('original rendered building source differs');
  }
  return b;
 });
}
function sourceProjection(tiles){return tiles.map(b=>({key:b.key,boxes:b.boxes,lots:b.lots.map(l=>[l.plotId,buildingSolid(b,l),b.stops[l.plotId]?.slice(0,2)]),trees:b.trees}));}
// Modify only opaque original sprite pixels above the lower door area.
// Original alpha, dimensions, painter order, roof and other faces remain.
function tintStamp(lot,style,design,allowed,stats){
 const image=frontStamp(lot);if(!allowed.has(lot.plotId))return image;
 const ctx=image.getContext('2d',{willReadFrequently:true}),{width:w,height:h}=image;
 const pixels=ctx.getImageData(0,0,w,h),d=pixels.data,base=hex(style.facadePalette[0]),accent=hex(style.facadePalette[design.accent]);let changed=0;
 for(let y=Math.floor(h*.16);y<Math.floor(h*.56);y++)for(let x=Math.ceil(w*.07);x<w-Math.ceil(w*.07);x++){
  const i=(y*w+x)*4;if(d[i+3]!==255)continue;
  // Retain dark structural lines, original glass/blue and window details;
  // deliberately conservative masked recolour on warm original facade pixels.
  const r=d[i],g=d[i+1],b=d[i+2];if(r<110||g<90||b<65||r<g-7||g<b-9||r-b<10)continue;
  const band=design.band==='vertical'?x%(design.rhythmM*metre*2)<.20*metre*2:y%(design.rhythmM*metre*1.2)<.20*metre*2;
  const tint=band?accent:base,f=band?.42:.27;
  for(let j=0;j<3;j++)d[i+j]=Math.round(d[i+j]*(1-f)+tint[j]*f);
  changed++;
 }
 ctx.putImageData(pixels,0,0);if(changed){stats.stamps.add(lot.plotId);stats.tintedPixels+=changed;}
 return image;
}
function patternedStamp(lot,pattern,stats){
 const image=frontStamp(lot),r=pattern.rows.find(r=>r.id===lot.plotId);if(!r?.originalStampSupported)return image;
 const ctx=image.getContext('2d',{willReadFrequently:true}),{width:w,height:h}=image,pixels=ctx.getImageData(0,0,w,h),d=pixels.data,ink=hex(pattern.profile.ink);let changed=0;
 const low=Math.floor(h*.16),high=Math.floor(h*.56),left=Math.ceil(w*.07),right=w-left;
 for(let y=low;y<high;y++)for(let x=left;x<right;x++){
  const i=(y*w+x)*4,[a,b,c]=[d[i],d[i+1],d[i+2]];
  if(d[i+3]!==255||a<110||b<90||c<65||a<b-7||b<c-9||a-c<10||!facadePatternLine(pattern.profile.shape,(x-left)/(right-left),(y-low)/(high-low),r.bayCount))continue;
  for(let k=0;k<3;k++)d[i+k]=Math.round(d[i+k]*.32+ink[k]*.68);changed++;
 }
 if(changed){ctx.putImageData(pixels,0,0);stats.patternedIds.add(r.id);stats.patternPixels+=changed;}
 return image;
}
function paintDirectionMarks(ctx,pattern,stats){
 ctx.save();ctx.strokeStyle=pattern.profile.ink;ctx.lineWidth=2.3;
 for(const r of pattern.rows){const m=r.visualDirectionMark;if(!m)continue;const [x,y]=m.centre,[dx,dy]=m.outward,px=-dy,py=dx;ctx.beginPath();ctx.moveTo(x-dx*4,y-dy*4);ctx.lineTo(x+dx*5,y+dy*5);ctx.moveTo(x+dx*2+px*3,y+dy*2+py*3);ctx.lineTo(x+dx*5,y+dy*5);ctx.lineTo(x+dx*2-px*3,y+dy*2-py*3);ctx.stroke();
  // Distinct source-use pictogram behind the outward direction, never an
  // official wayfinding sign or a new physical door.
  const u=x-dx*5,v=y-dy*5;ctx.beginPath();if(m.glyph==='residential-circle')ctx.arc(u,v,2.6,0,Math.PI*2);
  else if(m.glyph==='retail-square')ctx.rect(u-2.5,v-2.5,5,5);
  else if(m.glyph==='office-diamond'){ctx.moveTo(u-3,v);ctx.lineTo(u,v-3);ctx.lineTo(u+3,v);ctx.lineTo(u,v+3);ctx.closePath();}
  else if(m.glyph==='education-triangle'){ctx.moveTo(u,v-3);ctx.lineTo(u-3,v+2.5);ctx.lineTo(u+3,v+2.5);ctx.closePath();}
  else if(m.glyph==='healthcare-cross'){ctx.moveTo(u-3,v);ctx.lineTo(u+3,v);ctx.moveTo(u,v-3);ctx.lineTo(u,v+3);}
  else if(m.glyph==='civic-hexagon'){for(let k=0;k<6;k++){const a=k*Math.PI/3;k?ctx.lineTo(u+3*Math.cos(a),v+3*Math.sin(a)):ctx.moveTo(u+3*Math.cos(a),v+3*Math.sin(a));}ctx.closePath();}
  ctx.stroke();stats.directionMarks++;
 }
 ctx.restore();
}
function paintedGround(ctx,geometry,tiles,style,stats){
 const byKey=new Map(tiles.map(b=>[b.key,b]));ctx.save();
 for(const o of geometry.objects){const b=byKey.get(o.blockKey);if(!b)continue;
  const [x,y,w,h]=o.localBounds??[0,0,0,0];
  if(o.kind==='paving-visual-only'){
   ctx.fillStyle=style.pavingColor;ctx.globalAlpha=.62;ctx.fillRect(b.x+x,b.y+y,w,h);stats.pavement++;
  }else if(o.kind==='tree-review-point-not-planted'&&o.localPoint){
   const [u,v]=o.localPoint;ctx.globalAlpha=.8;ctx.strokeStyle='#9a6025';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.strokeRect(b.x+u-10,b.y+v-10,20,20);ctx.setLineDash([]);stats.reviewTreeMarks++;
  }
 }
 for(const s of geometry.segments){const b=byKey.get(s.blockKey);if(!b)continue;
  ctx.globalAlpha=.48;ctx.fillStyle=style.pavingColor;ctx.beginPath();s.candidatePolygon.forEach(([x,y],i)=>i?ctx.lineTo(b.x+x,b.y+y):ctx.moveTo(b.x+x,b.y+y));ctx.closePath();ctx.fill();stats.sections++;
 }
 ctx.restore();
}
// Read-only original survey overlay. It is deliberately *not* an A visual
// record or an input to any stage. The original renderer still supplies the
// depth ordering, all foreground art, tree placements and original hit faces.
function reviewDrawing({survey,geometry,frontage,tiles,designRequested=false,bFootwayEvidence=null}){
 if(!survey)return null;
 if(survey.schema!=='xl-map-02-f-original-alternative-survey-v1'||survey.scope!=='source-only-sampled-alternatives-not-staged'||survey.districtId!==geometry.id||
    survey.sourceDigest!==frontage.sourceDigest||!same(survey.aPin,frontage.aPin)||survey.geometryChanged!==false||survey.activationEligible!==false||
    survey.formalPlacementEligible!==false||survey.blocks?.length!==9)throw Error('original survey read-only source mismatch');
 const byTile=new Map(tiles.map(t=>[t.key,t])),seen=new Set(),narrow=[],edges=new Map(),micro=[];
 for(const b of survey.blocks){
  const tile=byTile.get(b.blockKey),f=frontage.facades.find(f=>f.blockKey===b.blockKey);
  if(!tile||seen.has(b.blockKey)||!f||f.sourceGeometryDigest!==b.sourceGeometryDigest)throw Error('original survey block not bound');
  seen.add(b.blockKey);
  for(const ax of b.axes){
   if(!['horizontal','vertical'].includes(ax.axis))throw Error('original survey axis unknown');
   for(const s of ax.samples){
    if(typeof s.sourceRoadWidthM!=='number'||s.sourceRoadWidthM>10)continue;
    const centre=ax.axis==='horizontal'?[tile.x+s.along,tile.y+layout(tile).cy]:[tile.x+roadCenter(tile,s.along),tile.y+s.along];
    if(!same(centre,s.point)||world.at(...centre)?.key!==tile.key||!onRoad(tile,...centre))throw Error('original narrow station differs from source');
    narrow.push({point:centre,clear:s.status==='source-road-centre-clear-sample'&&!blocker('street',...centre,world),widthM:s.sourceRoadWidthM});
   }
   for(const run of ax.possibleNarrowRuns)for(const e of run.bEdgeLinks){
    const original=tile.stops[e.doorId]?.slice(0,2);
    if(!same(original,e.origin)||world.at(...e.endpoint)?.key!==tile.key||e.formalArrivalVerified!==false)throw Error('original B edge review source differs');
    edges.set(e.doorId+':'+e.endpoint.join(','),e.endpoint);
   }
  }
  const m=b.microspace.sample;
  if(m){
   const [x,y,w,h]=m.originalRectangleWorld??[],path=m.sourceDoorPath?.path??[],originalDoor=tile.stops[m.sourceServiceDoorId]?.slice(0,2);
   if(m.blockKey!==b.blockKey||m.sourceGeometryDigest!==b.sourceGeometryDigest||m.formalOwnership!==null||m.formalPlacementEligible!==false||m.activationEligible!==false||
      ![x,y,w,h].every(Number.isFinite)||w<=0||h<=0||m.sourceAreaM2!==Math.round(w*h/metre**2*1000)/1000||
      m.sourceDoorPath.status!=='original-static-pedestrian-sample'||!same(path[0],[x+w/2,y+h/2])||!same(path.at(-1),originalDoor)||
      [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].some(p=>world.at(...p)?.key!==tile.key||onRoad(tile,...p))||
      path.some(p=>!byTile.has(world.at(...p)?.key)))throw Error('original microspace/path review source differs');
   micro.push({id:m.id,blockKey:m.blockKey,rect:m.originalRectangleWorld,path,notAdditive:m.notAdditiveToPriorSourceSamples===true});
  }
 }
 if(narrow.length!==survey.summary.numericNarrowCarriagewayStations||micro.length!==survey.summary.originalMicrospaceSamples||micro.some(m=>!m.notAdditive))throw Error('original survey count differs');
 const design=designRequested?buildMicrospaceVisualDesign({districtId:survey.districtId,sourceDigest:survey.sourceDigest,blocks:survey.blocks,worldUnitsPerMetre:metre}):null;
 if(design&&!same(design,survey.microspaceDesign))throw Error('original microspace design differs from source-derived protected-path plan');
 const pointProofs=[],nativeChains=[];let nativeEvidence=null;
 if(bFootwayEvidence){
  const e=bFootwayEvidence;
  if(e.schema!=='xl-map-02-f-b-same-side-point-evidence-v1'||e.scope!=='original-B31-target-point-only-not-stage'||e.districtId!==survey.districtId||e.currentSurveyDigest!==survey.surveyDigest||e.sourceDigest!==survey.sourceDigest||!same(e.aPin,survey.aPin)||e.activationEligible!==false||e.wholeRunTraversabilityVerified!==false||e.historicalFirstEdgeCombinedRuns!==survey.summary.sourceNarrowVisualReviewRuns)throw Error('original B point review source mismatch');
  if(e.status==='current-owner-receipts-verified'){
   for(const r of e.rows){
    const tile=byTile.get(r.blockKey),b=survey.blocks.find(x=>x.blockKey===r.blockKey),axis=b?.axes.find(a=>a.axis===r.axis),door=b?.bDoorProofs.find(d=>d.id===r.id),run=axis?.possibleNarrowRuns.flatMap(n=>n.compatibleSourceFootways).find(c=>c.side===r.side&&same([c.start,c.end],r.run));
    if(!tile||!door||!run||r.sourceGeometryDigest!==b.sourceGeometryDigest||r.historicalBFirstEdgeDigest!==door.proofDigest||r.activationEligible!==false||r.wholeRunTraversabilityVerified!==false)throw Error('original B point receipt does not bind source');
    if(r.status==='unverified'){if(r.path!==null)throw Error('unknown B path cannot render');continue;}
    if(r.status!=='static-original-same-side-footway-point-only'||!same(r.originalDoor,tile.stops[r.id]?.slice(0,2))||!same(r.path?.[0],r.originalDoor)||!same(r.path?.at(-1),r.originalTarget?.point)||r.originalTarget.side!==r.side||r.originalTarget.along<r.run[0]||r.originalTarget.along>r.run[1]||r.path.some(p=>world.at(...p)?.key!==tile.key)||r.ordinaryUnmarkedRoadSamples!==0||r.formalArrivalVerified!==false)throw Error('original B target path source mismatch');
    pointProofs.push(r);
   }
   if(pointProofs.length!==e.verifiedTargetPoints||e.rows.length-pointProofs.length!==e.unknownRequests)throw Error('original B point receipt count differs');
   const n=e.nativeContinuity;
   if(n){
    if(n.schema!=='xl-map-02-f-b-native-subrun-evidence-v1'||n.scope!=='disjoint-original-native-subruns-only-not-stage'||!same(n.sourcePin,e.ownerSourcePin)||n.activationEligible!==false||n.interRunBridgeVerified!==false||n.wholeStreetTraversabilityVerified!==false||n.rows.length!==e.rows.length)throw Error('original native subrun proof invalid');
    for(const r of n.rows){
     const p=e.rows.find(x=>x.requestDigest===r.requestDigest);if(!p||!same(p.run,r.run)||p.id!==r.id||p.blockKey!==r.blockKey||p.axis!==r.axis||p.side!==r.side||p.sourceGeometryDigest!==r.sourceGeometryDigest||p.proofDigest!==r.pointProofDigest||r.activationEligible!==false||r.actualLandRights!==null||r.actualRoadClearance!==null)throw Error('original native subrun not bound to point receipt');
     if(r.status==='unverified'){if(r.chain!==null||p.status!=='unverified')throw Error('unknown native chain cannot render');continue;}
     if(r.status!=='static-original-native-run-chain-observed'||p.status!=='static-original-same-side-footway-point-only'||!same(r.originalTarget,p.originalTarget)||r.chain?.[0]?.along!==r.run[0]||r.chain?.at(-1)?.along!==r.run[1]||r.chain.length!==r.layerCount||r.chain.some((v,i)=>world.at(...v.point)?.key!==r.blockKey||i>0&&v.along<=r.chain[i-1].along)||!r.chain.some(v=>same(v.point,p.originalTarget.point))||r.nativeSpanLayers!==r.layerCount||r.clearLayers!==r.layerCount||r.actualWalkingNetWidthMetres!==null)throw Error('original disjoint native chain shape invalid');
     nativeChains.push(r);
    }
    if(nativeChains.length!==n.verifiedDisjointSubruns||n.rows.length-nativeChains.length!==n.unknownRequests||nativeChains.reduce((sum,r)=>sum+r.nativeRunPathDistanceMetres,0)!==n.totalIndependentMetres)throw Error('native chain summary differs');nativeEvidence=n;
   }
  }else if(e.rows.length||e.verifiedTargetPoints||e.unknownRequests)throw Error('unavailable B proof cannot render');
 }
 return {pointProofs,nativeChains,nativeEvidence,pointEvidenceStatus:bFootwayEvidence?.status??null,unknownPointRequests:bFootwayEvidence?.unknownRequests??0,narrow,edges:[...edges.values()],micro,design,surveyDigest:survey.surveyDigest,fullyLinkedNarrowRuns:survey.summary.sourceNarrowVisualReviewRuns};
}
function paintSurveyReview(ctx,review){
 ctx.save();
 // Source station circles only; do not join them into a new narrow road.
 for(const s of review.narrow){
  ctx.lineWidth=2.3;ctx.strokeStyle=s.clear?'#b16c14':'#a43b38';ctx.fillStyle=s.clear?'#f1be6a66':'#e7a29a55';ctx.beginPath();ctx.arc(...s.point,8,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 // The original B endpoint is just a bounded road-edge witness, no route.
 for(const p of review.edges){ctx.lineWidth=3;ctx.strokeStyle='#245c9e';ctx.beginPath();ctx.arc(...p,13,0,Math.PI*2);ctx.stroke();}
 for(const r of review.pointProofs){
  ctx.lineWidth=4;ctx.strokeStyle='#007b78';ctx.setLineDash([6,4]);ctx.beginPath();r.path.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();
  ctx.setLineDash([]);ctx.beginPath();ctx.arc(...r.originalTarget.point,12,0,Math.PI*2);ctx.stroke();
 }
 for(const r of review.nativeChains){
  ctx.lineWidth=5;ctx.strokeStyle='#873f99';ctx.setLineDash([]);ctx.beginPath();r.chain.forEach((v,i)=>i?ctx.lineTo(...v.point):ctx.moveTo(...v.point));ctx.stroke();
 }
 const designById=new Map((review.design?.entries??[]).map(e=>[e.sourceSampleId,e]));
 for(const m of review.micro){
  const d=designById.get(m.id);if(d){ctx.save();ctx.globalAlpha=.76;for(const c of d.colourCells){ctx.fillStyle=review.design.profile.palette[c.paletteIndex];ctx.fillRect(...c.rectangleWorld);}ctx.restore();}
  ctx.lineWidth=3;ctx.strokeStyle='#a76125';ctx.fillStyle='#eabf6c44';ctx.setLineDash([9,5]);if(!d)ctx.fillRect(...m.rect);ctx.strokeRect(...m.rect);
  ctx.strokeStyle='#315d9b';ctx.lineWidth=3;ctx.setLineDash([9,7]);ctx.beginPath();m.path.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();
 }
 ctx.restore();
}
// Cache only immutable original renderer/ground for one authorized source
// district. The caller must recheck source scope before each comparison and
// discard this resource on region/version/authorization changes; no proposal,
// permission, candidate style or response is cached by this adapter.
function originalResources(tiles,frontage){
 const key=JSON.stringify([frontage.districtId,frontage.sourceDigest,frontage.aPin,frontage.frontageDigest]);
 if(sourceResources?.key===key)return {data:sourceResources,reused:true};
 clearOriginalEngineResources();
 const atlas=cityBackdrops(),ground=tiles.map(b=>[b,blockArt(b,true,.75,null)]),common={treeStamp,trees,original:atlas.street,fade:()=>false};
 sourceResources={key,ground,common,draw:streetscape({...common,frontStamp})};
 return {data:sourceResources,reused:false};
}
function framePair({geometry,frontage,tiles,blockKey,angle,scale,style,visible,width,height,reviewOverlay,focus,frontagePattern=null}){
 const target=tiles.find(b=>b.key===blockKey);if(!target)throw Error('original selected block missing');
 const x=focus?.point[0]??target.x+420,y=focus?.point[1]??target.y+280,cam=camera(angle,x,y,width,height,scale,0,0);
 // Draw all nine authenticated source blocks at the same exact world coords.
 const base=originalResources(tiles,frontage),cached=base.data.ground;
 const allowed=new Set(frontage.facades.map(f=>f.id)),stats={stamps:new Set(),tintedPixels:0,pavement:0,reviewTreeMarks:0,sections:0,patternedIds:new Set(),patternPixels:0,directionMarks:0};
 const original=base.data.draw,candidate=streetscape({...base.data.common,frontStamp:lot=>frontagePattern?patternedStamp(lot,frontagePattern,stats):visible?tintStamp(lot,style,frontage.design,allowed,stats):frontStamp(lot)});
 const one=(output,draw,decorative,step)=>{const ctx=output.getContext('2d');ctx.resetTransform();ctx.fillStyle='#d8e5d4';ctx.fillRect(0,0,width,height);ctx.save();cam.apply(ctx);
  for(const [b,img] of cached)ctx.drawImage(img,b.x,b.y,840,560+b.dy);
  if(decorative&&visible)paintedGround(ctx,geometry,tiles,style,stats);
  if(decorative&&reviewOverlay)paintSurveyReview(ctx,reviewOverlay);
  if(decorative&&frontagePattern)paintDirectionMarks(ctx,frontagePattern,stats);
  const hits=draw(ctx,tiles,cam,x,y,false,width,height,[],step);
  ctx.restore();return hits;
 };
 return {one,original,candidate,stats,sourceBlockFrame:{origin:[target.x,target.y],widthWorldUnits:840,heightWorldUnits:layout(target).end,worldUnitsPerMetre:metre},reusedSourceResources:base.reused,sourceGroundRasterBytes:cached.reduce((n,[,img])=>n+img.width*img.height*4,0),view:{x,y,angle,scale,width,height},blockKey};
}
function pixelStats(a,b){
 const x=a.getContext('2d').getImageData(0,0,a.width,a.height).data,y=b.getContext('2d').getImageData(0,0,b.width,b.height).data;let changed=0,alphaChanges=0;
 for(let i=0;i<x.length;i+=4){if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])changed++;if(x[i+3]!==y[i+3])alphaChanges++;}
 return {changed,alphaChanges,total:x.length/4};
}
export function renderOriginalEngineComparison({geometry,frontage,blockKey,angle=Math.PI/4,scale=.63,style,visible=true,width=760,height=520,surveyReview=null,surveyDesign=false,surveyMarkersVisible=true,focusMicrospace=false,bFootwayEvidence=null,frontagePattern=null}={}){
 if(![Math.PI/4,Math.PI/2,Math.PI*3/4].includes(angle)||![.28,.45,.63,.9].includes(scale)||!Number.isInteger(width)||!Number.isInteger(height)||width<300||height<200||width>1000||height>800)throw Error('unsupported local preview view');
 if(surveyReview&&visible||surveyDesign&&(!surveyReview||!surveyMarkersVisible)||focusMicrospace&&!surveyReview||bFootwayEvidence&&!surveyReview||frontagePattern&&(surveyReview||visible))throw Error('unplaced survey cannot be mixed with actual visual candidate');
 const start=performance.now(),tiles=readTiles(geometry,frontage),before=JSON.stringify(sourceProjection(tiles)),source=canvas(width,height),proposal=canvas(width,height),reviewProof=reviewDrawing({survey:surveyReview,geometry,frontage,tiles,designRequested:surveyDesign,bFootwayEvidence}),reviewOverlay=surveyMarkersVisible?reviewProof:null;
 const microFocus=focusMicrospace?reviewProof?.micro.find(m=>m.blockKey===blockKey):null;
 const focus=microFocus?{kind:'verified-source-microspace-centre',sourceSampleId:microFocus.id,point:[microFocus.rect[0]+microFocus.rect[2]/2,microFocus.rect[1]+microFocus.rect[3]/2]}:null;
 if(frontagePattern){const {patternDigest,...p}=frontagePattern;if(!same(buildFrontagePatternPlan({world,frontage}),p))throw Error('original front-face pattern not source derived');}
 const r=framePair({geometry,frontage,tiles,blockKey,angle,scale,style,visible,width,height,reviewOverlay,focus,frontagePattern});
 const prepMs=performance.now()-start;let hitsA,hitsB;const frames=[];
 for(let step=0;step<3;step++){
  const t=performance.now();hitsA=r.one(source,r.original,false,0);hitsB=r.one(proposal,r.candidate,true,0);
  // Force original/candidate raster submission to be observed before timing;
  // local browser Canvas readback, not measured display FPS or live load.
  source.getContext('2d').getImageData(0,0,1,1);proposal.getContext('2d').getImageData(0,0,1,1);frames.push(performance.now()-t);
  if(!same(hitsA,hitsB))throw Error('candidate original render hit faces changed');
 }
 if(before!==JSON.stringify(sourceProjection(tiles)))throw Error('original geometry, doors or planting changed');
 const pixels=pixelStats(source,proposal);if(pixels.alphaChanges||!visible&&!reviewOverlay&&!frontagePattern&&pixels.changed)throw Error('original renderer coverage changed');
 return {source,proposal,metrics:{...r.view,blockKey,sourceBlockFrame:r.sourceBlockFrame,focus:focus??{kind:focusMicrospace?'source-block-centre-microspace-unavailable':'source-block-centre',sourceSampleId:null,point:[r.view.x,r.view.y]},prepMs,frames,reusedSourceResources:r.reusedSourceResources,sourceGroundRasterBytes:r.sourceGroundRasterBytes,timingScope:'isolated-paired-canvas-draw-with-readback-ms-not-fps',pixels,hitFaces:hitsA.length,identicalHitFaces:true,unchangedSourceGeometry:true,
  tintedOriginalStampIds:[...r.stats.stamps],tintedPixels:r.stats.tintedPixels,paintedPavementPerFrame:r.stats.pavement/3,treeReviewMarksPerFrame:r.stats.reviewTreeMarks/3,paintedSectionsPerFrame:r.stats.sections/3,groundCountsAreSubmittedSourceObjectsNotVisiblePixels:true,reviewOverlay:reviewOverlay?{scope:'original-sample-markers-not-stage',surveyDigest:reviewOverlay.surveyDigest,narrowStationMarkers:reviewOverlay.narrow.length,localBEndpointMarkers:reviewOverlay.edges.length,microspaceOutlineMarkers:reviewOverlay.micro.length,staticDoorPathMarkers:reviewOverlay.micro.length,completeNarrowVisualRuns:reviewOverlay.fullyLinkedNarrowRuns,verifiedB31PointPaths:reviewOverlay.pointProofs.length,unknownB31Requests:reviewOverlay.unknownPointRequests,pointEvidenceStatus:reviewOverlay.pointEvidenceStatus,wholeRunTraversabilityVerified:false,verifiedB32NativeSubruns:reviewOverlay.nativeChains.length,B32IndependentSubrunMetres:reviewOverlay.nativeEvidence?.totalIndependentMetres??0,B32InterRunBridgeVerified:false,B32WholeStreetTraversabilityVerified:false,actualPlacements:0,microspaceColourDesign:reviewOverlay.design?{scope:reviewOverlay.design.scope,status:reviewOverlay.design.status,profileId:reviewOverlay.design.profile?.id??null,pattern:reviewOverlay.design.profile?.pattern??null,sourceSamples:reviewOverlay.design.sourceSamples,colourCells:reviewOverlay.design.colourCells,colourAreaM2:reviewOverlay.design.colourAreaM2,protectedCells:reviewOverlay.design.protectedCells,actualMaterial:null,actualNetWalkingWidthM:null,actualPlacements:0}:null}:null,frontagePattern:frontagePattern?{scope:frontagePattern.scope,patternId:frontagePattern.profile.id,shape:frontagePattern.profile.shape,originalStampSupported:frontagePattern.summary.originalFrontStampSupported,patternedOriginalStampIds:[...r.stats.patternedIds],patternPixels:r.stats.patternPixels,directionMarksSubmitted:r.stats.directionMarks/3,actualIndustrialModelCount:frontagePattern.summary.actualIndustrialModelCount,actualNewSigns:0,actualNewBuildings:0}:null,actualTreePlacements:0,formal:false}};
}

// Independent original tile witness selected by the authenticated directory
// evidence. No water, shoreline, bridge or cross-bank route generated here.
export function renderOriginalWaterfrontComparison({witness,showDirectory=true,angle=Math.PI/4,scale=.63,width=760,height=520}={}){
 if(!witness||![Math.PI/4,Math.PI/2,Math.PI*3/4].includes(angle)||![.28,.45,.63,.9].includes(scale))throw Error('original waterfront source view invalid');
 world??=expand(region(simulate(0)),0,()=>{});
 const tile=world.at(...witness.point),actual=originalWaterfrontTile(tile),before=JSON.stringify(actual);
 if(tile.key!==witness.tileKey||!same(actual,witness.source)||!same(originalWaterfrontPoint(world,witness.point),witness.pointEvidence)||witness.originalShoreline!==null||witness.verifiedOppositeBankLink!==null)throw Error('original waterfront rendering source mismatch');
 const s=canvas(width,height),p=canvas(width,height),cam=camera(angle,witness.point[0],witness.point[1],width,height,scale,0,0),atlas=cityBackdrops(),ground=blockArt(tile,true,.75,null),draw=streetscape({treeStamp,trees,frontStamp,original:atlas.street,fade:()=>false});
 const marker=witness.directoryDirectionSegment;
 if(marker&&(marker.length!==2||marker.some(q=>world.at(...q)?.key!==tile.key)||!witness.riverId||marker[0].some((x,i)=>Math.abs((x+marker[1][i])/2-witness.point[i])>1e-7)))throw Error('original directory direction invalid');
 const render=(out,overlay)=>{const ctx=out.getContext('2d');ctx.fillStyle='#d8e5d4';ctx.fillRect(0,0,width,height);ctx.save();cam.apply(ctx);ctx.drawImage(ground,tile.x,tile.y,840,560+tile.dy);
  if(overlay&&marker){ctx.strokeStyle='#a35427';ctx.lineWidth=4;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(...marker[0]);ctx.lineTo(...marker[1]);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(...witness.point,13,0,Math.PI*2);ctx.stroke();}
  const hits=draw(ctx,[tile],cam,...witness.point,false,width,height,[],0);ctx.restore();return hits;};
 const hitsA=render(s,false),hitsB=render(p,showDirectory);ground.width=0;
 if(!same(hitsA,hitsB)||JSON.stringify(originalWaterfrontTile(tile))!==before)throw Error('original waterfront source/hit changed');
 const pixels=pixelStats(s,p);if(pixels.alphaChanges||(!showDirectory||!marker)&&pixels.changed)throw Error('hidden original directory marker changed source');
 return {source:s,proposal:p,metrics:{blockKey:tile.key,sourcePoint:witness.point,riverId:witness.riverId,sourceWaterFeatureFlag:actual.originalWaterFeatureFlag,sourceLandscape:actual.landscape,sourcePointCollision:witness.pointEvidence.collision,sourceRoad:witness.pointEvidence.sourceRoad,originalSourceUnchanged:true,identicalHitFaces:true,hitFaces:hitsA.length,pixels,shownDirectoryMarker:!!(showDirectory&&marker),actualShoreline:null,verifiedOppositeBankLink:null,actualNewWaterOrBridge:0,formal:false}};
}
