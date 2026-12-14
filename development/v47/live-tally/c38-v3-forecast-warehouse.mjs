
import {MAP_VERSION_V3,SCOPE_V3,stationByIdV3,PHYSICAL_V3,ONLINE_V3} from './official-national-station-v3.mjs';
const H=/^[a-f0-9]{64}$/,ID=/^(?:c38-)?ref-[a-f0-9-]{36}$/,te=new TextEncoder();
const hex=x=>Array.from(new Uint8Array(x),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',te.encode(s)));
const int=(v,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const need=(x,label)=>{if(!x)throw Error('v3-warehouse:'+label);};
const encode=o=>JSON.stringify(o);
const key=c=>{
 const k=c.electionId??c.id;
 need(ID.test(k??'')&&H.test(c.planDigest??'')&&H.test(c.npcManifest??''),'contest key');
 return [k,c.planDigest,c.npcManifest];
};
function station(s,physical=false){
 const k=stationByIdV3(s,SCOPE_V3,MAP_VERSION_V3);need(k&&(!physical||k.ordinal<PHYSICAL_V3),'station');
 return k.id;
}
export function createV3ForecastWarehouse(db){
 need(db?.prepare,'missing private warehouse');
 const read=(table,k,st)=>db.prepare(`SELECT receipt,body FROM xile_c38_v3_${table} WHERE election_id=? AND plan_digest=? AND npc_manifest=?${st?' AND station=?':''}`).bind(...key(k),...(st?[st]:[])).first();
 const all=async(table,k)=>{
  const x=await db.prepare(`SELECT body FROM xile_c38_v3_${table} WHERE election_id=? AND plan_digest=? AND npc_manifest=? ORDER BY station`).bind(...key(k)).all();
  need(x.success&&Array.isArray(x.results)&&x.results.length<=PHYSICAL_V3+1,'private table read');
  return x.results.map(r=>JSON.parse(r.body));
 };
 async function frozen(table,k,st,row,clock){
  const body=encode(row),receipt=await sha(body);
  const past=await read(table,k,st);
  if(past){need(past.receipt===receipt,'conflicting finalized receipt');return;}
  const fields=[...key(k),...(st?[st]:[]),receipt,body];
  // Database clock gate is separate from workflow observation time.
  const cond=clock?.before?"CAST(unixepoch('subsec')*1000 AS INTEGER) < ?":clock?.after?"CAST(unixepoch('subsec')*1000 AS INTEGER) >= ?":"1";
  const t=clock?(clock.before??clock.after):null;
  const z=await db.prepare(`INSERT INTO xile_c38_v3_${table} SELECT ${fields.map(()=>'?').join(',')} WHERE ${cond}
     ON CONFLICT DO NOTHING`).bind(...fields,...(t===null?[]:[t])).run();
  need(z.success,'warehouse write');
  const saved=await read(table,k,st);need(saved?.receipt===receipt,'phase or receipt conflict');
 }
 async function value(table,k,st){const r=await read(table,k,st);return r?JSON.parse(r.body):null;}
 return {
  putForecast(row){const st=station(row.station,true);need(int(row.closesAt,1),'missing cutoff');return frozen('station_forecast',row,st,row,{before:row.closesAt});},
  readForecast(c,s){return value('station_forecast',c,station(s,true));},
  allForecasts(c){return all('station_forecast',c);},
  putTimeline(c,row){need(int(c.closesAt,1)&&int(row.npcFinal)&&Array.isArray(row.cumulative)&&row.cumulative.at(-1)===row.npcFinal,'unsigned timeline');return frozen('national_timeline',c,null,row,{before:c.closesAt});},
  timeline(c){return value('national_timeline',c,null);},
  putCutoff(c,row){need(int(c.closesAt,1)&&row.closureRoot===c.closureRoot&&H.test(row.closureRoot)&&int(row.cast),'missing sealed close');return frozen('cutoff',c,null,row,{after:c.closesAt});},
  cutoff(c){return value('cutoff',c,null);},
  async publishStation(c,row){
   const st=station(row.station);need(int(c.closesAt,1)&&row.verified===true&&row.closureRoot===c.closureRoot&&row.planDigest===c.planDigest&&int(row.at,c.closesAt),'uncertified station result');
   const out={station:st,publishedAt:row.at,certified:true,choices:row.choices,closureRoot:row.closureRoot};
   const existing=await value('public_station',c,st);
   if(existing){need(encode(existing.choices)===encode(out.choices)&&existing.closureRoot===out.closureRoot,'station replay changed total');return;}
   try{await frozen('public_station',c,st,out,{after:c.closesAt});}
   catch(e){const race=await value('public_station',c,st);if(!race||encode(race.choices)!==encode(out.choices)||race.closureRoot!==out.closureRoot)throw e;}
  },
  publishedStations(c){return all('public_station',c);}
 };
}
