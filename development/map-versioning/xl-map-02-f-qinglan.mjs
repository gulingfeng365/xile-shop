// Qinglan independently reviewable visual-layer planning; never writes map or rights.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {pixelsPerKm,metre,streetRow,national,blockKey} from '../../site/city2d-grid.js';
import {layout,roadCenter,pedestrianRoadPlace,onRoad} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';

const cityId='YD-QL-01';
const sourceFiles=['regions','settlements','transport-network','hydrology'];
const source=(name)=>readFileSync(new URL('../../design/world/'+name+'.json',import.meta.url));
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const round=n=>Math.round(n*1000)/1000;
const sum=(rows,selector)=>rows.reduce((a,r)=>a+selector(r),0);
const references=[{url:'https://app.www.gov.cn/govdata/gov/202409/18/519614/article.html',
 date:'2024-09-18',principles:['preserve-historic-character','centre-and-subcentre','protect-water-and-ecological-corridors','industry-and-transit','urban-rural-life-circles']}];
function profile(d,h){
 if(h.kind==='main')return {role:'old-centre-mixed-use',facadePalette:['#9b7960','#e4dac7','#65706b'],surfacePalette:'#8e938c',signage:'short-block-local',canopy:'retain-existing'};
 if(h.kind==='satellite')return {role:'modern-subcentre',facadePalette:['#b4c2c5','#d4d7d0','#617986'],surfacePalette:'#a6aba8',signage:'modern-wayfinding',canopy:'retain-existing'};
 if(d.environment?.habitat==='湿地'||(d.landKm2?.waterWetland/d.areaKm2)>.1)
  return {role:'wetland-service-town',facadePalette:['#c0c5ad','#75958d','#877e69'],surfacePalette:'#939e96',signage:'water-sensitive',canopy:'retain-existing'};
 if(d.constructionKm2.industry>d.constructionKm2.settled)
  return {role:'industry-and-logistics-town',facadePalette:['#87949b','#bdaf9a','#985e49'],surfacePalette:'#979292',signage:'freight-and-community-wayfinding',canopy:'retain-existing'};
 return {role:'rural-service-town',facadePalette:['#cdbb9d','#939d7b','#766659'],surfacePalette:'#aca49a',signage:'local-service',canopy:'retain-existing'};
}
function inspection(w,i,j){
 const t=w.at(i*width+width/2,originY(j)+220);
 if(!t||t.key!==blockKey(i,j))throw Error('missing canonical block');
 const l=layout(t);
 const lots=t.lots.filter(q=>q.use&&q.plotId&&t.stops[q.plotId]).map(q=>{
  const stop=t.stops[q.plotId]; const door=stop.slice(0,2);
  const bounds=stop[4];const footprint=Array.isArray(bounds)&&bounds.length>=4&&bounds.slice(0,4).every(Number.isFinite)&&bounds[2]>0&&bounds[3]>0?
    [bounds[0]-t.x,bounds[1]-t.y,bounds[2],bounds[3]]:null;
  const boxBound=footprint!==null&&t.boxes.some(b=>b.slice(0,4).every((v,k)=>v===footprint[k]));
  const approach=q.verifiedApproach??null;
  return {id:q.plotId,use:q.use,name:q.name,widthM:round(q.w/metre),depthM:round(q.h/metre),
    facing:q.facing??null,levels:q.levels??null,door,
    collisionFootprint:boxBound?footprint:null,collisionAreaM2:boxBound?round(footprint[2]*footprint[3]/metre**2):null,
    doorCollision:blocker('street',...door,w,true)??null,
    approach,approachClear:approach?
     !blocker('street',...q.verifiedApproach,w,true):null};
 });
 const centerline=Array.from({length:9},(_,k)=>{
  const v=l.end*k/8;return [round(t.x+roadCenter(t,v)),round(t.y+v)];
 });
 const centerlineLengthM=round(sum(centerline.slice(1),(p)=>{const k=centerline.indexOf(p);return Math.hypot(p[0]-centerline[k-1][0],p[1]-centerline[k-1][1])/metre}));
 const horizontal=[0,210,420,630,839].map(u=>[t.x+u,t.y+l.cy]);
 const roadSamples=horizontal.map(([x,y])=>pedestrianRoadPlace(t,x,y));
 const geometry={key:t.key,i,j,x:t.x,y:t.y,area:t.area,lotIds:t.plotIds??t.lots.map(q=>q.plotId),
  lots,stops:t.stops,boxes:t.boxes,lake:!!t.lake,avenue:!!t.avenue,roadTier:t.roadTier??null,
  fourLane:!!t.fourLane,centerline,centerlineLengthM,horizontal,roadSamples};
 return {geometry,geometryDigest:hash(geometry),settlement:t.districtSettlement??null};
}
// Verify each shared edge in a 3×3 independent local window against the
// canonical road and collision queries. Geometry continuity is not service
// certification or travel; blocked/missing edges remain explicit.
function neighborhood(w,i,j){
 const tiles=new Map();
 for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
  const sample=inspection(w,i+di,j+dj);
  tiles.set(di+','+dj,sample);
 }
 const edges=[];
 for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)for(const [dx,dy] of [[1,0],[0,1]]){
   const a=tiles.get(di+','+dj)?.geometry,b=tiles.get((di+dx)+','+(dj+dy))?.geometry;
   if(!a||!b)continue;
   const ta=w.at(a.x+420,a.y+220),tb=w.at(b.x+420,b.y+220);
   // Sample one common edge band, using real world coordinates shared
   // between both blocks. 1 unit to either side avoids uncertain boundary ties.
   const lo=dx?Math.max(a.y,b.y):Math.max(a.x,b.x),hi=dx?Math.min(a.y+layout(ta).end,b.y+layout(tb).end):Math.min(a.x+width,b.x+width);
   const boundary=dx?b.x:b.y;
   const candidates=[];
   for(let n=lo+1;n<hi;n+=metre/2){
    const p=dx?[boundary-1,n]:[n,boundary-1],q=dx?[boundary+1,n]:[n,boundary+1];
    const pa=w.at(...p),pb=w.at(...q);
    if(pa?.key!==a.key||pb?.key!==b.key)continue;
    if(onRoad(pa,...p)&&onRoad(pb,...q)&&!blocker('street',...p,w)&&!blocker('street',...q,w)){
     candidates.push([p,q]);break;
    }
   }
   edges.push({blocks:[a.key,b.key],axis:dx?'east':'south',roadGeometryContinuous:!!candidates.length,witness:candidates[0]??null,
    serviceVerified:false});
 }
 const blocks=[...tiles.values()];
 return {blocks,edges,sourceOnly:true,allSeamsContinuous:edges.every(e=>e.roadGeometryContinuous),
    mappedDoorCount:sum(blocks,b=>b.geometry.lots.length),
    measuredCollisionFootprintCount:sum(blocks,b=>b.geometry.lots.filter(q=>q.collisionFootprint).length)};
}
export function buildQinglanPlan(){
 if(!national)throw Error('CITY_NATIONAL=1 is required');
 const data=Object.fromEntries(sourceFiles.map(n=>[n,source(n)]));
 const [regions,settlements,transport,hydrology]=sourceFiles.map(n=>JSON.parse(data[n]));
 const city=regions.find(r=>r.id===cityId);const districts=regions.filter(r=>r.parentId===cityId&&r.tier==='district');
 if(!city||districts.length!==6)throw Error('Qinglan district scope changed');
 const w=expand(region(simulate(0)),0,()=>{});
 const rows=districts.map(d=>{
  const hub=settlements.find(s=>s.id===d.serviceHub&&s.cityId===cityId&&s.districtId===d.id);
  if(!hub)throw Error('unverified service hub '+d.id);
  const [x,y]=hub.center.map(v=>v*pixelsPerKm),i=Math.floor(x/width),j=streetRow(y);
  const witness=inspection(w,i,j);
  if(hub.kind!=='main'&&witness.settlement?.id!==hub.id)throw Error('hub not mapped '+hub.id);
  if(!witness.geometry.lots.length)throw Error('no mapped door '+hub.id);
  const proposed=profile(d,hub);
  // Inspect all settlement centres, not just the six hub witnesses. An
  // unbound centre is not a registered address or inferred infrastructure.
  const settlementCoverage=settlements.filter(s=>s.districtId===d.id).map(s=>{
    const [sx,sy]=s.center.map(v=>v*pixelsPerKm);
    const si=Math.floor(sx/width),sj=streetRow(sy);
    const sample=inspection(w,si,sj);
    const identityBound=sample.settlement?.id===s.id&&sample.settlement?.district===d.id;
    return {settlementId:s.id,kind:s.kind,blockKey:sample.geometry.key,
      mapBinding:identityBound?'exact-settlement-binding':'centre-location-only',
      mappedDoors:sample.geometry.lots.map(q=>q.id),geometryDigest:sample.geometryDigest,
      requiresSurvey:!identityBound||!sample.geometry.lots.length};
  });
  return {districtId:d.id,name:d.name,hub:{id:hub.id,kind:hub.kind,centerKm:hub.center},
   planningPopulation:d.population,urbanRate:d.urbanRate,plannedSettlementIds:settlements.filter(s=>s.districtId===d.id).map(s=>s.id),
   plannedRivers:d.rivers.map(id=>{const r=hydrology.rivers.find(r=>r.id===id);if(!r)throw Error('missing river '+id);return {id,name:r.name};}),
   plannedRouteIds:d.routeIds.map(id=>{if(!transport.routes.some(r=>r.id===id))throw Error('missing route '+id);return id}),
   settlementCoverage,witness,localNeighborhood:neighborhood(w,i,j),visualCandidate:{...proposed,targetBlockKey:witness.geometry.key,
      expectedGeometryDigest:witness.geometryDigest,retainedDoorIds:witness.geometry.lots.map(q=>q.id),
      reviewRequired:true,geometryChanged:false,formalRightsChanged:false,capacityChanged:false},
   waterfrontConstruction:'not-authorized-or-surveyed'};
 });
 if(sum(rows,r=>r.planningPopulation)!==city.population)throw Error('population reconciliation failed');
 return {schema:'xl-map-02-f-visual-candidate-v1',status:'source-only-planning-candidate',cityId,
  references,units:{worldUnitsPerMetre:metre},sourceDigests:Object.fromEntries(sourceFiles.map(n=>[n,createHash('sha256').update(data[n]).digest('hex')])),
  planningPopulation:city.population,formalPopulation:null,formalOccupancy:null,formalCapacity:null,
  rows,scope:{districts:rows.length,streetWitnesses:rows.length,settlementCentres:sum(rows,r=>r.settlementCoverage.length),exactSettlementBindings:sum(rows,r=>r.settlementCoverage.filter(s=>s.mapBinding==='exact-settlement-binding').length),mappedDoorCount:sum(rows,r=>r.witness.geometry.lots.length)},
  limits:['not-activated','source-map-not-serving-artifact','river-and-route-design-catalogues-not-live-service','no-geometric-expansion-or-authoritative-ownership','main-centre-uses-hub-location-not-display-neighbourhood-name']};
}
export function validateVisualCandidate(row){
 const g=row.witness.geometry,c=row.visualCandidate;
 return c.expectedGeometryDigest===hash(g)&&c.targetBlockKey===g.key&&
  JSON.stringify(c.retainedDoorIds)===JSON.stringify(g.lots.map(q=>q.id))&&
  c.facadePalette?.length===3&&[...c.facadePalette,c.surfacePalette].every(x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))&&c.reviewRequired===true&&c.geometryChanged===false&&c.formalRightsChanged===false&&c.capacityChanged===false;
}
// Six local diagrams from the exact source block witnesses, not a second geometry engine.
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function renderQinglanPreview(plan){
 if(plan.rows.length!==6||!plan.rows.every(validateVisualCandidate))throw Error('invalid candidate');
 const panels=plan.rows.map((row,k)=>{
  const g=row.witness.geometry,c=row.visualCandidate,px=20+(k%3)*380,py=30+Math.floor(k/3)*350;
  const n=row.localNeighborhood, minX=Math.min(...n.blocks.map(b=>b.geometry.x)),minY=Math.min(...n.blocks.map(b=>b.geometry.y)),scale=.13;
  const x=v=>(v-minX)*scale,y=v=>(v-minY)*scale;
  const points=ps=>ps.map(([a,b])=>x(a)+','+y(b)).join(' ');
  const blocks=n.blocks.map(({geometry:b})=>`<g><rect x="${x(b.x)}" y="${y(b.y)}" width="${840*scale}" height="${720*scale}" fill="#eee9db" stroke="#b0aaa0"/><polyline points="${points(b.horizontal)}" stroke="${c.surfacePalette}" fill="none" stroke-width="8"/><polyline points="${points(b.centerline)}" stroke="${c.surfacePalette}" fill="none" stroke-width="8"/>${b.boxes.map(([u,v,w,h],j)=>`<rect x="${x(b.x+u)}" y="${y(b.y+v)}" width="${w*scale}" height="${h*scale}" fill="${c.facadePalette[j%3]}" stroke="#444"/>`).join('')}${b.lots.map(q=>`<circle cx="${x(q.door[0])}" cy="${y(q.door[1])}" r="2" fill="#b32124"><title>${xml(q.id)} ${xml(q.name)}</title></circle>`).join('')}</g>`).join('');
  const links=n.edges.filter(e=>e.witness).map(e=>`<path d="M${x(e.witness[0][0])} ${y(e.witness[0][1])} L${x(e.witness[1][0])} ${y(e.witness[1][1])}" stroke="#075b6d" stroke-width="4"/>`).join('');
  return `<g transform="translate(${px} ${py})"><text x="0" y="16" font-size="15">${xml(row.name)} · ${xml(c.role)}</text><g transform="translate(0 26)">${blocks}${links}</g><text x="0" y="333" font-size="12">block ${g.key} · ${n.mappedDoorCount} doors / ${n.edges.filter(e=>e.roadGeometryContinuous).length} seams · candidate</text></g>`;
 }).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="750" viewBox="0 0 1160 750"><rect width="1160" height="750" fill="#faf7ef"/><title>Qinglan six district candidate street illustrations</title>${panels}<text x="20" y="738" font-size="13">Source collision boxes and road centerlines; schematic stroke width; red = mapped doors; blue = geometric seam samples. Not built or activated.</text></svg>`;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const plan=buildQinglanPlan();if(!plan.rows.every(validateVisualCandidate))throw Error('invalid candidate');console.log(process.argv.includes('--svg')?renderQinglanPreview(plan):JSON.stringify(plan,null,2));
}
