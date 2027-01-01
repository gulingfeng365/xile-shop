// Read the version and its entities in one SQLite snapshot. CAS is enforced by
// society_guard in the same batch as the bank postings and changed entities.
const arrays=['firms','npcs','cases','projects'];
export async function readState(db,gearSchema){
 // Only the admitted armory request has an explicit 0/1 schema answer.
 // Other callers and every CAS retry keep the independent schema read.
 // Optional additive schema; no table means the original world behavior.
 const typed=gearSchema===0||gearSchema===1?{ok:gearSchema}:await db.prepare("SELECT 1 ok FROM sqlite_master WHERE type='table' AND name='society_npc_economic_principals'").first();
 const suffix=typed?.ok===1?` UNION ALL SELECT actor_revision,actor_json,'__formal_npc_housing',principal_key FROM society_npc_economic_principals WHERE json_type(actor_json,'$.homeTitle')='object' OR (json_type(actor_json,'$.lease')='object' AND json_extract(actor_json,'$.lease.until')>(SELECT json_extract(body,'$.tick') FROM society_world WHERE singleton=1))`:'';
 const {results}=await db.prepare(`SELECT version,body,'' AS kind,'' AS entity_id
   FROM society_world UNION ALL SELECT revision,body,kind,entity_id FROM society_entities${suffix}`).all();
 const head=results.find(r=>!r.kind);
 if(!head)return {version:0};
 const state=JSON.parse(head.body),previous=new Map();
 if(typed?.ok===1)Object.defineProperty(state,'formalNpcHousing',{value:results.filter(r=>r.kind==='__formal_npc_housing').map(r=>JSON.parse(r.body)),enumerable:false});
 if(state.format===2){
  state.people=Object.create(null);
  for(const k of arrays)state[k]=[];
  for(const row of results)if(row.kind&&row.kind!=='__formal_npc_housing'){
   state[row.kind][row.entity_id]=JSON.parse(row.body);
   previous.set(row.kind+'/'+row.entity_id,row.body)
  }
 }
 return {version:head.version,state,previous}
}
export function writeState(db,s,version,previous=new Map()){
 const head={...s,format:2},changes=[],batch=[];
 for(const kind of [...arrays,'people']){
  delete head[kind];
  for(const [id,value] of Object.entries(s[kind]||[])){
   const body=JSON.stringify(value);
   if(previous.get(kind+'/'+id)!==body)changes.push([kind,id,body])
  }
 }
 // Entity ids are append-only. Closures retain an address and history.
 for(let i=0;i<changes.length;i+=180){
  batch.push(db.prepare(`INSERT OR REPLACE INTO society_entities(kind,entity_id,revision,body)
   SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),?,json_extract(value,'$[2]')
   FROM json_each(?)`).bind(version,JSON.stringify(changes.slice(i,i+180))))
 }
 batch.push(db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').bind(version,JSON.stringify(head)));
 return batch
}
