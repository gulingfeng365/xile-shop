// Source-only private P0-PLN geographic reference bridge. No rates, new quotes,
// contract, official signature, authority, route, deployment or write.
// The exact 296-row administrative evidence was independently recomputed from the
// same historical/current original files and current signed map manifest.
export const originalPlnWageCrosswalkAuthority=Symbol('private original geographic wage-reference owner');
export const crosswalkEvidenceSha256='2686eecc237767c8115e1c475feb84b1eb3d28fba870e701e224de9b1357b0d0';
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const enc=x=>new TextEncoder().encode(x),hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[0-9a-f]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),n=>parseInt(n,16)):null;
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',enc(x)));
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x,json=x=>JSON.stringify(canon(x)),eq=(a,b)=>json(a)===json(b),same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]),exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
function snap(x){const active=new Set();function copy(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;if(!v||typeof v!=='object'||active.has(v))throw Error('nonplain crosswalk input');active.add(v);const a=Array.isArray(v),p=Object.getPrototypeOf(v),d=Object.getOwnPropertyDescriptors(v),ks=Reflect.ownKeys(d);if(a?p!==Array.prototype:p!==Object.prototype&&p!==null)throw Error('nonplain crosswalk input');if(ks.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||k!=='length'&&!d[k].enumerable))throw Error('live crosswalk input');let z;if(a){const n=d.length.value;if(!N(n)||ks.length!==n+1)throw Error('sparse crosswalk input');z=Array.from({length:n},(_,i)=>{if(!d[String(i)])throw Error('sparse crosswalk input');return copy(d[String(i)].value)})}else z=Object.fromEntries(ks.sort().map(k=>[k,copy(d[k].value)]));active.delete(v);return Object.freeze(z)}return copy(x)}
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const originalWageCrosswalkHeadSQL="SELECT w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN ("+epochSQL+") e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const receiptSQL="SELECT actor,request_id requestId,command,delta,version,world_ms worldMs FROM society_receipts WHERE actor=? AND request_id=?";
const revocationSQL="SELECT 1 revoked FROM society_receipts r WHERE r.actor=? AND r.delta=0 AND r.version<=? AND json_array(json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.source'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochId'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedPayloadHash'))=json(?) LIMIT 1";
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const roleKey=x=>typeof x==='string'&&/^base:[0-4]$/.test(x);
const mapFields=['mapRevision','manifestHash','bundleHash','releaseId','directoryHash'];
const deploymentFields=['deploymentId','versionId','entryModuleHash','runtimeModuleHash','workerModuleHash'];
const scopeFields=['source','stationUid','formalDatabaseHash','approvalId','approvalHash','keyGrantId','keyGrantHash','evidenceHash','crosswalkHash','roleCodebookHash','citySourcesHash','historicalModelHash','use','districtIds','roleRefs',...mapFields,...deploymentFields,'epochId','epochAt','effectiveVersion','effectiveWorldMs','expiresWorldMs','expiresRealMs'];
const headFields=['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const queryFields=['cityId','districtId','sector','roleKey'];
const recordRef=(sector,role)=>String(sector)+':'+role;
const validQuery=q=>exact(q,queryFields)&&K(q.cityId)&&K(q.districtId)&&N(q.sector)&&q.sector<12&&roleKey(q.roleKey);
const mapHeadValid=(m,h)=>exact(m,headFields)&&m.source==='original-official-signed-map-head-v2'&&same(m,h,['epochId','epochAt'])&&K(m.receiptActor)&&K(m.receiptId)&&H(m.receiptHash)&&N(m.effectiveVersion,1)&&m.effectiveVersion<=h.worldVersion&&N(m.effectiveWorldMs,h.epochAt)&&m.effectiveWorldMs<=h.worldMs&&N(m.expiresRealMs,Date.now()+1)&&N(m.expiresWorldMs,h.worldMs+1);
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
// No ordinary player endpoint. Source callbacks must be supplied by the genuine
// existing private reference owner + actual native map/release and station owner.
// Station signing authority for this crosswalk is separate from map grants and wage policy.
export async function createPrivatePlnWageCrosswalk({db,evidenceBytes,approvedCrosswalkKey,readCurrentNativeMap,readOriginalCrosswalkApproval,authorizeExistingOwner},a){
 if(a!==originalPlnWageCrosswalkAuthority||!db?.prepare||typeof evidenceBytes!=='string'||await sha(evidenceBytes)!==crosswalkEvidenceSha256||![readCurrentNativeMap,readOriginalCrosswalkApproval,authorizeExistingOwner].every(f=>typeof f==='function'))return null;
 const key=snap(approvedCrosswalkKey);
 if(key?.source!=='original-approved-private-wage-crosswalk-key-v1'||!K(key.stationUid)||!K(key.keyId)||!H(key.publicKey)||!H(key.formalDatabaseHash)||!K(key.keyGrantId)||!H(key.keyGrantHash))return null;
 const evidence=snap(JSON.parse(evidenceBytes)),cross=evidence.crosswalkRows,roleRows=evidence.roleRows,artifact=evidence.signedMapArtifact;
 if(evidence.schema!=='world63-pln-wage-crosswalk-evidence-v1'||evidence.formalAuthority!==false||evidence.publicWageOutput!==false||evidence.approvedRateRows.length!==0||cross.length!==296||roleRows.length!==60||new Set(cross.map(r=>r.districtId)).size!==296||new Set(cross.map(r=>r.historicalDistrictId)).size!==296||new Set(roleRows.map(r=>recordRef(r.sector,r.roleKey))).size!==60)return null;
 // Reconstruct the original nested field ordering before hashing source artifact JSON (canonical snap sorts keys).
 const crossRaw=JSON.parse(evidenceBytes).crosswalkRows,rolesRaw=JSON.parse(evidenceBytes).roleRows,cityRaw=JSON.parse(evidenceBytes).citySources;
 if(await sha(JSON.stringify(crossRaw))!==evidence.crosswalkHash||await sha(JSON.stringify(rolesRaw))!==evidence.roleReference.roleCodebookHash||await sha(JSON.stringify(cityRaw))!==evidence.citySourcesHash)return null;
 const historicalModelHash=await sha(json({geography:evidence.historicalGeography,citySourcesHash:evidence.citySourcesHash,source:evidence.roleReference.sourceSha256,summary:evidence.roleReference.summarySha256,originalInputs:evidence.roleReference.originalModelInputs}));
 const byDistrict=new Map(cross.map(x=>[x.districtId,x])),byRole=new Map(roleRows.map(x=>[recordRef(x.sector,x.roleKey),x])),verifiedViews=new WeakMap;
 const originalDb=db;
 async function geometry(ownerContext,query){
  const n=await readCurrentNativeMap(ownerContext,query,originalDb);
  if(!n||n.db!==originalDb||n.source!=='original-native-signed-map-crosswalk-snapshot-v1'||!n.view||!Object.isFrozen(n.view)||!Object.isFrozen(n.view.manifest)||!Object.isFrozen(n.view.manifest.districts)||typeof n.view.ref!=='function'||typeof n.view.hierarchy!=='function'||!n.view.manifest.districts.every(Object.isFrozen))return null;
  const v=n.view,p=v.pin,r=n.release;
  if(!r||r.source!=='original-current-formal-signed-map-authority-v2'||r.originalMapHeadVerified!==true||!same(r,artifact,mapFields)||p?.revision!==artifact.mapRevision||p?.manifestDigest!==artifact.manifestHash||v.manifest.sourceRevision!==evidence.historicalGeography.originalMapInputRef||v.manifest.sourceManifestDigest!==evidence.historicalGeography.sourceManifestDigest||v.manifest.sourceGeometryVersion!==evidence.historicalGeography.sourceGeometryVersion||v.manifest.seams!==evidence.historicalGeography.seams)return null;
  const live=snap(n.activeDeployment);
  if(live?.source!=='original-verified-official-deployment-tuple-v1'||!deploymentFields.every(k=>K(live[k]))||live.workerModuleHash!==evidence.officialDeploymentObservation.modules.find(m=>m.n==='worker.js').sha||live.runtimeModuleHash!==evidence.officialDeploymentObservation.modules.find(m=>m.n==='world63-map296-runtime.mjs').sha||live.entryModuleHash!==evidence.officialDeploymentObservation.modules.find(m=>m.n==='world63-map296-entry.mjs').sha||!same(live,artifact,mapFields))return null;
  // Only exact original immutable view can reuse verified geographic bytes.
  // The native map owner must provide the real manifest bytes once, not a client digest or regenerated row list.
  if(!verifiedViews.has(v)){
   if(typeof n.manifestText!=='string'||await sha(n.manifestText)!==artifact.manifestHash||!eq(JSON.parse(n.manifestText),v.manifest)||v.manifest.districts.length!==296)return null;
   const refs=new Map(v.manifest.districts.map(x=>[x.id,x]));
   if(refs.size!==296||cross.some(x=>{const m=refs.get(x.districtId),h=v.hierarchy(x.districtId);return !m||m.adminDigest!==x.adminDigest||m.city!==x.cityId||m.state!==x.stateId||h?.city!==x.cityId||h?.state!==x.stateId||v.ref(x.districtId)?.digest!==m.digest}))return null;
   verifiedViews.set(v,artifact.manifestHash)
  }
  const row=byDistrict.get(query.districtId);if(!row||row.cityId!==query.cityId||v.hierarchy(row.districtId)?.city!==row.cityId||v.hierarchy(row.districtId)?.state!==row.stateId)return null;
  return {view:v,row,release:snap(r),deployment:live};
 }
 async function actualMap(h,geo){
  const m=parse(h.exactWorldBody)?.formalSignedMapAuthorityV2;if(!mapHeadValid(m,h)||!same(m,geo.release,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId'])||m.receiptActor!==geo.release.originalMapReceiptActor||m.receiptId!==geo.release.originalMapReceiptId||m.receiptHash!==geo.release.originalMapReceiptPayloadHash)return null;
  const receipt=await get(db,receiptSQL,m.receiptActor,m.receiptId),b=parse(receipt?.command);
  if(!receipt||receipt.delta!==0||receipt.version!==m.effectiveVersion||receipt.worldMs!==m.effectiveWorldMs||b?.source!=='original-official-signed-map-release-v2'||b.type!=='formalSignedMapRelease'||b.authorityDomain!=='formal-official-signed-map'||b.approved!==true||!same(b,m,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||b.directoryHash!==artifact.directoryHash||await sha(json(b))!==m.receiptHash||!same(b.stationApproval,geo.deployment,['deploymentId','entryModuleHash','runtimeModuleHash','workerModuleHash']))return null;
  if(await get(db,revocationSQL,m.receiptActor,h.worldVersion,JSON.stringify(['original-signed-map-revocation-v1','formalSignedMapReleaseRevocation','formal-official-signed-map',h.epochId,h.epochAt,m.receiptId,m.receiptHash])))return null;
  return snap({head:m,receipt})
 }
 async function approval(ownerContext,query,h,geo){
  const raw=await readOriginalCrosswalkApproval(ownerContext,query,originalDb),g=snap(raw),p=g.payload;
  if(g.source!=='original-station-private-wage-crosswalk-approval-v1'||g.verified!==true||g.keyId!==key.keyId||unhex(g.signature)?.length!==64||g.revocationStatus?.source!=='original-native-wage-crosswalk-revocation-status-v1'||g.revocationStatus.verifiedNotRevoked!==true||!H(g.revocationStatus.originalAuthorityHeadHash)||!exact(p,scopeFields)||p.source!=='original-formal-wage-geography-reference-scope-v1'||p.stationUid!==key.stationUid||p.formalDatabaseHash!==key.formalDatabaseHash||p.keyGrantId!==key.keyGrantId||p.keyGrantHash!==key.keyGrantHash||!K(p.approvalId)||!H(p.approvalHash)||g.revocationStatus.approvalId!==p.approvalId||g.revocationStatus.approvalHash!==p.approvalHash||p.use!=='private-P0-PLN-planning-reference-only'||p.evidenceHash!==crosswalkEvidenceSha256||p.crosswalkHash!==evidence.crosswalkHash||p.roleCodebookHash!==evidence.roleReference.roleCodebookHash||p.citySourcesHash!==evidence.citySourcesHash||p.historicalModelHash!==historicalModelHash||!same(p,geo.release,mapFields)||!same(p,geo.deployment,deploymentFields)||!same(p,h,['epochId','epochAt'])||!N(p.effectiveVersion,1)||p.effectiveVersion>h.worldVersion||!N(p.effectiveWorldMs,h.epochAt)||p.effectiveWorldMs>h.worldMs||!N(p.expiresWorldMs,h.worldMs+1)||!N(p.expiresRealMs,Date.now()+1)||!Array.isArray(p.districtIds)||!p.districtIds.length||new Set(p.districtIds).size!==p.districtIds.length||!p.districtIds.every(x=>byDistrict.has(x))||!p.districtIds.includes(query.districtId)||!Array.isArray(p.roleRefs)||!p.roleRefs.length||new Set(p.roleRefs).size!==p.roleRefs.length||!p.roleRefs.every(x=>byRole.has(x))||!p.roleRefs.includes(recordRef(query.sector,query.roleKey)))return null;
  const pub=await crypto.subtle.importKey('raw',unhex(key.publicKey),'Ed25519',false,['verify']);
  if(!await crypto.subtle.verify('Ed25519',pub,unhex(g.signature),enc(json(['original-wage-geography-reference-scope-v1',key.keyId,p]))))return null;
  return g;
 }
 async function readCurrentSignedDistrictMapping(ownerContext,input){
  try{
   const q=snap(input);if(!validQuery(q)||!byRole.has(recordRef(q.sector,q.roleKey))||await authorizeExistingOwner(ownerContext,q,Object.freeze({phase:'before-private-crosswalk-read',db:originalDb}))!==true)return null;
   const h=snap(await get(db,originalWageCrosswalkHeadSQL)),geo=await geometry(ownerContext,q);
   if(!h||!geo||!N(h.worldVersion,1)||!N(h.worldMs,h.epochAt)||JSON.stringify(parse(h.exactWorldBody))!==h.exactWorldBody)return null;
   const map=await actualMap(h,geo),approvalProof=await approval(ownerContext,q,h,geo);if(!map||!approvalProof)return null;
   const latest=await geometry(ownerContext,q);
   if(!latest||latest.view!==geo.view||!eq(latest.release,geo.release)||!eq(latest.deployment,geo.deployment)||!eq(h,await get(db,originalWageCrosswalkHeadSQL))||!eq(map,await actualMap(h,latest))||!eq(approvalProof,await approval(ownerContext,q,h,latest)))return null;
   const mapping=Object.freeze({kind:'current-signed-district-reference-crosswalk',verified:true,current:true,cityId:q.cityId,districtId:q.districtId,historicalCityId:geo.row.historicalCityId,historicalDistrictId:geo.row.historicalDistrictId,mapRevision:artifact.mapRevision,mappingRevision:await sha(json([crosswalkEvidenceSha256,evidence.crosswalkHash,evidence.roleReference.roleCodebookHash,approvalProof.payload,approvalProof.signature,map.head.receiptHash,geo.deployment]))});
   if(await authorizeExistingOwner(ownerContext,q,Object.freeze({phase:'final-private-crosswalk-read',db:originalDb,mapping,approvalId:approvalProof.payload.approvalId,approvalHash:approvalProof.payload.approvalHash,worldVersion:h.worldVersion,epochId:h.epochId,actualMapReceiptId:map.head.receiptId}))!==true||Date.now()>=approvalProof.payload.expiresRealMs)return null;
   const finalGeo=await geometry(ownerContext,q);
   if(!finalGeo||finalGeo.view!==geo.view||!eq(finalGeo.release,geo.release)||!eq(finalGeo.deployment,geo.deployment)||!eq(map,await actualMap(h,finalGeo))||!eq(approvalProof,await approval(ownerContext,q,h,finalGeo))||!eq(h,await get(db,originalWageCrosswalkHeadSQL))||Date.now()>=approvalProof.payload.expiresRealMs)return null;
   return mapping;
  }catch{return null}
 }
 // #2414 final exact private owner callback. No ordinary player route or reference rates returned here.
 async function authorizeExistingReference(ownerContext,q,mapping){const latest=await readCurrentSignedDistrictMapping(ownerContext,q);return !!latest&&eq(latest,mapping)}
 return Object.freeze({readCurrentSignedDistrictMapping,authorizeExistingReference,coverage:Object.freeze({districts:296,baseRoles:60,extendedUnpriced:144,formalPolicyRows:0})});
}
