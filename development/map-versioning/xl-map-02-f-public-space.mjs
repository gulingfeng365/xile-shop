// Existing mapped public/service scenes and source-static path review.
// A painted scenery label is not a parcel, title, or real operating park.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {inspectOriginalOpenGroundExclusions} from './xl-map-02-f-occupancy.mjs';
import {createScenePathCatalogue} from './xl-map-02-f-path-catalogue.mjs';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildStreetSegmentLayouts} from './xl-map-02-f-segments.mjs';
import {composeQinglanRead} from './xl-map-02-f-composition.mjs';
import {createVisualLayerPackage,readDistrictVisualLayer} from './xl-map-02-f-visual-layer.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {districtSites} from '../../site/city2d-development.js';
import {seats} from '../../site/city2d-nation-data.js';
import {metre} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad,pedestrianRoadPlace,localFootwaySpan,layout} from '../../site/city2d-streets.js';
import {longWalkingConnection} from '../../site/city2d-traffic-clock.js';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const round=n=>Math.round(n*1000)/1000;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const districtKinds=new Set(['retail','civic','education','healthcare']);
const sceneryKinds=new Set(['pocket-park','courtyard','plaza','civic-square','commercial-green','meadow']);
const touches=(a,b)=>a[0]<=b[0]+b[2]&&a[0]+a[2]>=b[0]&&a[1]<=b[1]+b[3]&&a[1]+a[3]>=b[1];
const toWorld=(b,t)=>[b[0]+t.x,b[1]+t.y,b[2],b[3]];
const center=rect=>[rect[0]+rect[2]/2,rect[1]+rect[3]/2];
const at=(p,t)=>[p[0]-t.x,p[1]-t.y];
function footway(t,u,v){
 return ['horizontal','vertical'].some(axis=>[-1,1].some(side=>{
  const a=axis==='horizontal'?u:v,c=axis==='horizontal'?v:u,s=localFootwaySpan(t,axis,a,side);
  return s&&c>=s[0]&&c<=s[1];
 }));
}
function isOpen(world,t,u,v){
 const x=t.x+u,y=t.y+v;
 return world.at(x,y)?.key===t.key&&!blocker('street',x,y,world,true)&&!onRoad(t,x,y)&&
   !pedestrianRoadPlace(t,x,y)&&!footway(t,u,v);
}
function openRectangles(world,t,g,door,sizes=[[96,96],[72,72],[48,48]]){
 const out=[];
 // Conservative collision-box margin, no use of display names/painted
 // polygon as ownership proof. Sample candidate ground densely only after
 // cheap source rectangle + coarse probes.
 for(const [width,height] of sizes)for(let u=24;u+width<=816;u+=24)for(let v=24;v+height<=layout(t).end-24;v+=24){
  const rectangle=[u,v,width,height];
  if(t.boxes.some(b=>touches([u-8,v-8,width+16,height+16],b)))continue;
  if(![ [u,v],[u+width,v],[u,v+height],[u+width,v+height],[u+width/2,v+height/2] ].every(([x,y])=>isOpen(world,t,x,y)))continue;
  const c=center(rectangle),target=at(door.door,t);
  // Bound each proof to this actual source block and a nearby original door.
  if(dist(c,target)>600)continue;
  out.push({rectangle,score:Math.sqrt(width*height)*3-dist(c,target)});
 }
 out.sort((a,b)=>b.score-a.score||a.rectangle[0]-b.rectangle[0]||a.rectangle[1]-b.rectangle[1]);
 return out;
}
function denseOpen(world,t,box){
 const [u,v,w,h]=box;
 for(let x=u;x<=u+w;x++)for(let y=v;y<=v+h;y++)if(!isOpen(world,t,x,y))return false;
 return true;
}
function provePath(world,from,to,keys,{excluded=[]}={}){
 const walkable=(x,y)=>{
  if(excluded.some(c=>dist([x,y],c.point)<=c.radiusWorld))return false;
  const tile=world.at(x,y);if(!tile||!keys.has(tile.key)||blocker('street',x,y,world,true))return false;
  const kind=pedestrianRoadPlace(tile,x,y);
  return kind==='zebra'||kind!=='road'&&!onRoad(tile,x,y);
 };
 if(!walkable(...from)||!walkable(...to))return {status:'endpoint-unverified',path:null,distanceM:null};
 let budget=12000;
 const path=longWalkingConnection({x:from[0],y:from[1]},{x:to[0],y:to[1]},{width:world.w,walkable,spend:()=>budget-->0});
 if(!path?.points?.length||!eq(path.points.at(-1),to))return {status:'source-static-path-unverified',path:null,distanceM:null};
 let crossings=0,distance=0,previous=from;
 for(const p of path.points){
  const n=Math.max(1,Math.ceil(dist(previous,p)));
  for(let i=0;i<=n;i++){
   const x=previous[0]+(p[0]-previous[0])*i/n,y=previous[1]+(p[1]-previous[1])*i/n;
   if(!walkable(x,y))return {status:'fine-sweep-unverified',path:null,distanceM:null};
   if(pedestrianRoadPlace(world.at(x,y),x,y)==='zebra')crossings++;
  }
  distance+=dist(previous,p);previous=p;
 }
 return {status:'original-static-pedestrian-sample',path:[from,...path.points],distanceM:round(distance/metre),
  zebraSamples:crossings,sampleStepWorldUnits:1,formalArrivalVerified:false,publicAccessVerified:false};
}
// Additional original 10–15m² rectangles, with existing original static path
// and A boundary tests. Default original eleven samples remain unchanged.
export function inspectOriginalMicrospaceAlternatives({world,tile,geometry,door,doorProofs,boundary,districtId,windowKeys}={}){
 if(!door||!doorProofs.some(p=>p.id===door.id&&p.status==='local-road-edge'))return {status:'no-verified-B-service-door',coarseCandidates:0,checked:0,rejected:{},sample:null};
 const sizes=[[72,96],[96,72],[60,96],[96,60],[84,96],[96,84],[72,120],[120,72]],options=openRectangles(world,tile,geometry,door,sizes),rejected={};let checked=0;
 const deny=reasons=>{for(const reason of reasons)rejected[reason]=(rejected[reason]??0)+1;};
 for(const option of options.slice(0,20)){
  checked++;const r=option.rectangle;
  if(!denseOpen(world,tile,r)){deny(['original-dense-ground-clearance-unverified']);continue;}
  const exclusions=inspectOriginalOpenGroundExclusions(tile,geometry,r,doorProofs);
  if(exclusions.length){deny(exclusions);continue;}
  const rect=toWorld(r,tile),admin=boundary.checkRectangle({rectangle:rect,declaredDistricts:[districtId]});
  if(admin.strictContainmentVerified!==true){deny(['source-A-strict-boundary-unknown']);continue;}
  const path=provePath(world,center(rect),door.door,windowKeys);
  if(path.status!=='original-static-pedestrian-sample'){deny([path.status]);continue;}
  return {status:'verified-source-rectangle-and-static-door-path-review-only',coarseCandidates:options.length,checked,rejected,sample:{
   id:'xl-map-f/'+districtId+'/'+geometry.key+'/microspace-review/'+r.join('-'),blockKey:geometry.key,sourceGeometryDigest:sha(geometry),
   originalRectangleWorld:rect,sourceAreaM2:round(rect[2]*rect[3]/metre**2),sourceServiceDoorId:door.id,sourceDoorPath:path,
   strictAdministrativeRectangle:true,formalOwnership:null,formalPublicAccess:null,formalPlacementEligible:false,activationEligible:false}};
 }
 return {status:options.length>checked?'bounded-source-search-unverified':'no-verified-source-microspace-in-sampled-grid',coarseCandidates:options.length,checked,rejected,sample:null};
}
export function buildPublicSpaceReview({a,b,aBoundary,aObjects}={}){
 if(!a||!b||!aBoundary||!aObjects)throw Error('explicit A/B source owners required');
 const p=buildQinglanPlan(),street=buildStreetSegmentLayouts(p),proof=composeQinglanRead({a,b}),pack=createVisualLayerPackage({a,b});
 const manifest=a.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),
  spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:pack.aPin.sourceRevision});
 const boundary=aBoundary.createCandidateBoundaryLocator(manifest);
 if(boundary.manifestDigest!==pack.aPin.manifestDigest||boundary.revision!==pack.aPin.sourceRevision)throw Error('A scene boundary pin mismatch');
 const world=expand(region(simulate(0)),0,()=>{});
 const registry=aObjects.createDevelopmentMapObjectResolver({manifest,map:world,ownerPin:{sourceRevision:manifest.sourceRevision,
  sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const q={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
 const cityNumber=seats.findIndex(s=>s.id===p.cityId);
 const registeredDevelopmentSites=districtSites.filter(s=>s.city===cityNumber).map(s=>{
  const result=registry.resolveMapObject({...q,id:s.id});
  if(!result)throw Error('source development registry missing '+s.id);
  return {id:result.id,districtId:result.districtId,sourceMapSite:result.sourceMapSite,sourceMapUse:result.sourceMapUse,
   geometry:result.geometry,geometryDigest:result.geometryDigest,shardDigest:result.shardDigest,
   scope:'source-development-site-registry-only',registeredAddress:null,publicAccess:null,capacity:null,operatingStatus:null};
 });
 const rows=p.rows.map(row=>{
  const fLayer=pack.layers.find(l=>l.districtId===row.districtId),bp=proof.rows.find(r=>r.districtId===row.districtId);
  const keys=new Set(row.localNeighborhood.blocks.map(b=>b.geometry.key));
  const blocks=row.localNeighborhood.blocks.map(({geometry:g,geometryDigest})=>{
   const tile=world.at(g.x+420,g.y+220);if(tile?.key!==g.key||sha(g)!==geometryDigest)throw Error('scene block source mismatch');
   const doorProof=bp.blocks.find(x=>x.blockKey===g.key)?.doors??[];
   const services=g.lots.filter(l=>districtKinds.has(l.use)).map(l=>({id:l.id,name:l.name,use:l.use,door:l.door,
    staticRoadEdgeStatus:doorProof.find(d=>d.id===l.id)?.status??'unknown',registry:registeredDevelopmentSites.find(o=>o.id===l.id)??null,
    formalCapacity:null,operatingStatus:null,publicAccess:null}));
   return {blockKey:g.key,geometryDigest,sourceDoorStatus:doorProof.map(d=>({id:d.id,status:d.status})),scenery:tile.scenery??null,sceneryScope:sceneryKinds.has(tile.scenery)?'existing-source-scenery-tag':'no-public-scenery-tag',
    services};
  });
  // Inspect real tagged scenery first, then actual civic and retail nodes.
  const ranked=blocks.filter(b=>b.services.some(s=>s.staticRoadEdgeStatus==='local-road-edge')).sort((a,b)=>
   Number(b.sceneryScope==='existing-source-scenery-tag')-Number(a.sceneryScope==='existing-source-scenery-tag')||
   Number(b.services.some(s=>s.use==='civic'))-Number(a.services.some(s=>s.use==='civic'))||a.blockKey-b.blockKey);
  const candidates=[],checks=blocks.map(scene=>({blockKey:scene.blockKey,status:scene.services.some(s=>s.staticRoadEdgeStatus==='local-road-edge')?'pending-source-survey':'no-verified-B-service-door',candidateCount:0,openDenseCount:0,doorPathCount:0}));
  for(const scene of ranked){
   if(candidates.length===2)break;
   const check=checks.find(q=>q.blockKey===scene.blockKey);check.status='reviewed-no-proven-open-node';
   const g=row.localNeighborhood.blocks.find(b=>b.geometry.key===scene.blockKey).geometry,t=world.at(g.x+420,g.y+220);
   const service=scene.services.filter(s=>s.staticRoadEdgeStatus==='local-road-edge').sort((a,b)=>Number(b.use==='civic')-Number(a.use==='civic')||a.id.localeCompare(b.id))[0];
   const possible=openRectangles(world,t,g,service);check.candidateCount=possible.length;
   for(const option of possible.slice(0,12)){
    if(!denseOpen(world,t,option.rectangle))continue;
    check.openDenseCount++;
    const rect=toWorld(option.rectangle,t),admin=boundary.checkRectangle({rectangle:rect,declaredDistricts:[row.districtId]});
    if(!admin.strictContainmentVerified)continue;
    const start=center(rect),doorPath=provePath(world,start,service.door,keys);
    if(doorPath.status!=='original-static-pedestrian-sample')continue;
    check.doorPathCount++;check.status='open-node-sample-and-door-link';
    const nearby=street.rows.find(r=>r.districtId===row.districtId).selected.map(s=>{
     const h=s.candidatePolygon.length/2,m=Math.floor(h/2),pt=[0,1].map(i=>(s.candidatePolygon[m][i]+s.candidatePolygon.at(-1-m)[i])/2+s.origin[i]);
     return {segment:s,target:pt,distance:dist(start,pt)};
    }).sort((a,b)=>a.distance-b.distance);
    let streetPath={status:'no-verified-street-segment-link',path:null,distanceM:null},targetSegment=null;
    for(const q of nearby){
     if(q.distance>2160)continue;
     const path=provePath(world,start,q.target,keys);
     if(path.status==='original-static-pedestrian-sample'){streetPath=path;targetSegment={blockKey:q.segment.blockKey,axis:q.segment.axis,side:q.segment.side,start:q.segment.start};break;}
    }
    candidates.push({id:'xl-map-f/'+row.districtId+'/'+scene.blockKey+'/open-review/'+option.rectangle.slice(0,2).join('-'),
     blockKey:scene.blockKey,geometryDigest:scene.geometryDigest,scenery:scene.scenery,
     groundRectangle:rect,groundAreaM2:round(rect[2]*rect[3]/metre**2),adminRectangle:admin,
     localOpenGroundSample:true,sourceSceneryTagOnly:scene.sceneryScope==='existing-source-scenery-tag',
     serviceDoor:service,doorPath,streetPath,targetSegment,
     lawfulPublicParcel:null,formalWaterfront:null,formalCapacity:null,formalConstructionEligible:false});
    break;
   }
  }
  // Review a hypothetical primary door closure without changing the world.
  // Only exact mapped B-local-road-edge service doors in this 3x3 zone can
  // be tested. Every failed/untested route stays explicit, never substituted.
  for(const c of candidates){
   const start=center(c.groundRectangle),excluded=[{point:c.serviceDoor.door,radiusWorld:metre}];
   const alt=blocks.flatMap(b=>b.services.map(s=>({...s,blockKey:b.blockKey}))).filter(s=>s.id!==c.serviceDoor.id)
    .sort((x,y)=>dist(start,x.door)-dist(start,y.door)||x.id.localeCompare(y.id));
   let attempted=0;
   const alternatives=alt.map(s=>{
    const base={serviceDoor:s,distanceDirectM:round(dist(start,s.door)/metre)};
    if(s.staticRoadEdgeStatus!=='local-road-edge')return {...base,status:'source-door-road-edge-unverified',route:null};
    if(dist(start,s.door)>2160||attempted>=4)return {...base,status:'outside-bounded-local-survey',route:null};
    attempted++;const route=provePath(world,start,s.door,keys,{excluded});
    return {...base,status:route.status,route};
   });
   c.primaryClosure={scenario:'hypothetical-primary-door-clearance-only',excluded,
    primaryRoute:provePath(world,start,c.serviceDoor.door,keys,{excluded}),alternatives,
    actualClosure:null,actualOperatingStatus:null,formalArrivalVerified:false};
   c.continuity=candidates.filter(other=>other.id!==c.id).map(other=>{
    const target=center(other.groundRectangle),closed=[...excluded,{point:other.serviceDoor.door,radiusWorld:metre}];
    return {targetCandidateId:other.id,baseRoute:provePath(world,start,target,keys),
     bothPrimaryDoorsClosedRoute:provePath(world,start,target,keys,{excluded:closed}),
     excluded:closed,formalArrivalVerified:false};
   });
  }
  // Fixed counterfactual comparison plans: only original doors and already
  // reviewed candidates. No arbitrary closure request or new destination.
  const originals=[...new Map(candidates.map(c=>[c.serviceDoor.id,c.serviceDoor])).values()];
  const nearestBackups=[...new Map(candidates.flatMap(c=>c.primaryClosure.alternatives.filter(a=>a.status==='original-static-pedestrian-sample').slice(0,1).map(a=>[a.serviceDoor.id,a.serviceDoor]))).values()];
  const allVerifiedDoors=[...new Map([...originals,...candidates.flatMap(c=>c.primaryClosure.alternatives.filter(a=>a.status==='original-static-pedestrian-sample').map(a=>a.serviceDoor))].map(d=>[d.id,d])).values()];
  const plans=[
   {id:'source-baseline',name:'原图/纯视觉层（不封闭）',doors:[]},
   {id:'all-primary-hypothetical',name:'全部所选原服务门假设封闭',doors:originals},
   {id:'primary-plus-backup-hypothetical',name:'原门及首选替代门假设封闭',doors:[...new Map([...originals,...nearestBackups].map(d=>[d.id,d])).values()]},
   {id:'all-verified-doors-stress',name:'全部已核门假设封闭（压力预案）',doors:allVerifiedDoors}
  ].map(plan=>{
   const excluded=plan.doors.map(d=>({doorId:d.id,point:d.door,radiusWorld:metre}));
   const nodes=candidates.map(c=>{
    const oldAlt=c.primaryClosure.alternatives,eligible=[c.serviceDoor,...oldAlt.filter(a=>a.status==='original-static-pedestrian-sample').map(a=>a.serviceDoor)];
    const paths=eligible.map((door,i)=>{
     const route=plan.id==='source-baseline'&&i===0?c.doorPath:provePath(world,center(c.groundRectangle),door.door,keys,{excluded});
     return {doorId:door.id,route};
    });
    const verified=paths.filter(x=>x.route.status==='original-static-pedestrian-sample');
    const best=plan.id==='source-baseline'&&verified.some(x=>x.doorId===c.serviceDoor.id)?verified.find(x=>x.doorId===c.serviceDoor.id):
      verified.sort((a,b)=>a.route.distanceM-b.route.distanceM||a.doorId.localeCompare(b.doorId))[0]??null;
    return {candidateId:c.id,paths,best,earlierUnverifiedDoors:oldAlt.filter(a=>a.status!=='original-static-pedestrian-sample').map(a=>({doorId:a.serviceDoor.id,status:a.status})),
     actualAccess:null};
   });
   const best=nodes.flatMap(n=>n.best?[n.best.route.distanceM]:[]);
   const core={id:plan.id,name:plan.name,districtId:row.districtId,sourceDigest:fLayer.sourceDigest,excluded,nodes,
    metrics:{reachableNodeSamples:best.length,totalNodes:nodes.length,knownDistanceSumM:best.length?round(best.reduce((a,b)=>a+b,0)):null,
     longestVerifiedDistanceM:best.length?Math.max(...best):null,unknownNodeSamples:nodes.length-best.length,
     verifiedPaths:nodes.flatMap(n=>n.paths).filter(x=>x.route.status==='original-static-pedestrian-sample').length,
     closedDoorPathSamples:nodes.flatMap(n=>n.paths).filter(x=>excluded.some(z=>z.doorId===x.doorId)).length,
     earlierUnverifiedPaths:nodes.flatMap(n=>n.earlierUnverifiedDoors).length,
     unverifiedPaths:nodes.flatMap(n=>n.paths).filter(x=>x.route.status!=='original-static-pedestrian-sample').length+nodes.flatMap(n=>n.earlierUnverifiedDoors).length},
    actualClosure:null,formalServiceImpact:null,activationEligible:false};
   return {...core,planDigest:sha(core)};
  });
  return {districtId:row.districtId,role:row.visualCandidate.role,shardDigest:fLayer.shardDigest,sourceDigest:fLayer.sourceDigest,
   geometryBlocks:row.localNeighborhood.blocks.map(b=>b.geometry),blocks,
   sourceDevelopmentSites:registeredDevelopmentSites.filter(s=>s.districtId===row.districtId),
   candidates,checks,scenarioPlans:plans,openGroundUnverified:candidates.length===0,formalPublicSpaceCount:null,
   geometryChanged:false,formalActivationEligible:false};
 });
 const candidates=rows.flatMap(r=>r.candidates);
 const body={schema:'xl-map-02-f-public-space-review-v1',scope:'actual-source-static-candidate-only',aPin:pack.aPin,
  rows,coverage:{districts:rows.length,blocks:rows.flatMap(r=>r.blocks).length,
   sourceSceneryTagged:rows.flatMap(r=>r.blocks).filter(s=>s.sceneryScope==='existing-source-scenery-tag').length,
   mappedServiceDoors:rows.flatMap(r=>r.blocks).flatMap(b=>b.services).length,sourceDevelopmentSites:registeredDevelopmentSites.length,
   openGroundCandidates:candidates.length,doorLinks:candidates.filter(c=>c.doorPath.status==='original-static-pedestrian-sample').length,
   streetLinks:candidates.filter(c=>c.streetPath.status==='original-static-pedestrian-sample').length},
   continuityCoverage:{hypotheticalClosures:candidates.length,alternativeSamples:candidates.flatMap(c=>c.primaryClosure.alternatives).filter(a=>a.status==='original-static-pedestrian-sample').length,
    alternativeUnverified:candidates.flatMap(c=>c.primaryClosure.alternatives).filter(a=>a.status!=='original-static-pedestrian-sample').length,
    linkedNodes:candidates.flatMap(c=>c.continuity).filter(x=>x.baseRoute.status==='original-static-pedestrian-sample').length,linkedWithClosures:candidates.flatMap(c=>c.continuity).filter(x=>x.bothPrimaryDoorsClosedRoute.status==='original-static-pedestrian-sample').length},
   formalPublicSpaceCount:null,formalCapacity:null,activationEligible:false};
 return {...body,reviewDigest:sha(body)};
}

const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function renderPublicSpaceReviewHTML(review,{sceneRegistry=null}={}){
 const districts=review.rows.map(r=>{
  const evidence=sceneRegistry?.read(r.districtId)??null;
  const registryNote=evidence?`A公开源目录 ${xml(evidence.pin.registryDigest)}；本区公开记录 ${evidence.records.filter(x=>x.status==='source-record').length} 条，未核 ${evidence.records.filter(x=>x.status!=='source-record').length} 条。依赖摘要 ${xml(evidence.dependency?.dependencyDigest??'未核')}。`:'A的C/D/B公共源目录未接入；不可推断正式对象身份。';
  const minX=Math.min(...r.geometryBlocks.map(g=>g.x)),minY=Math.min(...r.geometryBlocks.map(g=>g.y));
  const x=v=>v-minX,y=v=>v-minY,points=ps=>ps.map(([u,v])=>x(u)+','+y(v)).join(' ');
  const base=r.geometryBlocks.map(g=>`<rect x="${x(g.x)}" y="${y(g.y)}" width="840" height="720" fill="#eee9db" stroke="#aaa" stroke-width="3"/><polyline points="${points(g.horizontal)}" fill="none" stroke="#a6aaa1" stroke-width="52"/><polyline points="${points(g.centerline)}" fill="none" stroke="#a6aaa1" stroke-width="52"/>${g.boxes.map(([u,v,w,h])=>`<rect x="${x(g.x+u)}" y="${y(g.y+v)}" width="${w}" height="${h}" fill="#d4cbb6" stroke="#777" stroke-width="3"/>`).join('')}`).join('');
  const paths=r.candidates.map(c=>`<rect x="${x(c.groundRectangle[0])}" y="${y(c.groundRectangle[1])}" width="${c.groundRectangle[2]}" height="${c.groundRectangle[3]}" fill="#6eab81" fill-opacity=".6" stroke="#1d654a" stroke-width="5" data-open-node="${xml(c.id)}"/><polyline fill="none" stroke="#2759a0" stroke-width="8" points="${points(c.doorPath.path)}"/>${c.streetPath.path?`<polyline fill="none" stroke="#ba7140" stroke-width="8" stroke-dasharray="14 8" points="${points(c.streetPath.path)}"/>`:''}`).join('');
  const nodes=r.blocks.flatMap(b=>b.services).map(s=>`<circle cx="${x(s.door[0])}" cy="${y(s.door[1])}" r="13" fill="${s.staticRoadEdgeStatus==='local-road-edge'?'#2759a0':'#a73335'}" stroke="white" stroke-width="3"><title>${xml(s.id)} ${xml(s.use)} ${xml(s.staticRoadEdgeStatus)}</title></circle>`).join('');
  const links=r.candidates.map(c=>`<li>${xml(c.id)}：原地开放地面 ${c.groundAreaM2}㎡（样本） · 源景观 ${xml(c.scenery??'无标签')} · 服务门 ${xml(c.serviceDoor.id)}（${xml(c.serviceDoor.use)}，运营未知） · 到门 ${c.doorPath.distanceM}m · 到现有街段 ${c.streetPath.distanceM??'未证'}m。假设原门1米范围封闭：${c.primaryClosure.alternatives.filter(a=>a.status==='original-static-pedestrian-sample').length}条原替代门静态样本，${c.primaryClosure.alternatives.filter(a=>a.status!=='original-static-pedestrian-sample').length}门未证；节点连通（同区）${c.continuity.filter(a=>a.bothPrimaryDoorsClosedRoute.status==='original-static-pedestrian-sample').length}条方向样本。真实运行及封闭未知。公共用地、滨水、容量、维护者与权利均未知。<a href="/?district=${encodeURIComponent(r.districtId)}&amp;scene=${encodeURIComponent(c.id)}">同一候选本地服务内选中</a>。</li>`).join('');
  return `<section><h2>${xml(r.districtId)}</h2><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2520 2160" role="img" aria-label="原地公共空间候选">${base}${paths}${nodes}</svg><ul>${links}</ul><p>${registryNote}</p><h3>静态区级预案对照</h3><ul>${r.scenarioPlans.map(p=>`<li>${xml(p.name)}：已核节点 ${p.metrics.reachableNodeSamples}/${p.metrics.totalNodes}，已核距离和 ${p.metrics.knownDistanceSumM??'未知'}m，未核路径 ${p.metrics.unverifiedPaths}，假设封闭原门 ${p.excluded.length}。未证明实际不可达。</li>`).join('')}</ul><details><summary>原图场景标签与未验分组</summary><ul>${r.blocks.map(b=>`<li>${b.blockKey} · ${xml(b.scenery??'无标签')} · ${b.services.length}映射服务门 · ${xml(r.checks.find(q=>q.blockKey===b.blockKey).status)}</li>`).join('')}</ul></details><details><summary>A原开发目录（与现服务/公园分列）</summary><ul>${r.sourceDevelopmentSites.map(s=>`<li>${xml(s.id)} · ${xml(s.sourceMapSite)} · 非正式服务或公共空间证明</li>`).join('')||'<li>本区原开发目录无对应条目</li>'}</ul></details></section>`;
 }).join('');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>青岚公共空间原图候选</title><style>body{background:#f6f5ed;max-width:1000px;margin:auto;padding:18px;font:15px/1.5 system-ui;color:#263e37}svg{width:100%;max-height:650px;background:#eee9db}section{border-top:1px solid #aaa;padding:12px}li{overflow-wrap:anywhere}summary{cursor:pointer}.notice{background:#f2e1bc;padding:10px}@media print{body{background:white;padding:0;font-size:12px}section{break-inside:avoid;break-before:page}svg{max-height:160mm}a{color:inherit;text-decoration:none}}</style></head><body><h1>青岚公共空间与日常服务节点</h1><p class="notice">原图街块与候选视觉布局，绿＝开放地面采样矩形，蓝线＝源静态到门，棕虚线＝源静态到街段。不是正式公园/合法公共用地，服务容量、营业、滨水、权利或动态交通未知。不新增建筑、道路、安放对象或正式写。</p><p>6区54街块、9源景观标签、55映射服务门、4原开发目录。源静态开放节点 ${review.coverage.openGroundCandidates}；到门 ${review.coverage.doorLinks}，街段 ${review.coverage.streetLinks}。仅原地图碰撞与路面采样，非正式到场。节点链接仅在同一回环候选管理服务可用，独立文件不自动连接服务。</p><p>原地图版本 ${xml(review.aPin.sourceRevision)}；原分片清单 ${xml(review.aPin.manifestDigest)}；审查摘要 ${xml(review.reviewDigest)}。可使用浏览器打印为PDF（每区一页）。</p>${districts}</body></html>`;
}
// Metadata only; the per-plan endpoint carries the exact original full paths.
export function summarizePublicSpacePlan(p){
 return {id:p.id,name:p.name,districtId:p.districtId,sourceDigest:p.sourceDigest,planDigest:p.planDigest,
  metrics:structuredClone(p.metrics),closedDoorCount:p.excluded.length,nodes:p.nodes.map(n=>({candidateId:n.candidateId,best:n.best?{doorId:n.best.doorId,distanceM:n.best.route.distanceM}:null})),
  actualClosure:null,formalServiceImpact:null,activationEligible:false};
}
// Scoped read reuses F versioned layer and A HTTP exact pin, never stages.
export async function readPublicSpaceDistrict(review,pack,{districtId,expectedReviewDigest,expectedPackageDigest,expectedLayerDigest,readA,visible=true,planId=null,planDigest=null,pathDigests=null}={}){
 const {reviewDigest,...body}=review??{};
 if(expectedReviewDigest!==reviewDigest||sha(body)!==reviewDigest||review.activationEligible!==false||!eq(review.aPin,pack.aPin))throw Error('stale public-space review pin');
 const row=review.rows.find(r=>r.districtId===districtId),l=pack.layers.find(l=>l.districtId===districtId);
 if(!row||!l||row.shardDigest!==l.shardDigest||row.sourceDigest!==l.sourceDigest||row.geometryBlocks.length!==9||
  !row.geometryBlocks.every(g=>l.sourceBlocks.some(b=>b.blockKey===g.key&&sha(g)===b.geometryDigest)))throw Error('public-space source mismatch');
 const visual=await readDistrictVisualLayer(pack,{expectedPackageDigest,districtId,expectedLayerDigest,readA,visible});
 const catalogue=createScenePathCatalogue(row);
 if(pathDigests){
  if(!visible)throw Error('hidden public scene path');
  return {schema:'xl-map-02-f-public-space-path-read-v1',districtId,reviewDigest,layerDigest:visual.visualLayerDigest,aSourcePin:visual.aSourcePin,
   planId,planDigest,paths:catalogue.readPaths({planId,planDigest,digests:pathDigests.split(',')}),formalPublicAccess:null,activationEligible:false};
 }
 if(planId||planDigest){
  const selected=row.scenarioPlans.find(p=>p.id===planId&&p.planDigest===planDigest);
  if(!visible||!selected)throw Error('stale public plan pin');
  return {schema:'xl-map-02-f-public-space-plan-read-v1',districtId,reviewDigest,layerDigest:visual.visualLayerDigest,aSourcePin:visual.aSourcePin,
   planEncoding:'path-ref-v1',planTransportDigest:catalogue.planTransportDigest(selected.id,selected.planDigest),plan:catalogue.projectPlan(selected.id,selected.planDigest),formalPublicAccess:null,activationEligible:false};
 }
 return {schema:'xl-map-02-f-public-space-district-read-v1',districtId,reviewDigest,layerDigest:visual.visualLayerDigest,aSourcePin:visual.aSourcePin,
  originalGeometry:structuredClone(row.geometryBlocks),observedBlocks:structuredClone(row.blocks),sourceDevelopmentSites:structuredClone(row.sourceDevelopmentSites),
  candidateLayout:visible?catalogue.projectSource(row.candidates):null,basePaths:visible?catalogue.basePaths():null,scenarioPlans:visible?row.scenarioPlans.map(p=>({...summarizePublicSpacePlan(p),transportDigest:catalogue.planTransportDigest(p.id,p.planDigest)})):null,formalPublicAccess:null,activationEligible:false};
}
export function createPublicSpaceReader({review,pack,authorize,readA}={}){
 if(typeof authorize!=='function'||typeof readA!=='function')throw Error('scoped source read required');
 const json=(status,x,headers={})=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','vary':'Authorization',...headers}});
 return async request=>{
  const url=new URL(request.url);if(!['/f-public-space/district','/f-public-space/plan','/f-public-space/paths'].includes(url.pathname)||request.method!=='GET')return json(404,{error:'not-found'});
  const keys=['districtId','reviewDigest','packageDigest','layerDigest','visible',...(url.pathname==='/f-public-space/plan'?['planId','planDigest']:[]),...(url.pathname==='/f-public-space/paths'?['pathDigests',...(url.searchParams.has('planId')||url.searchParams.has('planDigest')?['planId','planDigest']:[])]:[])];
  if([...url.searchParams.keys()].some(k=>!keys.includes(k)||url.searchParams.getAll(k).length!==1)||keys.some(k=>!url.searchParams.get(k)))return json(400,{error:'invalid-query'});
  const q=Object.fromEntries(url.searchParams),authority=async()=>{try{return await authorize(request,q.districtId)===true}catch{return false;}};
  if(!await authority())return json(403,{error:'forbidden'});
  if(!['0','1'].includes(q.visible))return json(400,{error:'invalid-visibility'});
  let value;try{value=await readPublicSpaceDistrict(review,pack,{districtId:q.districtId,expectedReviewDigest:q.reviewDigest,
    expectedPackageDigest:q.packageDigest,expectedLayerDigest:q.layerDigest,visible:q.visible==='1',planId:q.planId,planDigest:q.planDigest,pathDigests:q.pathDigests,readA:path=>readA(request,path)});}catch(e){return json(/403|forbidden/.test(e.message)?403:409,{error:'candidate-read-unverified'});}
  if(!await authority())return json(403,{error:'forbidden'});
  const etag='"'+sha(value)+'"';
  return request.headers.get('if-none-match')===etag?new Response(null,{status:304,headers:{'cache-control':'private, no-store','vary':'Authorization',etag}}):json(200,value,{etag});
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const vars=['XL_MAP_A_MODULE','XL_MAP_A_BOUNDARY_MODULE','XL_MAP_A_OBJECTS_MODULE','XL_MAP_B_MODULE'];
 if(vars.some(v=>!process.env[v]))throw Error('explicit owner modules required');
 const [a,aBoundary,aObjects,b]=await Promise.all(vars.map(v=>import(process.env[v])));
 const review=buildPublicSpaceReview({a,b,aBoundary,aObjects});
 console.log(process.argv.includes('--html')?renderPublicSpaceReviewHTML(review):JSON.stringify(review,null,2));
}
