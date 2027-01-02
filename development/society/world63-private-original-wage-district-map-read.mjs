// Source-only private mapping reader for #2598. No new signing authority.
// Bind verified public #2602 administrative lineage to the original native
// #2422 formalSignedMapAuthorityV2 head and existing private owner approval.
const originalReaders=new WeakMap();
export function isPrivateOriginalWageDistrictMapReader(value,db){return !!db&&originalReaders.get(value)===db;}
const lineageSHA='7eadc13fc4034a74ed7d017bf42c4abb92d172fa7d4f273b71b2877d0c301807';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const eq=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const hash=x=>sha(JSON.stringify(canon(x)));
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
const shape=(o,keys)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype)return null;const d=Object.getOwnPropertyDescriptors(o);if(Reflect.ownKeys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value')))return null;return Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])))};
const qKeys=['city','firmKey','sector','roleKey','doorId','cityId','districtId','lotId','mapRevision','manifestDigest','releaseDigest','districtDigest','worldVersion','firmRevision'];
const headKeys=['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const rowKeys=['worldVersion','worldMs','epochId','epochAt','worldBody','firmRevision','firmBody','receiptActor','receiptId','receiptBody','receiptVersion','receiptWorldMs','receiptDelta','viewerActor','viewerCid','viewerGeneration','viewerRevision','sessionExpiresAt','sessionCreatedAt'];
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
function stationSession(x,station){const s=shape(x,['source','verified','actor','tokenHash','expiresAt','createdAt']);return s&&s.source==='original-A2-session-fence-v1'&&s.verified===true&&s.actor===station&&H(s.tokenHash)&&iso(s.expiresAt)&&iso(s.createdAt)&&Date.parse(s.expiresAt)>Date.now()?s:null}
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const privateWageDistrictMapReceiptSQL=`WITH h AS (SELECT w.version worldVersion,w.body worldBody,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt
 FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2)
 SELECT h.*,f.revision firmRevision,f.body firmBody,r.actor receiptActor,r.request_id receiptId,r.command receiptBody,r.version receiptVersion,r.world_ms receiptWorldMs,r.delta receiptDelta,
 u.id viewerActor,json_extract(v.body,'$.cid') viewerCid,json_extract(v.body,'$.generation') viewerGeneration,v.revision viewerRevision,s.expires_at sessionExpiresAt,s.created_at sessionCreatedAt
 FROM h JOIN society_entities f ON f.kind='firms' AND f.entity_id=?
 JOIN society_receipts r ON r.actor=? AND r.actor=json_extract(h.worldBody,'$.formalSignedMapAuthorityV2.receiptActor')
 AND r.request_id=json_extract(h.worldBody,'$.formalSignedMapAuthorityV2.receiptId') AND r.delta=0
 JOIN sessions s ON s.token_hash=? AND s.user_id=? AND s.expires_at=? AND s.created_at=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 JOIN users u ON u.id=s.user_id JOIN society_entities v ON v.kind='people' AND v.entity_id=u.id
 WHERE CAST(unixepoch('subsec')*1000 AS INTEGER)<json_extract(h.worldBody,'$.formalSignedMapAuthorityV2.expiresRealMs') AND NOT EXISTS(SELECT 1 FROM society_receipts z WHERE z.actor=r.actor AND z.delta=0 AND z.version<=h.worldVersion
 AND json_array(json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.source'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.type'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.epochId'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.revokedPayloadHash'))=
 json_array('original-signed-map-revocation-v1','formalSignedMapReleaseRevocation','formal-official-signed-map',h.epochId,h.epochAt,r.request_id,json_extract(h.worldBody,'$.formalSignedMapAuthorityV2.receiptHash')))`;
async function validate(row,q,mapAuthorityActor,station,s){
 if(!row||row.worldVersion!==q.worldVersion||row.firmRevision!==q.firmRevision||!N(row.worldMs,row.epochAt)||!N(row.epochAt,1)||!K(row.epochId)||row.receiptActor!==mapAuthorityActor||row.receiptDelta!==0||row.viewerActor!==station||!K(row.viewerCid)||!N(row.viewerGeneration,1)||!N(row.viewerRevision,1,row.worldVersion)||row.sessionExpiresAt!==s.expiresAt||row.sessionCreatedAt!==s.createdAt)return null;
 const world=parse(row.worldBody),f=parse(row.firmBody),h=shape(world?.formalSignedMapAuthorityV2,headKeys),r=parse(row.receiptBody);
 if(!h||h.source!=='original-official-signed-map-head-v2'||!same(h,row,['epochId','epochAt'])||h.mapRevision!==q.mapRevision||h.manifestHash!==q.manifestDigest||!H(h.bundleHash)||!K(h.releaseId)||!H(h.receiptHash)||
    h.receiptActor!==mapAuthorityActor||h.receiptId!==row.receiptId||!N(h.effectiveVersion,1,row.worldVersion)||h.effectiveVersion!==row.receiptVersion||
    !N(h.effectiveWorldMs,row.epochAt,row.worldMs)||h.effectiveWorldMs!==row.receiptWorldMs||!N(h.expiresRealMs,Date.now()+1)||!N(h.expiresWorldMs,row.worldMs+1)||
    r?.source!=='original-official-signed-map-release-v2'||r.type!=='formalSignedMapRelease'||r.authorityDomain!=='formal-official-signed-map'||r.approved!==true||r.request!==h.receiptId||
    !same(r,h,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||await hash(r)!==h.receiptHash||
    f?.city!==q.city||f.sector!==q.sector||f.owner!==null||f.privateOwner===true||f.publicOffice||f.open!==true||f.sealed)return null;
 return h;
}
function exactActiveView(active,db,q,line,h){
 if(active?.db!==db||active.verified!==true||active.active!==true||active.releaseDigest!==q.releaseDigest||
    active.originalMapHeadVerified!==true||active.originalMapReceiptActor!==h.receiptActor||active.originalMapReceiptId!==h.receiptId||
    active.originalMapReceiptPayloadHash!==h.receiptHash||!same(active,h,['manifestHash','bundleHash','releaseId']))return null;
 const v=active.view,p=v?.pin;
 if(!p||p.revision!==q.mapRevision||p.manifestDigest!==q.manifestDigest||!['districtFor','hierarchy','ref','locate'].every(k=>typeof v[k]==='function')||
    v.districtFor(q.doorId)!==q.districtId||v.hierarchy(q.districtId)?.city!==line.currentCityId||v.hierarchy(q.districtId)?.state!==line.stateId||
    v.ref(q.districtId)?.digest!==line.currentDistrictDigest)return null;
 return v;
}
export async function createPrivateOriginalWageDistrictMappingRead({db,env,stationActor,mapAuthorityActor,lineageRaw,readOriginalSignedMap,readOriginalAuthSessionFence}={}){
 if(!db?.prepare||env?.XILE_DB!==db||env.XILE_OWNER_UID!==stationActor||env.SOCIETY!=='enabled'||!K(stationActor)||!K(mapAuthorityActor)||typeof lineageRaw!=='string'||![readOriginalSignedMap,readOriginalAuthSessionFence].every(x=>typeof x==='function')||
   await sha(lineageRaw)!==lineageSHA)return null;
 const data=parse(lineageRaw);if(data?.format!=='wage-reference-administrative-lineage-source-v1'||data.sourceOnly!==true||data.authorizesAnyWage!==false||data.actualCurrentOwnerMappingApproval!==null||
   data.mappingAuthorityReceiptHash!==null||data.counts?.exactAdministrativeDigests!==296||data.historicalReferenceRegionBlob!=='55c96853a7944d40389a8454f7865b5970b4b9a4')return null;
 const rows=new Map(data.rows.map(x=>[x.currentDistrictId,Object.freeze({...x})]));if(rows.size!==296)return null;
 const mapPin=Object.freeze({...data.originalMapPin});const originalDb=db;
 const read=async(q,s)=>shape(await originalDb.prepare(privateWageDistrictMapReceiptSQL).bind(q.firmKey,mapAuthorityActor,s.tokenHash,stationActor,s.expiresAt,s.createdAt).first(),rowKeys);
 const session=async owner=>stationSession(await readOriginalAuthSessionFence(owner,env,stationActor,originalDb),stationActor);
 const reader=Object.freeze({async lookup(owner,input,expectedDb){
  try{
   const q=shape(input,qKeys);if(expectedDb!==originalDb||!q||q.city!==1||q.firmKey!=='18'||q.sector!==6||q.roleKey!=='base:0'||q.doorId!=='district-1-6'||
      q.cityId!=='YD-XL-02'||!N(q.lotId,1)||q.mapRevision!==mapPin.revision||q.manifestDigest!==mapPin.manifestDigest||!H(q.releaseDigest)||!N(q.worldVersion,1)||!N(q.firmRevision,1,q.worldVersion))return null;
   const line=rows.get(q.districtId);if(!line||line.currentCityId!==q.cityId||line.currentDistrictDigest!==q.districtDigest||!H(line.adminDigest))return null;
   if(env.XILE_DB!==originalDb||env.XILE_OWNER_UID!==stationActor||env.SOCIETY!=='enabled')return null;
   // Only direct original station authority; native A2 session proof is not
   // a supplied read flag, and no delegated or applicant scope is accepted.
   const s=await session(owner);if(!s)return null;
   const original=await read(q,s),head=await validate(original,q,mapAuthorityActor,stationActor,s);if(!head)return null;
   const view=exactActiveView(await readOriginalSignedMap(owner,q,originalDb),originalDb,q,line,head);if(!view)return null;
   const lot=await view.locate(q.doorId,mapPin);
   if(lot?.id!==q.doorId||lot.district!==q.districtId||lot.source?.city!==q.city||lot.source?.sector!==q.sector||lot.source?.variant!==0||lot.source?.lotId!==q.lotId)return null;
   const mappingRevision=await hash({source:'private-wage-reference-administrative-lineage-v1',lineageSHA,line,mapReceiptHash:head.receiptHash,mapRevision:head.mapRevision});
   const mapping=Object.freeze({kind:'current-signed-district-reference-crosswalk',verified:true,current:true,cityId:q.cityId,districtId:q.districtId,
    historicalCityId:line.historicalCityId,historicalDistrictId:line.historicalDistrictId,mapRevision:q.mapRevision,mappingRevision,
    manifestDigest:q.manifestDigest,releaseDigest:q.releaseDigest,districtDigest:q.districtDigest,worldVersion:q.worldVersion,firmRevision:q.firmRevision,
    firmKey:q.firmKey,roleKey:q.roleKey,mappingAuthorityReceiptHash:head.receiptHash,expiresRealMs:Math.min(head.expiresRealMs,Date.parse(s.expiresAt))});
   if(exactActiveView(await readOriginalSignedMap(owner,q,originalDb),originalDb,q,line,head)!==view)return null;
   // Re-authenticate the original station session (same A2 cookie from its own request).
   // The last await is the same real D1 snapshot with session, current user/CID/generation,
   // exact world/firm/map receipt and map revocation predicates. Direct station role
   // is the existing original env.XILE_OWNER_UID; no boolean/private read-grant fallback.
   if(!eq(s,await session(owner))||env.XILE_DB!==originalDb||env.XILE_OWNER_UID!==stationActor||env.SOCIETY!=='enabled')return null;
   const final=await read(q,s);if(env.XILE_DB!==originalDb||env.XILE_OWNER_UID!==stationActor||env.SOCIETY!=='enabled'||!eq(original,final)||mapping.expiresRealMs<=Date.now())return null;
   return Object.freeze({db:originalDb,...mapping});
  }catch{return null;}
 }});
 originalReaders.set(reader,originalDb);return reader;
}
