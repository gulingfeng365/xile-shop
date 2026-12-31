// Server-only, read-only survey. A facade, room number, floor-key layout and
// a lawful unit are separate facts. Do not treat any count as vacancy/title.
import {wards,apartment,areaAt} from '../../site/city2d-atlas.js';
import {originY} from '../../site/city2d-region.js';
import {dwellingFloors,residentialUnits} from '../../site/city2d-residential-units.js';
import {corridorLabel} from '../../site/city2d-housing-return.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,onRoad} from '../../site/city2d-streets.js';
import {generate,validate,walk,rect} from '../../site/city2d-build-model.js';
import {cityNames} from '../../site/city2d-cities.js';
import {seats} from '../../site/city2d-nation-data.js';
import {pixelsPerKm,across,deep} from '../../site/city2d-grid.js';
import {urbanFootprint} from '../../site/city2d-nation.js';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
export const cityPhysicalStockAuthority=Symbol('server-only urban stock aggregate');
const N=n=>Number.isSafeInteger(n)&&n>=0, doorId=d=>typeof d==='string'&&/^road-[0-9]+$/.test(d), key=(d,f)=>`${d}:${f}`;
const excluded=l=>l?.use!=='residential'||l.site||l.closed||l.firm!=null||l.branch!=null||!doorId(l.plotId)||/民宿|旅馆|酒店/.test(l.name??'')||l.ruralExistingResidential||l.ruralSettlement||l.districtSettlement;
// Actual 30 named wards per city, each 12x12. No countryside or district
// infill, and *not* all of the larger procedural urbanFootprint envelope.
export function* urbanWardCells(city){
 if(!N(city)||city>=cityNames.length)throw Error('invalid city');
 for(const w of wards.slice(city*30,city*30+30)){
  if(w.city!==city)throw Error('ward ownership');
  for(let j=w.j-6;j<w.j+6;j++)for(let i=w.i-6;i<w.i+6;i++)yield {i,j,ward:w.n};
 }
}
// Frozen envelope formula is used only as a conservative search box; exact
// membership is always the current map's urbanFootprint and actual urbanCity.
// A deterministic windows cursor, no residents or allocation are created.
export function urbanEnvelopeBounds(city){
 if(!N(city)||city>=seats.length)throw Error('invalid city');const {center,area}=seats[city],aspect=1.12+(city*11%9)*.045,radius=Math.sqrt(area/Math.PI/(1+(.12**2+.06**2)/2)),reach=radius*aspect*1.18;
 return {i0:Math.max(0,Math.floor((center[0]-reach)*pixelsPerKm/840)-2),i1:Math.min(across-1,Math.ceil((center[0]+reach)*pixelsPerKm/840)+2),j0:Math.max(0,Math.floor((center[1]-reach)*pixelsPerKm/720)-2),j1:Math.min(deep-1,Math.ceil((center[1]+reach)*pixelsPerKm/720)+2)};
}
export function* urbanEnvelopeCells(city,offset=0,window=144){
 const b=urbanEnvelopeBounds(city),width=b.i1-b.i0+1,count=width*(b.j1-b.j0+1);if(!N(offset)||!N(window)||window<1||window>144||offset>=count)throw Error('invalid envelope window');
 for(let k=offset;k<Math.min(count,offset+window);k++){const i=b.i0+k%width,j=b.j0+Math.floor(k/width);yield {i,j,ward:null,outer:true}}
}
const templates=new Map();
export function reachableBeds(plan){
 if(validate(plan)||!walk(plan,420,490))return null;
 const start=49*84+42,seen=new Set([start]),queue=[start];
 for(let i=0;i<queue.length;i++){const p=queue[i],x=p%84,y=Math.floor(p/84);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,k=u+v*84;if(u<3||u>81||v<9||v>52||seen.has(k)||!walk(plan,u*10,v*10))continue;seen.add(k);queue.push(k)}}
 return plan.items.filter(b=>b.kind==='bed'&&!b.stored).filter(b=>{const [x,y,w,h]=rect(b);return queue.some(k=>{const u=k%84*10,v=Math.floor(k/84)*10,dx=Math.max(x-u,0,u-x-w),dy=Math.max(y-v,0,v-y-h),d=Math.hypot(dx,dy);return d>=8&&d<=35})}).length;
}
function templateBeds(floorKey){const p=generate(floorKey),id=JSON.stringify(p);if(!templates.has(id))templates.set(id,reachableBeds(p));return templates.get(id)}
function legalEntrance(map,tile,l){const p=tile.stops?.[l.plotId];return Array.isArray(p)&&p.slice(0,2).every(Number.isFinite)&&map.at(p[0],p[1])===tile&&!blocker('street',p[0],p[1],map,true)&&!onRoad(tile,p[0],p[1])&&pedestrianRoadPlace(tile,p[0],p[1])!=='road'}
const zero=()=>({tiles:0,urbanTiles:0,excludedNonUrbanTiles:0,ordinaryResidentialBuildings:0,excludedResidentialBuildings:0,verifiedDoorBuildings:0,visibleDwellingFloors:0,numberedRooms:0,unverifiedOrZeroRoomBuildings:0,reachableFloorKeyCandidates:0,templateIndependentBeds:0,additionalRoomNumbersWithoutIndependentInterior:0,marketListedBuildings:0,marketListedBuildingsWithCandidateFloor:0});
export function inspectUrbanWardStock(map,city,authority,{ward=null,retain=false,envelopeOffset=null,envelopeWindow=144}={}){
 if(authority!==cityPhysicalStockAuthority||!map?.at)return null;
 const counts=zero(),byDoor=new Map(),seen=new Set(),seenTiles=new Set(),market=new Map(wards.slice(city*30,city*30+30).map((_,i)=>{let unit=city*30+i;return [apartment(unit).id,unit]}));
 const outer=envelopeOffset!==null;
 for(const c of outer?urbanEnvelopeCells(city,envelopeOffset,envelopeWindow):urbanWardCells(city)){
  if(!outer&&ward!==null&&c.ward!==ward)continue;
  counts.tiles++;const tk=`${c.i},${c.j}`;if(seenTiles.has(tk))throw Error('duplicate tile');seenTiles.add(tk);
  const a=areaAt(c.i,c.j);if(outer?(a!=null||urbanFootprint(c.i,c.j)?.city!==city):(!a||a.city!==city||a.village)){counts.excludedNonUrbanTiles++;continue}
  const t=map.at(c.i*840+420,originY(c.j)+220);if(!t||t.lake||t.water||t.districtSettlement||outer&&t.urbanCity!==city){counts.excludedNonUrbanTiles++;continue}
  counts.urbanTiles++;
  for(const l of t.lots??[]){if(l.use!=='residential')continue;if(excluded(l)){counts.excludedResidentialBuildings++;continue}
   if(seen.has(l.plotId))throw Error('duplicate physical building');seen.add(l.plotId);counts.ordinaryResidentialBuildings++;
   const floors=dwellingFloors(l),units=[...residentialUnits(l)],byFloor=new Map();for(const u of units){const arr=byFloor.get(u.floor)??[];arr.push(u.room);byFloor.set(u.floor,arr)}
   counts.visibleDwellingFloors+=floors.length;counts.numberedRooms+=units.length;if(!units.length)counts.unverifiedOrZeroRoomBuildings++;
   const safe=legalEntrance(map,t,l);if(safe)counts.verifiedDoorBuildings++;
   let candidates=new Map(),access=true;
   for(const f of floors){const rooms=byFloor.get(f)??[];if(!l.tower&&f>2&&!corridorLabel(l,f-1))access=false; // current stair logic needs a corridor on each prior upper floor
    if(!safe||!access||!rooms.includes(f+'01'))continue;
    const beds=templateBeds(key(l.plotId,f));if(beds===null||beds<1)continue;candidates.set(f,{beds,rooms});counts.reachableFloorKeyCandidates++;counts.templateIndependentBeds+=beds;counts.additionalRoomNumbersWithoutIndependentInterior+=rooms.length-1;
   }
   const listed=market.get(l.plotId);if(listed!==undefined){counts.marketListedBuildings++;if(candidates.size)counts.marketListedBuildingsWithCandidateFloor++}
   if(retain)byDoor.set(l.plotId,{door:l.plotId,listed:listed??null,numberedRooms:units.length,floors:new Set(floors),candidates,safe});
  }
 }
 return {city,name:cityNames[city],scope:outer?'procedural-urban-envelope-window':'named-urban-ward-geometry-only',coveredWardCount:outer?0:ward===null?30:1,counts,byDoor};
}
// Existing legal address records only. No UID/CID, money, family, personal
// histories or raw home identifiers returned by the outward aggregate.
export const urbanRightsSQL=`WITH head AS (SELECT version,json_extract(body,'$.tick') tick FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2), epoch AS (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1), legacy AS (
 SELECT e.body,j.key field,j.value ref,head.tick FROM society_entities e CROSS JOIN head JOIN json_each(json_object('title',json_extract(e.body,'$.homeTitle'),'lease',json_extract(e.body,'$.lease'),'birth',json_extract(e.body,'$.birthHome'))) j
 WHERE e.kind IN('people','npcs') AND e.revision<=head.version AND j.type='object'
 ), refs AS (
 SELECT CASE WHEN field='title' THEN CASE WHEN json_type(ref,'$.unit')='integer' AND json_extract(ref,'$.unit') BETWEEN 0 AND 1889 AND json_type(ref,'$.serial')='integer' AND json_extract(ref,'$.serial')>0 AND json_extract(ref,'$.serial')=json_extract(body,'$.homeRevision') THEN 'title' ELSE 'unverifiedTitleHold' END WHEN field='lease' THEN CASE WHEN json_type(ref,'$.until')='integer' AND json_extract(ref,'$.until')>tick AND json_type(ref,'$.unit')='integer' AND json_extract(ref,'$.unit') BETWEEN 0 AND 1889 THEN 'activeLease' ELSE 'historicalOrUnverifiedLeaseHold' END ELSE 'birth' END kind,
 json_extract(ref,'$.home') home,json_extract(ref,'$.door') door,json_extract(ref,'$.floor') floor,CASE WHEN field='birth' THEN NULL ELSE json_extract(ref,'$.unit') END unit,NULL beds FROM legacy UNION ALL SELECT 'popResidence',json_extract(current_json,'$.homeId'),NULL,NULL,NULL,NULL FROM society_pop_members,epoch WHERE epoch_id=epoch.request_id AND epoch_at=epoch.world_ms AND json_extract(current_json,'$.homeId') IS NOT NULL
 UNION ALL SELECT 'registered',home_id,door_id,floor,NULL,verified_sleeping_places FROM world63_residential_unit_registration_v1,epoch WHERE epoch_id=epoch.request_id AND epoch_at=epoch.world_ms
 UNION ALL SELECT 'assigned',home_id,NULL,NULL,NULL,NULL FROM world63_residential_family_assignment_v1,epoch WHERE epoch_id=epoch.request_id AND epoch_at=epoch.world_ms
 ) SELECT head.version,head.tick,epoch.request_id epochId,epoch.world_ms epochAt,(SELECT json_group_array(json_object('kind',kind,'home',home,'door',door,'floor',floor,'unit',unit,'bedsAtRegistration',beds,'count',n)) FROM (SELECT kind,home,door,floor,unit,beds,count(*) n FROM refs GROUP BY kind,home,door,floor,unit,beds)) referenceGroups FROM head CROSS JOIN epoch`;
const knownKinds=['title','unverifiedTitleHold','activeLease','historicalOrUnverifiedLeaseHold','birth','popResidence','registered','assigned'];
function resolveClaims(r){const ds=new Set(),fs=new Map();let malformed=false;function take(d,f){if(!doorId(d)){malformed=true;return}ds.add(d);if(Number.isInteger(f)&&f>0&&f<=999){if(!fs.has(d))fs.set(d,new Set());fs.get(d).add(f)}}
 if(r.home!=null){let m=/^(road-\d+)(?:#([1-9]\d{0,2})0[1-4]|:([1-9]\d{0,2}))?$/.exec(r.home);if(!m){malformed=true;let a=/^(road-\d+)/.exec(r.home);if(a)take(a[1],null)}else take(m[1],Number(m[2]??m[3])||null)}
 if(r.door!=null)take(r.door,r.floor);if(r.unit!=null){if(N(r.unit)&&r.unit<wards.length)take(apartment(r.unit).id,r.floor);else malformed=true}
 return {doors:ds,floors:fs,malformed:malformed||ds.size!==1||[...fs.values()].some(s=>s.size>1)};
}
export function aggregateRights(stock,rows,authority){if(authority!==cityPhysicalStockAuthority||!stock?.byDoor||!Array.isArray(rows))return null;
 const matched=Object.fromEntries(knownKinds.map(k=>[k,0])),blocked=new Map(),registered=new Map(),assigned=new Set();let unresolved=0,ambiguous=0,knownOtherScope=0;
 for(const r of rows){if(!knownKinds.includes(r.kind)||!N(r.count)||r.count<1)return null;const c=resolveClaims(r);if(!c.doors.size){unresolved+=r.count;continue}let hits=0;for(const d of c.doors){const b=stock.byDoor.get(d);if(!b)continue;hits++;matched[r.kind]+=r.count;const floors=c.floors.get(d)??new Set(),exact=!c.malformed&&floors.size===1&&b.floors.has([...floors][0]);if(!exact)ambiguous+=r.count;
  if(r.kind==='registered'&&exact&&b.candidates.has([...floors][0]))registered.set(key(d,[...floors][0]),N(r.bedsAtRegistration)&&r.bedsAtRegistration<=4&&r.bedsAtRegistration>0?r.bedsAtRegistration:null);
  if(r.kind==='assigned'&&exact)assigned.add(key(d,[...floors][0]));
  if(r.kind!=='registered'){const set=blocked.get(d)??new Set();for(const f of exact?floors:b.candidates.keys())if(b.candidates.has(f))set.add(f);blocked.set(d,set)}
 }if(!hits)knownOtherScope+=r.count;}
 const protectedFloors=[...blocked.values()].reduce((n,s)=>n+s.size,0),registeredProtected=[...registered.keys()].filter(k=>{const i=k.lastIndexOf(':');return blocked.get(k.slice(0,i))?.has(Number(k.slice(i+1)))}).length;
 return {matchedReferenceRecords:matched,protectedCandidateFloors:protectedFloors,registeredCandidateFloors:registered.size,registeredBedsAtRegistration:[...registered.values()].every(N)?[...registered.values()].reduce((a,b)=>a+b,0):null,registeredProtectedCandidateFloors:registeredProtected,assignedExactFloors:assigned.size,ambiguousMatchedReferences:ambiguous,unresolvedGlobalReferences:unresolved,otherScopeReferences:knownOtherScope,registeredWithoutKnownHold:registered.size-registeredProtected,actualVacantUnits:null,currentResidents:null,actualBeds:null,authorizesAssignment:false};
}
export async function readUrbanWardStock(env,city,q,authority,{ward=null,envelopeOffset=null,envelopeWindow=144}={}){if(authority!==cityPhysicalStockAuthority||!env?.XILE_DB?.prepare||(!N(ward)||ward>29)&&envelopeOffset===null||!q||!N(q.worldVersion)||!N(city)||city>=cityNames.length)return null;
 try{const row=await env.XILE_DB.prepare(urbanRightsSQL).first();if(!row||row.version!==q.worldVersion||row.epochId!==q.epochId||row.epochAt!==q.epochAt||!N(row.tick))return null;const snapshot=await readResidentialWorldGeometry(env,q,residentialWorldGeometryAuthority);if(!snapshot)return null;const stock=inspectUrbanWardStock(snapshot.map,city,authority,{ward,retain:true,envelopeOffset,envelopeWindow});const rights=aggregateRights(stock,JSON.parse(row.referenceGroups),authority);if(!rights)return null;return {ok:true,readOnly:true,writes:0,epochId:q.epochId,epochAt:q.epochAt,version:q.worldVersion,tick:row.tick,geometryDigest:snapshot.geometryDigest,city:stock.city,name:stock.name,scope:stock.scope,coveredWardCount:stock.coveredWardCount,counts:stock.counts,rights,coverage:{otherUrbanEnvelope:'not-surveyed',rural:'excluded',actualHousingAllocation:false},permissions:{assignment:false,transactions:false,personDetails:false}}}catch{return null}
}
