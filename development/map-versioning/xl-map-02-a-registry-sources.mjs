// Explicit read adapters over existing owner-supplied public records, not a
// replacement map generator. Whitelist geometry/IDs only; no private unit,
// household, tenant, individual, formal title, or operating data.
import {routes} from '../../site/city2d-nation-data.js';
import {stops} from '../../site/city2d-transit.js';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[2]>0&&p[3]>0;
const category=value=>({residential:'residential',education:'education',healthcare:'healthcare',retail:'retail',office:'office',civic:'civic',
 industrial:'industrial',industry:'industrial',factory:'industrial',workshop:'industrial',transport:'transport'})[value]??'other';
const point=p=>({type:'Point',frame:'world-units',coordinates:[...p]});
const rectangle=p=>({type:'Rectangle',frame:'world-units',coordinates:[...p]});
const row=(id,kind,category,districtIds,geometry,districtCoverage,evidenceStatus)=>({id,kind,category,districtIds,geometry,districtCoverage,evidenceStatus});
const catalogue=(owner,scope,sourceCommit,sourceRevision,records)=>({owner,scope,sourceCommit,sourceRevision,records});
function entries(id,district,kind,footprint,entrance){
 const p=[];
 if(rect(footprint))p.push(row(id,'building',kind,[district],rectangle(footprint),'mapped-district','source-map-geometry'));
 if(pt(entrance))p.push(row(id,'public-entrance',kind,[district],point(entrance),'mapped-district','source-map-marker'));
 return p;
}
export function adaptResidentialPublicDirectory(publicDirectory,{sourceCommit,sourceRevision}={}){
 if(publicDirectory?.scope!=='source-map-public-residential-building-geometry'||!Array.isArray(publicDirectory.rows))throw Error('C public directory required');
 return catalogue('C-residential',publicDirectory.scope,sourceCommit,sourceRevision,publicDirectory.rows.flatMap(x=>
   entries(x.id,x.district,'residential',x.footprintRectWorld,x.sourceEntrance)));
}
export function adaptNonresidentialSurvey(survey,{sourceCommit,sourceRevision}={}){
 if(survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||!Array.isArray(survey.districts))
   throw Error('D public source survey required');
 return catalogue('D-nonresidential',survey.scope,sourceCommit,sourceRevision,survey.districts.flatMap(d=>d.buildings.flatMap(x=>
   entries(x.id,d.district,category(x.use),x.footprintRectWorld,x.originalDoorWorld))));
}
export function adaptPublicAccessInventory(inventory,{sourceCommit,sourceRevision}={}){
 if(!Array.isArray(inventory)||inventory.length!==296)throw Error('B national district access inventory required');
 return catalogue('B-public-access','existing-one-block-district-door-inventory',sourceCommit,sourceRevision,inventory.flatMap(d=>d.doors.flatMap(x=>
   pt(x.origin)?[row(x.id,'public-entrance',category(x.use),[d.districtId],point(x.origin),'mapped-district',
    x.status==='local-road-edge'?'local-road-edge':'source-map-marker')]:[])));
}
// Source route IDs identify the original polylines, not newly derived segment
// or vehicle IDs. Spatial tile references are shared load dependencies, never
// exact route-through-district proof or actual operation.
export function readSourceRoadCatalogue(manifest,{sourceCommit=manifest.sourceRevision}={}){
 const reader=createMapManifestReader(manifest),q={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
 const index=reader.readMapManifest(q),districts=new Map();
 for(const s of index.shards){
   const payload=reader.readMapShard({...q,shardId:s.shardId,digest:s.digest});
   for(const t of payload.tiles)for(const id of t.roads??[]){
     const found=districts.get(id)??new Set();found.add(s.districtId);districts.set(id,found);
   }
 }
 const records=routes.map(([_tier,_box,path,id])=>{
   const deps=districts.get(id),vertexIds=new Set(path.map(districtAtKm).filter(Boolean));
   const districtIds=deps?[...deps]:[...vertexIds];
   return row(id,'road-segment','road',districtIds,{type:'LineString',frame:'XL-KM-SE-1',coordinates:structuredClone(path)},
     deps?'shared-load-dependency-only':districtIds.length?'source-vertex-only':'unknown-district','source-route-catalogue');
 });
 return catalogue('original-road-catalogue','city2d-nation-data-existing-route-ids',sourceCommit,manifest.sourceRevision,records);
}
// Original transit stop directory provides source tile coordinates; public
// map marker ID is taken only from actual tile.stops, not the stop name. Map
// markers and boarding/operation are different. The selected public source
// rows can be passed for bounded scope, default all existing directory rows.
export function readSourceTransitMarkers(map,{sourceRevision,sourceCommit=sourceRevision,sourceRows=[...stops.values()]}={}){
 if(typeof map?.at!=='function'||!Array.isArray(sourceRows))throw Error('Existing public stop map required');
 const cells=new Set(),seen=new Map(),unverified={noMarker:0,unresolvedDistrict:0,invalidSource:0};
 for(const s of sourceRows){
   if(!Number.isSafeInteger(s?.i)||!Number.isSafeInteger(s?.j)){unverified.invalidSource++;continue}
   const key=s.i+','+s.j;if(cells.has(key))continue;cells.add(key);
   const tile=map.at(s.i*width+300,originY(s.j)+200);
   let found=false;
   for(const [id,marker] of Object.entries(tile?.stops??{})){
     if(!Array.isArray(marker)||!pt(marker.slice(0,2)))continue;
     let kind=null,cat;
     if(id==='stop'+tile.key&&marker[2]==='公交站'&&marker[3]==='查看公交站牌'){kind='bus-stop';cat='bus'}
     else if(id==='metro-'+tile.key){
       if(marker[3]==='进站乘地铁'){kind='metro-station';cat='metro'}
       else if(['进入铁路候车厅','进入高铁候车厅'].includes(marker[3])){kind='rail-station';cat='rail'}
       else if(marker[3]==='进入航站楼'){kind='airport-terminal';cat='air'}
       else if(typeof marker[3]==='string'&&marker[3].includes('候船')){kind='ferry-terminal';cat='water'}
     }
     if(!kind)continue;found=true;
     const p=marker.slice(0,2),district=districtAtKm(p.map(x=>x/pixelsPerKm));
     if(!district)unverified.unresolvedDistrict++;
     const r=row(id,kind,cat,district?[district]:[],point(p),district?'mapped-district':'unknown-district','source-map-marker');
     const key=kind+'\0'+id,old=seen.get(key);
     if(old&&JSON.stringify(old)!==JSON.stringify(r))throw Error('Original station geometry conflict '+id);
     seen.set(key,r);
   }
   if(!found)unverified.noMarker++;
 }
 return {catalogue:catalogue('original-transit-marker-catalogue','existing-map-stop-marker-ids',sourceCommit,sourceRevision,[...seen.values()]),
   coverage:{sourceRows:sourceRows.length,uniqueSourceCells:cells.size,verifiedMarkers:seen.size,unverified}};
}
// Optional B exact surveyed original bus curb / metro transfer records.
// No inferred curb ID when the original spec supplied null.
export function adaptSurveyedTransferEndpoints(endpoints,{sourceCommit,sourceRevision}={}){
 const records=new Map();
 for(const x of endpoints){
   const b=x?.bus,m=x?.metro;
   if(b?.surveyedCurbId&&pt(b.point)){
     const d=districtAtKm(b.point.map(x=>x/pixelsPerKm));
     const r=row(b.surveyedCurbId,'bus-curb','bus',d?[d]:[],point(b.point),d?'mapped-district':'unknown-district','surveyed-curb');
     const key='bus-curb\0'+r.id,old=records.get(key);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw Error('Surveyed curb duplicate conflict');
     records.set(key,r);
   }
   if(m?.id&&pt(m.point)){
     const d=districtAtKm(m.point.map(x=>x/pixelsPerKm));
     const r=row(m.id,'metro-station','metro',d?[d]:[],point(m.point),d?'mapped-district':'unknown-district','source-map-marker');
     const key='metro-station\0'+r.id,old=records.get(key);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw Error('Surveyed metro duplicate conflict');
     records.set(key,r);
   }
 }
 return catalogue('B-transfer-endpoints','existing-surveyed-curb-and-metro-entry',sourceCommit,sourceRevision,[...records.values()]);
}

export function adaptDevelopmentObjects(objects,{sourceCommit,sourceRevision}={}){
 return catalogue('original-development-sites','existing-source-development-site-stop-boxes',sourceCommit,sourceRevision,objects.flatMap(x=>
   x?.scope==='source-map-development-site-only'&&rect(x.geometry?.stopBox)?[row(x.id,'development-site','civic',[x.districtId],
     rectangle(x.geometry.stopBox),'mapped-district','source-map-marker')]:[]));
}
