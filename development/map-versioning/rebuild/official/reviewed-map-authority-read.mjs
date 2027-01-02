// Actual original D1 typed signed-map authority consumer. No new mint,
// DDL, account state, release publisher, authority actor selection or writes.
// Only the existing authenticated Worker may call this with env.XILE_DB
// and the exact actor/receipt independently confirmed by its sole #32 owner.
import {requirePin} from '../../../../site/city2d-map-contract.js';

const mapHeadKeys=['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const exact=(x,keys)=>x&&typeof x==='object'&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const int=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canon(x))))),n=>n.toString(16).padStart(2,'0')).join('');
// Read original world, epoch, exact raw typed head/receipt and revocations
// FROM ONE D1 statement, not independent snapshots and no caller booleans.
// The selected owner actor comes from the actual external owner confirmation;
// a head cannot nominate the actor that authorizes itself. No private players.
export const readOriginalReviewedMapAuthoritySQL=`WITH e AS (
 SELECT request_id epochId,world_ms epochAt FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), head AS (
 SELECT version worldVersion,json_extract(body,'$.now') worldMs,
 CASE WHEN json_type(body,'$.formalSignedMapAuthorityV2')='object'
 THEN json_extract(body,'$.formalSignedMapAuthorityV2') END headRaw
 FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2
)
 SELECT e.epochId,e.epochAt,h.worldVersion,h.worldMs,h.headRaw,
  CAST(unixepoch('subsec')*1000 AS INTEGER) observedRealMs,
  r.actor receiptActor,r.request_id receiptId,r.command receiptCommand,
  r.delta receiptDelta,r.version receiptVersion,r.world_ms receiptWorldMs,
  (SELECT count(*) FROM society_receipts revoked
    WHERE revoked.actor=?1 AND revoked.delta=0 AND revoked.version<=h.worldVersion
    AND CASE WHEN json_valid(revoked.command) THEN
      json_extract(revoked.command,'$.source')='original-signed-map-revocation-v1'
      AND json_extract(revoked.command,'$.type')='formalSignedMapReleaseRevocation'
      AND json_extract(revoked.command,'$.authorityDomain')='formal-official-signed-map'
      AND json_extract(revoked.command,'$.epochId')=e.epochId
      AND json_extract(revoked.command,'$.epochAt')=e.epochAt
      AND json_extract(revoked.command,'$.revokedReceipt')=r.request_id
      AND json_extract(revoked.command,'$.revokedPayloadHash')=?6
    ELSE 0 END) revokedReceiptCount
 FROM head h CROSS JOIN e JOIN society_receipts r ON r.actor=?1
 AND r.request_id=json_extract(h.headRaw,'$.receiptId')
 AND r.delta=0 AND r.version=json_extract(h.headRaw,'$.effectiveVersion')
 AND r.world_ms=json_extract(h.headRaw,'$.effectiveWorldMs')
 WHERE length(h.headRaw)<=65536 AND length(r.command)<=65536
 AND (SELECT count(*) FROM json_each(h.headRaw))=14
 AND json_valid(r.command)
 AND NOT EXISTS(SELECT 1 FROM json_each(CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END)
   GROUP BY key HAVING count(*)>1)
 AND json_extract(h.headRaw,'$.source')='original-official-signed-map-head-v2'
 AND json_extract(h.headRaw,'$.receiptActor')=?1
 AND json_extract(h.headRaw,'$.mapRevision')=?2
 AND json_extract(h.headRaw,'$.manifestHash')=?3
 AND json_extract(h.headRaw,'$.bundleHash')=?4
 AND json_extract(h.headRaw,'$.releaseId')=?5
 AND json_extract(h.headRaw,'$.receiptHash')=?6
 AND json_extract(h.headRaw,'$.epochId')=e.epochId
 AND json_extract(h.headRaw,'$.epochAt')=e.epochAt
 AND json_extract(h.headRaw,'$.effectiveVersion')<=h.worldVersion
 AND json_extract(h.headRaw,'$.effectiveWorldMs')<=h.worldMs
 AND json_extract(h.headRaw,'$.expiresWorldMs')>h.worldMs
 AND json_extract(h.headRaw,'$.expiresRealMs')>CAST(unixepoch('subsec')*1000 AS INTEGER)`;

export async function readOriginalReviewedMapAuthority(db,scope){
 try{
  const {pin:given,bundleDigest,releaseDigest,originalMapAuthorityActor,originalMapReleaseId,originalMapReceiptHash}=scope??{};
  const pin=requirePin(given);
  if(typeof db?.prepare!=='function'||!key(originalMapAuthorityActor)||!key(originalMapReleaseId)||
    !sha(bundleDigest)||!sha(releaseDigest)||!sha(originalMapReceiptHash))return null;
  const before=Date.now();
  const row=await db.prepare(readOriginalReviewedMapAuthoritySQL).bind(
    originalMapAuthorityActor,pin.revision,pin.manifestDigest,bundleDigest,originalMapReleaseId,originalMapReceiptHash).first();
  if(!row||typeof row.headRaw!=='string'||row.headRaw.length>65536||
     typeof row.receiptCommand!=='string'||row.receiptCommand.length>65536||row.revokedReceiptCount!==0)return null;
  const h=JSON.parse(row.headRaw),body=JSON.parse(row.receiptCommand);
  if(!exact(h,mapHeadKeys)||h.source!=='original-official-signed-map-head-v2'||
    !key(row.epochId)||h.epochId!==row.epochId||!int(row.epochAt)||h.epochAt!==row.epochAt||
    !int(row.worldVersion,1)||!int(row.worldMs,row.epochAt)||!int(row.observedRealMs)||
    !int(h.effectiveVersion,1)||h.effectiveVersion>row.worldVersion||
    !int(h.effectiveWorldMs,row.epochAt)||h.effectiveWorldMs>row.worldMs||
    !int(h.expiresRealMs,row.observedRealMs+1)||!int(h.expiresWorldMs,row.worldMs+1)||
    h.mapRevision!==pin.revision||h.manifestHash!==pin.manifestDigest||h.bundleHash!==bundleDigest||
    h.releaseId!==originalMapReleaseId||h.receiptActor!==originalMapAuthorityActor||!key(h.receiptId)||
    h.receiptHash!==originalMapReceiptHash||row.receiptActor!==h.receiptActor||row.receiptId!==h.receiptId||
    row.receiptDelta!==0||row.receiptVersion!==h.effectiveVersion||row.receiptWorldMs!==h.effectiveWorldMs||
    body?.source!=='original-official-signed-map-release-v2'||body.type!=='formalSignedMapRelease'||body.authorityDomain!=='formal-official-signed-map'||
    body.approved!==true||body.request!==h.receiptId||
    !['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'].every(k=>body[k]===h[k])||
    await digest(body)!==h.receiptHash)return null;
  const after=Date.now();
  if(after<before||h.expiresRealMs<=after)return null;
  return Object.freeze({originalMapHeadVerified:true,revocationVerified:true,revokedReceiptCount:0,
    pin:Object.freeze({...pin}),bundleDigest,releaseDigest,originalMapAuthorityActor,
    epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.worldVersion,worldMs:row.worldMs,
    head:Object.freeze(h),headRaw:row.headRaw,
    receipt:Object.freeze({actor:row.receiptActor,requestId:row.receiptId,command:row.receiptCommand,
      delta:row.receiptDelta,version:row.receiptVersion,worldMs:row.receiptWorldMs}),
    revocationScope:Object.freeze({source:'original-signed-map-revocation-v1',type:'formalSignedMapReleaseRevocation',
      authorityDomain:'formal-official-signed-map',actor:originalMapAuthorityActor,epochId:row.epochId,epochAt:row.epochAt,
      revokedReceipt:h.receiptId,revokedPayloadHash:h.receiptHash,maxVersion:row.worldVersion})});
 }catch{return null}
}
