// One read snapshot for short household transactions. The official fleet
// still sees every existing title and used lot for uniqueness and parking.
// Never fetch unrelated population, project, court or employment records.
import {writeState} from './storage.mjs';

const sql=`WITH wanted(id) AS (SELECT value FROM json_each(?1)),
 actors AS (
  SELECT entity_id,revision,body FROM wanted
  JOIN society_entities ON kind='people' AND entity_id=wanted.id),
 required(id) AS (
  SELECT json_extract(body,'$.firm') FROM actors
  UNION SELECT json_extract(body,'$.caravan.city')*12+7 FROM actors
  UNION SELECT json_extract(body,'$.caravan.city')*12+8 FROM actors
  UNION SELECT value FROM json_each(?2))
 SELECT 'head' kind,'' id,version revision,body FROM society_world WHERE singleton=1
 UNION ALL SELECT 'people',entity_id,revision,body FROM actors
 UNION ALL SELECT 'other',entity_id,revision,json_extract(body,'$.caravan')
  FROM society_entities WHERE kind='people' AND entity_id NOT IN (SELECT id FROM wanted)
   AND json_type(body,'$.caravan') IS NOT NULL AND json_type(body,'$.caravan')<>'null'
 UNION ALL SELECT 'firms',entity_id,revision,body FROM required
  JOIN society_entities ON kind='firms' AND entity_id=CAST(required.id AS TEXT)`;

export async function familyFleetSnapshot(db,uids,firmIds=[]){
 if(!Array.isArray(uids)||!uids.length||uids.some(id=>typeof id!=='string'||!id||id.trim()!==id)||
   !Array.isArray(firmIds)||firmIds.some(n=>!Number.isSafeInteger(n)||n<0))throw Error('车行业务范围无效');
 const ids=new Set(uids),previous=new Map();
 const {results}=await db.prepare(sql).bind(JSON.stringify([...ids]),JSON.stringify(firmIds)).all();
 const head=results.find(r=>r.kind==='head'),version=head?.revision;
 const state=JSON.parse(head?.body??'null');
 if(state?.format!==2||!Number.isSafeInteger(version)||version<1)throw Error('车行世界快照不可用');
 state.people=Object.create(null);
 state.firms=[];
 for(const {kind,id,revision,body} of results){
  if(kind==='head')continue;
  if(!Number.isSafeInteger(revision)||revision<1||revision>version)throw Error('车行实体版本不符');
  if(kind==='other'){
   const caravan=JSON.parse(body);
   if(!caravan||typeof caravan!=='object'||Array.isArray(caravan))throw Error('登记车记录不完整');
   state.people[id]={caravan};
   continue;
  }
  state[kind][id]=JSON.parse(body);
  previous.set(kind+'/'+id,JSON.stringify(state[kind][id]));
 }
 // Append-only entities omitted from writeState are untouched. Even a
 // mutated bystander projection can never be written over its full record.
 function write(uid){
  if(!ids.has(uid)||!previous.has('people/'+uid)||!state.people[uid])throw Error('车行业务主体不符');
  return writeState(db,{...state,people:{[uid]:state.people[uid]}},version+1,previous);
 }
 return {state,version,write};
}
