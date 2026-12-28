// Browser-only isolated adapter for original public renderers. No world writes,
// no new sprite placement, no authoritative runtime route. Local server maps
// these imports to the exact original site sources.
import {blockArt,cityBackdrops,frontStamp,treeStamp,trees} from '../../site/city2d-art.js';
import {camera,streetscape} from '../../site/city2d-orbit.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {buildingSolid} from '../../site/city2d-perspective.js';
import {metre} from '../../site/city2d-grid.js';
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
function framePair({geometry,frontage,tiles,blockKey,angle,scale,style,visible,width,height}){
 const target=tiles.find(b=>b.key===blockKey);if(!target)throw Error('original selected block missing');
 const x=target.x+420,y=target.y+280,cam=camera(angle,x,y,width,height,scale,0,0);
 // Draw all nine authenticated source blocks at the same exact world coords.
 const base=originalResources(tiles,frontage),cached=base.data.ground;
 const allowed=new Set(frontage.facades.map(f=>f.id)),stats={stamps:new Set(),tintedPixels:0,pavement:0,reviewTreeMarks:0,sections:0};
 const original=base.data.draw,candidate=streetscape({...base.data.common,frontStamp:lot=>visible?tintStamp(lot,style,frontage.design,allowed,stats):frontStamp(lot)});
 const one=(output,draw,decorative,step)=>{const ctx=output.getContext('2d');ctx.resetTransform();ctx.fillStyle='#d8e5d4';ctx.fillRect(0,0,width,height);ctx.save();cam.apply(ctx);
  for(const [b,img] of cached)ctx.drawImage(img,b.x,b.y,840,560+b.dy);
  if(decorative&&visible)paintedGround(ctx,geometry,tiles,style,stats);
  const hits=draw(ctx,tiles,cam,x,y,false,width,height,[],step);
  ctx.restore();return hits;
 };
 return {one,original,candidate,stats,reusedSourceResources:base.reused,sourceGroundRasterBytes:cached.reduce((n,[,img])=>n+img.width*img.height*4,0),view:{x,y,angle,scale,width,height},blockKey};
}
function pixelStats(a,b){
 const x=a.getContext('2d').getImageData(0,0,a.width,a.height).data,y=b.getContext('2d').getImageData(0,0,b.width,b.height).data;let changed=0,alphaChanges=0;
 for(let i=0;i<x.length;i+=4){if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])changed++;if(x[i+3]!==y[i+3])alphaChanges++;}
 return {changed,alphaChanges,total:x.length/4};
}
export function renderOriginalEngineComparison({geometry,frontage,blockKey,angle=Math.PI/4,scale=.63,style,visible=true,width=760,height=520}={}){
 if(![Math.PI/4,Math.PI/2,Math.PI*3/4].includes(angle)||![.28,.45,.63,.9].includes(scale)||!Number.isInteger(width)||!Number.isInteger(height)||width<300||height<200||width>1000||height>800)throw Error('unsupported local preview view');
 const start=performance.now(),tiles=readTiles(geometry,frontage),before=JSON.stringify(sourceProjection(tiles)),source=canvas(width,height),proposal=canvas(width,height),r=framePair({geometry,frontage,tiles,blockKey,angle,scale,style,visible,width,height});
 const prepMs=performance.now()-start;let hitsA,hitsB;const frames=[];
 for(let step=0;step<3;step++){
  const t=performance.now();hitsA=r.one(source,r.original,false,0);hitsB=r.one(proposal,r.candidate,true,0);
  // Force original/candidate raster submission to be observed before timing;
  // local browser Canvas readback, not measured display FPS or live load.
  source.getContext('2d').getImageData(0,0,1,1);proposal.getContext('2d').getImageData(0,0,1,1);frames.push(performance.now()-t);
  if(!same(hitsA,hitsB))throw Error('candidate original render hit faces changed');
 }
 if(before!==JSON.stringify(sourceProjection(tiles)))throw Error('original geometry, doors or planting changed');
 const pixels=pixelStats(source,proposal);if(pixels.alphaChanges||!visible&&pixels.changed)throw Error('original renderer coverage changed');
 return {source,proposal,metrics:{...r.view,blockKey,prepMs,frames,reusedSourceResources:r.reusedSourceResources,sourceGroundRasterBytes:r.sourceGroundRasterBytes,timingScope:'isolated-paired-canvas-draw-with-readback-ms-not-fps',pixels,hitFaces:hitsA.length,identicalHitFaces:true,unchangedSourceGeometry:true,
  tintedOriginalStampIds:[...r.stats.stamps],tintedPixels:r.stats.tintedPixels,paintedPavementPerFrame:r.stats.pavement/3,treeReviewMarksPerFrame:r.stats.reviewTreeMarks/3,paintedSectionsPerFrame:r.stats.sections/3,groundCountsAreSubmittedSourceObjectsNotVisiblePixels:true,actualTreePlacements:0,formal:false}};
}
