// Read-only, city-bounded adapter for the existing G07 public geometry archive.
// The map must be the already-synced map owned by the existing service planner.
// This module has no database, fetch, timer, roster or economic writer.
import index from '../../site/city2d-g07-public-assets/index.json' with {type:'json'};
import bc from '../../site/city2d-g07-public-assets/yd-bc.json' with {type:'json'};
import cg from '../../site/city2d-g07-public-assets/yd-cg.json' with {type:'json'};
import fy from '../../site/city2d-g07-public-assets/yd-fy.json' with {type:'json'};
import ht from '../../site/city2d-g07-public-assets/yd-ht.json' with {type:'json'};
import jc from '../../site/city2d-g07-public-assets/yd-jc.json' with {type:'json'};
import jh from '../../site/city2d-g07-public-assets/yd-jh.json' with {type:'json'};
import ql from '../../site/city2d-g07-public-assets/yd-ql.json' with {type:'json'};
import sy from '../../site/city2d-g07-public-assets/yd-sy.json' with {type:'json'};
import xl from '../../site/city2d-g07-public-assets/yd-xl.json' with {type:'json'};
import xl2 from '../../site/city2d-g07-public-assets/yd-xl2.json' with {type:'json'};
import yj from '../../site/city2d-g07-public-assets/yd-yj.json' with {type:'json'};
import yl from '../../site/city2d-g07-public-assets/yd-yl.json' with {type:'json'};
import {national} from '../../site/city2d-grid.js';
import {cities} from '../../site/city2d-jobs.js';
import {publicCatalogVersion,resolvePublicServiceEntrance} from './world63-g07-public-catalog.mjs';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';

export const publicFacilityGeometryReadAuthority=Symbol('public-service planner internal geometry reader');
export const publicFacilityGeometryDefinition='world63-public-facility-geometry-city-v1';
const geo='XL-GEO-1.0-rc1', source='existing-world63-map';
const shards=new Map([['YD-BC',bc],['YD-CG',cg],['YD-FY',fy],['YD-HT',ht],['YD-JC',jc],['YD-JH',jh],['YD-QL',ql],['YD-SY',sy],['YD-XL',xl],['YD-XL2',xl2],['YD-YJ',yj],['YD-YL',yl]]);
const natural=n=>Number.isSafeInteger(n)&&n>=0, positive=n=>natural(n)&&n>0;
const cityValid=n=>natural(n)&&n<63&&Boolean(cities[n]);
const key=s=>typeof s==='string'&&s.length>0&&s.length<=160&&s===s.trim();
const point=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite);
const samePoint=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const kinds=new Set(['hospital','public-university','police-station','fire-station','primary-school','lower-secondary-school','upper-secondary-school','university','graduate-school','doctoral-school']);
const floorsValid=(row)=>Array.isArray(row.floors)&&row.floors.length>=1&&row.floors.length<=3&&row.floors.every((f,i)=>f.floor===i+1&&f.room===row.id+':'+f.floor&&natural(f.workstations)&&natural(f.visitorPositions)&&f.counterRouteVerified===true&&f.stairRouteVerified===(i<row.floors.length-1?true:null));
const rowValid=(row)=>Boolean(row&&key(row.id)&&key(row.name)&&cityValid(row.city)&&row.cityId===cities[row.city].id&&row.stateId===cities[row.city].parentId&&key(row.planningDistrict)&&kinds.has(row.kind)&&['N','E','S','W'].includes(row.facing)&&point(row.door)&&point(row.approach)&&row.mapSource===source&&['city','district'].includes(row.planningCatchment?.scale)&&row.planningCatchment.id===(row.planningCatchment.scale==='city'?row.cityId:row.planningDistrict)&&floorsValid(row)&&row.operatingHours===null&&row.staffing===null&&row.effectiveCapacity===null);

function compileArchive(){
 if(!national||index.version!==publicCatalogVersion||index.geometry!==geo||index.scope!=='existing-map-geometry'||index.cities!==63||index.shards.length!==12||shards.size!==12)return null;
 const result=Array.from({length:63},()=>[]),ids=new Set(),doors=new Set(),states=new Set(),counts={};
 let totalFloors=0,counters=0,stairs=0;
 for(const entry of index.shards){
  const rows=shards.get(entry.state);
  if(states.has(entry.state)||!Array.isArray(rows)||entry.path!==entry.state.toLowerCase()+'.json'||entry.count!==rows.length)return null;
  states.add(entry.state);
  for(const row of rows){
   if(!rowValid(row)||row.stateId!==entry.state||ids.has(row.id)||doors.has(row.door.join('/')))return null;
   ids.add(row.id);doors.add(row.door.join('/'));
   counts[row.kind]=(counts[row.kind]??0)+1;
   totalFloors+=row.floors.length;counters+=row.floors.filter(f=>f.counterRouteVerified).length;stairs+=row.floors.filter(f=>f.stairRouteVerified).length;
   result[row.city].push(row);
  }
 }
 if(states.size!==12||result.some(rows=>!rows.length||rows.length>64)||ids.size!==index.mappedFacilities||totalFloors!==index.mappedFloors||counters!==index.verifiedCounterRoutes||stairs!==index.verifiedStairRoutes||index.withoutPlanningDistrict!==0||Object.keys(counts).length!==Object.keys(index.kinds).length||Object.entries(counts).some(([k,v])=>v!==index.kinds[k]))return null;
 return result;
}
let archive;
const currentArchive=()=>{if(archive===undefined)archive=compileArchive();return archive;};
const snapshotValid=q=>cityValid(q?.city)&&positive(q.worldVersion)&&natural(q.processedMs);

// Re-read the exact original spatial owner. A stale coordinate, room, floor,
// station count or verified path never becomes a current catalogue claim.
export function revalidatePublicFacilityGeometry(map,row,authority){
 if(authority!==publicFacilityGeometryReadAuthority||!rowValid(row))return null;
 try{
  const entrance=resolvePublicServiceEntrance(map,row);
  if(!entrance||!samePoint(entrance.point,row.door)||!samePoint(entrance.footApproach,row.approach))return null;
  for(const f of row.floors){
   const space=workplaceSpace(map,row.id,f.floor);
   if(!space||space.city!==row.city||space.name!==row.name||space.room!==f.room||space.top!==row.floors.length||
     space.stations.filter(s=>s.roles.length>0).length!==f.workstations||space.stations.filter(s=>s.kind==='visitor').length!==f.visitorPositions)return null;
   const route=target=>workplaceRoute(map,{plotId:space.plotId,floor:space.floor,from:{room:space.room,position:space.landing},target,others:[]});
   if(!route(space.room+'/service')||(space.stairs?Boolean(route('stairs')):null)!==f.stairRouteVerified)return null;
  }
  return copyRow(row);
 }catch{return null;}
}
function copyRow(row){
 return {id:row.id,name:row.name,kind:row.kind,city:row.city,cityId:row.cityId,stateId:row.stateId,planningDistrict:row.planningDistrict,planningCatchment:{scale:row.planningCatchment.scale,id:row.planningCatchment.id},
  door:[...row.door],approach:[...row.approach],facing:row.facing,floors:row.floors.map(f=>({floor:f.floor,room:f.room,workstations:f.workstations,visitorPositions:f.visitorPositions,counterRouteVerified:f.counterRouteVerified,stairRouteVerified:f.stairRouteVerified})),
  mapSource:source,operatingHours:null,staffing:null,effectiveCapacity:null};
}
function packet(q,rows,excluded){
 return {definition:publicFacilityGeometryDefinition,archiveVersion:publicCatalogVersion,geometryVersion:geo,city:q.city,worldVersion:q.worldVersion,processedMs:q.processedMs,
  readOnly:true,staticCatalogOnly:true,dynamicDevelopmentsIncluded:false,mappedArchiveFacilities:rows.length+excluded,
  currentVerifiedFacilities:rows.length,unverifiedArchiveFacilities:excluded,facilities:rows,
  operatingHours:null,staffing:null,effectiveCapacity:null,actualTransportCoverage:null,writes:0,authorizesEmployment:false,authorizesPay:false,authorizesDispatch:false};
}
export function readPublicFacilityGeometryCatalog(map,q,authority){
 if(authority!==publicFacilityGeometryReadAuthority||!snapshotValid(q)||!map||typeof map.at!=='function')return null;
 const rows=currentArchive()?.[q.city];if(!rows)return null;
 const valid=rows.map(row=>revalidatePublicFacilityGeometry(map,row,authority)).filter(Boolean);
 return packet(q,valid,rows.length-valid.length);
}

// The existing feed owns authentication and checks world version/head before
// returning. This whitelist rejects malformed/mismatched internal packets;
// no internal station identifiers, credentials or employment details exposed.
export function serializePublicFacilityGeometryCatalog(value,q,authority){
 if(authority!==publicFacilityGeometryReadAuthority||!snapshotValid(q)||value?.definition!==publicFacilityGeometryDefinition||value.archiveVersion!==publicCatalogVersion||value.geometryVersion!==geo||
  value.city!==q.city||value.worldVersion!==q.worldVersion||value.processedMs!==q.processedMs||value.readOnly!==true||value.staticCatalogOnly!==true||value.dynamicDevelopmentsIncluded!==false||
  value.writes!==0||value.authorizesEmployment!==false||value.authorizesPay!==false||value.authorizesDispatch!==false||value.operatingHours!==null||value.staffing!==null||value.effectiveCapacity!==null||value.actualTransportCoverage!==null||
  !Array.isArray(value.facilities)||value.facilities.length>64||value.currentVerifiedFacilities!==value.facilities.length||!natural(value.unverifiedArchiveFacilities)||value.mappedArchiveFacilities!==value.currentVerifiedFacilities+value.unverifiedArchiveFacilities)return null;
 const archiveRows=currentArchive()?.[q.city];if(!archiveRows||archiveRows.length!==value.mappedArchiveFacilities)return null;
 const byId=new Map(archiveRows.map(row=>[row.id,row])),seen=new Set();
 for(const row of value.facilities){
  if(!rowValid(row)||row.city!==q.city||seen.has(row.id)||!byId.has(row.id)||JSON.stringify(copyRow(row))!==JSON.stringify(copyRow(byId.get(row.id))))return null;
  seen.add(row.id);
 }
 return packet(q,value.facilities.map(copyRow),value.unverifiedArchiveFacilities);
}
