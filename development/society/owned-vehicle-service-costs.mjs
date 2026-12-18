// Narrow operating-vehicle cost evidence, not firm spending or net profit.
// Only original, verified maintenance charges are covered. Refunds, private
// use allocation, stock costs and other running costs are not covered.
const budget=128, day=86400000;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const reject=code=>({ok:false,code});
const readSql=`WITH epoch AS (
 SELECT world_ms,version FROM society_receipts WHERE actor='' AND delta=0 AND
  command='initial-national-world' AND (
  (request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), scope AS (
 SELECT h.version,e.world_ms AS epoch_ms,e.version AS epoch_version,
  json_extract(p.body,'$.caravan.plate') AS plate
 FROM society_world h CROSS JOIN epoch e
 JOIN society_entities p ON p.kind='people' AND p.entity_id=?1 AND p.revision<=h.version
 WHERE h.singleton=1 AND h.version=?2 AND e.version<=h.version
  AND json_extract(h.body,'$.format')=2 AND json_extract(h.body,'$.now')=?3
  AND COALESCE(json_extract(p.body,'$.generation'),1)=1
  AND json_type(p.body,'$.caravan.plate')='text'
  AND length(json_extract(p.body,'$.caravan.plate')) BETWEEN 1 AND 48
  AND COALESCE(json_type(p.body,'$.caravan.rentedUntil'),'null')='null'
), bounded AS MATERIALIZED (
 SELECT r.request_id,r.command,r.delta,r.version,r.world_ms
 FROM society_receipts r
 WHERE r.actor=?1 AND r.delta!=0 AND r.version>?4 AND r.version<=?2
 ORDER BY r.version DESC LIMIT 129
), scoped_window AS (
 SELECT s.plate,s.epoch_ms,s.epoch_version,b.world_ms,b.version,
  CASE WHEN json_valid(b.command) THEN
    CASE WHEN json_extract(b.command,'$.type')='serviceCar' AND json_extract(b.command,'$.plate')=s.plate
      THEN b.command END
  END AS verified_scope_command,
  b.request_id,b.delta
 FROM scope s LEFT JOIN bounded b ON b.version>s.epoch_version AND b.world_ms>=s.epoch_ms
)
SELECT epoch_ms,epoch_version,world_ms,version,
 CASE WHEN verified_scope_command IS NOT NULL THEN request_id END AS request_id,
 CASE WHEN verified_scope_command IS NOT NULL THEN delta END AS delta,
 json_extract(verified_scope_command,'$.price') AS quote
 FROM scoped_window
 ORDER BY version DESC`;

// The actor UID, processed world time and revision are selected by validated
// server authority, never by browser input; this helper is not a route.
export async function readOwnedVehicleServiceCosts(db,{actorUid,worldVersion,processedWorldMs,epochVersion}={}){
 if(typeof actorUid!=='string'||!actorUid||actorUid.length>128||!natural(worldVersion)||
    !natural(processedWorldMs)||![1,2].includes(epochVersion)||worldVersion<epochVersion)
  return reject('scope-invalid');
 try{
  const {results}=await db.prepare(readSql).bind(actorUid,worldVersion,processedWorldMs,epochVersion).all();
  if(!Array.isArray(results)||!results.length||results[0].epoch_version!==epochVersion||
     !natural(results[0].epoch_ms)||results[0].epoch_ms>processedWorldMs)
   return reject('vehicle-scope-unavailable');
  const since=Math.max(results[0].epoch_ms,processedWorldMs-7*day);
  const rows=results.filter(x=>x.version!=null);
  if(rows.some(x=>!natural(x.world_ms)||x.world_ms>processedWorldMs))return reject('receipt-scope-invalid');
  if(rows.length>budget)return reject('receipt-budget-exceeded');
  const seen=new Set();let amount=0;
  for(const r of rows){
   if(r.world_ms<since||r.request_id==null)continue;
   if(typeof r.request_id!=='string'||!r.request_id||seen.has(r.request_id)||
      !Number.isSafeInteger(r.quote)||r.quote<=0||r.delta!==-r.quote)
    return reject('service-receipt-ambiguous');
   seen.add(r.request_id);amount+=-r.delta;
   if(!natural(amount))return reject('service-total-overflow');
  }
  return {ok:true,scope:'owned-vehicle-original-service-charges',worldVersion,
   sinceWorldMs:since,throughWorldMs:processedWorldMs,receiptCount:seen.size,serviceCharges:amount,
   refundNetting:false,companyAttribution:false};
 }catch{return reject('vehicle-scope-unavailable')}
}
