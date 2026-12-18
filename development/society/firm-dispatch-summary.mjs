// Read up to eight actually retained enterprise dispatch receipts. These are
// not period-revenue numbers, inventory cost, cash balance or net profit.
const limit=8;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>integer(x)&&x>0;
const unavailable=code=>({ok:false,code});
const readSql=`SELECT h.version AS version,json_extract(f.body,'$.dispatchReceipts') AS receipts
 FROM society_world AS h
 JOIN society_entities AS f ON f.kind='firms' AND f.entity_id=?1
 WHERE h.singleton=1 AND h.version=?2 AND f.revision<=h.version
  AND json_extract(h.body,'$.format')=2
  AND json_extract(f.body,'$.owner')=?3`;

// viewerUid and revision must come from authenticated server authority, not
// request-supplied identity. Call once per current firm; never merge snapshots.
export async function readFirmDispatchSummary(db,{firmIndex,viewerUid,worldVersion}={}){
 if(!integer(firmIndex)||typeof viewerUid!=='string'||!viewerUid||viewerUid.length>128||!positive(worldVersion))
  return unavailable('scope-invalid');
 try{
  const row=await db.prepare(readSql).bind(String(firmIndex),worldVersion,viewerUid).first();
  if(!row||row.version!==worldVersion)return unavailable('snapshot-unavailable');
  if(row.receipts==null)return unavailable('no-retained-receipts');
  const receipts=JSON.parse(row.receipts);
  const report=summarizeDispatchReceipts(receipts,viewerUid);
  return report.ok?{...report,worldVersion,firmIndex}:report;
 }catch{return unavailable('snapshot-unavailable')}
}

function summarizeDispatchReceipts(receipts,viewerUid){
 if(receipts==null)return unavailable('no-retained-receipts');
 if(!Array.isArray(receipts)||receipts.length>limit)return unavailable('receipt-set-invalid');
 const seen=new Set();let income=0,expense=0,count=0;
 for(const r of receipts){
  if(!r||typeof r.owner!=='string'||!r.owner)return unavailable('receipt-set-invalid');
  // Historical ownership cannot cross a current account boundary.
  if(r.owner!==viewerUid)continue;
  if(!integer(r.at)||!integer(r.product)||!positive(r.units)||!positive(r.amount)||
     typeof r.partner!=='string'||!r.partner.trim()||
     r.direction!=='sent'&&r.direction!=='received'||
     r.direction==='received'&&!positive(r.output))
   return unavailable('receipt-set-invalid');
  const fingerprint=JSON.stringify([r.at,r.product,r.units,r.direction,r.partner,r.amount,r.output??null]);
  // No durable dispatch receipt ID exists yet. Identical entries may be a
  // duplicate or two legitimate trades; never guess or publish partial totals.
  if(seen.has(fingerprint))return unavailable('receipt-set-ambiguous');
  seen.add(fingerprint);count++;
  if(r.direction==='sent')income+=r.amount;else expense+=r.amount;
  if(!integer(income)||!integer(expense))return unavailable('receipt-total-overflow');
 }
 if(!count)return unavailable('no-retained-receipts');
 return {ok:true,scope:'retained-dispatch-only',coverage:'partial',receiptCount:count,dispatchIncome:income,dispatchExpense:expense};
}

// Reuse the same validation in the authorized model projection. Only a valid
// aggregate is exposed; a refused report does not add detail to the response.
export function ownerDispatchSummary(receipts,owner,viewerUid){
 if(typeof viewerUid!=='string'||!viewerUid||owner!==viewerUid)return;
 const report=summarizeDispatchReceipts(receipts,viewerUid);
 if(report.ok)return report;
}
