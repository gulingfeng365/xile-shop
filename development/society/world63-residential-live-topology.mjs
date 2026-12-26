// Independent server-only read of the same current public geometry fields
// and map factory as the formal local-scene owner. No actor/presence reads.
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
export const residentialWorldGeometryAuthority=Symbol('residential public map owner');
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,N=n=>Number.isSafeInteger(n)&&n>=0,parse=x=>{try{return JSON.parse(x)}catch{return null}};
const SQL=`SELECT w.version,json_extract(w.body,'$.now') processedMs,epoch.request_id epochId,epoch.world_ms epochAt,json_type(w.body,'$.works') worksType,json_extract(w.body,'$.works') works,
 json_type(w.body,'$.development') developmentType,json_extract(w.body,'$.development') development,
 (SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),
  'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),
  'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0) fronts FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) epoch WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
let mapCache;
async function sceneMap(row){
 if(![null,'object','array'].includes(row.worksType)||![null,'object'].includes(row.developmentType))return null;
 const works=row.works?parse(row.works):{},development=row.development?parse(row.development):{},fronts=parse(row.fronts);
 if(row.works&&!works||row.development&&!development||!Array.isArray(fronts)||fronts.length>1200)return null;
 // Only public geometry fields; a second cache can never cross an epoch.
 const raw=JSON.stringify([row.epochId,row.epochAt,works,development,fronts]);
 if(raw.length>800000)return null;
 if(mapCache?.raw===raw)return mapCache;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
 const topologyRevision=parseInt(digest.slice(0,12),16),map=expand(region(simulate(0)),0,()=>{});
 map.syncWorks(works);map.syncSites(development);
 if(fronts.length){
  const max=Math.max(...fronts.map(f=>f.firm));if(!N(max)||max>5000)return null;
  const list=Array.from({length:max+1},()=>({sites:[]}));
  for(const f of fronts){
   if(!N(f.firm)||!N(f.city)||f.city>=63||!S(f.name)||!Array.isArray(f.sites)||f.sites.length>200||f.sites.some(i=>!N(i)||i>50000))return null;
   list[f.firm]={...f,sites:f.sites}
  }map.syncFronts(list);
 }
 return mapCache={raw,digest,topologyRevision,map};
}
export async function readResidentialWorldGeometry(env,q,authority){
 if(authority!==residentialWorldGeometryAuthority||!env?.XILE_DB?.prepare||!q||!N(q.worldVersion)||!N(q.epochAt)||!S(q.epochId))return null;
 const transparent=q.clockTransparent===true;
 try{const read=()=>env.XILE_DB.prepare(SQL).first(),before=await read();if(!before||!N(before.version)||(transparent?before.version<q.worldVersion:before.version!==q.worldVersion)||before.epochId!==q.epochId||before.epochAt!==q.epochAt||!N(before.processedMs))return null;
 const mapped=await sceneMap(before),after=await read();if(!mapped||!after||!N(after.version)||!N(after.processedMs)||(transparent?after.version<before.version||after.processedMs<before.processedMs:before.version!==after.version||before.processedMs!==after.processedMs)||before.epochId!==after.epochId||before.epochAt!==after.epochAt||before.worksType!==after.worksType||before.developmentType!==after.developmentType||before.works!==after.works||before.development!==after.development||before.fronts!==after.fronts)return null;
 return {epochId:q.epochId,epochAt:q.epochAt,worldVersion:after.version,worldMs:after.processedMs,map:mapped.map,geometryDigest:mapped.digest,source:'same-public-scene-map-factory-no-actor-position'};
 }catch{return null}
}

// Read-only final fence for a previously verified public map. The caller
// batches this exact SELECT with the legal rights SELECT in one D1 read
// transaction. No map is rebuilt and no source field is omitted.
export function residentialWorldGeometryFenceStatement(db,authority){
 return authority===residentialWorldGeometryAuthority&&db?.prepare?db.prepare(SQL):null;
}
export async function residentialWorldGeometryFenceFromRow(row,q,authority){
 if(authority!==residentialWorldGeometryAuthority||!row||!q||!N(q.worldVersion)||!N(q.worldMs)||!N(q.epochAt)||!S(q.epochId)||!N(row.version)||!N(row.processedMs)||row.version<q.worldVersion||row.processedMs<q.worldMs||row.epochId!==q.epochId||row.epochAt!==q.epochAt||![null,'object','array'].includes(row.worksType)||![null,'object'].includes(row.developmentType))return null;
 const works=row.works?parse(row.works):{},development=row.development?parse(row.development):{},fronts=parse(row.fronts);
 if(row.works&&!works||row.development&&!development||!Array.isArray(fronts)||fronts.length>1200||fronts.some(f=>!N(f.firm)||f.firm>5000||!N(f.city)||f.city>=63||!S(f.name)||!Array.isArray(f.sites)||f.sites.length>200||f.sites.some(i=>!N(i)||i>50000)))return null;
 const raw=JSON.stringify([row.epochId,row.epochAt,works,development,fronts]);if(raw.length>800000)return null;
 const geometryDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
 return {epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,worldMs:row.processedMs,geometryDigest,source:'same-public-geometry-fields-single-d1-read-snapshot'};
}
