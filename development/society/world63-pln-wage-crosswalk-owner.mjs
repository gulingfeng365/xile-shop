// Source-only private P0-PLN geographic reference bridge. No rates, new quotes,
// contract, official signature, authority, route, deployment or write.
// The exact 296-row administrative evidence was independently recomputed from the
// same historical/current original files and current signed map manifest.
import {readOriginalFormalMapAuthority,originalFormalMapAuthority} from './world63-original-formal-map-authority-r1254.mjs';
export const originalPlnWageCrosswalkAuthority=Symbol('private original geographic wage-reference owner');
export const crosswalkEvidenceSha256='82ee720fa6eea8046f73417671f143ddbb98676d4549744f6bc176ece49ad1f2';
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
const mapGrantFields=['source','grantId','stationUid','formalDatabaseHash','mapKeyId','mapPublicKey','rootKeyId','epochId','epochAt',...mapFields,'entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId','operations','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs','originalStationScopeApprovalId','originalStationScopeApprovalHash'];
const mapApprovalFields=['operation','requestId','stationUid','formalDatabaseHash','epochId','epochAt','worldVersion','worldMs','exactWorldBodyHash',...mapFields,'entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId','originalReleaseApprovalId','originalReleaseApprovalHash','stationSigningGrantId','stationSigningGrantHash','expiresRealMs','expiresWorldMs','predecessorReceipt','predecessorHash'];
const deploymentFields=['deploymentId','versionId','entryModuleHash','runtimeModuleHash','workerModuleHash'];
const scopeFields=['source','stationUid','formalDatabaseHash','approvalId','approvalHash','keyGrantId','keyGrantHash','evidenceHash','crosswalkHash','roleCodebookHash','citySourcesHash','historicalModelHash','use','districtIds','roleRefs',...mapFields,...deploymentFields,'epochId','epochAt','effectiveVersion','effectiveWorldMs','expiresWorldMs','expiresRealMs'];
// This registry deliberately has NO installer in this source-only candidate.
// A separate reviewed native station-root/map owner composer must be the sole
// writer, using its original private brand, immutable binding and real signed
// root receipt. No exported symbol, supplied key or callback can register it.
// Current deployed station has no such root grant or bound native caller.
const nativeOwners=new WeakMap;
const nativeOwnerFor=env=>{try{const db=env?.XILE_DB,o=db&&nativeOwners.get(db);return o&&Object.isFrozen(o)&&o.env===env&&o.db===db&&o.stationUid===env.XILE_OWNER_UID?o:null}catch{return null}};
const rootHeadFields=['source','stationUid','formalDatabaseHash','rootKeyId','rootPublicKey','receiptId','receiptHash','epochId','epochAt','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const crosswalkHeadFields=['source','stationUid','formalDatabaseHash','rootReceiptId','rootReceiptHash','keyGrantId','keyGrantHash','keyGrantReceiptId','keyGrantReceiptHash','receiptId','receiptHash','epochId','epochAt','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const grantScopeFields=['source','stationUid','formalDatabaseHash','rootReceiptId','rootReceiptHash','rootKeyId','keyGrantId','keyId','publicKey','evidenceHash','crosswalkHash','roleCodebookHash','citySourcesHash','historicalModelHash','use','districtIds','roleRefs',...mapFields,...deploymentFields,'epochId','epochAt','effectiveVersion','effectiveWorldMs','expiresWorldMs','expiresRealMs','originalStationScopeApprovalId','originalStationScopeApprovalHash'];
const sameHeadTime=(p,h)=>N(p.effectiveVersion,1)&&p.effectiveVersion<=h.worldVersion&&N(p.effectiveWorldMs,h.epochAt)&&p.effectiveWorldMs<=h.worldMs&&N(p.expiresWorldMs,h.worldMs+1)&&N(p.expiresRealMs,Date.now()+1)&&same(p,h,['epochId','epochAt']);
const signed=async(publicKey,signature,payload)=>H(publicKey)&&unhex(signature)?.length===64&&crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',unhex(publicKey),'Ed25519',false,['verify']),unhex(signature),enc(json(payload)));
async function exactReceipt(db,h,actor,id,hash,source,type,domain){
 if(!K(actor)||!K(id)||!H(hash))return null;
 const r=await get(db,receiptSQL,actor,id),b=parse(r?.command);
 if(!r||r.actor!==actor||r.requestId!==id||r.delta!==0||!N(r.version,1)||r.version>h.worldVersion||!N(r.worldMs,h.epochAt)||r.worldMs>h.worldMs||!b||b.source!==source||b.type!==type||b.authorityDomain!==domain||b.approved!==true||!same(b,h,['epochId','epochAt'])||await sha(json(b))!==hash)return null;
 return snap({r,b});
}
const revoked=async(db,h,actor,id,hash,source,type,domain)=>!!await get(db,revocationSQL,actor,h.worldVersion,JSON.stringify([source,type,domain,h.epochId,h.epochAt,id,hash]));
async function actualStationRoot(owner,h){
 const db=owner.db,root=owner.root,p=parse(h.exactWorldBody)?.formalStationRootAuthorityV1;
 // The original station root key is pinned in a genuine private native owner,
 // never derived from a DB row, own signature, caller option or callback.
 if(!Object.isFrozen(root)||!exact(p,rootHeadFields)||p.source!=='original-station-root-authority-head-v1'||p.stationUid!==owner.stationUid||!same(p,root,['stationUid','formalDatabaseHash','rootKeyId','rootPublicKey','receiptId','receiptHash','epochId','epochAt'])||!H(p.rootPublicKey)||!K(p.rootKeyId)||!H(p.formalDatabaseHash)||!sameHeadTime(p,h))return null;
 const proof=await exactReceipt(db,h,p.stationUid,p.receiptId,p.receiptHash,'original-station-root-authority-receipt-v1','formalStationRootAuthority','formal-station-root-authority');
 if(!proof||!same(proof.b,p,['stationUid','formalDatabaseHash','rootKeyId','rootPublicKey','epochId','epochAt','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||proof.r.version!==p.effectiveVersion||proof.r.worldMs!==p.effectiveWorldMs||await revoked(db,h,p.stationUid,p.receiptId,p.receiptHash,'original-station-root-revocation-v1','formalStationRootRevocation','formal-station-root-authority'))return null;
 return snap({head:p,proof});
}
const headFields=['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const queryFields=['cityId','districtId','sector','roleKey'];
const recordRef=(sector,role)=>String(sector)+':'+role;
const validQuery=q=>exact(q,queryFields)&&K(q.cityId)&&K(q.districtId)&&N(q.sector)&&q.sector<12&&roleKey(q.roleKey);
const mapHeadValid=(m,h)=>exact(m,headFields)&&m.source==='original-official-signed-map-head-v2'&&same(m,h,['epochId','epochAt'])&&K(m.receiptActor)&&K(m.receiptId)&&H(m.receiptHash)&&N(m.effectiveVersion,1)&&m.effectiveVersion<=h.worldVersion&&N(m.effectiveWorldMs,h.epochAt)&&m.effectiveWorldMs<=h.worldMs&&N(m.expiresRealMs,Date.now()+1)&&N(m.expiresWorldMs,h.worldMs+1);
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
// No ordinary player endpoint. The only valid activation is a reviewed native
// composer registering a privately branded owner in nativeOwners. Until then,
// always fail closed, even with a structurally valid self-signed key/callback.
// Do not add a public installer merely to make this source pass an activation test.
export async function createPrivatePlnWageCrosswalk({env,evidenceBytes}={},a){
 const owner=nativeOwnerFor(env);
 if(a!==originalPlnWageCrosswalkAuthority||!owner||typeof evidenceBytes!=='string'||await sha(evidenceBytes)!==crosswalkEvidenceSha256)return null;
 const db=owner.db,readCurrentNativeMap=owner.readCurrentNativeMap,authorizeExistingOwner=owner.authorizeExistingOwner;
 if(!db?.prepare||![readCurrentNativeMap,authorizeExistingOwner,owner.verifyOriginalNativeMapSource].every(f=>typeof f==='function'))return null;
 const evidence=snap(JSON.parse(evidenceBytes)),cross=evidence.crosswalkRows,roleRows=evidence.roleRows,artifact=evidence.signedMapArtifact;
 if(evidence.schema!=='world63-pln-wage-crosswalk-evidence-v1'||evidence.formalAuthority!==false||evidence.publicWageOutput!==false||evidence.approvedRateRows.length!==0||cross.length!==296||roleRows.length!==60||new Set(cross.map(r=>r.districtId)).size!==296||new Set(cross.map(r=>r.historicalDistrictId)).size!==296||new Set(roleRows.map(r=>recordRef(r.sector,r.roleKey))).size!==60)return null;
 // Reconstruct the original nested field ordering before hashing source artifact JSON (canonical snap sorts keys).
 const crossRaw=JSON.parse(evidenceBytes).crosswalkRows,rolesRaw=JSON.parse(evidenceBytes).roleRows,cityRaw=JSON.parse(evidenceBytes).citySources;
 if(await sha(JSON.stringify(crossRaw))!==evidence.crosswalkHash||await sha(JSON.stringify(rolesRaw))!==evidence.roleReference.roleCodebookHash||await sha(JSON.stringify(cityRaw))!==evidence.citySourcesHash)return null;
 const historicalModelHash=await sha(json({geography:evidence.historicalGeography,citySourcesHash:evidence.citySourcesHash,source:evidence.roleReference.sourceSha256,summary:evidence.roleReference.summarySha256,originalInputs:evidence.roleReference.originalModelInputs}));
 const byDistrict=new Map(cross.map(x=>[x.districtId,x])),byRole=new Map(roleRows.map(x=>[recordRef(x.sector,x.roleKey),x])),verifiedViews=new WeakMap;
 const originalDb=db;
 async function geometry(ownerContext,query){
  if(nativeOwnerFor(env)!==owner)return null;
  const n=await readCurrentNativeMap(ownerContext,query,originalDb);
  if(!n||n.db!==originalDb||n.source!=='original-native-signed-map-crosswalk-snapshot-v1'||!n.view||!Object.isFrozen(n.view)||!Object.isFrozen(n.view.manifest)||!Object.isFrozen(n.view.manifest.districts)||typeof n.view.ref!=='function'||typeof n.view.hierarchy!=='function'||!n.view.manifest.districts.every(Object.isFrozen))return null;
  const v=n.view,p=v.pin,r=n.release;
  // Direct call to the existing original formal-map reader: its registered
  // same-binding private geometry provider must exist and agree, not merely
  // a shape-compatible callback result. V4 receipt/root chain is also checked below.
  const nativeFormal=await readOriginalFormalMapAuthority(env,owner.verifyOriginalNativeMapSource,originalFormalMapAuthority);
  if(!nativeFormal||!eq(nativeFormal,r))return null;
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
 // Prospective typed station decisions. Their separate original receipt hash
 // excludes self-referential approval IDs/hashes from the signed decision scope.
 async function decision(h,root,id,hash,scope,source,type,domain,revSource,revType,signatureDomain){
  const actor=root.head.stationUid,proof=await exactReceipt(db,h,actor,id,hash,source,type,domain);
  if(!proof||proof.r.version<=root.proof.r.version||proof.b.rootKeyId!==root.head.rootKeyId||proof.b.rootReceiptId!==root.head.receiptId||proof.b.rootReceiptHash!==root.head.receiptHash||!eq(proof.b.scope,scope)||!await signed(root.head.rootPublicKey,proof.b.signature,[signatureDomain,root.head.rootKeyId,scope])||await revoked(db,h,actor,id,hash,revSource,revType,domain))return null;
  return proof;
 }
 const without=(p,keys)=>Object.fromEntries(Object.entries(p).filter(([k])=>!keys.includes(k)));
 const validSubscope=(p,g)=>same(p,g,['stationUid','formalDatabaseHash','epochId','epochAt','evidenceHash','crosswalkHash','roleCodebookHash','citySourcesHash','historicalModelHash','use',...mapFields,...deploymentFields])&&p.effectiveVersion>=g.effectiveVersion&&p.effectiveWorldMs>=g.effectiveWorldMs&&p.expiresRealMs<=g.expiresRealMs&&p.expiresWorldMs<=g.expiresWorldMs&&p.districtIds.every(x=>g.districtIds.includes(x))&&p.roleRefs.every(x=>g.roleRefs.includes(x));
 const validLists=p=>Array.isArray(p.districtIds)&&p.districtIds.length>0&&p.districtIds.length<=296&&new Set(p.districtIds).size===p.districtIds.length&&p.districtIds.every(x=>byDistrict.has(x))&&Array.isArray(p.roleRefs)&&p.roleRefs.length>0&&p.roleRefs.length<=60&&new Set(p.roleRefs).size===p.roleRefs.length&&p.roleRefs.every(x=>byRole.has(x));
 async function actualMap(h,geo,root){
  const m=parse(h.exactWorldBody)?.formalSignedMapAuthorityV2;if(!mapHeadValid(m,h)||m.receiptActor!==root.head.stationUid||!same(m,geo.release,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId'])||m.receiptActor!==geo.release.originalMapReceiptActor||m.receiptId!==geo.release.originalMapReceiptId||m.receiptHash!==geo.release.originalMapReceiptPayloadHash)return null;
  const proof=await exactReceipt(db,h,m.receiptActor,m.receiptId,m.receiptHash,'original-official-signed-map-release-v2','formalSignedMapRelease','formal-official-signed-map'),b=proof?.b,r=proof?.r;
  if(!proof||r.version!==m.effectiveVersion||r.worldMs!==m.effectiveWorldMs||b.request!==m.receiptId||!same(b,m,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||b.directoryHash!==artifact.directoryHash||b.stationApproval?.operation!=='approve'||b.stationApproval?.requestId!==m.receiptId||b.stationApproval?.stationUid!==root.head.stationUid||b.stationApproval?.formalDatabaseHash!==root.head.formalDatabaseHash||b.stationApproval?.worldVersion!==r.version-1||b.stationApproval?.worldMs!==r.worldMs||!same(b.stationApproval,b,['epochId','epochAt',...mapFields,'expiresRealMs','expiresWorldMs'])||!same(b.stationApproval,geo.deployment,['deploymentId','entryModuleHash','runtimeModuleHash','workerModuleHash']))return null;
  const grant=b.stationSigningGrant,g=grant?.scope,p=b.stationApproval;
  // Verify the actual original V4 map grant and station signature from its
  // persisted receipt, using the SAME genuine station root; no old map or
  // anonymous supplied proof object can authorize wages. The original map
  // scope's station decision must also be genuinely persisted; current none.
  if(!exact(grant,['scope','rootKeyId','signature'])||!exact(g,mapGrantFields)||!exact(p,mapApprovalFields)||!H(p.exactWorldBodyHash)||!K(p.originalReleaseApprovalId)||!H(p.originalReleaseApprovalHash)||grant.rootKeyId!==root.head.rootKeyId||g?.rootKeyId!==root.head.rootKeyId||g?.source!=='original-station-map-signing-scope-v1'||g.grantId!==p.stationSigningGrantId||await sha(json(grant))!==p.stationSigningGrantHash||g.mapKeyId!==b.stationKeyId||!same(g,p,['stationUid','formalDatabaseHash','epochId','epochAt',...mapFields,'entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId'])||!sameHeadTime(g,h)||g.effectiveVersion<root.head.effectiveVersion||g.effectiveWorldMs<root.head.effectiveWorldMs||p.worldVersion<g.effectiveVersion||p.worldMs<g.effectiveWorldMs||m.expiresRealMs>g.expiresRealMs||m.expiresWorldMs>g.expiresWorldMs||g.expiresRealMs>root.head.expiresRealMs||g.expiresWorldMs>root.head.expiresWorldMs||!Array.isArray(g.operations)||g.operations.length===0||g.operations.length>2||new Set(g.operations).size!==g.operations.length||!g.operations.every(x=>['approve','revoke'].includes(x))||!g.operations.includes('approve')||!await signed(root.head.rootPublicKey,grant.signature,['formal-official-map-signing-scope-v1',grant.rootKeyId,g])||!await signed(g.mapPublicKey,b.stationSignature,['formal-official-map-station-authorization-v2',b.stationKeyId,p]))return null;
  const mapDecision=await decision(h,root,g.originalStationScopeApprovalId,g.originalStationScopeApprovalHash,without(g,['originalStationScopeApprovalId','originalStationScopeApprovalHash']),'original-station-map-signing-scope-approval-v1','formalStationMapSigningScopeApproval','formal-official-map-signing-scope','original-station-map-signing-scope-revocation-v1','formalStationMapSigningScopeRevocation','formal-official-map-signing-scope-decision-v1');
  if(!mapDecision||mapDecision.r.version>=r.version||await revoked(db,h,m.receiptActor,m.receiptId,m.receiptHash,'original-signed-map-revocation-v1','formalSignedMapReleaseRevocation','formal-official-signed-map')||await revoked(db,h,m.receiptActor,g.grantId,p.stationSigningGrantHash,'original-station-map-signing-grant-revocation-v1','formalStationMapSigningGrantRevocation','formal-official-map-signing-scope'))return null;
  return snap({head:m,receipt:r,mapDecision});
 }
 async function approval(query,h,geo,root,map){
  const a=parse(h.exactWorldBody)?.formalWageGeographyReferenceAuthorityV1,actor=root.head.stationUid;
  if(!exact(a,crosswalkHeadFields)||a.source!=='original-wage-geography-reference-head-v1'||!same(a,root.head,['stationUid','formalDatabaseHash','epochId','epochAt'])||a.rootReceiptId!==root.head.receiptId||a.rootReceiptHash!==root.head.receiptHash||!sameHeadTime(a,h)||a.expiresRealMs>root.head.expiresRealMs||a.expiresWorldMs>root.head.expiresWorldMs||a.expiresRealMs>map.head.expiresRealMs||a.expiresWorldMs>map.head.expiresWorldMs)return null;
  const keyReceipt=await exactReceipt(db,h,actor,a.keyGrantReceiptId,a.keyGrantReceiptHash,'original-private-wage-crosswalk-key-grant-v1','formalWageGeographySigningGrant','formal-wage-geography-reference'),cert=keyReceipt?.b.certificate,g=cert?.scope;
  if(!keyReceipt||!exact(cert,['scope','rootKeyId','signature'])||!exact(g,grantScopeFields)||g.source!=='original-station-wage-crosswalk-signing-scope-v1'||cert.rootKeyId!==root.head.rootKeyId||g.rootKeyId!==root.head.rootKeyId||g.rootReceiptId!==root.head.receiptId||g.rootReceiptHash!==root.head.receiptHash||!same(g,a,['stationUid','formalDatabaseHash','epochId','epochAt','keyGrantId'])||!sameHeadTime(g,h)||g.effectiveVersion<root.head.effectiveVersion||g.effectiveWorldMs<root.head.effectiveWorldMs||g.expiresRealMs>root.head.expiresRealMs||g.expiresWorldMs>root.head.expiresWorldMs||g.effectiveVersion!==keyReceipt.r.version||g.effectiveWorldMs!==keyReceipt.r.worldMs||!H(g.publicKey)||!K(g.keyId)||!validLists(g)||await sha(json(cert))!==a.keyGrantHash||!await signed(root.head.rootPublicKey,cert.signature,['formal-station-wage-crosswalk-signing-scope-v1',cert.rootKeyId,g]))return null;
  const grantDecision=await decision(h,root,g.originalStationScopeApprovalId,g.originalStationScopeApprovalHash,without(g,['originalStationScopeApprovalId','originalStationScopeApprovalHash']),'original-station-crosswalk-key-decision-v1','formalWageGeographyKeyDecision','formal-wage-geography-reference','original-station-crosswalk-key-decision-revocation-v1','formalWageGeographyKeyDecisionRevocation','formal-station-crosswalk-key-decision-v1');
  if(!grantDecision||grantDecision.r.version>=keyReceipt.r.version||await revoked(db,h,actor,a.keyGrantReceiptId,a.keyGrantReceiptHash,'original-wage-crosswalk-key-revocation-v1','formalWageGeographySigningGrantRevocation','formal-wage-geography-reference')||await revoked(db,h,actor,a.keyGrantId,a.keyGrantHash,'original-wage-crosswalk-key-revocation-v1','formalWageGeographySigningGrantRevocation','formal-wage-geography-reference'))return null;
  const approve=await exactReceipt(db,h,actor,a.receiptId,a.receiptHash,'original-station-private-wage-crosswalk-approval-v2','formalWageGeographyReferenceApproval','formal-wage-geography-reference'),b=approve?.b,p=b?.payload;
  if(!approve||!exact(p,scopeFields)||p.source!=='original-formal-wage-geography-reference-scope-v1'||!same(p,a,['stationUid','formalDatabaseHash','epochId','epochAt','keyGrantId','keyGrantHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||approve.r.version!==p.effectiveVersion||approve.r.worldMs!==p.effectiveWorldMs||keyReceipt.r.version>=approve.r.version||!sameHeadTime(p,h)||b.keyId!==g.keyId||b.keyGrantReceiptId!==a.keyGrantReceiptId||b.keyGrantReceiptHash!==a.keyGrantReceiptHash||b.rootReceiptId!==a.rootReceiptId||b.rootReceiptHash!==a.rootReceiptHash||b.originalMapReceiptId!==map.head.receiptId||b.originalMapReceiptHash!==map.head.receiptHash||!validLists(p)||!validSubscope(p,g)||p.use!=='private-P0-PLN-planning-reference-only'||p.evidenceHash!==crosswalkEvidenceSha256||p.crosswalkHash!==evidence.crosswalkHash||p.roleCodebookHash!==evidence.roleReference.roleCodebookHash||p.citySourcesHash!==evidence.citySourcesHash||p.historicalModelHash!==historicalModelHash||!same(p,geo.release,mapFields)||!same(p,geo.deployment,deploymentFields)||!p.districtIds.includes(query.districtId)||!p.roleRefs.includes(recordRef(query.sector,query.roleKey))||!await signed(g.publicKey,b.signature,['original-wage-geography-reference-scope-v1',g.keyId,p]))return null;
  const approvalDecision=await decision(h,root,p.approvalId,p.approvalHash,without(p,['approvalId','approvalHash']),'original-station-crosswalk-policy-decision-v1','formalWageGeographyPolicyDecision','formal-wage-geography-reference','original-station-crosswalk-policy-decision-revocation-v1','formalWageGeographyPolicyDecisionRevocation','formal-station-crosswalk-policy-decision-v1');
  if(!approvalDecision||approvalDecision.r.version>=approve.r.version||await revoked(db,h,actor,a.receiptId,a.receiptHash,'original-wage-crosswalk-approval-revocation-v1','formalWageGeographyReferenceRevocation','formal-wage-geography-reference'))return null;
  return snap({head:a,payload:p,signature:b.signature,approve,approvalDecision,keyReceipt,grantDecision});
 }
 async function readCurrentSignedDistrictMapping(ownerContext,input){
  try{
   const q=snap(input);if(!validQuery(q)||!byRole.has(recordRef(q.sector,q.roleKey))||await authorizeExistingOwner(ownerContext,q,Object.freeze({phase:'before-private-crosswalk-read',db:originalDb}))!==true)return null;
   const h=snap(await get(db,originalWageCrosswalkHeadSQL)),geo=await geometry(ownerContext,q);
   if(!h||!geo||!N(h.worldVersion,1)||!N(h.worldMs,h.epochAt)||JSON.stringify(parse(h.exactWorldBody))!==h.exactWorldBody)return null;
   const root=await actualStationRoot(owner,h);if(!root)return null;
   const map=await actualMap(h,geo,root),approvalProof=map&&await approval(q,h,geo,root,map);if(!map||!approvalProof)return null;
   const latest=await geometry(ownerContext,q);
   if(!latest||latest.view!==geo.view||!eq(latest.release,geo.release)||!eq(latest.deployment,geo.deployment)||!eq(h,await get(db,originalWageCrosswalkHeadSQL))||!eq(root,await actualStationRoot(owner,h))||!eq(map,await actualMap(h,latest,root))||!eq(approvalProof,await approval(q,h,latest,root,map)))return null;
   const mapping=Object.freeze({kind:'current-signed-district-reference-crosswalk',verified:true,current:true,cityId:q.cityId,districtId:q.districtId,historicalCityId:geo.row.historicalCityId,historicalDistrictId:geo.row.historicalDistrictId,mapRevision:artifact.mapRevision,mappingRevision:await sha(json([crosswalkEvidenceSha256,evidence.crosswalkHash,evidence.roleReference.roleCodebookHash,approvalProof.payload,approvalProof.signature,root.head.receiptHash,approvalProof.head.keyGrantReceiptHash,approvalProof.head.receiptHash,map.head.receiptHash,geo.deployment]))});
   if(await authorizeExistingOwner(ownerContext,q,Object.freeze({phase:'final-private-crosswalk-read',db:originalDb,mapping,approvalId:approvalProof.payload.approvalId,approvalHash:approvalProof.payload.approvalHash,worldVersion:h.worldVersion,epochId:h.epochId,actualMapReceiptId:map.head.receiptId}))!==true||Date.now()>=approvalProof.payload.expiresRealMs)return null;
   const finalGeo=await geometry(ownerContext,q);
   if(!finalGeo||finalGeo.view!==geo.view||!eq(finalGeo.release,geo.release)||!eq(finalGeo.deployment,geo.deployment)||nativeOwnerFor(env)!==owner||!eq(root,await actualStationRoot(owner,h))||!eq(map,await actualMap(h,finalGeo,root))||!eq(approvalProof,await approval(q,h,finalGeo,root,map))||!eq(h,await get(db,originalWageCrosswalkHeadSQL))||Date.now()>=approvalProof.payload.expiresRealMs)return null;
   return mapping;
  }catch{return null}
 }
 // #2414 final exact private owner callback. No ordinary player route or reference rates returned here.
 async function authorizeExistingReference(ownerContext,q,mapping){const latest=await readCurrentSignedDistrictMapping(ownerContext,q);return !!latest&&eq(latest,mapping)}
 return Object.freeze({readCurrentSignedDistrictMapping,authorizeExistingReference,coverage:Object.freeze({districts:296,baseRoles:60,extendedUnpriced:144,formalPolicyRows:0})});
}

// Read-only aggregate preflight. Even a non-null prospective typed field is
// not proof of root ownership. No private receipt, key or actor is returned.
export const crosswalkReadinessHeadSQL="SELECT version,json_type(body,'$.formalSignedMapAuthorityV2') mapHead,json_type(body,'$.formalStationRootAuthorityV1') stationRoot,json_type(body,'$.formalWageGeographyReferenceAuthorityV1') crosswalkAuthority FROM society_world WHERE singleton=1";
export const crosswalkReadinessReceiptSQL="SELECT count(*) n FROM society_receipts WHERE delta=0 AND json_extract(CASE WHEN json_valid(command) THEN command END,'$.authorityDomain') IN ('formal-official-signed-map','formal-official-map-signing-scope','formal-wage-geography-reference','formal-station-root-authority','formal-station-signing-scope')";
export async function inspectOriginalWageCrosswalkAuthorityReadiness(env,a){
 if(a!==originalPlnWageCrosswalkAuthority||!env?.XILE_DB?.prepare)return null;
 try{const db=env.XILE_DB,h=snap(await get(db,crosswalkReadinessHeadSQL)),r=snap(await get(db,crosswalkReadinessReceiptSQL));if(!h||!r||!N(h.version,1)||!N(r.n)||env.XILE_DB!==db||!eq(h,snap(await get(db,crosswalkReadinessHeadSQL)))||!eq(r,snap(await get(db,crosswalkReadinessReceiptSQL))))return null;
 return Object.freeze({worldVersion:h.version,typedMapHeadPresent:h.mapHead==='object',typedStationRootPresent:h.stationRoot==='object',typedCrosswalkHeadPresent:h.crosswalkAuthority==='object',authorityDomainReceiptCount:r.n,privateNativeOwnerRegistered:!!nativeOwnerFor(env),authorizesReferenceRead:false,authorizesQuote:false,authorizesPay:false,writes:0});
 }catch{return null}
}
