// Read-only witness adapter proposal for native-format World63 records.
// Not imported by a live service. No extra D1/migration/permission changes.
import {buildActionFence} from './world63-action-fence-contract.mjs';

export const exactWitnessSql = "WITH epoch AS ("+
 " SELECT request_id AS opening_id,world_ms AS opening_ms FROM society_receipts"+
 " WHERE actor='' AND delta=0 AND command='initial-national-world' AND ("+
 " (request_id='national-initial-world.formal.v1' AND version=1) OR"+
 " (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1"+
 ") SELECT w.version,json_extract(w.body,'$.now') AS processed_ms,"+
 " p.entity_id AS actor,json_extract(p.body,'$.cid') AS cid,json_extract(p.body,'$.generation') AS generation,"+
 " r.version AS receipt_version,epoch.opening_id,epoch.opening_ms"+
 " FROM society_world w JOIN society_entities p ON p.kind='people' AND p.entity_id=?1"+
 " JOIN society_receipts r ON r.actor=p.entity_id AND r.request_id=?2 AND r.command=?3 AND r.version=?4"+
 " JOIN epoch WHERE w.singleton=1 AND w.version=?5 AND json_extract(w.body,'$.format')=2"+
 " AND json_extract(w.body,'$.now')=?6 AND json_type(p.body,'$.cid')='text'"+
 " AND json_type(p.body,'$.generation')='integer' AND json_extract(p.body,'$.generation')>0";
export async function loadFenceWitness({db,projection,receiptRequest,serializedCommand,receiptVersion,
 verifyDurableEpoch,originalBinding=null}={}){
 if(!db||!projection||typeof receiptRequest!=='string'||typeof serializedCommand!=='string'||
    typeof verifyDurableEpoch!=='function')return null;
 try{
  const row=await db.prepare(exactWitnessSql).bind(projection.actor,receiptRequest,serializedCommand,
   receiptVersion,projection.version,projection.processedMs).first();
  if(!row||row.actor!==projection.actor||row.cid!==projection.cid||row.generation!==projection.generation||
    row.receipt_version!==receiptVersion||row.version!==projection.version||row.processed_ms!==projection.processedMs)return null;
  // A static marker + date is not proof across a same-start reset. The issuing
  // host must verify the independently obtained durable world lifetime.
  const epoch=await verifyDurableEpoch({opening:row.opening_id,when:row.opening_ms},projection);
  if(typeof epoch!=='string'||epoch!==projection.epoch)return null;
  return {actor:row.actor,cid:row.cid,generation:row.generation,epoch,version:row.version,processedMs:row.processed_ms,
   receipt:{actor:row.actor,request:receiptRequest,version:row.receipt_version,exactCommandMatch:true,originalBinding}};
 }catch{return null;}
}

export async function testSqlWitness(){
 const {default:assert}=await import("node:assert/strict");
 const {DatabaseSync}=await import("node:sqlite");
 const sql=new DatabaseSync(':memory:');
 const db={prepare(q){const stmt=sql.prepare(q);return {bind(...v){const bind=Object.fromEntries(v.map((x,k)=>['?'+(k+1),x]));return{first:async()=>stmt.get(bind)}}}}};
 sql.exec("CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);"+
   "CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id));"+
   "CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));"+
   "INSERT INTO society_world VALUES(1,18,'{\"format\":2,\"now\":250}');"+
   "INSERT INTO society_entities VALUES('people','fixture-actor-a','{\"cid\":\"fixture-cid-a\",\"generation\":2}');"+
   "INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,0);"+
   "INSERT INTO society_receipts VALUES('fixture-actor-a','fixture-request','fixture-nonreal-command',0,18,250)");
 const projection={actor:'fixture-actor-a',cid:'fixture-cid-a',generation:2,epoch:'fixture-current-lifetime',version:18,processedMs:250};
 const req={db,projection,receiptRequest:'fixture-request',serializedCommand:'fixture-nonreal-command',receiptVersion:18,
  verifyDurableEpoch:async marker=>marker.opening==='national-initial-world.formal.v2'&&marker.when===0?'fixture-current-lifetime':null};
 sql.exec('PRAGMA query_only=ON');
 const witness=await loadFenceWitness(req);
 assert.equal(witness?.version,18);
 const prove=await buildActionFence({formal:true,post:true,base:{...projection,version:17,processedMs:225},projection,
  outcome:{kind:'new',batchCommitted:true,request:req.receiptRequest,receiptVersion:18,snapshotVersion:18},witness,
  authorityScope:async()=>'c'.repeat(64)});
 assert.equal(prove?.receiptVersion,18);
 for(const patch of [
  {receiptVersion:17},{receiptRequest:'different'},{serializedCommand:'different'},
  {projection:{...projection,actor:'wrong'}},{projection:{...projection,cid:'different'}},
  {projection:{...projection,generation:3}},{projection:{...projection,version:19}},
  {projection:{...projection,processedMs:251}},{verifyDurableEpoch:async()=>null},
  {verifyDurableEpoch:async()=> 'another-world-now'}
 ])assert.equal(await loadFenceWitness({...req,...patch}),null);
 assert.equal(sql.prepare('SELECT COUNT(*) AS total FROM society_receipts').get().total,2);
 sql.close();return {mode:'Node native SQLite, synthetic readonly rows, not Workerd or Cloudflare',exactNewWitness:true,adverseCases:10,writesDuringWitness:0};
}
if(typeof process==="object"&&process.argv[1]?.endsWith('world63-action-fence-sql-witness.mjs'))console.log(JSON.stringify(await testSqlWitness()));
