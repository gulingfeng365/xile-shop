// Private read-only source. Three genuine city-0 roster members by default; eight only in the private
// explicit v2 candidate, on their
// mapped home-to-work leg, at home, or in the workplace. Echoing a clock key is not
// authentication: only the regional owner may supply it, never an HTTP client.
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,routinePhase} from '../../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {shiftMs} from '../../site/city2d-jobs.js';
const original=Object.freeze([1,21,36]);
const recovered=Object.freeze([0,1,5,21,28,31,36,51]);
// Off by default. Unlike v1/v2 this is ONE independently surveyed evening actor, not a superset.
const afterWork=Object.freeze([28]);
const eveningDoors={work:'district-0-5:1',shop:'district-0-6:1',home:'road-966293246:1'};
const rosterFor=version=>version===3?afterWork:version===2?recovered:version===1?original:null;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const sameFields=(a,b,fields)=>fields.every(p=>a[p]===b[p]);
const fields=['x','y','c','s','level','halfLength','halfWidth'];
const extent=8.25; // same ground footprint as registered walking feet
const groups=['vehicles','parked','pedestrians','closures'];

// Bounded fixed NPC and employer pairs, one epoch and one committed head.
// No player table and no raw text, savings, private addresses or social data.
// Positive positions require the surveyed base topology; do not guess around
// later works, new frontages, absences, timetable overrides or group events.
const sqlFor=(indices,evening=false)=>`WITH sample(idx) AS (VALUES${indices.map(i=>`(${i})`).join(',')}), epoch AS (
 SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
), head AS MATERIALIZED(SELECT version,body FROM society_world WHERE singleton=1 AND version=?1)
SELECT i.idx AS idx${evening?",json_extract(n.body,'$.plan.visit') AS choice":''} FROM head h CROSS JOIN epoch e CROSS JOIN sample i
JOIN society_entities n ON n.kind='npcs' AND n.entity_id=CAST(i.idx AS TEXT)
JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(i.idx/5 AS TEXT)
WHERE e.command='initial-national-world' AND (e.request_id||':'||e.world_ms)=?2
 AND e.world_ms<=json_extract(h.body,'$.now') AND json_type(h.body,'$.now')='integer'
 AND json_extract(h.body,'$.now')<=?3 AND json_extract(h.body,'$.tick')=?4
 AND json_extract(h.body,'$.format')=2 AND json_type(n.body)='object'
 AND n.revision BETWEEN 1 AND h.version AND f.revision BETWEEN 1 AND h.version
 AND json_extract(f.body,'$.city')=0 AND json_extract(f.body,'$.sector')=i.idx/5
 AND json_type(f.body,'$.open')='true' AND json_extract(f.body,'$.sealed')=0
 AND json_type(n.body,'$.skill')='integer' AND json_type(n.body,'$.trust')='integer'
 AND json_type(n.body,'$.tram') IS NULL AND json_type(n.body,'$.armory.case') IS NULL
 AND COALESCE(json_extract(n.body,'$.knockedOutUntil'),0)<=json_extract(h.body,'$.now')
 AND COALESCE(json_extract(n.body,'$.coverUntil'),0)<=?4
 AND json_type(h.body,'$.routines."civic-'||i.idx||'"') IS NULL
 AND NOT EXISTS(SELECT 1 FROM json_each(h.body,'$.assemblies') a
  WHERE json_extract(a.value,'$.end')>?3 AND EXISTS(
   SELECT 1 FROM json_each(a.value,'$.volunteers') v WHERE v.value=i.idx))
 AND NOT EXISTS(SELECT 1 FROM json_each(h.body,'$.works'))
 AND NOT EXISTS(SELECT 1 FROM json_each(h.body,'$.development'))
 AND NOT EXISTS(SELECT 1 FROM society_entities g WHERE g.kind='firms' AND
  json_extract(g.body,'$.city')=0 AND json_array_length(g.body,'$.sites')>0)
 ${evening?`AND json_extract(h.body,'$.now')>=?3-1000
 AND json_type(n.body,'$.household')='integer' AND json_extract(n.body,'$.household')=11
 AND json_type(n.body,'$.plan.visit')='text' AND json_extract(n.body,'$.plan.visit') IN ('home','clinic','visit')
 AND EXISTS(SELECT 1 FROM society_entities store WHERE store.kind='firms' AND store.entity_id='6'
  AND store.revision BETWEEN 1 AND h.version AND json_extract(store.body,'$.city')=0
  AND json_extract(store.body,'$.sector')=6 AND json_type(store.body,'$.open')='true' AND json_extract(store.body,'$.sealed')=0)`:''}
 ORDER BY i.idx`;

export function createCommuterFootReader(db,version=1){
 const indices=rosterFor(version);
 if(!indices)return async()=>null;
 const evening=version===3,sql=sqlFor(indices,evening);
 let map;
 return async function read(key,bounds){
  if(!national||!key||!nat(key.worldVersion)||!key.worldVersion||!nat(key.worldMs)||
    !nat(key.motionMs)||!nat(key.revision)||typeof key.epoch!=='string')return null;
  if(bounds&&(!['left','top','right','bottom'].every(k=>Number.isFinite(bounds[k]))||
    bounds.left>bounds.right||bounds.top>bounds.bottom))return null;
  try{
   const census=async()=>(await db.prepare(sql).bind(key.worldVersion,key.epoch,key.worldMs,
    Math.floor(key.worldMs/shiftMs)).all()).results;
   const rows=await census();
   if(rows?.length!==indices.length||rows.some((r,i)=>r.idx!==indices[i]))return null;
   const firms=[],bodies=[];
   map??=expand(region(simulate(0)),0,()=>{});
   for(const idx of indices){
    const p=identity('civic-'+idx),phase=routinePhase(p,key.worldMs).index;
    if(evening){
     if(phase<2||phase>5||(phase>=4&&rows[0].choice!=='home'))return null;
    }else if(phase!==0&&phase!==1&&phase!==7)return null; // Other legs need separate route evidence.
    const f=firms[p.firm]??={open:true,sealed:0,crew:[]};f.crew[p.slot]={index:idx,id:p.id,...(evening?{plan:{visit:rows[0].choice}}:{})};
    const q=locate(map,p,key.worldMs,firms,{},evening);
    if(!q||q.id!==p.id||typeof q.room!=='string')return null;
    if(evening){
     const src=map.venues.get(q.room.split(':')[0]),dest=map.venues.get(q.entrance?.split(':')[0]);
     // Only the mapped workplace, actual store, and its roster residence.
     // No fallback to an unverified informal return/clinic/visitor path.
     if(q.room!=='street'){
      const room=phase===2?eveningDoors.work:phase===5?eveningDoors.home:eveningDoors.shop;
      if(q.room!==room||(phase===5&&src?.use!=='residential'))return null;
     }else if(!q.speech?.actuallyWalking||(phase===2?q.entrance!==eveningDoors.shop:
       phase!==4||q.entrance!==eveningDoors.home||dest?.use!=='residential'))return null;
    }
    if(q.room!=='street')continue;
    if((!evening&&!q.commuting)||!Number.isFinite(q.x)||!Number.isFinite(q.y))return null;
    const tile=map.at(q.x,q.y);
    if(!tile||blocker('street',q.x,q.y,map,true)||pedestrianRoadPlace(tile,q.x,q.y)==='road')return null;
    if(bounds&&(q.x+extent<bounds.left||q.y+extent<bounds.top||
      q.x-extent>bounds.right||q.y-extent>bounds.bottom))continue;
    bodies.push({id:p.id,x:q.x,y:q.y,c:1,s:0,halfLength:extent,halfWidth:extent,level:'surface'});
   }
   if(evening&&JSON.stringify(await census())!==JSON.stringify(rows))return null;
   return {...key,partition:'city0-roster-commuters-v'+version,complete:false,pedestrians:bodies};
  }catch{return null}
 };
}

// Compose with, never substitute for, a trusted complete external snapshot.
// Do not let an actor alias turn a real NPC foot into an excluded player foot.
export function withCommuterFeet(db,external,version=1){
 const indices=rosterFor(version);
 if(!indices)return async()=>null;
 const reserved=new Set(indices.map(i=>'civic-'+i));
 const read=createCommuterFootReader(db,version);
 return async key=>{
  try{
   const snap=structuredClone(await external(key));
   if(!snap||!sameFields(snap,key,Object.keys(key))||!nat(snap.version)||
    !groups.every(k=>snap.coverage?.[k]===true&&Array.isArray(snap[k]))||
    snap.coverage.seats!==true||!Array.isArray(snap.occupiedSeats))return null;
   const part=await read(key);if(!part)return null;
   const expected=new Map(part.pedestrians.map(b=>[b.id,b])),seen=new Set();
   for(const k of groups)for(const b of snap[k])if(reserved.has(b?.id)){
    const wanted=expected.get(b.id);
    if(k!=='pedestrians'||!wanted||seen.has(b.id)||Object.hasOwn(b,'actor')||
      !sameFields(b,wanted,fields))return null;
    seen.add(b.id);
   }
   snap.pedestrians.push(...part.pedestrians.filter(b=>!seen.has(b.id)));
   return snap;
  }catch{return null}
 };
}
