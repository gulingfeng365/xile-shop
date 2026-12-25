import {byCity,scaleOf} from '../../site/city2d-employment.js';
import {industries,towns} from '../../site/city2d-jobs.js';
import {identity} from '../../site/city2d-routine.js';

const integer=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function occupationCityParam(value){
 if(typeof value!=='string'||! /^(0|[1-9][0-9]?)$/.test(value))return null;
 const n=Number(value);
 return integer(n,0,62)&&n<towns.length?n:null
}
// The caller must have verified the existing official authenticated snapshot.
// No new identities, jobs, wages or presence may be inferred from model numbers.
export function occupationReadout(state,{city,version,worldMs}={}){
 if(!integer(city,0,62)||!integer(version,1)||!integer(worldMs)||!state?.npcs||!state?.firms)return null;
 const marketRows=byCity[city];
 if(!marketRows?.length)return null;
 const districtRows=marketRows.filter(r=>r.sector===0);
 const modelPopulation=districtRows.reduce((a,b)=>a+b.population,0);
 if(!integer(modelPopulation,1)||new Set(districtRows.map(r=>r.id)).size!==districtRows.length)return null;
 const rows=industries.map(({name:label},sector)=>{
  const relevant=marketRows.filter(r=>r.sector===sector);
  let valid=relevant.length===districtRows.length;
  let modelJobs=0, modelWorkers=0;
  for(const r of relevant){
   let values;
   try{values=scaleOf(r,state.labour)}catch{valid=false;continue}
   if(!integer(values.slots)||!integer(values.workers,0,values.slots)){valid=false;continue}
   modelJobs+=values.slots;modelWorkers+=values.workers;
  }
  const firmId=city*industries.length+sector;
  const firm=state.firms[firmId];
  let rosterCount=null;
  // The fixed NPC records are only the established legacy roster. The
  // civic-32 special slot is not a valid ordinary NPC identity. Additional
  // dynamically created firms are not counted as fixed roster members.
  if(firm?.city===city&&firm?.sector===sector){
   rosterCount=0;
   for(let role=0;role<5;role++){
    const index=firmId*5+role, actor=identity('civic-'+index);
    if(actor?.index===index&&actor.firm===firmId&&actor.city===city&&
       Object.hasOwn(state.npcs,index)&&state.npcs[index]&&typeof state.npcs[index]==='object'&&!Array.isArray(state.npcs[index]))rosterCount++;
   }
  }
  return {sector,label,modelPopulation,modelJobs:valid?modelJobs:null,modelWorkers:valid?modelWorkers:null,
   rosterCount,employedCount:null,scheduledCount:null,onDutyCount:null,unemployedCount:null,
   verified:true,source:'official-world-snapshot+market-model/fixed-roster-only',revision:version}
 });
 return {schema:'world63-occupation-readout-v1',scope:'official',city,asOfWorldMs:worldMs,worldVersion:version,
  verified:true,modelPopulation,rows}
}

// Scope the authenticated request to one city, using one indexed SQL statement
// for the head and at most 72 fixed entity records. Never scan all people.
export async function readOccupationReadout(db,{uid,city,version,processedMs,worldMs}={}){
 if(typeof uid!=='string'||!uid||!integer(city,0,62)||!integer(version,1)||
    !integer(processedMs)||!integer(worldMs,processedMs)||!db?.prepare)return null;
 const firmIds=Array.from({length:12},(_,i)=>String(city*12+i));
 const npcIds=Array.from({length:60},(_,i)=>String(city*60+i));
 const marks=n=>Array(n).fill('?').join(',');
 const sql=`WITH head AS (
  SELECT version, json_extract(body,'$.labour') AS labour
  FROM society_world WHERE singleton=1 AND version=?
   AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2
   AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=?)
 )
 SELECT version,labour,'head' kind,'' entity_id,NULL city,NULL sector FROM head
 UNION ALL
 SELECT h.version,NULL,'firms',e.entity_id,json_extract(e.body,'$.city'),json_extract(e.body,'$.sector')
 FROM head h JOIN society_entities e ON e.kind='firms' AND e.entity_id IN (${marks(firmIds.length)})
 UNION ALL
 SELECT h.version,NULL,'npcs',e.entity_id,NULL,NULL
 FROM head h JOIN society_entities e ON e.kind='npcs' AND e.entity_id IN (${marks(npcIds.length)}) AND json_type(e.body)='object'`;
 try{
  const {results}=await db.prepare(sql).bind(version,processedMs,uid,...firmIds,...npcIds).all();
  const heads=results.filter(r=>r.kind==='head');
  if(heads.length!==1||results.some(r=>r.version!==version)||results.length>73)return null;
  const state={labour:heads[0].labour==null?undefined:JSON.parse(heads[0].labour),firms:{},npcs:{}};
  for(const row of results){
   if(row.kind==='firms'&&firmIds.includes(row.entity_id))state.firms[row.entity_id]={city:row.city,sector:row.sector};
   if(row.kind==='npcs'&&npcIds.includes(row.entity_id))state.npcs[row.entity_id]={}
  }
  if(firmIds.some((id,sector)=>state.firms[id]?.city!==city||state.firms[id]?.sector!==sector))return null;
  return occupationReadout(state,{city,version,worldMs:processedMs})
 }catch{return null}
}
