// Trusted, read-only partition of the formal municipal works ledger. These are
// paired street topology changes, NOT physical bodies across a pedestrian street.
import {national,across,deep,blockKey} from '../../site/city2d-grid.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const sql=`WITH h AS MATERIALIZED (
 SELECT version,body FROM society_world WHERE singleton=1 AND (?1 IS NULL OR version=?1)
),e AS (
 SELECT command,request_id||':'||world_ms AS epoch FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
),jobs AS MATERIALIZED (
 SELECT j.key AS id,j.value AS v,j.type AS subtype FROM h,json_each(h.body,'$.works') j LIMIT 8193
)
SELECT version,epoch,json_extract(body,'$.now') AS processed,
 (SELECT json_group_array(json_object('id',id,'key',v->'key','i',v->'i','j',v->'j','slot',v->'slot',
   'kind',v->'kind','phase',v->'phase','number',v->'number','until',v->'until'))
  FROM jobs WHERE id LIKE '%-4' OR v->>'slot'=4) AS roads
 FROM h CROSS JOIN e WHERE e.command='initial-national-world' AND (?2 IS NULL OR e.epoch=?2)
 AND json_type(body,'$.format')='integer' AND body->>'format'=2 AND json_type(body,'$.now')='integer'
 AND COALESCE(json_type(body,'$.works'),'object')='object'
 AND (SELECT count(*) FROM jobs)<=8192
 AND NOT EXISTS(SELECT 1 FROM jobs WHERE subtype!='object' OR json_type(v,'$.slot') IS NOT 'integer'
 OR v->>'slot' NOT BETWEEN 0 AND 4 OR json_type(v,'$.key') IS NOT 'integer' OR id IS NOT (v->>'key')||'-'||(v->>'slot'))`;
function projectRoadRows(row,roads,at){
 const records=Object.create(null),tiles=new Set(),numbers=new Set(),signature=[];
  if(!Array.isArray(roads)||roads.length>2048)return null;
  for(const r of roads.sort((a,b)=>a.key-b.key)){
   if(!nat(r.i)||!nat(r.j)||r.i>=across||r.j+1>=deep||r.slot!==4||r.key!==blockKey(r.i,r.j)||
    r.id!==r.key+'-4'||!['walk','road'].includes(r.kind)||!['requested','building','done'].includes(r.phase)||
    !nat(r.number)||r.number===0||numbers.has(r.number)||tiles.has(r.key)||tiles.has(blockKey(r.i,r.j+1)))return null;
   if(r.phase==='done'?r.until!==null:(!nat(r.until)||r.until<=at))return null;
   tiles.add(r.key);tiles.add(blockKey(r.i,r.j+1));numbers.add(r.number);
   const {i,j,slot,kind,phase}=r;
   records[r.id]=Object.freeze({key:r.key,i,j,slot,kind,phase});
   signature.push([r.key,kind,phase]);
  }
  return Object.freeze({epoch:row.epoch,version:row.version,signature:JSON.stringify(signature),records:Object.freeze(records)});
}
// Existing trusted evidence SELECT captured the exact raw works object in
// the same SQLite snapshot as the foot and actor. Avoid a second versioned
// read racing a fast motion writer. Caller still checks immutable scope,
// topology and the final raw works/current-foot CAS. Not a browser input.
export function municipalRoadGroundFromCapturedWorks(row){
 if(!national||!nat(row?.version)||!row.version||typeof row.epoch!=='string'||!row.epoch||!nat(row.processed))return null;
 try{
  const works=row.works===null?{}:JSON.parse(row.works);
  if(!works||typeof works!=='object'||Array.isArray(works))return null;
  const entries=Object.entries(works);
  if(entries.length>8192)return null;
  const roads=[];
  for(const [id,v] of entries){
   if(!v||typeof v!=='object'||Array.isArray(v)||!nat(v.key)||!nat(v.slot)||v.slot>4||id!==v.key+'-'+v.slot)return null;
   if(v.slot===4){const {key,i,j,slot,kind,phase,number,until}=v;roads.push({id,key,i,j,slot,kind,phase,number,until:until??null})}
  }
  return projectRoadRows(row,roads,row.processed);
 }catch{return null}
}
export async function readMunicipalRoadGround(db,key=null){
 if(!national||key!==null&&(!nat(key?.worldVersion)||!key.worldVersion||typeof key.epoch!=='string'||
  !key.epoch||!nat(key.worldMs)||!nat(key.motionMs)||!nat(key.revision)))return null;
 try{
  const row=await db.prepare(sql).bind(key?.worldVersion??null,key?.epoch??null).first();
  if(!row||!nat(row.version)||!row.version||!nat(row.processed)||key&&row.processed>key.worldMs)return null;
  return projectRoadRows(row,JSON.parse(row.roads),key?.worldMs??row.processed);
 }catch{return null}
}
// Fresh map per changed road layer. Never calls syncWorks on a shared client
// map and never treats the absence of works as complete external road coverage.
export function municipalRoadHosts(db,build){
 let last;
 return async scope=>{
  const next=await readMunicipalRoadGround(db);
  if(!next){last=null;return null}
  const identity=JSON.stringify([scope.uid,scope.cid,scope.generation,next.epoch,next.signature]);
  if(last?.identity!==identity){
   last=null;
   const current=async key=>{
    const exact=await readMunicipalRoadGround(db,key);
    return !!exact&&exact.epoch===next.epoch&&exact.signature===next.signature;
   };
   const host=await build(scope,next,current);
   if(!host)return null;
   last={identity,host};
  }
  return last.host;
 };
}
