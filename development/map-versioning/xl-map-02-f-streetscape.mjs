// Pure source-map candidate design, not a construction, routing or rights command.
import {createHash} from 'node:crypto';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {metre,national} from '../../site/city2d-grid.js';
import {layout,localFootwaySpan,pedestrianRoadPlace,onRoad,roadTreeClear,roadCenter} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const round=n=>Math.round(n*1000)/1000;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const toLocal=(t,p)=>[p[0]-t.x,p[1]-t.y];
const coords=(axis,a,c)=>axis==='horizontal'?[a,c]:[c,a];
const walkSpan=(t,axis,a,side)=>localFootwaySpan(t,axis,a,side);
const validSource=(g,t)=>t?.key===g.key&&t.x===g.x&&t.y===g.y&&JSON.stringify(t.boxes)===JSON.stringify(g.boxes);
function sensitive(t,lotList){
 return lotList.flatMap(q=>[q.door,q.approach].filter(Boolean).map(p=>toLocal(t,p)));
}
// Each one-world-unit sample remains within the existing footway and is
// collision-free. This is bounded painted-surface evidence, not a new path.
function safePaving(world,t,lots,axis,start,end,side){
 let low=-Infinity,high=Infinity;
 for(let s=start;s<=end;s++){
  const span=walkSpan(t,axis,s,side);if(!span)return null;
  low=Math.max(low,span[0]+2);high=Math.min(high,span[1]-2);
 }
 if(high-low<12)return null;
 const center=(low+high)/2,across=[center-6,center+6],points=sensitive(t,lots);
 for(let s=start;s<=end;s++)for(let c=across[0];c<=across[1]+1e-8;c++){
  const p=coords(axis,s,c),x=t.x+p[0],y=t.y+p[1];
  if(world.at(x,y)?.key!==t.key||pedestrianRoadPlace(t,x,y)||blocker('street',x,y,world,true)||points.some(d=>distance(d,p)<48))return null;
 }
 const localBounds=axis==='horizontal'?[start,across[0],end-start,12]:[across[0],start,12,end-start];
 return {axis,side,localBounds,sourceFootwayWidthM:round((high-low+4)/metre),
   paintAreaM2:round(localBounds[2]*localBounds[3]/metre**2),
   sampleStepWorldUnits:1,doorExclusionM:2,physicalOccupancyChanged:false};
}
// No planting proposal can be built from this evidence. Sample a candidate
// tree-point envelope against the existing road/tree/footway and collision
// geometry; later owner checks utility, land rights and full movement routes.
function safeTree(world,t,lots,u,v){
 const points=sensitive(t,lots);
 if(points.some(p=>distance(p,[u,v])<72)||
    (t.trees??[]).some(([x,y])=>distance([x,y],[u,v])<96))return false;
 for(let x=u-12;x<=u+12;x+=2)for(let y=v-12;y<=v+12;y+=2){
  if(!roadTreeClear(t,x,y)||world.at(t.x+x,t.y+y)?.key!==t.key||
     blocker('street',t.x+x,t.y+y,world,true)||onRoad(t,t.x+x,t.y+y)||
     ['horizontal','vertical'].some(axis=>[-1,1].some(side=>{
      const along=axis==='horizontal'?x:y,c=axis==='horizontal'?y:x;
      const span=walkSpan(t,axis,along,side);return span&&c>=span[0]&&c<=span[1];
     })))return false;
 }
 return true;
}
function sections(t){
 const l=layout(t);
 return ['horizontal','vertical'].flatMap(axis=>{
  const extent=axis==='horizontal'?840:l.end;
  // Probe the same axis at three locations, excluding intersection semantics.
  return [Math.floor(extent/5),Math.floor(extent/2+extent/5),Math.floor(extent*4/5)].map(a=>{
   const c=axis==='horizontal'?l.cy:roadCenter(t,a);
   const span=side=>{const s=walkSpan(t,axis,a,side);return s?round((s[1]-s[0])/metre):null};
   const roadAt=q=>{const [u,v]=coords(axis,a,q);return onRoad(t,t.x+u,t.y+v)};
   let lo=c,hi=c;if(roadAt(c)){
    for(let k=1;k<300&&roadAt(c-k);k++)lo=c-k;
    for(let k=1;k<300&&roadAt(c+k);k++)hi=c+k;
   }
   return {axis,sampleAlongWorldUnits:a,localCentre:coords(axis,a,c),
    sampledContinuousRoadWidthM:roadAt(c)&&lo>c-299&&hi<c+299?round((hi-lo)/metre):null,
    boundedProbeReachedLimit:lo===c-299||hi===c+299,
    footwayWidthM:{negative:span(-1),positive:span(1)},
    scope:'one-section-source-geometry-not-statutory-width'};
  });
 });
}
export function buildStreetscapeCandidate(plan=buildQinglanPlan()){
 if(!national)throw Error('CITY_NATIONAL=1 required');
 const world=expand(region(simulate(0)),0,()=>{});
 const rows=plan.rows.map(row=>{
  const role=row.visualCandidate.role;
  const blocks=row.localNeighborhood.blocks.map(({geometry:g,geometryDigest})=>{
   const t=world.at(g.x+420,g.y+220);
   if(hash(g)!==geometryDigest||!validSource(g,t))throw Error('source geometry mismatch '+g.key);
   const paint=[];
   for(const axis of ['horizontal','vertical'])for(const side of [-1,1]){
    const extent=axis==='horizontal'?840:layout(t).end;
    for(let start=48;start+48<extent-24;start+=72){
     const p=safePaving(world,t,g.lots,axis,start,start+48,side);
     if(p)paint.push(p);
    }
   }
   const treeProposals=[];
   // Avoid any original placement or proposed point within 4m. At most two
   // review points per block, with no promise of construction.
   for(let u=96;u<760&&treeProposals.length<2;u+=96)for(let v=72;v<layout(t).end-48&&treeProposals.length<2;v+=96){
    if(treeProposals.some(p=>distance(p.localPoint,[u,v])<96))continue;
    if(safeTree(world,t,g.lots,u,v)){
     treeProposals.push({localPoint:[u,v],clearanceSquareM:1,
       status:'conditional-review-point-not-planted',needs:['rights','utilities','full-path-and-owner-review']});
    }
   }
   return {blockKey:g.key,geometryDigest,sourceOrigin:[g.x,g.y],sections:sections(t),
    paintPatches:paint,treeProposals,existingTreeLocations:(t.trees??[]).map(([u,v,type])=>({localPoint:[u,v],type,retain:true})),
    retainedDoorIds:g.lots.map(q=>q.id),geometryChanged:false,rightsChanged:false,
    setbacks:{proposal:'retain-existing-collision-bounds',verifiedBuildingFootprintCount:g.lots.filter(q=>q.collisionFootprint).length,
     expansionEligible:false,reason:'parcel-boundaries-and-rights-not-verified'}};
  });
  return {districtId:row.districtId,role,blocks};
 });
 return {schema:'xl-map-02-f-streetscape-v1',scope:'visual-candidate-and-review-point-only',worldUnitsPerMetre:metre,
   rows,coverage:{districts:rows.length,blocks:rows.flatMap(r=>r.blocks).length,
    sampledSections:rows.flatMap(r=>r.blocks).flatMap(b=>b.sections).length,
    pavingPatches:rows.flatMap(r=>r.blocks).flatMap(b=>b.paintPatches).length,
    conditionalTreePoints:rows.flatMap(r=>r.blocks).flatMap(b=>b.treeProposals).length},
   geometryChanged:false,activationEligible:false,formalValidationComplete:false};
}
// Replay exact candidate from original geometry rather than trusting mutable
// fields, with explicit coverage of every proposal and source-preservation flag.
export function validateStreetscapeCandidate(candidate,plan=buildQinglanPlan()){
 return hash(candidate)===hash(buildStreetscapeCandidate(plan));
}

// Only review actual B per-door segments. Missing or unverified evidence
// remains unknown; even a clear known path does not authorize planting.
const segmentDistance=(p,a,b)=>{
 const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
 const q=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;
 return distance(p,[a[0]+q*dx,a[1]+q*dy]);
};
export function reviewTreePointsAgainstB(candidate,proof){
 const result=structuredClone(candidate);
 for(const r of result.rows)for(const block of r.blocks){
  const b=proof?.rows.find(q=>q.districtId===r.districtId)?.blocks.find(q=>q.blockKey===block.blockKey);
  if(b&&b.geometryDigest!==block.geometryDigest)throw Error('tree review geometry mismatch');
  const mapped=b?.doors??[];
  const known=mapped.filter(q=>q.status==='local-road-edge'&&q.evidence?.path?.length);
  for(const p of block.treeProposals){
   const worldPoint=p.localPoint.map((v,i)=>v+block.sourceOrigin[i]);
   let conflict=false;
   for(const q of known){
    const points=[q.origin,...q.evidence.path];
    if(points.slice(1).some((end,i)=>segmentDistance(worldPoint,points[i],end)<72))conflict=true;
   }
   p.knownBPathStatus=conflict?'hold-known-path-proximity':
     known.length===block.retainedDoorIds.length&&known.length>0?'no-sampled-local-path-proximity':'unknown-incomplete-B-coverage';
   p.formalPlantingEligible=false;
  }
 }
 const points=result.rows.flatMap(r=>r.blocks).flatMap(b=>b.treeProposals);
 result.coverage.treeReviewHeld=points.filter(p=>p.knownBPathStatus==='hold-known-path-proximity').length;
 result.coverage.treeReviewKnownLocalClear=points.filter(p=>p.knownBPathStatus==='no-sampled-local-path-proximity').length;
 result.coverage.treeReviewUnknown=points.filter(p=>p.knownBPathStatus==='unknown-incomplete-B-coverage').length;
 return result;
}
