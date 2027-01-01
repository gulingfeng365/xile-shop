// One world version for actor, firm, inventory, and title lookups. All
// short writes are still conditional on the same original world head.
import {readFleetWindow} from './world63-family-mobility-lookup.mjs';
import {parkingMotionKey} from './world63-vehicle-parking.mjs';
import {writeState} from './storage.mjs';

// Bounded backward compatibility for earlier callers without a selector.
// Never issue a partial answer if their entire projection will not fit.
const legacy=` UNION ALL SELECT * FROM (SELECT 'other',entity_id,revision,json_extract(body,'$.caravan')
  FROM society_entities WHERE kind='people' AND entity_id NOT IN (SELECT id FROM wanted)
   AND json_type(body,'$.caravan') IS NOT NULL AND json_type(body,'$.caravan')<>'null' LIMIT 257)`;
const sql=scoped=>`WITH wanted(id) AS (SELECT value FROM json_each(?1)),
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
 ${scoped?'':legacy}
 UNION ALL SELECT 'firms',entity_id,revision,body FROM required
  JOIN society_entities ON kind='firms' AND entity_id=CAST(required.id AS TEXT)`;

// The departure anchor stays on the title for recovery. A valid live
// sample supersedes it for occupancy only. Do not rewrite the bystander,
// mistake stale legacy data for a free bay, or copy the motion into a title.
async function movingNeighbours(db,state,ids){
 const moving=Object.entries(state.people).filter(([id,p])=>!ids.has(id)&&p.caravan?.vehicleParking?.status==='driving');
 if(!moving.length)return;
 const exists=await db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='world63_family_vehicle_live_v1'").first();
 if(!exists)return;
 const {results}=await db.prepare(`SELECT l.owner,l.vehicle_id,l.detail FROM json_each(?) j
   CROSS JOIN world63_family_vehicle_live_v1 l WHERE l.owner=j.value AND l.stage='driving'`)
  .bind(JSON.stringify(moving.map(([id])=>id))).all();
 for(const r of results){
  const c=state.people[r.owner]?.caravan,{binding,trip}=JSON.parse(r.detail);
  const point=trip?.motion?.pose;
  if(!c||r.vehicle_id!==c.vehicleInstanceId||binding?.revision!==c.vehicleParking.revision||
    binding.id!==r.vehicle_id||!trip?.motion?.key||trip.motion.key!==parkingMotionKey(c,binding.driver)||
    !Number.isSafeInteger(point?.x)||!Number.isSafeInteger(point.y)||!Number.isFinite(point.angle))
   throw Error('在途车位待核验');
  c.vehicleParking={...c.vehicleParking,pose:point};
 }
}

export async function familyFleetSnapshot(db,uids,firmIds=[],select){
 if(!Array.isArray(uids)||!uids.length||uids.some(id=>typeof id!=='string'||!id||id.trim()!==id)||
   !Array.isArray(firmIds)||firmIds.some(n=>!Number.isSafeInteger(n)||n<0))throw Error('车行业务范围无效');
 const ids=new Set(uids),previous=new Map();
 const {results}=await db.prepare(sql(!!select)).bind(JSON.stringify([...ids]),JSON.stringify(firmIds)).all();
 const head=results.find(r=>r.kind==='head'),version=head?.revision;
 const state=JSON.parse(head?.body??'null');
 if(state?.format!==2||!Number.isSafeInteger(version)||version<1)throw Error('车行世界快照不可用');
 state.people=Object.create(null);
 state.firms=[];
 if(!select&&results.filter(r=>r.kind==='other').length>256)throw Error('须指定车辆核验范围');
 function accept({kind,id,revision,body}){
  if(kind==='head')return;
  if(!Number.isSafeInteger(revision)||revision<1||revision>version)throw Error('车行实体版本不符');
  if(kind==='other'){
   const caravan=JSON.parse(body);
   if(!caravan||typeof caravan!=='object'||Array.isArray(caravan))throw Error('登记车记录不完整');
   state.people[id]={caravan};
   return;
  }
  state[kind][id]=JSON.parse(body);
  previous.set(kind+'/'+id,JSON.stringify(state[kind][id]));
 }
 results.forEach(accept);
 if(select){
  const scope=await select(state);
  const titles=Object.values(state.people).map(p=>p.caravan).filter(Boolean);
  const matches=await readFleetWindow(db,version,ids,{...scope,titles:[...titles,...(scope?.titles??[])]});
  matches.forEach(accept);
  const typed=await db.prepare("SELECT 1 enabled FROM sqlite_schema WHERE type='table' AND name='world63_family_npc_orders_v1'").first();
  if(typed){
   const peers=await readFleetWindow(db,version,ids,{...scope,titles:[...titles,...(scope?.titles??[])]},true);
   for(const peer of peers){
    if(!peer.id.startsWith('npc-economy:')||state.people[peer.id]||!Number.isSafeInteger(peer.revision)||peer.revision<0)
     throw Error('非登录主体车辆不明确');
    const caravan=JSON.parse(peer.body);
    if(!caravan||typeof caravan!=='object'||Array.isArray(caravan))throw Error('非登录主体车辆不完整');
    state.people[peer.id]={caravan};
   }
  }
 }
 await movingNeighbours(db,state,ids);
 // Append-only entities omitted from writeState are untouched. Even a
 // mutated bystander projection can never be written over its full record.
 function write(uid){
  if(!ids.has(uid)||!previous.has('people/'+uid)||!state.people[uid])throw Error('车行业务主体不符');
  return writeState(db,{...state,people:{[uid]:state.people[uid]}},version+1,previous);
 }
 return {state,version,write};
}
