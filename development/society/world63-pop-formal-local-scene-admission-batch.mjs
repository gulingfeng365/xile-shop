// Bounded, public model-only D1 read batch. Both reviewed admission readers
// still construct/decode their own exact queries. No general database proxy,
// user-selected SQL, writes, materialization, presence, interaction or retry.
export async function batchPublicVisualAdmissionReads(db,jobs,read){
 if(typeof db?.batch!=='function'||!Array.isArray(jobs)||jobs.length>12||typeof read!=='function')throw Error('visual-admission-batch-unavailable');
 if(!jobs.length)return [];
 const getError=()=>Error('visual-admission-batch-unavailable');
 const slots=jobs.map(job=>{
  const slot={job,prepared:false,bound:false,first:false,failed:false,statement:null,settle:null};
  let ready;slot.ready=new Promise(resolve=>{ready=resolve});
  const reject=()=>{slot.failed=true;throw getError()};
  // Deliberately support only the two already-reviewed compact SELECT shapes.
  // Actual D1 statements are prepared and bound on the original database.
  const facade=Object.freeze({prepare(sql){
   if(slot.prepared||typeof sql!=='string'||sql.includes(';')||
    !(job.B?.append?sql.startsWith('WITH required_schema(name,type) AS (VALUES '):
      sql.startsWith('SELECT r.origin_district,r.ranges_json,p.approval_id,p.plan_hash,p.world_version,1 ok,')))return reject();
   slot.prepared=true;
   let statement;try{statement=db.prepare(sql)}catch{return reject()}
   return Object.freeze({bind(...params){
    if(slot.bound)return reject();slot.bound=true;
    try{statement=statement.bind(...params)}catch{return reject()}
    return Object.freeze({first(){
     if(slot.first)return reject();slot.first=true;slot.statement=statement;
     // Hold the existing reader at precisely its first SELECT until D1
     // returns the one transaction's result at this statement's position.
     return new Promise(resolve=>{slot.settle=resolve;ready()});
    }});
   }});
  }});
  slot.done=Promise.resolve().then(()=>read(facade,job)).then(result=>{ready();return result},()=>{slot.failed=true;ready();return null});
  return slot;
 });
 const settleNone=()=>{for(const s of slots)s.settle?.(null)};
 try{
  await Promise.all(slots.map(s=>s.ready));
  if(slots.some(s=>s.failed||s.prepared&&!s.first))throw getError();
  const active=slots.filter(s=>s.first);
  if(active.length){
   const batch=await db.batch(active.map(s=>s.statement));
   if(!Array.isArray(batch)||batch.length!==active.length||batch.some(x=>x?.success!==true||!Array.isArray(x.results)||x.results.length>1||
    x.results.some(row=>!row||typeof row!=='object'||Array.isArray(row))||x.meta?.changed_db===true||Number(x.meta?.changes??0)>0))throw getError();
   for(let i=0;i<active.length;i++){
    const s=active[i],row=batch[i].results[0]??null;
    // In this exact no-position-reader public path, materialized legacy
    // identities cannot produce a visual model plan. Omit before the global
    // member reader; do not imply a verified model position. The final
    // occupied-ordinal fence also remains mandatory for subsequent races.
    s.settle(!s.job.B?.append&&row?.stored===1?null:row);
   }
  }
  const output=await Promise.all(slots.map(s=>s.done));
  if(slots.some(s=>s.failed))throw getError();
  return output;
 }catch{
  // An unavailable batch or malformed subresult is not evidence of an empty
  // street. x1 catches the exception and serves scene-read-unavailable.
  // Every pending reader is released; no chained fallback/extra DB request.
  settleNone();await Promise.all(slots.map(s=>s.done));throw getError();
 }
}
