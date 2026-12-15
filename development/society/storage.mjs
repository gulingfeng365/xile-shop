// Read the version and its entities in one SQLite snapshot. CAS is enforced by
// society_guard in the same batch as the bank postings and changed entities.
const arrays=['firms','npcs','cases','projects'];
export async function readState(db){
 const {results}=await db.prepare(`SELECT version,body,'' AS kind,'' AS entity_id
   FROM society_world UNION ALL SELECT revision,body,kind,entity_id FROM society_entities`).all();
 const head=results.find(r=>!r.kind);
 if(!head)return {version:0};
 const state=JSON.parse(head.body),previous=new Map();
 if(state.format===2){
  state.people=Object.create(null);
  for(const k of arrays)state[k]=[];
  for(const row of results)if(row.kind){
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
