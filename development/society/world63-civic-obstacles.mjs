// Only normalized, committed server society state participates. These two
// partitions never assert that other vehicles, closures, seats or feet are clear.
import {assemblyBounds} from '../../site/city2d-associations.js';
import {vanPosition} from '../../site/city2d-junction.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ns='civic-d1:';
const kinds=['vehicles','parked','pedestrians','closures'];
const geom=['x','y','c','s','halfLength','halfWidth','level'];
// No player table or presence join; project away aliases, slogans, passenger
// identities and membership. Missing optional arrays are empty only for this
// subsystem (the official model lazily allocates them). Null/wrong type fails.
const sql=`WITH h AS MATERIALIZED (
 SELECT version,body FROM society_world WHERE singleton=1 AND version=?1
), e AS (
 SELECT command,request_id||':'||world_ms AS id FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
)
SELECT json_extract(body,'$.now') AS processed,
 (SELECT json_group_array(json_object('id',j.value->'id','city',j.value->'city',
  'kind',j.value->'kind','start',j.value->'start','end',j.value->'end',
  'turnout',j.value->'turnout','n',CASE WHEN json_type(j.value,'$.volunteers')='array'
  THEN json_array_length(j.value,'$.volunteers') END)) FROM json_each(body,'$.assemblies') j) AS events,
 (SELECT json_group_array(json_object('index',j.value->'index','city',j.value->'city','style',j.value->'style',
  'arrive',j.value->'arrive','go',j.value->'go','cancelled',j.value->'cancelled','rush',j.value->'rush',
  'x',j.value->'node'->'x','y',j.value->'node'->'y','bar',j.value->'node'->'bars'->0,
  'key',j.value->'node'->'key')) FROM json_each(body,'$.couriers') j) AS runs
FROM h CROSS JOIN e WHERE e.command='initial-national-world' AND e.id=?2
AND json_type(body,'$.format')='integer' AND json_extract(body,'$.format')=2
AND json_type(body,'$.now')='integer'
AND COALESCE(json_type(body,'$.assemblies'),'array')='array' AND COALESCE(json_array_length(body,'$.assemblies'),0)<=256
AND COALESCE(json_type(body,'$.couriers'),'array')='array' AND COALESCE(json_array_length(body,'$.couriers'),0)<=512`;

export async function readCivicObstacles(db,key){
 if(!key||!nat(key.worldVersion)||!key.worldVersion||!nat(key.worldMs)||!nat(key.motionMs)||
  !nat(key.revision)||typeof key.epoch!=='string')return null;
 try{
  const row=await db.prepare(sql).bind(key.worldVersion,key.epoch).first();
  if(!row||!nat(row.processed)||row.processed>key.worldMs)return null;
  const events=JSON.parse(row.events),runs=JSON.parse(row.runs);
  const T=key.worldMs,vehicles=[],closures=[],ids=new Set();
  for(const e of events){
   if(!nat(e.id)||!nat(e.city)||e.city>=63||![0,1].includes(e.kind)||!nat(e.start)||
      e.start>row.processed||!nat(e.end)||e.end<e.start||!nat(e.turnout??e.n)||ids.has('e:'+e.id))return null;
   ids.add('e:'+e.id);e.turnout??=e.n;
   const b=assemblyBounds(e,T);
   if(b)closures.push({id:ns+'assembly:'+e.id,x:(b.l+b.r)/2,y:(b.t+b.b)/2,c:1,s:0,
    halfLength:(b.r-b.l)/2,halfWidth:(b.b-b.t)/2,level:'surface'});
  }
  for(const r of runs){
   if(!nat(r.city)||r.city>=63||!nat(r.index)||!nat(r.arrive)||typeof r.rush!=='boolean'||
      !['truck','van'].includes(r.style)||r.index!==r.city*60+(r.style==='truck'?41:42)||!Number.isFinite(r.x)||!Number.isFinite(r.y)||
      !Number.isFinite(r.bar)||r.bar<=0||typeof r.key!=='string'||
      (r.cancelled!==null&&typeof r.cancelled!=='boolean')||
      (r.go!==null&&(!nat(r.go)||r.go>row.processed||r.go<r.arrive||r.go>r.arrive+1250000)))return null;
   if(r.cancelled||T<r.arrive-120000||T>=r.arrive+1800000)continue;
   const node={x:r.x,y:r.y,key:r.key,bars:[r.bar]};
   const id=ns+'freight:'+r.index+':'+r.arrive;
   if(ids.has(id))return null;ids.add(id);
   const run={...r,node,go:r.go??undefined};
   // A due departure not yet committed might proceed, wait, or be cancelled.
   // Never invent a van at the extrapolated point. Close just the union of
   // possible ground positions on this actual straight, one-way freight leg.
   // All other roads remain usable. The exact surface still needs other owners.
   if(r.go===null&&T>=r.arrive){
    // Current traffic orders need not preserve past signal transitions.
    // Arrival is a conservative lower bound for any genuine departure.
    const stopped=roadVehicleFootprint(vanPosition(run,T));
    const allowed={...run,go:r.arrive};
    let lo=r.arrive,hi=T;
    if(vanPosition(allowed,hi))lo=hi;
    else while(hi-lo>1){
     const mid=lo+Math.floor((hi-lo)/2);if(vanPosition(allowed,mid))lo=mid;else hi=mid;
    }
    const edge=vanPosition(allowed,lo);
    if(!stopped||!edge||stopped.y!==edge.y||edge.x<stopped.x)return null;
    closures.push({id:id+':uncertain',x:(stopped.x+edge.x)/2,y:stopped.y,
     c:1,s:0,halfLength:stopped.halfLength+(edge.x-stopped.x)/2+1,halfWidth:stopped.halfWidth,level:'surface'});
    continue;
   }
   const pos=vanPosition(run,T);
   if(!pos)continue;
   vehicles.push({id,...roadVehicleFootprint(pos),level:'surface'});
  }
  return {vehicles,closures};
 }catch{return null}
}

export function withCivicObstacles(db,external){
 return async key=>{
  let snap;try{snap=structuredClone(await external(key))}catch{return null}
  if(!snap||Object.keys(key).some(k=>snap[k]!==key[k])||!nat(snap.version)||
     !kinds.every(k=>snap.coverage?.[k]===true&&Array.isArray(snap[k]))||
     snap.coverage?.seats!==true||!Array.isArray(snap.occupiedSeats))return null;
  const civic=await readCivicObstacles(db,key);
  if(!civic)return null;
  const own=new Map();
  for(const k of ['vehicles','closures'])for(const b of civic[k])own.set(b.id,{k,b});
  const seen=new Set();
  for(const k of kinds)for(const b of snap[k]){
   if(typeof b?.id!=='string'||!b.id.startsWith(ns))continue;
   const wanted=own.get(b.id);
   if(!wanted||wanted.k!==k||seen.has(b.id)||!geom.every(p=>wanted.b[p]===b[p]))return null;
   seen.add(b.id);
  }
  for(const k of ['vehicles','closures'])snap[k].push(...civic[k].filter(b=>!seen.has(b.id)));
  return snap;
 };
}
