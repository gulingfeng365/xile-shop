// Server-only visual scene planner for *already admitted* generated NPCs.
// Formal identity is durable. Model routine/anchor/position are not authoritative
// residence, assignment, attendance, enrollment, purchase, or movement receipts.
import {districtScenePolygons} from './world63-pop-scene-district-polygons.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {wards,villages,areaAt} from '../../site/city2d-atlas.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {mapCities} from '../../site/city2d-cities.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {width,originY,column,row} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {appearance} from '../../site/city2d-crowd.js';
import {npcSceneSample,day} from '../../site/city2d-routine.js';
import {COMMUTE_PACE,clampWalkSpeed} from '../../site/city2d-npc-activity.js';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
export const formalPopSceneAuthority=Symbol('verified regional generated-NPC scene owner');
export const FORMAL_SCENE_LIMIT=12,FORMAL_ORIGIN_LIMIT=12,FORMAL_TILE_CAP=4,FORMAL_DISTRICT_LIMIT=4;
export const FORMAL_SCENE_BUDGETS=Object.freeze({12:Object.freeze({identities:12,origins:12,tileCap:4}),24:Object.freeze({identities:24,origins:12,tileCap:4}),48:Object.freeze({identities:48,origins:16,tileCap:6}),96:Object.freeze({identities:96,origins:21,tileCap:8})});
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
// Budget is a server-only visual load decision, not a population/occupation
// assertion. Use real atlas tile density plus frozen model population per
// origin slot only as a local workload heuristic. Sparse infill stays 12.
export function chooseFormalLocalSceneBudget(map,point,visibleTiles,maximum=48){
 if(![12,24,48,96].includes(maximum)||!Array.isArray(visibleTiles)||visibleTiles.length>9||!xy(point))return 12;
 const center=formalLocalSceneTileOrigin(map?.at?.(...point));if(!center||center.anchorKey.startsWith('infill:'))return 12;
 const estimates=[];let built=0;
 for(const t of visibleTiles){
  const o=formalLocalSceneTileOrigin(t);if(!o||o.city!==center.city||o.anchorKey.startsWith('infill:'))continue;
  if((t.lots||[]).some(l=>l.use==='residential')&&(t.lots||[]).some(l=>['retail','civic','office','education','healthcare'].includes(l.use))){
   built++;const pop=districts.get(o.district)?.population;if(N(pop)&&o.count>0&&o.slots>0)estimates.push(pop/(o.count*o.slots))
  }
 }
 if(!estimates.length)return 12;
 const density=estimates.sort((a,b)=>a-b)[Math.floor(estimates.length/2)];
 const pick=built>=5&&density>=100?48:built>=3&&density>=20?24:12;
 return Math.min(pick,maximum);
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
function chooseForTile(shard,origin,scope,cap=FORMAL_TILE_CAP){
 const worldMs=scope.worldMs;
 const a=Math.floor(shard.total*origin.index/origin.count),b=Math.floor(shard.total*(origin.index+1)/origin.count);
 const f=a+Math.floor((b-a)*origin.slot/origin.slots),end=a+Math.floor((b-a)*(origin.slot+1)/origin.slots),n=end-f;
 if(n<1)return [];
 const dayIndex=Math.floor((worldMs+28800000)/day),take=Math.min(cap,n),stableTake=Math.min(FORMAL_TILE_CAP,n),start=mod(hash(origin.district+':'+origin.anchorKey+':'+origin.slot)+dayIndex*stableTake,n);
 const list=new Set();
 for(let i=0;i<take;i++){
  const o=ordinalAt(shard,f+(start+i)%n),p=resolveGeneratedPopulation(o,scope);if(!p)continue;
  const first=o-p.household.position,rank=rankOfOrdinal(shard,first);
  if(rank===null||rank<f||rank>=end)continue;
  // Model household origin is keyed by its first admitted ordinal, not
  // viewport. Even a family crossing a rank slice cannot spawn twice.
  const shift=mod(dayIndex+hash(p.household.reference),p.household.modelSize);
  for(let j=0;j<p.household.modelSize&&list.size<cap;j++){
   const sibling=first+(shift+j)%p.household.modelSize;if(rankOfOrdinal(shard,sibling)!==null)list.add(sibling)
  }
 }
 return [...list];
}
// Local *render selection*, not a new identity or change in anyone's daily
// routine. Probe a finite number of already range-admitted ordinals without
// reading a formal person's rows; select predicted activity near a fixed
// time bucket, then the actual admission resolver revalidates every winner.
const SELECTION_BUCKET=15*60000,PROBE_PER_ORIGIN=12,PROBE_CAP=108;
function approximateActivityScore(p,cid,worldMs){
 const seed=hash(cid),local=mod(Math.floor((worldMs+28800000)/SELECTION_BUCKET)*SELECTION_BUCKET,day),wait=120000+seed%60001;
 const shop=10*3600000+seed%(8*3600000),school=9*3600000+seed%3600000,commute=7*3600000+seed%5400000;
 let events=[shop,shop+(15+seed%25)*60000+30000];
 if(p.initialOccupation?.status==='model-employed')events.push(commute,16*3600000+(seed>>>7)%7200000);
 else if(seed%3===0)events.push(school,school+45*60000+30000);
 let distance=Infinity;for(const at of events){
  const direct=Math.abs(at-local),gap=Math.min(direct,day-direct);
  // Window includes ongoing wait/travel and the next ordinary scene refresh.
  distance=Math.min(distance,Math.max(0,gap-wait-3*60000));
 }
 return distance
}
async function prioritizedProbes(shards,origins,scope,seen){
 const probes=[],used=new Set(seen);
 for(const origin of origins){
  const shard=shards.get(origin.district);if(!shard)continue;
  for(const ordinal of chooseForTile(shard,origin,scope,PROBE_PER_ORIGIN)){
   if(used.has(ordinal))continue;used.add(ordinal);probes.push({origin,ordinal});if(probes.length>=PROBE_CAP)break
  }
  if(probes.length>=PROBE_CAP)break
 }
 for(let i=0;i<probes.length;i+=16)await Promise.all(probes.slice(i,i+16).map(async c=>{
  const p=resolveGeneratedPopulation(c.ordinal,scope),cid=p&&await generatedFormalCidProposal({epochId:scope.epochId,epochAt:scope.epochAt,ordinal:c.ordinal});
  c.score=cid?approximateActivityScore(p,cid,scope.worldMs):Infinity;
 }));
 return probes.sort((a,b)=>a.score-b.score||String(a.origin.tileKey).localeCompare(String(b.origin.tileKey))||a.ordinal-b.ordinal)
}
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
async function sceneHead(db,scope){
 const r=await db.prepare(`SELECT w.version,e.request_id,e.world_ms FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`).first();
 return r?.version===scope.worldVersion&&r.request_id===scope.epochId&&r.world_ms===scope.epochAt;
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

function route(map,poly,a,b,topologyRevision,searchNodes=600){
 if(d(a,b)<10||d(a,b)>1100)return null;
 let cache=pathCache.get(map);if(!cache){cache=new Map();pathCache.set(map,cache)}
 const key=topologyRevision+':'+poly.id+':'+a.join(',')+'>'+b.join(',')+':'+searchNodes;
 if(cache.has(key))return cache.get(key);
 // Each route validates against one immutable snapshot; cache exact coordinate
 // checks only during this synchronous route search, never across requests or topology.
 const points=new Map();let count=0;
 const legal=(x,y)=>{const ys=points.get(x);if(ys?.has(y))return ys.get(y);const result=pass(map,poly,[x,y]);if(count<24000){const next=ys??new Map();next.set(y,result);if(!ys)points.set(x,next);count++}return result};
 const edge=(a,b)=>{const n=Math.max(1,Math.ceil(d(a,b)/2));for(let i=0;i<=n;i++)if(!legal(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;return true};
 let pts=null;
 for(const p of [[a,b],[a,[a[0],b[1]],b],[a,[b[0],a[1]],b]])if(p.slice(1).every((q,i)=>edge(p[i],q))){pts=p;break}
 // Strict same-side pedestrian projections only: no road or zebra occupancy
 // without an independent dynamic scene authority. Reuse existing route
 // search for a short local obstacle, with a deterministic finite node budget.
 if(!pts){
  const raw=findFootPath(a,b,{width:map.w,cell:12,maxNodes:searchNodes,passable:legal,edgePassable:(x,y,u,v)=>edge([x,y],[u,v]),costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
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
function modelSchedule(map,origin,identity,scope,searchNodes=600){
 let cache=planCache.get(map);if(!cache){cache=new Map();planCache.set(map,cache)}
 const key=scope.topologyRevision+':'+origin.tileKey+':'+identity.registeredCid+':'+identity.household.reference+':'+identity.initialOccupation?.status+':'+identity.initialOccupation?.sector+':'+searchNodes;
 if(cache.has(key))return cache.get(key);
 const plan=buildModelSchedule(map,origin,identity,scope,searchNodes);if(cache.size>=640)cache.delete(cache.keys().next().value);cache.set(key,plan);return plan;
}
function buildModelSchedule(map,origin,identity,scope,searchNodes){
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
   const r=route(map,poly,home.position,p.position,scope.topologyRevision,searchNodes);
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
function modelPlanDto(plan,origin,identity,scope){
 const art=appearance(origin.i,origin.j,hash(identity.registeredCid)%19);
 return {source:SOURCE,ordinal:identity.ordinal,registeredCid:identity.registeredCid,registeredGeneration:identity.registeredGeneration,originCity:origin.city,originDistrict:plan.originDistrict,
  epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,sceneRevision:scope.sceneRevision,topologyRevision:scope.topologyRevision,
  modelHouseholdReference:identity.household.reference,calendarDay:Math.floor((scope.worldMs+28800000)/day),departureLocalMs:plan.start,returnLocalMs:plan.returnAt,travelMs:plan.travelMs,publicWaitMs:plan.publicWaitMs,routeUnits:plan.path.total,pace:plan.pace,phase:plan.label,originAnchor:plan.originAnchor,destination:plan.destination,pathPoints:plan.path.pts,cosmetic:{color:art.color,hair:art.hair},formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false};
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
export async function readLocalFormalPopScene(db,{map,observer,visibleTiles,scope,readPosition,readAdmission,budget=FORMAL_SCENE_LIMIT}={},authority){
 if(authority!==formalPopSceneAuthority)return fail('regional-owner-required');
 const limits=FORMAL_SCENE_BUDGETS[budget];if(!limits||!Number.isSafeInteger(budget))return fail('invalid-scene-budget');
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
   const tile=map.at((i+u)*width,originY(j+v)),origin=formalLocalSceneTileOrigin(tile);if(origin&&origin.city===observer.city)origins.set(origin.tileKey,origin)
  }
 }
 const candidates=[...origins.values()].sort((a,b)=>d([a.i*width,originY(a.j)],observer.position)-d([b.i*width,originY(b.j)],observer.position)||String(a.tileKey).localeCompare(String(b.tileKey))).slice(0,limits.origins);
 const shards=new Map(),entities=[],modelPlans=[],seen=new Set();let checked=0,missing=0,modelProjected=0,formalProjected=0;
 try{
  if(!await sceneHead(db,scope))return fail('stale-world-scope');
  async function loadShard(origin){
   if(!shards.has(origin.district)){if(shards.size>=FORMAL_DISTRICT_LIMIT)return null;shards.set(origin.district,await districtShard(db,scope,origin.district))}
   return shards.get(origin.district)
  }
  async function consider(origin,ordinal,extra=false){
   if(checked>=limits.identities||seen.has(ordinal))return;
   seen.add(ordinal);checked++;
   const shard=shards.get(origin.district);if(!shard)return;
   const q={epochId:scope.epochId,epochAt:scope.epochAt,ordinal};
    const p=typeof readAdmission==='function'?await readAdmission(db,q,generatedAdmissionAuthority):await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
    if(!p?.formalRangeAdmitted||p.originDistrict!==origin.district||p.rangeApprovalId!==shard.approvalId||!p.rangeId?.startsWith(shard.planHash+':')||!S(p.registeredCid)||!N(p.registeredGeneration)||p.registeredGeneration<1||p.ordinal!==ordinal)return;
    let e=null;
    if(p.materialized){
     // A real state exists; never fall back to a predicted location that may
     // contradict it. Only a trusted regional owner may supply actual point.
     if(typeof readPosition==='function')e=verifiedEntity(map,p,scope,await readPosition({cid:p.registeredCid,generation:p.registeredGeneration,ordinal:p.ordinal,scope,overlayRevision:p.overlayRevision}));
     }else if(p.sourceKind==='generated-npc'&&p.registeredGeneration===1&&S(p.household?.reference)){
     const plan=modelSchedule(map,origin,p,scope,extra?300:600);
     if(plan){const dto=modelPlanDto(plan,origin,p,scope);modelPlans.push(dto);
       e=modelEntity(map,origin,scope,dto)}
    }
    if(e&&seenTiles.has(map.at(e.x,e.y)?.key)){
      if(e.formalPresence)formalProjected++;else modelProjected++;entities.push(e)
    }

  }
  // Original 12 identities keep their original schedule and tile ordering.
  for(const origin of candidates){
   if(checked>=Math.min(FORMAL_SCENE_LIMIT,limits.identities))break;
   const shard=await loadShard(origin);if(!shard){missing++;continue}
   for(const ordinal of chooseForTile(shard,origin,scope)){
    if(checked>=Math.min(FORMAL_SCENE_LIMIT,limits.identities))break;
    await consider(origin,ordinal)
   }
  }
  if(limits.identities>FORMAL_SCENE_LIMIT){
   // Stable 15-game-minute selection window. All actual results still use
   // exact range/CID/current life reads and the same real legal routes.
   const extraOrigins=[...origins.values()].filter(o=>seenTiles.has(o.tileKey)).sort((a,b)=>d([a.i*width,originY(a.j)],observer.position)-d([b.i*width,originY(b.j)],observer.position)||String(a.tileKey).localeCompare(String(b.tileKey))).slice(0,9);
   for(const origin of extraOrigins)await loadShard(origin);
   const probes=await prioritizedProbes(shards,extraOrigins,scope,seen);
   for(const candidate of probes){if(checked>=limits.identities)break;await consider(candidate.origin,candidate.ordinal,true)}
  }
  if(!await sceneHead(db,scope))return fail('scene-changed-during-read');
 }catch{return fail('scene-read-unavailable')}
 return {ok:true,source:SOURCE,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,worldMs:scope.worldMs,identityBudget:limits.identities,checkedIdentities:checked,origins:candidates.length,districtReads:shards.size,missingShards:missing,
   selection:limits.identities>FORMAL_SCENE_LIMIT?'bounded-scheduled-local-cohort-v1':'original-local-cohort-v1',modelProjected,formalProjected,modelPlans,entities,writes:0,addedPopulation:0,actualEmploymentAdded:0,actualAttendancesAdded:0};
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
