// Server-only visual scene planner for *already admitted* generated NPCs.
// Formal identity is durable. Model routine/anchor/position are not authoritative
// residence, assignment, attendance, enrollment, purchase, or movement receipts.
import {districtScenePolygons} from './world63-pop-scene-district-polygons.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {wards,villages,areaAt} from '../../site/city2d-atlas.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {mapCities} from '../../site/city2d-cities.js';
import {seats} from '../../site/city2d-nation-data.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {width,originY,column,row} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {appearance} from '../../site/city2d-crowd.js';
import {npcSceneSample,day} from '../../site/city2d-routine.js';
import {COMMUTE_PACE,clampWalkSpeed} from '../../site/city2d-npc-activity.js';
import {annotateCommittedScenePlan,COMMITTED_DENSITY_MODE,DENSE_CANDIDATES} from './world63-pop-committed-local-scene.mjs';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
import {createAppendSceneReadRuntime} from './pop-formal-append-scene-runtime.mjs';
export const formalPopSceneAuthority=Symbol('verified regional generated-NPC scene owner');
export const FORMAL_SCENE_LIMIT=12,FORMAL_ORIGIN_LIMIT=12,FORMAL_TILE_CAP=4,FORMAL_DISTRICT_LIMIT=4;
const SOURCE='admitted-npc-model-scene-v1',S=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=n=>Number.isSafeInteger(n)&&n>=0;
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const fail=code=>({ok:false,code,entities:[],writes:0}),mod=(n,b)=>((n%b)+b)%b;
const hash=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
const districts=new Map(populationIndexInfo().districts.map(v=>[v.district,v]));
const cityById=new Map(mapCities.map((v,i)=>[v.id,i]));
const polygons=[],byDistrict=new Map(),byCity=new Map();
for(const [id,parent,type,coords] of districtScenePolygons){
 const city=cityById.get(parent),rings=type==='Polygon'?[coords]:type==='MultiPolygon'?coords:null;
 if(!districts.has(id)||districts.get(id).city!==city||!rings)throw Error('formal-scene-polygon-baseline-mismatch');
 const bbox=[Infinity,Infinity,-Infinity,-Infinity];
 for(const poly of rings)for(const ring of poly)for(const [x,y] of ring){bbox[0]=Math.min(bbox[0],x);bbox[1]=Math.min(bbox[1],y);bbox[2]=Math.max(bbox[2],x);bbox[3]=Math.max(bbox[3],y)}
 const p={id,city,rings,bbox};polygons.push(p);byDistrict.set(id,p);if(!byCity.has(city))byCity.set(city,[]);byCity.get(city).push(p);
}
if(polygons.length!==296||byDistrict.size!==296||byCity.size!==63)throw Error('formal-scene-geography-not-complete');
function inRing(r,x,y){
 let inside=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[j],[u,v]=r[i],dx=u-a,dy=v-b;
  if(Math.abs((x-a)*dy-(y-b)*dx)<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,v)-1e-9&&y<=Math.max(b,v)+1e-9)return 0;
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside;
 }
 return inside?1:-1;
}
function covers(p,x,y){
 x/=pixelsPerKm;y/=pixelsPerKm;const [a,b,u,v]=p.bbox;
 if(x<a||x>u||y<b||y>v)return false;
 for(const poly of p.rings){
  const outside=inRing(poly[0],x,y);if(outside===0)return null;if(outside!==1)continue;
  let hole=false;for(const ring of poly.slice(1)){const k=inRing(ring,x,y);if(k===0)return null;if(k===1){hole=true;break}}
  if(!hole)return true;
 }
 return false;
}
// Exact model source polygon and real map tile city are required; ambiguous
// boundary or location mismatch denies projection, never guesses by name.
export function formalDistrictAtScene(x,y,city){
 if(![x,y].every(Number.isFinite)||city!=null&&(!N(city)||city>=63))return null;
 const hits=[];for(const p of city==null?polygons:byCity.get(city)??[]){const connected=covers(p,x,y);if(connected===null)return null;if(connected)hits.push(p)}
 return hits.length===1?hits[0].id:null;
}
const anchorKey=a=>a.city+':'+a.i+':'+a.j+':'+(a.village?'r':'u');
const coverage=new Map(),anchorMap=new Map();
for(const a of [...wards,...villages]){
 const district=formalDistrictAtScene(a.i*width+width/2,originY(a.j)+220,a.city);
 if(!district||areaAt(a.i,a.j)!==a)continue;
 if(!coverage.has(district))coverage.set(district,[]);
 coverage.get(district).push(a);
}
for(const [district,rows] of coverage){
 rows.sort((a,b)=>a.i-b.i||a.j-b.j||(a.village?1:0)-(b.village?1:0));
 rows.forEach((a,index)=>anchorMap.set(anchorKey(a),{district,index,count:rows.length}));
}
// Real #692 map tokens are required, not design names or remote coordinates.
const infillByDistrict=new Map();
for(const spec of districtInfillSites){
 const pop=districts.get(spec.district);if(!pop||coverage.has(spec.district)||infillByDistrict.has(spec.district))continue;
 infillByDistrict.set(spec.district,spec)
}
export function formalSceneGeographyCoverage(map){
 const actual=new Set(coverage.keys());let infillCenters=0;
 if(map)for(const spec of infillByDistrict.values()){
  const tile=map.at(spec.i*width+width/2,originY(spec.j)+220),o=formalLocalSceneTileOrigin(tile);
  if(o?.district===spec.district){actual.add(spec.district);infillCenters++}
 }
 return {districts:296,withMappedSettlementCenters:actual.size,unmappedDistricts:[...districts.keys()].filter(id=>!actual.has(id)),
 mappedCenters:[...coverage.values()].reduce((a,r)=>a+r.length,0)+infillCenters,infillCenters,
 configuredInfillCenters:infillByDistrict.size,basis:'XL-GEO-1.0-rc1-candidate-polygons+actual-map-area-centers+verified-infill-map-token'};
}
export function formalLocalSceneTileOrigin(tile){
 if(!tile||!Number.isFinite(tile.x)||!Number.isFinite(tile.y)||tile.lake||tile.water||tile.terminal||tile.network?.tunnel)return null;
 const i=column(tile.x),j=row(tile.y),token=tile.districtSettlement;
 if(token){
  const spec=infillByDistrict.get(token.district),pop=districts.get(token.district),si=i-spec?.i+1,sj=j-spec?.j+1;
  if(!spec||!pop||token.id!==spec.source||token.modelOnlyGeometry!==false||token.rightsAssigned!==false||!Number.isInteger(si)||!Number.isInteger(sj)||si<0||si>2||sj<0||sj>2||
   formalDistrictAtScene(tile.x+width/2,tile.y+220,pop.city)!==spec.district||!tile.lots?.some(l=>l.use&&l.districtSettlement===spec.source&&xy(l.verifiedApproach)))return null;
  return {district:spec.district,city:pop.city,i,j,tileKey:tile.key,anchorKey:'infill:'+spec.source,index:0,count:1,slot:sj*3+si,slots:9};
 }
 const a=areaAt(i,j),district=a&&formalDistrictAtScene(tile.x+width/2,tile.y+220,a.city);
 if(!a||!district||tile.place?.area?.city!==a.city&&tile.urbanCity!==a.city)return null;
 const anchor=anchorMap.get(anchorKey(a));if(!anchor||anchor.district!==district)return null;
 const size=a.village?5:12,firstI=a.i-Math.floor(size/2),firstJ=a.j-Math.floor(size/2),si=i-firstI,sj=j-firstJ;
 if(si<0||si>=size||sj<0||sj>=size)return null;
 return {district,city:a.city,i,j,tileKey:tile.key,anchorKey:anchorKey(a),...anchor,slot:sj*size+si,slots:size*size};
}
function shardIntervals(raw){
 let rs;try{rs=JSON.parse(raw)}catch{return null}
 if(!Array.isArray(rs)||rs.length>40000)return null;let total=0,last=0;const prefix=[];
 for(const range of rs){
  if(!Array.isArray(range)||range.length!==2||!range.every(N)||range[0]<1||range[1]<range[0]||range[0]<=last)return null;
  total+=range[1]-range[0]+1;last=range[1];prefix.push(total)
 }
 return {rs,prefix,total}
}
function ordinalAt(shard,rank){
 if(!N(rank)||rank>=shard.total)return null;let a=0,b=shard.prefix.length-1;
 while(a<b){const m=(a+b)>>1;if(rank<shard.prefix[m])b=m;else a=m+1}
 return shard.rs[a][0]+rank-(a?shard.prefix[a-1]:0)
}
function rankOfOrdinal(shard,ordinal){
 let a=0,b=shard.rs.length-1;while(a<=b){const m=(a+b)>>1,r=shard.rs[m];if(ordinal<r[0])b=m-1;else if(ordinal>r[1])a=m+1;else return (m?shard.prefix[m-1]:0)+ordinal-r[0]}return null;
}
function chooseForTile(shard,origin,scope){
 const worldMs=scope.worldMs+(scope.scheduleOffsetMs??0);
 const a=Math.floor(shard.total*origin.index/origin.count),b=Math.floor(shard.total*(origin.index+1)/origin.count);
 const f=a+Math.floor((b-a)*origin.slot/origin.slots),end=a+Math.floor((b-a)*(origin.slot+1)/origin.slots),n=end-f;
 if(n<1)return [];
 const dayIndex=Math.floor((worldMs+28800000)/day),take=Math.min(FORMAL_TILE_CAP,n),start=mod(hash(origin.district+':'+origin.anchorKey+':'+origin.slot)+dayIndex*take,n);
 const list=new Set();
 for(let i=0;i<take;i++){
  const o=ordinalAt(shard,f+(start+i)%n),p=resolveGeneratedPopulation(o,scope);if(!p)continue;
  const first=o-p.household.position,rank=rankOfOrdinal(shard,first);
  if(rank===null||rank<f||rank>=end)continue;
  // Model household origin is keyed by its first admitted ordinal, not
  // viewport. Even a family crossing a rank slice cannot spawn twice.
  const shift=mod(dayIndex+hash(p.household.reference),p.household.modelSize);
  for(let j=0;j<p.household.modelSize&&list.size<FORMAL_TILE_CAP;j++){
   const sibling=first+(shift+j)%p.household.modelSize;if(rankOfOrdinal(shard,sibling)!==null)list.add(sibling)
  }
 }
 return [...list];
}
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
async function sceneHead(db,scope,publicVisual=false){
 const r=await db.prepare(`SELECT w.version,e.request_id,e.world_ms FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`).first();
 return (publicVisual?r?.version>=scope.worldVersion:r?.version===scope.worldVersion)&&r.request_id===scope.epochId&&r.world_ms===scope.epochAt;
}
async function districtShard(db,scope,id){
 const r=await db.prepare(`SELECT r.ranges_json,p.plan_hash,p.approval_id,p.world_version FROM society_pop_generated_ranges r JOIN society_pop_generated_policy p USING(epoch_id,epoch_at)
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=?
 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=r.epoch_id AND e.world_ms=r.epoch_at)
 AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND w.version>=? AND json_extract(w.body,'$.format')=2)`).bind(scope.epochId,scope.epochAt,id,scope.worldVersion).first();
 if(!r||!S(r.approval_id)||!S(r.plan_hash))return null;
 const s=shardIntervals(r.ranges_json),district=districts.get(id);
 if(!s||s.rs.some(([a,b])=>a<district.ordinalFirst||b>district.ordinalLast)||s.total>district.population)return null;
 return {...s,planHash:r.plan_hash,approvalId:r.approval_id};
}
const pathCache=new WeakMap();
function pass(map,poly,p){
 if(!xy(p)||!covers(poly,...p))return false;
 const tile=map.at(...p);return !!tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel
  &&pedestrianRoadPlace(tile,...p)===null&&!blocker('street',...p,map,true);
}
function route(map,poly,a,b,topologyRevision){
 if(d(a,b)<10||d(a,b)>1100)return null;
 let cache=pathCache.get(map);if(!cache){cache=new Map();pathCache.set(map,cache)}
 const key=topologyRevision+':'+poly.id+':'+a.join(',')+'>'+b.join(',');
 if(cache.has(key))return cache.get(key);
 // Recheck each exact coordinate at most once during this synchronous
 // search, up to the cap. Never reuse point results on another route.
 const points=new Map();
 let count=0;
 function legal(x,y){
  const column=points.get(x);
  if(column?.has(y))return column.get(y);
  const ok=pass(map,poly,[x,y]);
  if(count<24000){
   const rows=column??new Map();
   if(!column)points.set(x,rows);
   rows.set(y,ok);count++;
  }
  return ok;
 }
 function edge(from,to){
  const n=Math.max(1,Math.ceil(d(from,to)/2));
  for(let i=0;i<=n;i++)if(!legal(from[0]+(to[0]-from[0])*i/n,from[1]+(to[1]-from[1])*i/n))return false;
  return true;
 }
 let pts=null;
 for(const p of [[a,b],[a,[a[0],b[1]],b],[a,[b[0],a[1]],b]])if(p.slice(1).every((q,i)=>edge(p[i],q))){pts=p;break}
 // Strict same-side pedestrian projections only: no road or zebra occupancy
 // without an independent dynamic scene authority. Reuse existing route
 // search for a short local obstacle, with a deterministic finite node budget.
 if(!pts){
  const raw=findFootPath(a,b,{width:map.w,cell:12,maxNodes:600,passable:legal,edgePassable:(x,y,u,v)=>edge([x,y],[u,v]),costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
  if(raw?.length)pts=[a,...raw,b];
 }
 const out=pts?.filter((p,i,l)=>!i||d(p,l[i-1])>1e-6);
 let value=null;
 if(out?.length>=2&&out.length<=480&&out.slice(1).every((p,i)=>edge(out[i],p))){
  const len=[0];for(let i=1;i<out.length;i++)len.push(len.at(-1)+d(out[i-1],out[i]));
  if(len.at(-1)>=10&&len.at(-1)<=1800)value={pts:out,len,total:len.at(-1)}
 }
 if(cache.size>=96)cache.delete(cache.keys().next().value);cache.set(key,value);
 return value;
}
function frontage(map,poly,tile,lot,seed){
 const raw=tile.stops?.[lot.plotId];
 if(lot.closed||lot.site||lot.rebuilt&&!raw||!xy(raw?.slice(0,2)))return null;
 const p=raw.slice(0,2);
 if(lot.districtSettlement&&lot.districtSettlement===tile.districtSettlement?.id&&xy(lot.verifiedApproach)&&d(p,lot.verifiedApproach)<=24.001&&pass(map,poly,lot.verifiedApproach)&&map.at(...lot.verifiedApproach)?.key===tile.key)
  return {position:lot.verifiedApproach.slice(),candidateVenue:lot.plotId,name:lot.name,use:lot.use,sector:Number.isInteger(lot.sector)?lot.sector:null,privateAddressVerified:false};
 const offsets=[[0,0],[0,8],[0,-8],[8,0],[-8,0],[0,16],[16,0],[-16,0],[0,-16]];
 const order=seed%offsets.length;for(let i=0;i<offsets.length;i++){
  const [u,v]=offsets[(i+order)%offsets.length],a=[p[0]+u,p[1]+v];
  if(pass(map,poly,a)&&map.at(...a)?.key===tile.key&&d(a,p)<=24)return {position:a,candidateVenue:lot.plotId,name:lot.name,use:lot.use,sector:Number.isInteger(lot.sector)?lot.sector:Number.isInteger(lot.firm)?lot.firm%12:null,privateAddressVerified:false}
 }
 return null;
}
function candidates(map,origin,poly,seed){
 const out=[];for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
  const tile=map.at((origin.i+u)*width,originY(origin.j+v));
  if(!tile||formalDistrictAtScene(tile.x+width/2,tile.y+220,origin.city)!==origin.district||!tile.lots?.length)continue;
  for(const lot of tile.lots)if(['residential','retail','education','office','civic','healthcare','industry','industrial','agriculture'].includes(lot.use)&&S(lot.plotId)&&S(lot.name)){
   const point=frontage(map,poly,tile,lot,seed);
   if(point)out.push({...point,tileKey:tile.key})
  }
 }
 return out;
}
const planCache=new WeakMap();
function modelSchedule(map,origin,identity,scope){
 let cache=planCache.get(map);if(!cache){cache=new Map();planCache.set(map,cache)}
 const key=scope.topologyRevision+':'+origin.tileKey+':'+identity.registeredCid+':'+identity.household.reference+':'+identity.initialOccupation?.status+':'+identity.initialOccupation?.sector;
 if(cache.has(key))return cache.get(key);
 const plan=buildModelSchedule(map,origin,identity,scope);if(cache.size>=160)cache.delete(cache.keys().next().value);cache.set(key,plan);return plan;
}
function buildModelSchedule(map,origin,identity,scope){
 const poly=byDistrict.get(origin.district),seed=hash(identity.registeredCid),familySeed=hash(identity.household.reference);
 const venues=candidates(map,origin,poly,familySeed),homes=venues.filter(v=>v.use==='residential'&&v.tileKey===origin.tileKey);
 if(!homes.length)return null;
 const home=homes[familySeed%homes.length];
 // Role is initial model intent only. Never label a person at work, school,
 // home, or any transaction as a materialized fact by generating it here.
 const modeled=identity.initialOccupation?.status==='model-employed',sector=identity.initialOccupation?.sector;
 const skilled=modeled?venues.filter(v=>v.sector===sector&&v.use!=='residential'):[],school=!modeled&&seed%3===0?venues.filter(v=>v.use==='education'):[],retail=venues.filter(v=>v.use==='retail');
 const targetPools=modeled&&skilled.length?[['model-commute',skilled],['shop',retail]]:school.length?[['education-visit',school],['shop',retail]]:[['shop',retail]];
 let destination=null,path=null,intent=null;
 for(const [kind,pool] of targetPools){
  const sorted=[...pool].sort((a,b)=>d(a.position,home.position)-d(b.position,home.position)||a.candidateVenue.localeCompare(b.candidateVenue));
  for(const p of sorted.slice(0,3)){
   if(d(home.position,p.position)<=10)continue;
   const r=route(map,poly,home.position,p.position,scope.topologyRevision);
   if(r){destination=p;path=r;intent=kind;break}
  }if(path)break;
 }
 if(!path)return null;
 const pace=clampWalkSpeed(COMMUTE_PACE+(seed%9)-4),travelMs=Math.ceil(path.total/pace*1000);
 const start=intent==='model-commute'?(7*3600000+seed%5400000):intent==='education-visit'?(9*3600000+seed%3600000):(10*3600000+seed%(8*3600000));
 const returnAt=intent==='model-commute'?Math.max(start+travelMs,16*3600000+(seed>>>7)%7200000):start+travelMs+(intent==='education-visit'?45:15+seed%25)*60000;
 const label={ 'model-commute':'前往职业意向地点（场景计划）','education-visit':'前往教育设施（场景访问）',shop:'前往商店（场景计划）'}[intent];
 return {source:SOURCE,identityCid:identity.registeredCid,originDistrict:origin.district,originAnchor:{type:'住宅片区公共步行点',venue:null,position:home.position,confirmedHome:false},
  destination:{type:intent,venue:destination.candidateVenue,name:destination.name,position:destination.position,confirmedAssignment:false,confirmedEnrollment:false,confirmedPurchase:false},
  start,returnAt,travelMs,publicWaitMs:120000+seed%60001,pace,label,path};
}
// Cache public route geometry only (not admission, activity, status or
// position proofs). At most six additional cold computations per request
// keeps the normal scene responsive while dense plans grow over ordinary
// feed refreshes. All cached paths are tied to exact map topology/time slot.
const densePublicPlans=new WeakMap(),DENSE_COLD_ROUTE_LIMIT=6,BASE_COLD_ROUTE_LIMIT=4;
const publicPlanKey=(origin,ordinal,scope,mode)=>mode+':'+scope.epochId+':'+scope.epochAt+':'+scope.topologyRevision+':'+origin.tileKey+':'+origin.index+':'+origin.anchorKey+':'+(origin.slot??0)+':'+ordinal+':'+Math.floor((scope.worldMs+(scope.scheduleOffsetMs??0)+28800000)/600000);
function densePublicPlan(appendScene,map,origin,identity,scope,geo,budget,mode='committed'){
 let cache=densePublicPlans.get(map);if(!cache){cache=new Map();densePublicPlans.set(map,cache)}
 const key=publicPlanKey(origin,identity.ordinal,scope,mode);
 if(cache.has(key))return cache.get(key);
 if(budget.count>=(mode==='base'?BASE_COLD_ROUTE_LIMIT:DENSE_COLD_ROUTE_LIMIT))return null;budget.count++;
 const p=appendScene.publicPlan(map,origin,identity,scope,geo);
 if(cache.size>=256)cache.delete(cache.keys().next().value);cache.set(key,p);return p;
}
function modelPlanDto(plan,origin,identity,scope){
 const art=appearance(origin.i,origin.j,hash(identity.registeredCid)%19);
 return {source:SOURCE,ordinal:identity.ordinal,registeredCid:identity.registeredCid,registeredGeneration:identity.registeredGeneration,admissionRange:identity.admissionSource==='append-only-tranche-v1'?'append':'first-batch',originCity:origin.city,originDistrict:plan.originDistrict,
  epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,sceneRevision:scope.sceneRevision,topologyRevision:scope.topologyRevision,
  modelHouseholdReference:identity.household.reference,...(Number.isSafeInteger(scope.scheduleOffsetMs)?{scheduleOffsetMs:scope.scheduleOffsetMs}:{}),calendarDay:Math.floor((scope.worldMs+(scope.scheduleOffsetMs??0)+28800000)/day),departureLocalMs:plan.start,returnLocalMs:plan.returnAt,travelMs:plan.travelMs,publicWaitMs:plan.publicWaitMs,routeUnits:plan.path.total,pace:plan.pace,phase:plan.label,originAnchor:plan.originAnchor,destination:plan.destination,pathPoints:plan.path.pts,cosmetic:{color:art.color,hair:art.hair},formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false};
}
function modelEntity(map,origin,scope,dto){
 const p=sampleFormalVisualPlan(dto,scope),poly=byDistrict.get(origin.district);
 if(!p||!pass(map,poly,[p.x,p.y]))return null;
 return {...p,formalState:{materialized:false,attendance:null,occupation:null,home:null,household:null,age:null}};
}
function verifiedEntity(map,identity,scope,position){
 if(position?.source!=='authoritative-scene'||position.cid!==identity.registeredCid||position.generation!==identity.registeredGeneration||position.epochId!==scope.epochId||position.epochAt!==scope.epochAt
 ||position.worldVersion!==scope.worldVersion||position.worldMs!==scope.worldMs||position.sceneRevision!==scope.sceneRevision||position.overlayRevision!==identity.overlayRevision||position.room!=='street'||!xy(position.position)||!N(position.city))return null;
 const [x,y]=position.position,tile=map.at(x,y),district=formalDistrictAtScene(x,y,position.city);
 if(!district||identity.current?.district&&identity.current.district!==district||!tile||blocker('street',x,y,map,true)||pedestrianRoadPlace(tile,x,y)==='road')return null;
 return {id:identity.registeredCid,registeredCid:identity.registeredCid,registeredGeneration:identity.registeredGeneration,ordinal:identity.ordinal,
  source:'authoritative-scene-read-projection',positionAuthority:'authoritative-scene-read',formalPresence:true,interactable:false,solid:false,city:position.city,room:'street',x,y,dir:1,step:0,
  originDistrict:identity.originDistrict,name:'登记居民 '+identity.ordinal,legalName:null,activity:position.intent==='return_home'?'返回住宅片区':'正式位置已核验',intent:position.intent??'dwell',occupationKnown:!!identity.current?.occupation,attendanceVerified:!!identity.current?.attendance,overlayRevision:identity.overlayRevision};
}
export async function readLocalFormalPopScene(db,{map,observer,visibleTiles,scope,readPosition,readAdmission,appendScene,committedScene,publicVisual=false,committedOnly=false}={},authority){
 if(authority!==formalPopSceneAuthority)return fail('regional-owner-required');
 if(!map||!observer||observer.room!=='street'||!xy(observer.position)||!N(observer.city)||observer.city>=63||!scope||!S(scope.epochId)||!N(scope.epochAt)||!N(scope.worldVersion)||scope.worldVersion<1||!N(scope.worldMs)||scope.worldMs<scope.epochAt||!N(scope.sceneRevision)||!N(scope.topologyRevision)||observer.worldMs!==scope.worldMs||observer.worldVersion!==scope.worldVersion||observer.sceneRevision!==scope.sceneRevision||!npcSceneSample(scope.worldMs))return fail('invalid-authoritative-scene-scope');
 if(!Array.isArray(visibleTiles)||visibleTiles.length>9||!visibleTiles.length)return fail('invalid-viewport');
 const center=map.at(...observer.position);if(!center||!formalDistrictAtScene(...observer.position,observer.city))return fail('unknown-observer-region');
 const seenTiles=new Set(),origins=new Map(),near=3000;
 for(const t of visibleTiles){
  if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)||d([t.x+width/2,t.y+220],observer.position)>near)return fail('stale-or-remote-viewport');
  const actual=map.at(t.x+width/2,t.y+220);if(actual?.key!==t.key)return fail('map-tile-mismatch');
  seenTiles.add(actual.key);
  const i=column(actual.x),j=row(actual.y);
  for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
   const tile=map.at((i+u)*width,originY(j+v)),origin=formalLocalSceneTileOrigin(tile);
   if(publicVisual&&appendScene?.publicOrigin&&tile){const district=formalDistrictAtScene(tile.x+width/2,tile.y+220,observer.city),city=observer.city,seat=seats[city];
    const aspect=1.12+(city*11%9)*.045,radius=seat?Math.sqrt(seat.area/Math.PI/(1+(.12**2+.06**2)/2)):0,envelope=seat?{center:seat.center,reach:radius*aspect*1.18}:null;
    const publicOrigin=appendScene.publicOrigin(tile,city,district,byDistrict.get(district),envelope,column,row,width,pixelsPerKm);
    if(publicOrigin){origins.set(tile.key,{...(origin?.city===city?origin:publicOrigin),legacyOrigin:origin?.city===city?origin:null,publicOrigin});continue}
   }
   if(origin&&origin.city===observer.city)origins.set(origin.tileKey,origin)
  }
 }
 const orderedOrigins=[...origins.values()].sort((a,b)=>d([a.i*width,originY(a.j)],observer.position)-d([b.i*width,originY(b.j)],observer.position)||String(a.tileKey).localeCompare(String(b.tileKey))).slice(0,FORMAL_ORIGIN_LIMIT);
 const shards=new Map(),appendShards=new Map(),entities=[],modelPlans=[],seen=new Set(),denseProofs=new Map();
 const dense=publicVisual&&committedScene?.dense===true,limit=dense?DENSE_CANDIDATES+FORMAL_SCENE_LIMIT:FORMAL_SCENE_LIMIT,planLimit=dense?DENSE_CANDIDATES:FORMAL_SCENE_LIMIT;
 let checked=0,legacyChecked=0,missing=0,modelProjected=0,formalProjected=0;const coldRoutes={count:0},baseColdRoutes={count:0};
 const committedOriginOf=o=>o.legacyOrigin??(!o.publicOrigin?o:null);
 try{
  if(committedOnly&&!dense)return fail('committed-layer-unavailable');
  if(!await sceneHead(db,scope,publicVisual))return fail('stale-world-scope');
  if(dense)await committedScene.prepare(orderedOrigins.map(committedOriginOf).filter(Boolean));
  for(const origin of orderedOrigins){
   if(checked>=limit||modelPlans.length>=planLimit)break;
   if(!shards.has(origin.district)){if(shards.size>=FORMAL_DISTRICT_LIMIT)continue;shards.set(origin.district,await districtShard(db,scope,origin.district))}
   const oldShard=shards.get(origin.district);if(!oldShard){missing++;continue}
   if(!appendShards.has(origin.district))appendShards.set(origin.district,typeof appendScene?.readShard==='function'?await appendScene.readShard(db,scope,origin.district,oldShard,districts.get(origin.district),shardIntervals):null);
   const newShard=appendShards.get(origin.district),oldCandidates=origin.publicOrigin&&!origin.legacyOrigin?[]:chooseForTile(oldShard,origin.legacyOrigin??origin,scope),newCandidates=newShard?(publicVisual&&origin.publicOrigin?appendScene.publicOrdinals(newShard,origin.publicOrigin,scope,ordinalAt):chooseForTile(newShard,origin,scope).filter(ordinal=>!publicVisual||rankOfOrdinal(newShard,ordinal)%2===1)):[];
   // Prefer exact committed population slots in this same public tile, without
   // expanding the existing 12-identity render/lookup budget. Qualification
   // alone may retain the legacy visual route but is never marked committed.
   const combined=[],committedProofs=new Map();
   // Use the surveyed/infill settlement slot (not the encompassing city
   // bounding rectangle, which has hundreds of thousands of empty cells).
   // Every eligible visual identity has one immutable settlement/tile rank;
   // outside verified settlement geometry we conservatively omit this layer.
   const committedOrigin=committedOriginOf(origin);
   if(publicVisual&&committedScene&&newShard&&committedOrigin){for(const ordinal of committedScene.ordinals(committedOrigin)){
    if(checked+combined.length>=limit||seen.has(ordinal)||rankOfOrdinal(newShard,ordinal)===null)continue;
    const proof=await committedScene.find(ordinal,committedOrigin);if(proof){committedProofs.set(ordinal,proof);combined.push([ordinal,newShard])}
   }}
   for(let i=0;!committedOnly&&i<Math.max(oldCandidates.length,newCandidates.length);i++){if(i<oldCandidates.length)combined.push([oldCandidates[i],oldShard]);if(i<newCandidates.length)combined.push([newCandidates[i],newShard])}
   for(const [ordinal,shard] of combined){
    if(checked>=limit||modelPlans.length>=planLimit)break;if(seen.has(ordinal))continue;
    const proof=committedProofs.get(ordinal);
    if(dense&&!proof&&legacyChecked>=FORMAL_SCENE_LIMIT)continue;
    if(publicVisual&&!proof&&shard.append&&origin.publicOrigin&&baseColdRoutes.count>=BASE_COLD_ROUTE_LIMIT&&!densePublicPlans.get(map)?.has(publicPlanKey(origin.publicOrigin,ordinal,scope,'base')))continue;
    if(!proof)legacyChecked++;seen.add(ordinal);checked++;
    const q={epochId:scope.epochId,epochAt:scope.epochAt,ordinal};
    // Dense committed lanes already passed exact C38, immutable initialization,
    // eligible receipt and live overlay proof. Reuse that proof and the active
    // append shard instead of 48 independent archive calls. No actual rights.
    const base=dense&&proof?resolveGeneratedPopulation(ordinal,q):null;
    const p=base&&base.baselineDistrict===origin.district?{...base,formalRangeAdmitted:true,materializationOpen:true,admissionSource:'append-only-tranche-v1',originDistrict:origin.district,rangeApprovalId:shard.approvalId,rangeId:shard.planHash+':'+origin.district,registeredCid:proof.cid,registeredGeneration:1,materialized:false,sourceKind:'generated-npc'}:shard.append?await appendScene.readAdmission(db,q):typeof readAdmission==='function'?await readAdmission(db,q,generatedAdmissionAuthority):await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
    if(!p?.formalRangeAdmitted||shard.append&&(!p.materializationOpen||p.admissionSource!=='append-only-tranche-v1')||p.originDistrict!==origin.district||p.rangeApprovalId!==shard.approvalId||!p.rangeId?.startsWith(shard.planHash+':')||!S(p.registeredCid)||!N(p.registeredGeneration)||p.registeredGeneration<1||p.ordinal!==ordinal)continue;
    let e=null;
    if(p.materialized){
     // A real state exists; never fall back to a predicted location that may
     // contradict it. Only a trusted regional owner may supply actual point.
     if(typeof readPosition==='function')e=verifiedEntity(map,p,scope,await readPosition({cid:p.registeredCid,generation:p.registeredGeneration,ordinal:p.ordinal,scope,overlayRevision:p.overlayRevision}));
     }else if(p.sourceKind==='generated-npc'&&p.registeredGeneration===1&&S(p.household?.reference)){
     const street=publicVisual&&shard.append&&(committedProofs.has(ordinal)?committedOrigin:origin.publicOrigin);
     const geo={poly:byDistrict.get(origin.district),candidates,route,distance:d,pace:clampWalkSpeed};
     const plan=street?dense&&proof?densePublicPlan(appendScene,map,street,p,scope,geo,coldRoutes):densePublicPlan(appendScene,map,street,p,scope,geo,baseColdRoutes,'base'):modelSchedule(map,origin,p,scope);
     if(plan){let dto=modelPlanDto(plan,origin,p,scope);const proof=committedProofs.get(ordinal);
       if(proof){dto=annotateCommittedScenePlan(dto,proof);if(!dto||!dense&&!await committedScene.stillActive(proof))continue;if(dense)denseProofs.set(ordinal,proof)}
       modelPlans.push(dto);e=modelEntity(map,origin,scope,dto)}
    }
    if(e&&seenTiles.has(map.at(e.x,e.y)?.key)){
      if(e.formalPresence)formalProjected++;else modelProjected++;entities.push(e)
    }
   }
  }
  if(dense&&denseProofs.size){const valid=await committedScene.stillActiveMany([...denseProofs.values()]);for(let i=modelPlans.length-1;i>=0;i--)if(modelPlans[i].committedRoutine&&!valid.has(modelPlans[i].ordinal))modelPlans.splice(i,1);for(let i=entities.length-1;i>=0;i--)if(entities[i].committedRoutine&&!valid.has(entities[i].ordinal)){entities.splice(i,1);modelProjected--}}
  if(!await sceneHead(db,scope,publicVisual))return fail('scene-changed-during-read');for(const shard of appendShards.values())if(shard&&!await appendScene.stillActive(db,scope,shard))return fail('scene-changed-during-read');
 }catch{return fail('scene-read-unavailable')}
 return {ok:true,source:SOURCE,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,worldMs:scope.worldMs,checkedIdentities:checked,origins:orderedOrigins.length,districtReads:shards.size,missingShards:missing,
   modelProjected,formalProjected,modelPlans,entities,...(dense?{sceneDensityMode:COMMITTED_DENSITY_MODE,committedColdRouteComputations:coldRoutes.count}:{}),writes:0,addedPopulation:0,actualEmploymentAdded:0,actualAttendancesAdded:0};
}
// Conservatively merge a read-only visual overlay: existing formal roster and
// authoritative bodies always take priority, and no projected ID is made
// interactable or solid by the merge.
export function mergeFormalPopScene(existing,scene,{isReplaceableAmbient}={}){
 if(!Array.isArray(existing)||!scene?.ok||!Array.isArray(scene.entities))return existing;
 const ids=new Set(existing.flatMap(e=>[e?.id,e?.cid,e?.registeredCid].filter(S))),out=existing.slice();
 for(const e of scene.entities){if(!S(e?.id)||ids.has(e.id)||ids.has(e.registeredCid))continue;ids.add(e.id);ids.add(e.registeredCid);// Optional owner-certified visual-only ambient replacement keeps a bounded
  // scene population; never evict civic, formal or active interactive entities.
  if(!e.formalPresence&&typeof isReplaceableAmbient==='function'){
   const i=out.findIndex(old=>old&&!old.registeredCid&&!old.cid&&!old.formalPresence&&/^local-|^occasional-|^walk-/.test(old.id??'')&&isReplaceableAmbient(old)===true&&[old.x,old.y].every(Number.isFinite)&&d([old.x,old.y],[e.x,e.y])<=240);
   if(i>=0)out.splice(i,1);
  }
  out.push({...e,interactable:false,solid:false})}
 return out
}


// Internal fixed identity model-origin proposal; never used by ordinary visual
// scene sampling or to imply real residence/presence. The stable household's
// first admitted rank, not day or observed schedule, selects its origin tile.
export async function readFixedFormalModelOrigin(db,{map,observer,visibleTiles,scope,ordinal}={},authority){
 if(authority!==formalPopSceneAuthority||!map||!observer||observer.room!=='street'||!xy(observer.position)||!N(observer.city)||!N(ordinal)||ordinal<1||!Array.isArray(visibleTiles)||visibleTiles.length>9||!scope||!N(scope.worldVersion)||!N(scope.worldMs)||!N(scope.topologyRevision))return null;
 try{
  if(!await sceneHead(db,scope))return null;
  const p=await readGeneratedAdmission(db,{epochId:scope.epochId,epochAt:scope.epochAt,ordinal},generatedAdmissionAuthority);
  if(!p?.formalRangeAdmitted||p.materialized||p.sourceKind!=='generated-npc'||p.registeredGeneration!==1||p.ordinal!==ordinal||!S(p.household?.reference)||formalDistrictAtScene(...observer.position,observer.city)!==p.originDistrict)return null;
  const shard=await districtShard(db,scope,p.originDistrict);if(!shard||p.rangeApprovalId!==shard.approvalId||!p.rangeId?.startsWith(shard.planHash+':'))return null;
  const first=ordinal-p.household.position,rank=rankOfOrdinal(shard,first);if(rank===null)return null;
  const origins=new Map();
  for(const t of visibleTiles){
   if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)||d([t.x+width/2,t.y+220],observer.position)>3000||map.at(t.x+width/2,t.y+220)?.key!==t.key)return null;
   const i=column(t.x),j=row(t.y);
   for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
    const origin=formalLocalSceneTileOrigin(map.at((i+u)*width,originY(j+v)));if(origin?.district===p.originDistrict&&origin.city===observer.city)origins.set(origin.tileKey,origin);
   }
  }
  const matched=[...origins.values()].filter(o=>{const a=Math.floor(shard.total*o.index/o.count),b=Math.floor(shard.total*(o.index+1)/o.count),firstRank=a+Math.floor((b-a)*o.slot/o.slots),lastRank=a+Math.floor((b-a)*(o.slot+1)/o.slots);return rank>=firstRank&&rank<lastRank});
  if(matched.length!==1)return null;
  const origin=matched[0],poly=byDistrict.get(origin.district),familySeed=hash(p.household.reference),homes=candidates(map,origin,poly,familySeed).filter(v=>v.use==='residential'&&v.tileKey===origin.tileKey);
  if(!homes.length)return null;const position=homes[familySeed%homes.length].position.map(Math.round);
  if(!pass(map,poly,position)||formalDistrictAtScene(...position,observer.city)!==p.originDistrict||d(position,observer.position)>420||!await sceneHead(db,scope))return null;
  const again=await readGeneratedAdmission(db,{epochId:scope.epochId,epochAt:scope.epochAt,ordinal},generatedAdmissionAuthority);
  if(!again?.formalRangeAdmitted||again.materialized||again.registeredCid!==p.registeredCid||again.registeredGeneration!==p.registeredGeneration)return null;
  return {source:'fixed-approved-model-origin-v1',ordinal,cid:p.registeredCid,generation:1,originDistrict:p.originDistrict,city:origin.city,position,formalPresence:false,confirmedHome:false};
 }catch{return null}
}

// Separate anonymous sealed-life geometry. Uses the exact existing verified
// public origin grid, real map lots/stops, strict pedestrian frontage and
// route validation. Never invokes registered-NPC admission or position owners.
const anonymousPublicOrigin=createAppendSceneReadRuntime(async()=>null).publicOrigin;
const anonVenue=(v,intent)=>intent==='shopping'?v.use==='retail':intent==='education'?v.use==='education':intent==='job-search'?['office','civic'].includes(v.use):intent==='leisure'?['retail','civic'].includes(v.use)&&/文化|图书|公园|体育|剧场|博物|展览|咖啡|书店|社区|休闲|影院|游乐|茶馆/.test(v.name):false;
const placeReach=p=>Math.sqrt(p.areaKm2/Math.PI)*1.18;
const placeDistance=(p,x,y)=>Math.hypot(x/pixelsPerKm-p.center[0],y/pixelsPerKm-p.center[1]);
export function createAnonymousCurrentStreetGeometry({map,observer,visibleTiles,scope,samplingPolicy='surveyed-parity-v2'}={},authority){
 if(authority!==formalPopSceneAuthority||!['public-only-v1','surveyed-parity-v2'].includes(samplingPolicy)||!map||!observer||observer.room!=='street'||!xy(observer.position)||!N(observer.city)||!scope||!N(scope.topologyRevision)||formalDistrictAtScene(...observer.position,observer.city)!==scope.district||!Array.isArray(visibleTiles)||visibleTiles.length>9||!visibleTiles.length)return null;
 const poly=byDistrict.get(scope.district);if(!poly)return null;
 const seen=new Set(),tiles=[];
 for(const t of visibleTiles){if(!t||!xy([t.x,t.y])||d([t.x+width/2,t.y+220],observer.position)>3000)return null;
  const actual=map.at(t.x+width/2,t.y+220);if(actual?.key!==t.key)return null;
  if(seen.has(t.key)||formalDistrictAtScene(t.x+width/2,t.y+220,observer.city)!==scope.district)continue;seen.add(t.key);tiles.push(actual);
 }
 tiles.sort((a,b)=>d([a.x+width/2,a.y+220],observer.position)-d([b.x+width/2,b.y+220],observer.position)||String(a.key).localeCompare(String(b.key)));
 const routeFor=(o,place,ordinal,window,allowPath=()=>true)=>{
  if(!N(ordinal)||ordinal<1||o?.placeId!==place?.id||!window||window.intent==='work')return null;
  const seed=hash(scope.epochId+':'+scope.epochAt+':'+ordinal),inside=v=>placeDistance(place,...v.position)<=placeReach(place);
  const venues=candidates(map,o,poly,seed).filter(inside),byId=(a,b)=>String(a.candidateVenue).localeCompare(String(b.candidateVenue));
  const homes=venues.filter(v=>v.use==='residential'&&v.tileKey===o.tileKey).sort(byId);
  if(!homes.length)return null;
  const home=homes[seed%homes.length],ends=venues.filter(v=>anonVenue(v,window.intent)&&v.candidateVenue!==home.candidateVenue&&d(home.position,v.position)>10&&d(home.position,v.position)<=1100).sort((a,b)=>d(a.position,home.position)-d(b.position,home.position)||byId(a,b));
  if(!ends.length)return null;
  // One bounded path proof per candidate; no repeated arbitrary relocation
  // when a real route cannot be verified. Next candidate may try a different
  // stable home/destination, but the same ordinal never changes by viewer.
  const target=ends[hash(seed+':'+window.intent)%Math.min(3,ends.length)];if(allowPath()!==true)return null;const p=route(map,poly,home.position,target.position,scope.topologyRevision);
  if(!p||p.pts.length>64||p.pts.some(v=>!pass(map,poly,v)))return null;
  const art=appearance(o.i,o.j,seed%19);
  return {pathPoints:p.pts.map(v=>v.slice()),destinationVenue:target.candidateVenue,destinationName:target.name,originVenue:home.candidateVenue,cosmetic:{color:art.color,hair:art.hair},routeProof:'verified-public-walk-no-car-lane-v1'};
 };
 return Object.freeze({samplingPolicy,
  origins(places){
   if(!Array.isArray(places)||!places.length)return [];
   const out=[];
   for(const tile of tiles.slice(0,6)){
    const x=tile.x+width/2,y=tile.y+220,eligible=places.filter(p=>xy(p.center)&&Number.isFinite(p.areaKm2)&&p.areaKm2>0&&placeDistance(p,x,y)<=placeReach(p)).sort((a,b)=>placeDistance(a,x,y)/placeReach(a)-placeDistance(b,x,y)/placeReach(b)||a.id.localeCompare(b.id));
    const place=eligible[0];if(!place)continue;
    // Exactly one original model-place envelope per tile. The existing
    // public grid supplies deterministic index/count; it must still find
    // a genuine built lot and exact district geometry.
    if(samplingPolicy==='surveyed-parity-v2'){
     const surveyed=formalLocalSceneTileOrigin(tile);
     if(surveyed?.district===scope.district&&surveyed.city===observer.city){out.push({...surveyed,placeId:place.id,partition:'surveyed-even-v2'});continue}
    }
    const o=anonymousPublicOrigin(tile,observer.city,scope.district,poly,{center:place.center,reach:placeReach(place)},column,row,width,pixelsPerKm);
    if(o)out.push({...o,placeId:place.id,partition:samplingPolicy==='public-only-v1'?'public-only-v1':'public-odd-v2'});
   }
   return out;
  },
  route:routeFor,
  sampleLegal(p){return xy(p)&&d(p,observer.position)<=1500&&pass(map,poly,p)}
 });
}
