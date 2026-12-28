// Physical exclusion review of *hypothetical* street furniture: source map,
// A admin rectangle membership and B local paths, all independent scopes.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {createVisualLayerPackage} from './xl-map-02-f-visual-layer.mjs';
import {composeQinglanRead} from './xl-map-02-f-composition.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {metre} from '../../site/city2d-grid.js';
import {blocker,parkLakeSurface} from '../../site/city2d-geometry.js';
import {onRoad,pedestrianRoadPlace,localFootwaySpan,layout,roadTreeClear} from '../../site/city2d-streets.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const round=n=>Math.round(n*1000)/1000;
const boxValid=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0;
const expanded=(b,m)=>[b[0]-m,b[1]-m,b[2]+2*m,b[3]+2*m];
const clash=(a,b)=>a[0]<=b[0]+b[2]&&a[0]+a[2]>=b[0]&&a[1]<=b[1]+b[3]&&a[1]+a[3]>=b[1];
const pointDistance=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[1]-b[3]));
const toWorld=(b,t)=>[b[0]+t.x,b[1]+t.y,b[2],b[3]];
function segmentHits(a,b,rect){
 let lo=0,hi=1;
 for(let i=0;i<2;i++){
  const d=b[i]-a[i],min=rect[i],max=min+rect[i+2];
  if(!d){if(a[i]<min||a[i]>max)return false;continue;}
  const t1=(min-a[i])/d,t2=(max-a[i])/d;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  if(lo>hi)return false;
 }
 return true;
}
function waterHits(box,ellipse){
 if(!ellipse||ellipse.length!==4||!ellipse.every(Number.isFinite)||ellipse[2]<=0||ellipse[3]<=0)return null;
 const [cx,cy,rx,ry]=ellipse;
 const x=Math.max(box[0],Math.min(cx,box[0]+box[2])),y=Math.max(box[1],Math.min(cy,box[1]+box[3]));
 return ((x-cx)/rx)**2+((y-cy)/ry)**2<=1;
}
const envelope=points=>{
 const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
 return [Math.min(...x),Math.min(...y),Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)];
};
function grid(lo,hi){const values=[];for(let q=lo;q<=hi;q++)values.push(q);if(values.at(-1)!==hi)values.push(hi);return values;}
// Hypothetical 1.2m *contiguous* free passage guard; this is a conservative
// game design assumption, not a building code or the claim of a real sidewalk.
const minWidthM=1.2,padding=8;
// Reuse the original F physical exclusion geometry for an alternate existing
// open-ground review. This is only a source-clearance sample, no furniture,
// title, real operating public space or occupancy operation is created.
export function inspectOriginalOpenGroundExclusions(t,g,rectangle,doorProofs){
 const reasons=[],guarded=expanded(rectangle,padding),worldRect=toWorld(guarded,t);
 const water=t.water||(t.lake?parkLakeSurface:null),intersection=water?waterHits(guarded,t.lake?parkLakeSurface:water):false;
 if(water&&intersection===null||!water&&(t.scenery==='waterfront'||t.scenery==='wetland'||t.landscape?.kind==='wetland'))reasons.push('water-geometry-unknown');if(intersection===true)reasons.push('source-water-intersection');
 if((t.trees??[]).some(([x,y])=>pointDistance([x,y],guarded)<72))reasons.push('retained-tree-clearance');
 if(g.lots.some(l=>[l.door,l.approach].filter(Boolean).some(([x,y])=>pointDistance([x-t.x,y-t.y],rectangle)<48)))reasons.push('mapped-door-or-approach-proximity');
 for(const proof of doorProofs){
  if(proof.status!=='local-road-edge'||!proof.path?.length)continue;const points=[proof.origin,...proof.path];
  if(points.slice(1).some((p,i)=>segmentHits(points[i],p,worldRect))){reasons.push('existing-B-local-door-path-intersection');break;}
 }
 return reasons;
}
function inspectOccupancy(world,t,g,rectangle,kind,doors,locator,district){
 const reasons=[];
 if(!boxValid(rectangle))throw Error('invalid candidate rectangle');
 const guarded=expanded(rectangle,padding),worldRect=toWorld(rectangle,t);
 const admin=locator?.checkRectangle({rectangle:worldRect,declaredDistricts:[district]})??null;
 if(admin?.strictContainmentVerified!==true)reasons.push('admin-rectangle-unverified');
 if(guarded[0]<0||guarded[1]<0||guarded[0]+guarded[2]>840||guarded[1]+guarded[3]>layout(t).end)reasons.push('block-edge-clearance');
 const collided=t.boxes.filter(b=>clash(guarded,b.slice(0,4)));
 if(collided.length)reasons.push('existing-collision-box');
 const water=t.water||(t.lake?parkLakeSurface:null);
 if(water&&!boxValid([0,0,water[2],water[3]]))reasons.push('water-geometry-unknown');
 const waterIntersection=water?waterHits(guarded,t.lake?parkLakeSurface:water):false;
 if(waterIntersection===true)reasons.push('source-water-intersection');
 if(water&&waterIntersection===null)reasons.push('water-geometry-unknown');
 const actualDoorHits=g.lots.filter(l=>[l.door,l.approach].filter(Boolean).some(([x,y])=>pointDistance([x-t.x,y-t.y],rectangle)<48)).map(l=>l.id);
 if(actualDoorHits.length)reasons.push('mapped-door-or-approach-proximity');
 const existingTreeHits=(t.trees??[]).filter(([x,y])=>pointDistance([x,y],guarded)<72).length;
 if(existingTreeHits)reasons.push('retained-tree-clearance');
 let road=false,sampleCollision=false,sampleForeign=false,treeUnsafe=false;
 // Sweep a conservative guarded rectangle at one source-world-unit spacing
 // with exact upper endpoints. Still sample-based, not a land survey.
 for(const u of grid(guarded[0],guarded[0]+guarded[2]))for(const v of grid(guarded[1],guarded[1]+guarded[3])){
  const x=t.x+u,y=t.y+v;
  if(world.at(x,y)?.key!==t.key)sampleForeign=true;
  if(onRoad(t,x,y)||pedestrianRoadPlace(t,x,y))road=true;
  if(blocker('street',x,y,world,true))sampleCollision=true;
  if(kind==='tree-square'&&!roadTreeClear(t,u,v))treeUnsafe=true;
 }
 if(sampleForeign)reasons.push('sample-outside-block');
 if(road)reasons.push('source-road-or-crossing-intersection');
 if(sampleCollision)reasons.push('sampled-pedestrian-collision');
 if(treeUnsafe)reasons.push('original-tree-placement-guard');
 let footwaySamples=0,minimumNet=Infinity;
 for(const axis of ['horizontal','vertical']){
  const along=axis==='horizontal'?0:1,across=1-along;
  const lo=guarded[across],hi=lo+guarded[across+2];
  for(const u of grid(guarded[along],guarded[along]+guarded[along+2]))for(const side of [-1,1]){
   const span=localFootwaySpan(t,axis,u,side);
   if(!span||hi<span[0]||lo>span[1])continue;
   footwaySamples++;
   // Largest single remaining contiguous gap, not sum of split strips.
   const free=Math.max(0,Math.min(span[1],lo)-span[0],span[1]-Math.max(span[0],hi))/metre;
   minimumNet=Math.min(minimumNet,free);
  }
 }
 if(footwaySamples&&minimumNet<minWidthM)reasons.push('insufficient-contiguous-footway');
 if(footwaySamples&&kind!=='street-strip-hypothetical-solid')reasons.push('existing-footway-encroachment');
 const protectedRect=expanded(worldRect,48); // 2m candidate-only clearance
 const pathHits=[];
 const known=(doors??[]).filter(d=>d.status==='local-road-edge'&&d.evidence?.path?.length);
 for(const d of known){
  const points=[d.origin,...d.evidence.path];
  if(points.slice(1).some((p,i)=>segmentHits(points[i],p,protectedRect)))pathHits.push(d.id);
 }
 if(pathHits.length)reasons.push('B-local-path-clearance-conflict');
 if(known.length!==g.lots.length)reasons.push('B-door-evidence-incomplete');
 if(kind==='street-strip-hypothetical-solid'){
  // The present approved proposal is purely visual; a solid object is a
  // different candidate and must never be inferred from the painted strip.
  if(footwaySamples===0)reasons.push('street-strip-footway-sample-unverified');
 }
 return {rectangleWorld:worldRect,rectangleLocal:rectangle,rectangleAreaM2:round(rectangle[2]*rectangle[3]/metre**2),
  administrativeRectangle:admin,geometryStatus:reasons.length?'reject-or-unverified':'geometry-sample-pass-review-only',
  reasons:[...new Set(reasons)],sampledFootwayOverlap:footwaySamples>0,minimumContiguousFreeM:footwaySamples?round(minimumNet):null,
  planningMinimumFreeM:minWidthM,sampleStepWorldUnits:1,walkingPaddingWorldUnits:padding,existingCollisionBoxes:collided.length,
  sourceWaterIntersection:waterIntersection,waterEvidenceScope:water?'source-tile-water-ellipse':'no-water-shape-on-source-tile',mappedDoorOrApproachHits:actualDoorHits,BKnownDoorPaths:known.length,BPathHits:pathHits,
  formalPlacementEligible:false,fullPlacementVerified:false,unresolved:['formal-land-rights','utility-survey','full-route-and-owner-review','formal-approval']};
}
export function buildOccupancyReview({a,b,aBoundary}={}){
 if(!a||!b||typeof aBoundary?.createCandidateBoundaryLocator!=='function')throw Error('explicit A/B/admin-boundary dependencies required');
 const plan=buildQinglanPlan(),pack=createVisualLayerPackage({a,b}),proof=composeQinglanRead({a,b});
 const manifest=a.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),
   spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:pack.aPin.sourceRevision});
 const locator=aBoundary.createCandidateBoundaryLocator(manifest);
 if(locator.revision!==pack.aPin.sourceRevision||locator.manifestDigest!==pack.aPin.manifestDigest)throw Error('A boundary pin mismatch');
 const world=expand(region(simulate(0)),0,()=>{});
 const rows=pack.layers.map(layer=>{
  const r=plan.rows.find(q=>q.districtId===layer.districtId),bp=proof.rows.find(q=>q.districtId===layer.districtId);
  const check=(object,rectangle,kind)=>{
   const {geometry:g,geometryDigest}=r.localNeighborhood.blocks.find(q=>q.geometry.key===object.blockKey);
   const t=world.at(g.x+420,g.y+220);
   if(geometryDigest!==object.geometryDigest||hash(g)!==geometryDigest||t?.key!==g.key||JSON.stringify(t.boxes)!==JSON.stringify(g.boxes))
    throw Error('changed source geometry');
   const eb=bp.blocks.find(q=>q.blockKey===g.key);
   return inspectOccupancy(world,t,g,rectangle,kind,eb?.doors,locator,layer.districtId);
  };
  const streetSegments=layer.segments.map(s=>({id:s.id,blockKey:s.blockKey,geometryDigest:s.geometryDigest,
   existingVisualProposalRemainsNonPhysical:true,
   hypotheticalSolid:check(s,envelope(s.candidatePolygon),'street-strip-hypothetical-solid')}));
  const treeSlots=layer.objects.filter(o=>o.kind==='tree-review-point-not-planted').map(o=>{
   const [x,y]=o.localPoint;
   // Alternative furnishing envelope at the same point, never both objects.
   const tree=check(o,[x-12,y-12,24,24],'tree-square');
   const bench=check(o,[x-24,y-7.2,48,14.4],'bench-alternative');
   return {id:o.id,blockKey:o.blockKey,geometryDigest:o.geometryDigest,alternativesMutuallyExclusive:true,
    candidateTree:tree,candidateBench:bench,formalPlacementEligible:false};
  });
  return {districtId:layer.districtId,shardDigest:layer.shardDigest,visualLayerDigest:layer.layerDigest,sourceDigest:layer.sourceDigest,
   streetSegments,treeSlots};
 });
 const street=rows.flatMap(r=>r.streetSegments).map(s=>s.hypotheticalSolid),
  trees=rows.flatMap(r=>r.treeSlots).map(s=>s.candidateTree),
  benches=rows.flatMap(r=>r.treeSlots).map(s=>s.candidateBench);
 const count=xs=>({total:xs.length,adminStrict:xs.filter(x=>x.administrativeRectangle?.strictContainmentVerified).length,
  samplePass:xs.filter(x=>x.geometryStatus==='geometry-sample-pass-review-only').length,
  rejectOrUnknown:xs.filter(x=>x.geometryStatus==='reject-or-unverified').length,formalEligible:0});
 return {schema:'xl-map-02-f-occupancy-review-v1',scope:'hypothetical-source-exclusion-review-only',aPin:pack.aPin,
  visualPackageDigest:pack.packageDigest,rows,coverage:{streetSolid:count(street),tree:count(trees),benchAlternative:count(benches)},
  minWidthM,formalPlacementEligible:false,activationEligible:false,geometryChanged:false};
}

const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const reasonLabels={
 'admin-rectangle-unverified':'行政矩形未证','block-edge-clearance':'街块边缘净距不足','existing-collision-box':'现有碰撞盒',
 'water-geometry-unknown':'源水域形状未知','source-water-intersection':'源水域相交','mapped-door-or-approach-proximity':'门点/接近点过近',
 'retained-tree-clearance':'原树位净距不足','sample-outside-block':'采样越街块','source-road-or-crossing-intersection':'源道路或斑马线相交',
 'sampled-pedestrian-collision':'步行碰撞采样','original-tree-placement-guard':'原树位保护规则','insufficient-contiguous-footway':'连续步行净宽不足',
 'existing-footway-encroachment':'现有步道占用','B-local-path-clearance-conflict':'B原局部路径净距冲突','B-door-evidence-incomplete':'B门点证据不全',
 'street-strip-footway-sample-unverified':'步道采样未证'
};
const reasonText=r=>r.reasons.map(x=>reasonLabels[x]??x).join('；')||'未见本范围几何排斥（仍需权利/管线/全路审核）';
export function renderOccupancyReviewHTML(review,plan=buildQinglanPlan()){
 if(review.activationEligible!==false||review.geometryChanged!==false)throw Error('not a candidate exclusion review');
 const districts=review.rows.map(row=>{
  const r=plan.rows.find(q=>q.districtId===row.districtId);
  const blocks=r.localNeighborhood.blocks.map(b=>b.geometry),minX=Math.min(...blocks.map(g=>g.x)),minY=Math.min(...blocks.map(g=>g.y));
  const x=v=>v-minX,y=v=>v-minY;
  const paths=a=>a.map(([u,v])=>x(u)+','+y(v)).join(' ');
  const base=blocks.map(g=>`<rect x="${x(g.x)}" y="${y(g.y)}" width="840" height="720" fill="#eee9db" stroke="#aaa" stroke-width="3"/>
  <polyline points="${paths(g.horizontal)}" fill="none" stroke="#a4aaa0" stroke-width="52"/><polyline points="${paths(g.centerline)}" fill="none" stroke="#a4aaa0" stroke-width="52"/>
  ${g.boxes.map(([u,v,w,h])=>`<rect x="${x(g.x+u)}" y="${y(g.y+v)}" width="${w}" height="${h}" stroke="#777" fill="#d4cbb5" stroke-width="3"/>`).join('')}`).join('');
  const rect=(o,id,kind)=>{
   const [u,v,w,h]=o.rectangleWorld,safe=o.geometryStatus==='geometry-sample-pass-review-only';
   return `<rect data-occupancy="${xml(id)}" x="${x(u)}" y="${y(v)}" width="${w}" height="${h}" fill="${safe?'#2a9d8f':'#b32124'}" fill-opacity=".45" stroke="${safe?'#17574f':'#8b1616'}" stroke-width="5" ${kind==='bench'?'stroke-dasharray="9 5"':''}><title>${xml(id)} / ${xml(kind)} / ${xml(reasonText(o))}</title></rect>`;
  };
  const doors=blocks.flatMap(g=>g.lots).map(q=>`<circle cx="${x(q.door[0])}" cy="${y(q.door[1])}" r="12" fill="#b07a1e" stroke="white" stroke-width="3"/>`).join('');
  const overlays=row.streetSegments.map(s=>rect(s.hypotheticalSolid,s.id,'street-solid')).join('')+
   row.treeSlots.map(s=>rect(s.candidateTree,s.id,'tree')).join('')+row.treeSlots.map(s=>rect(s.candidateBench,s.id,'bench')).join('');
  const cell=(o,id,kind)=>`<tr><td>${xml(id)}</td><td>${xml(kind)}</td><td>${o.rectangleAreaM2}㎡</td><td>${o.administrativeRectangle?.strictContainmentVerified?'单区严格包含':'未证'}</td><td>${o.minimumContiguousFreeM===null?'无足道交叠样本':o.minimumContiguousFreeM+'m'}</td><td>${o.BKnownDoorPaths} / ${o.BPathHits.length}</td><td class="${o.geometryStatus==='geometry-sample-pass-review-only'?'ok':'bad'}">${xml(reasonText(o))}</td><td>禁止正式安放</td></tr>`;
  const table=row.streetSegments.map(s=>cell(s.hypotheticalSolid,s.id,'街段假设实体')).join('')+row.treeSlots.flatMap(s=>[cell(s.candidateTree,s.id,'树方形'),cell(s.candidateBench,s.id,'同槽长凳替代')]).join('');
  return `<section><h2>${xml(r.name)} · ${xml(row.districtId)}</h2><p>原影子层摘要 ${xml(row.visualLayerDigest)}</p><svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 2560 2200" role="img" aria-label="原图与候选占位排斥">${base}${overlays}${doors}</svg><details><summary>逐候选检查（${row.streetSegments.length+row.treeSlots.length*2}项）</summary><div class="table"><table><thead><tr><th>候选ID</th><th>假设实体</th><th>矩形面积</th><th>A行政证据</th><th>连续净宽样本</th><th>B已知/冲突局部路径</th><th>结果/原因</th><th>正式资格</th></tr></thead><tbody>${table}</tbody></table></div></details></section>`;
 }).join('');
 const c=review.coverage;
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>青岚街景候选物理排斥</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:1100px;margin:auto;padding:16px;background:#f7f6ef;color:#24413a}svg{width:100%;height:auto;max-height:600px;background:#eee9db}section{border-top:1px solid #aaa;margin:20px 0;padding-top:12px}p{overflow-wrap:anywhere}th,td{padding:5px;border:1px solid #aaa;vertical-align:top}table{border-collapse:collapse;font-size:13px}.table{overflow:auto}.ok{color:#14674b}.bad{color:#a22124}summary{cursor:pointer}.notice{background:#f7dfb4;padding:12px}</style></head><body><h1>青岚物理排斥候选检查</h1><p class="notice">全部未正式批准。红=拒绝或证据不足；绿=本范围几何样本通过但仍不可安放；虚线=同槽长凳替代（不与树同时放置）。原18段仅纯视觉带保留，假设实体占位单独拒绝检验。未改地图、道路、门、碰撞或任何正式对象。</p><p>行政单区检查：街段 ${c.streetSolid.adminStrict}/${c.streetSolid.total}；树 ${c.tree.adminStrict}/${c.tree.total}；长凳 ${c.benchAlternative.adminStrict}/${c.benchAlternative.total}。局部样本通过：街段 ${c.streetSolid.samplePass}、树 ${c.tree.samplePass}、长凳 ${c.benchAlternative.samplePass}；正式安放 0。</p><p>原道路、碰撞、水椭圆、步道连续净宽及门/B静态路径排斥，1世界单位采样，1.2m 连续净宽为规划护栏而非法定标准。原权属、地下管线、完整路线均未核。A行政单区矩形不等于物理或产权批准。</p>${districts}</body></html>`;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.env.XL_MAP_A_MODULE||!process.env.XL_MAP_A_BOUNDARY_MODULE||!process.env.XL_MAP_B_MODULE)throw Error('explicit owner module URLs required');
 const a=await import(process.env.XL_MAP_A_MODULE),aBoundary=await import(process.env.XL_MAP_A_BOUNDARY_MODULE),b=await import(process.env.XL_MAP_B_MODULE);
 const result=buildOccupancyReview({a,aBoundary,b});console.log(process.argv.includes('--html')?renderOccupancyReviewHTML(result):JSON.stringify(result,null,2));
}
