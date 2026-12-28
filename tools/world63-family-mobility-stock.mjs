// Restricted offline aggregate. Keep the read transaction for the whole
// scan. A production connection, writes and raw member outputs are absent.
import {DatabaseSync} from 'node:sqlite';
import {national} from '../site/city2d-grid.js';
import {readFormalSceneTopology,formalMotionContextAuthority} from '../development/society/world63-pop-formal-local-scene-feed.mjs';
import {createNationalVehicleRegister} from '../development/society/world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from '../development/society/world63-family-vehicle-feed-core.mjs';
import {offlineStockReader} from '../development/society/world63-family-vehicle-feed-stock.mjs';

export async function withStockSnapshot(file,manifestId,processStock){
 if(!national||!file||!manifestId)throw Error('需要全国地图、已审核的原库快照和清单版本');
 const sql=new DatabaseSync(file,{readOnly:true,allowExtension:false});
 try{
  sql.exec('PRAGMA query_only=ON; BEGIN');
  const pin=sql.prepare(`SELECT epoch_id epochId,epoch_at epochAt,manifest_id manifestId,w.version worldVersion,
   json_extract(w.body,'$.now') worldMs FROM world63_c38_allocation_manifest
   CROSS JOIN society_world w WHERE w.singleton=1 AND manifest_id=?`).get(manifestId);
  if(!pin)throw Error('未找到原始清单');
  // Reject missing indexes even for an empty source. Do not create one.
  for(const suffix of ['instance','plate','bay','household','npc_instance','npc_plate','npc_bay']){
   if(!sql.prepare("SELECT 1 FROM sqlite_schema WHERE type='index' AND name=?").get('world63_family_vehicle_'+suffix+'_v1'))
    throw Error('缺少原始车籍索引');
  }
  const cache=new Map();
  const db={[offlineStockReader]:familyVehicleReadAuthority,prepare(text){
   if(!cache.has(text))cache.set(text,sql.prepare(text));
   const stmt=cache.get(text);
   const bind=(...args)=>({first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})});
   return {bind,...bind()};
  }};
  const topology=await readFormalSceneTopology({XILE_DB:db},pin,formalMotionContextAuthority);
  if(!topology)throw Error('无法核实同一版本地图和发布状态');
  const {map:world}=topology;
  const source=await createNationalVehicleRegister({world,manifestId},familyVehicleReadAuthority).openStock(db,pin);
  if(!source)throw Error('快照无效');
  return await processStock(source,Object.freeze({...pin,topologyHash:topology.topologyHash}));
 }finally{sql.close()}
}
export async function readStockFile(file,manifestId){
 return withStockSnapshot(file,manifestId,async source=>{
  for(;;){
   const row=await source.advance(32);
   if(!row.ok)throw Error('车籍冲突或名册不可用，已丢弃部分统计');
   if(row.done)return row;
  }
 });
}
if(import.meta.main){
 try{console.log(JSON.stringify(await readStockFile(process.argv[2],process.argv[3])))}
 catch{console.error('未完成全国车籍统计，请核对原库只读快照、清单、索引、权属和运行环境。');process.exitCode=1}
}
