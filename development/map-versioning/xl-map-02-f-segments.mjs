// Local streetscape layouts using existing physical footway and road geometry.
// No road geometry, building, ownership, or actual cultural heritage change.
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildQinglanOverview} from './xl-map-02-f-overview.mjs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {metre,pixelsPerKm} from '../../site/city2d-grid.js';
import {layout,roadCenter,localFootwaySpan,onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const round=n=>Math.round(n*1000)/1000;
const at=(axis,a,c)=>axis==='horizontal'?[a,c]:[c,a];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const minDist=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;const s=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;return distance(p,[a[0]+s*dx,a[1]+s*dy]);};
function samples(run,t,axis,side,world,doors){
 const out=[];
 for(let a=run[0];a<=run[1];a++){
  const span=localFootwaySpan(t,axis,a,side);
  if(!span||span[1]-span[0]<28)return null; // 1m inner strip + 2 units margin each side
  const mid=(span[0]+span[1])/2,left=mid-12,right=mid+12;
  for(let c=left;c<=right+1e-8;c++){
   const p=at(axis,a,c),x=t.x+p[0],y=t.y+p[1];
   if(world.at(x,y)?.key!==t.key||pedestrianRoadPlace(t,x,y)||blocker('street',x,y,world,true)||
     doors.some(q=>distance(q,p)<48))return null;
  }
  out.push({a,left,right,sourceSpan:span});
 }
 return out;
}
function corridor(t,world,geometry,axis,side){
 const doors=geometry.lots.flatMap(l=>[l.door,l.approach].filter(Boolean).map(([x,y])=>[x-t.x,y-t.y]));
 const end=axis==='horizontal'?840:layout(t).end;
 // Evaluate each metre-sized interval with all longitudinal units, and
 // merge only adjacent validated intervals. No interpolation through gaps.
 const runs=[];let current=null;
 for(let a=24;a+24<=end-24;a+=24){
  const s=samples([a,a+24],t,axis,side,world,doors);
  if(s){if(current){current.end=a+24;current.points.push(...s.slice(1));}else current={start:a,end:a+24,points:s};}
  else if(current){runs.push(current);current=null;}
 }
 if(current)runs.push(current);
 return runs.filter(r=>r.end-r.start>=72).map(r=>{
  // Retain exact sample coordinates; polygon not authority for unsampled
  // clearance. Sample road cross section on the same axis/locations.
  const low=r.points.map(s=>at(axis,s.a,s.left)),high=r.points.map(s=>at(axis,s.a,s.right));
  const widths=r.points.map(s=>s.sourceSpan[1]-s.sourceSpan[0]);
  const road=[];for(let a=r.start;a<=r.end;a+=24){
   const q=axis==='horizontal'?layout(t).cy:roadCenter(t,a),atRoad=c=>{const p=at(axis,a,c);return onRoad(t,t.x+p[0],t.y+p[1]);};
   let lo=q,hi=q;if(atRoad(q)){for(let k=1;k<=300&&atRoad(q-k);k++)lo=q-k;for(let k=1;k<=300&&atRoad(q+k);k++)hi=q+k;}
   const p=at(axis,a,q);
   road.push({along:a,center:p,sampledWidthM:atRoad(q)&&lo>q-300&&hi<q+300?round((hi-lo)/metre):null,
     collisionFreeCenter:atRoad(q)&&!blocker('street',t.x+p[0],t.y+p[1],world)});
  }
  return {axis,side,start:r.start,end:r.end,lengthM:round((r.end-r.start)/metre),
   sourceFootwayMinM:round(Math.min(...widths)/metre),sourceFootwayMaxM:round(Math.max(...widths)/metre),
   reservedVisualStripM:1,unpaintedFootwayMinM:round(Math.min(...widths)/metre-1),
   candidatePolygon:[...low,...high.reverse()],roadSections:road,sampleStepWorldUnits:1,
   doorExclusionM:2,geometryChanged:false,obstacleAdded:false};
 });
}
export {corridor as inspectOriginalVisualCorridor};
const roleDesign={
 'old-centre-mixed-use':{principle:'historical-commercial-scale-and-daily-life',feature:'retain-mixed-frontage-and-add-visual-pavement',palette:'#b48d68'},
 'modern-subcentre':{principle:'public-service-and-local-transport-node',feature:'visual-wayfinding-within-existing-footway',palette:'#8ba6a8'},
 'industry-and-logistics-town':{principle:'industry-life-circle-separation',feature:'pedestrian-edge-visual-differentiation',palette:'#a49685'},
 'wetland-service-town':{principle:'blue-green-ecology-and-service-town',feature:'water-sensitive-color-and-retained-clearance',palette:'#719982'},
 'rural-service-town':{principle:'urban-rural-life-circle',feature:'local-service-frontage-visual-only',palette:'#b9a585'}
};
export function buildStreetSegmentLayouts(plan=buildQinglanPlan()){
 const overview=buildQinglanOverview(plan),world=expand(region(simulate(0)),0,()=>{});
 const rows=plan.rows.map(row=>{
  const design=roleDesign[row.visualCandidate.role];if(!design)throw Error('unknown role');
  const candidates=[];
  for(const {geometry:g,geometryDigest} of row.localNeighborhood.blocks){
   const t=world.at(g.x+420,g.y+220);
   if(hash(g)!==geometryDigest||t?.key!==g.key||JSON.stringify(t.boxes)!==JSON.stringify(g.boxes))throw Error('geometry source mismatch');
   for(const axis of ['horizontal','vertical'])for(const side of [-1,1])for(const run of corridor(t,world,g,axis,side)){
    // Only select a real, unobstructed midpoint road stream with road
    // samples at all metre stations. This is not actual vehicle routing.
    if(!run.roadSections.every(r=>r.collisionFreeCenter))continue;
    candidates.push({...run,blockKey:g.key,geometryDigest,origin:[g.x,g.y],
      existingUses:[...new Set(g.lots.map(l=>l.use))],retainedDoorIds:g.lots.map(l=>l.id)});
   }
  }
  const rank=s=>s.lengthM+(s.existingUses.includes('retail')&&row.visualCandidate.role==='old-centre-mixed-use'?2:0);
  candidates.sort((a,b)=>rank(b)-rank(a)||a.blockKey-b.blockKey||a.axis.localeCompare(b.axis)||a.side-b.side||a.start-b.start);
  // Distinct verified street blocks: no single block used as a whole district.
  const selected=[];for(const s of candidates){if(!selected.some(q=>q.blockKey===s.blockKey)){selected.push(s);if(selected.length===3)break;}}
  for(const s of selected){
   const polygon=s.candidatePolygon,half=polygon.length/2;
   const middle=[0,1].map(k=>(polygon[Math.floor(half/2)][k]+polygon[polygon.length-1-Math.floor(half/2)][k])/2);
   const center=[(s.origin[0]+middle[0])/pixelsPerKm,(s.origin[1]+middle[1])/pixelsPerKm];
   const distances=overview.rivers.map(r=>({id:r.id,km:Math.min(...r.path.slice(1).map((p,i)=>minDist(center,r.path[i],p)))})).sort((a,b)=>a.km-b.km);
   s.nearestCatalogueRiver=distances.length?{id:distances[0].id,distanceKm:round(distances[0].km),scope:'design-catalogue-not-surveyed-bank'}:null;
   s.waterfrontConstructionEligible=false;
  }
  return {districtId:row.districtId,role:row.visualCandidate.role,...design,selected,
   examinedBlocks:row.localNeighborhood.blocks.length,unbuiltStatus:'visual-strip-compatible-with-existing-geometry-only',
   widening:{eligible:false,reason:'title-and-boundary-owner-review-required',extraAuthorizedLandM2:null},
   transportNodeClaim:false,heritageClaim:false};
 });
 return {schema:'xl-map-02-f-street-segments-v1',scope:'existing-geometry-visual-candidate',
  source:'https://app.www.gov.cn/govdata/gov/202409/18/519614/article.html',
  rows,coverage:{districts:rows.length,examinedBlocks:rows.reduce((n,r)=>n+r.examinedBlocks,0),
   selectedSegments:rows.flatMap(r=>r.selected).length,
   candidateLengthM:round(rows.flatMap(r=>r.selected).reduce((n,s)=>n+s.lengthM,0))},
  activationEligible:false,formalValidationComplete:false,geometryChanged:false};
}

const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
// One panel per selected real source block, retaining all doors, source road
// centerlines and collision boxes; strip is the proposed visual treatment only.
export function renderStreetSegmentSVG(layout,plan=buildQinglanPlan()){
 if(layout.activationEligible!==false||layout.geometryChanged!==false)throw Error('not a candidate layout');
 const panels=layout.rows.flatMap((row,ri)=>row.selected.map((s,si)=>{
  const g=plan.rows.find(r=>r.districtId===row.districtId).localNeighborhood.blocks.find(b=>b.geometry.key===s.blockKey);
  if(g.geometryDigest!==s.geometryDigest)throw Error('segment source mismatch');
  const geometry=g.geometry,scale=.4,px=25+si*380,py=20+ri*360;
  const local=ps=>ps.map(([x,y])=>x*scale+','+y*scale).join(' ');
  const world=ps=>local(ps.map(([x,y])=>[x-geometry.x,y-geometry.y]));
  return `<g transform="translate(${px} ${py})"><text x="0" y="16" font-size="14">${xml(plan.rows.find(r=>r.districtId===row.districtId).name)} · ${s.blockKey} · ${s.lengthM}m</text><g transform="translate(0 24)"><rect width="336" height="288" fill="#eee9db" stroke="#777"/><polyline points="${world(geometry.horizontal)}" fill="none" stroke="#9c9b92" stroke-width="22"/><polyline points="${world(geometry.centerline)}" fill="none" stroke="#9c9b92" stroke-width="22"/>${geometry.boxes.map(([u,v,w,h])=>`<rect x="${u*scale}" y="${v*scale}" width="${w*scale}" height="${h*scale}" fill="#d2c9ad" stroke="#555"/>`).join('')}<polygon points="${local(s.candidatePolygon)}" data-segment="${s.blockKey}" fill="${row.palette}" stroke="#184b42" stroke-width="1.2"/>${geometry.lots.map(q=>`<circle cx="${(q.door[0]-geometry.x)*scale}" cy="${(q.door[1]-geometry.y)*scale}" r="3" fill="#b32124"><title>${xml(q.id)}</title></circle>`).join('')}</g><text x="0" y="330" font-size="12">原步道 ${s.sourceFootwayMinM}–${s.sourceFootwayMaxM}m · 1m视觉带 · 不拓宽</text><text x="0" y="346" font-size="11">道路描边示意，门点、碰撞、车行流线保持</text></g>`;
 })).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1165" height="2200" viewBox="0 0 1165 2200"><rect width="1165" height="2200" fill="#faf7ef"/><title>青岚十八段原图空间兼容视觉提案</title>${panels}<text x="20" y="2180" font-size="13">源图几何比例；着色带不形成障碍、权属或施工批准；道路宽度详见原断面数据。</text></svg>`;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const plan=buildQinglanPlan(),layout=buildStreetSegmentLayouts(plan);
 console.log(process.argv.includes('--svg')?renderStreetSegmentSVG(layout,plan):JSON.stringify(layout,null,2));
}
