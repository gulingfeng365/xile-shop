// Prospective private formal map authority. The existing live map digest proves
// immutable geometry, NOT station authority or payment. No mount, route or write run.
export const originalFormalMapAuthority=Symbol('private original map authority owner');
export const BASE_MAP_RUNTIME='bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562';
export const STAGED_MAP_RUNTIME='fa9a791081ce306d7f2e47f7015df1d0c029cbac435cc97395eb520630f35507';
export const BASE_MAP_ENTRY='fd8e048b973702a152567c25374820149d8633d8de3c0f1b531085d2331d3e6e';
const BASE_WORKER='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b';
const source='original-official-signed-map-release-v2',authorityDomain='formal-official-signed-map',headSource='original-official-signed-map-head-v2',revSource='original-signed-map-revocation-v1';
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const enc=x=>new TextEncoder().encode(x),hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[0-9a-f]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),b=>parseInt(b,16)):null;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const json=x=>JSON.stringify(canon(x)),eq=(a,b)=>json(a)===json(b),same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),parse=x=>{try{return JSON.parse(x)}catch{return null}};
const hashBytes=async x=>hex(await crypto.subtle.digest('SHA-256',x)),hash=x=>hashBytes(enc(json(x)));
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
function snap(x){const active=new Set();function c(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;if(!v||typeof v!=='object'||active.has(v))throw Error('nonplain map approval');active.add(v);
 const a=Array.isArray(v),p=Object.getPrototypeOf(v),d=Object.getOwnPropertyDescriptors(v),ks=Reflect.ownKeys(d);if(a?p!==Array.prototype:p!==Object.prototype&&p!==null)throw Error('nonplain map approval');if(ks.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||k!=='length'&&!d[k].enumerable))throw Error('live map approval');let z;if(a){const n=d.length.value;if(!N(n)||ks.length!==n+1)throw Error('sparse map approval');z=Array.from({length:n},(_,i)=>{if(!d[String(i)])throw Error('sparse map approval');return c(d[String(i)].value)})}else z=Object.fromEntries(ks.sort().map(k=>[k,c(d[k].value)]));active.delete(v);return Object.freeze(z)}return c(x)}
const providers=new WeakMap,proofs=new WeakMap,preparedPlans=new WeakMap;
const pinKeys=['world','major','minor','frame','unitsPerMetre','revision','manifestDigest'];
const pinValid=p=>exact(p,pinKeys)&&p.world==='YD'&&p.major===1&&N(p.minor)&&p.frame==='XL-KM-SE-1'&&p.unitsPerMetre===24&&/^xl-map-02-[0-9a-f]{24}$/.test(p.revision)&&H(p.manifestDigest);
// Original gM closure registers before t.fetch / before A2. This is a public-origin request-triggered cache population, never authorization. No session, request, identity or authority is cached. Only exact private asset handle and existing closures.
export function installOriginalSignedMapGeometryOwner(db,assets,{ownerToken,readActive,readBundle,readView,readAsset,verifyBundleOwner},a){
 if(a!==originalFormalMapAuthority||!db?.prepare||!assets?.fetch||typeof ownerToken!=='function'||![readActive,readBundle,readView,readAsset,verifyBundleOwner].every(f=>typeof f==='function'))return false;
 const prior=providers.get(db);if(prior?.assets===assets&&prior.ownerToken===ownerToken)return true;
 providers.set(db,Object.freeze({assets,ownerToken,readActive,readBundle,readView,readAsset,verifyBundleOwner}));return true;
}
// The native gM ownerToken/readActive are synchronous release-pin readers.
// Check binding/provider identity both before and after their final reads.
function sameGeometryBinding(env,proof){
 if(!proof||proof.env!==env)return false;
 const {db,o,active}=proof,bound=()=>env.XILE_DB===db&&env.XL_MAP_296_ASSETS===o.assets&&providers.get(db)===o;
 try{return bound()&&o.ownerToken()===active.releaseDigest&&eq(active,snap(o.readActive()))&&bound()}catch{return false}
}
export async function readOriginalSignedMapGeometry(env,a){
 if(a!==originalFormalMapAuthority)return null;
 try{
 const db=env?.XILE_DB,o=providers.get(db);if(!o||env.XL_MAP_296_ASSETS!==o.assets)return null;
 const active=snap(await o.readActive()),bundle=snap(await o.readBundle());
 // Native Yy verifies original JSON.stringify(data)+'\n' bytes. Do not hash sorted canon instead; original descriptor insertion order is decisive.
 const originalBundle=await o.readBundle(),actualBundleHash=await hashBytes(enc(JSON.stringify(originalBundle)+'\n'));
 const p=active?.pin;
 if(active?.status!=='verified-active'||!pinValid(p)||!H(active.bundleDigest)||!H(active.releaseDigest)||actualBundleHash!==active.bundleDigest||!eq(bundle,snap(originalBundle))||!eq(bundle.pin,p)||bundle.format!=='xl-map-02-owner-handoff-v1'||bundle.status!=='candidate'||bundle.releaseApproved!==false||bundle.authorizesWrite!==false||!Array.isArray(bundle.districtIds)||bundle.districtIds.length!==296||new Set(bundle.districtIds).size!==296||!Array.isArray(bundle.resources)||bundle.resources.length!==298||!H(bundle.directoryDigest)||await o.verifyBundleOwner()!==true)return null;
 const expected=new Set(['manifest.json','directory.json',...bundle.districtIds.map(id=>'districts/'+id+'.json')]),refs=new Map;
 for(const f of bundle.resources){if(!expected.delete(f.path)||!H(f.digest)||!N(f.bytes,1))return null;refs.set(f.path,f)}
 if(expected.size||refs.get('manifest.json')?.digest!==p.manifestDigest||refs.get('directory.json')?.digest!==bundle.directoryDigest)return null;
 const view=await o.readView();
 if(!view||!eq(view.pin,p)||typeof view.ref!=='function'||bundle.districtIds.some(id=>view.ref(id)?.digest!==refs.get('districts/'+id+'.json')?.digest))return null;
 for(const file of ['manifest.json','directory.json']){const b=await o.readAsset(file),f=refs.get(file);if(!(b instanceof ArrayBuffer)&&!(b instanceof Uint8Array)||b.byteLength!==f.bytes||await hashBytes(b)!==f.digest)return null}
 const finalView=await o.readView(),proof={db,env,o,view,active};
 if(view!==finalView||!sameGeometryBinding(env,proof))return null;
 const out=Object.freeze({source:'original-current-native-map-geometry-v1',mapRevision:p.revision,manifestHash:p.manifestDigest,bundleHash:active.bundleDigest,releaseId:active.releaseDigest,directoryHash:bundle.directoryDigest,pin:p,verifiedGeometry:true,verifiedShardReferences:296,shardsVerifiedOnRead:true,authorizesWrite:false});
 proofs.set(out,Object.freeze(proof));return out;
 }catch{return null}
}
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const originalMapAuthorityHeadSQL="SELECT w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN ("+epochSQL+") e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const dbget=(db,s,...a)=>db.prepare(s).bind(...a).first();
const receiptSQL="SELECT actor,request_id requestId,command,delta,version,world_ms worldMs FROM society_receipts WHERE actor=? AND request_id=?";
const headBind=h=>[h.worldVersion,h.exactWorldBody,h.epochId,h.epochAt],receiptBind=r=>[r.actor,r.requestId,r.command,r.delta,r.version,r.worldMs];
const sessionFence="EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at=? AND s.created_at=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))";
const headFence="EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND body=?) AND EXISTS(SELECT 1 FROM ("+epochSQL+") e WHERE e.request_id=? AND e.world_ms=?)";
const receiptFence="EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND command=? AND delta=? AND version=? AND world_ms=?)";
const clockFence="CAST(unixepoch('subsec')*1000 AS INTEGER)<?";
export const originalMapRevokeSQL="SELECT 1 bad FROM society_receipts r WHERE r.actor=? AND r.delta=0 AND r.version<=? AND json_array(json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.source'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochId'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedPayloadHash'))=json(?) LIMIT 1";
const revokeBind=(actor,h,id,receiptHash)=>[actor,h.worldVersion,json([revSource,'formalSignedMapReleaseRevocation',authorityDomain,h.epochId,h.epochAt,id,receiptHash])];
const sessionBind=s=>[s.tokenHash,s.actor,s.expiresAt,s.createdAt];
const mapHeadFields=['mapRevision','manifestHash','bundleHash','releaseId'],mapKeys=[...mapHeadFields,'directoryHash'];
const approvalKeys=['operation','requestId','stationUid','formalDatabaseHash','epochId','epochAt','worldVersion','worldMs','exactWorldBodyHash',...mapKeys,'entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId','originalReleaseApprovalId','originalReleaseApprovalHash','stationSigningGrantId','stationSigningGrantHash','expiresRealMs','expiresWorldMs','predecessorReceipt','predecessorHash'];
const validNative=(p,env)=>p?.source==='original-approved-map-authority-native-owner-v2'&&p.verified===true&&p.verifiedFormalDatabase===true&&p.explicitMapAuthorityActivationApproved===true&&p.nativeWorldHeadPreservationVerified===true&&p.baseWorkerHash===BASE_WORKER&&p.baseEntryHash===BASE_MAP_ENTRY&&p.baseRuntimeHash===BASE_MAP_RUNTIME&&p.formalBindingName==='XILE_DB'&&H(p.formalDatabaseHash)&&K(p.stationUid)&&p.stationUid===env.XILE_OWNER_UID&&K(p.keyId)&&H(p.publicKey)&&p.entryModuleHash===BASE_MAP_ENTRY&&p.runtimeModuleHash===STAGED_MAP_RUNTIME&&p.workerModuleHash===BASE_WORKER&&K(p.deploymentId)&&K(p.signingApprovalId)&&H(p.signingApprovalHash)&&K(p.originalStationRootKeyId)&&H(p.originalStationRootPublicKey)&&p.originalSigningGrantStatus?.source==='original-native-map-signing-grant-status-v1'&&p.originalSigningGrantStatus.grantId===p.signingApprovalId&&p.originalSigningGrantStatus.grantHash===p.signingApprovalHash&&p.originalSigningGrantStatus.verifiedNotRevoked===true&&H(p.originalSigningGrantStatus.originalRevocationHeadHash);
const typedHeadKeys=['source','epochId','epochAt',...mapHeadFields,'receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const signingGrantFields=['source','grantId','stationUid','formalDatabaseHash','mapKeyId','mapPublicKey','rootKeyId','epochId','epochAt',...mapKeys,'entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId','operations','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs','originalStationScopeApprovalId','originalStationScopeApprovalHash'];
async function verifySignature(p,sig,keyId,ap,grant=ap?.signingGrant,historical=false,realNow=Date.now){
 if(!exact(p,approvalKeys)||!exact(grant,['scope','rootKeyId','signature'])||grant.rootKeyId!==ap.originalStationRootKeyId||unhex(grant.signature)?.length!==64||unhex(sig)?.length!==64)return false;
 const g=grant.scope,approvalHash=await hash(grant);
 if(!exact(g,signingGrantFields)||g.source!=='original-station-map-signing-scope-v1'||g.rootKeyId!==grant.rootKeyId||g.grantId!==p.stationSigningGrantId||approvalHash!==p.stationSigningGrantHash||!same(g,p,['stationUid','formalDatabaseHash','epochId','epochAt',...mapKeys,'entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId'])||g.mapKeyId!==keyId||!H(g.mapPublicKey)||!K(g.originalStationScopeApprovalId)||!H(g.originalStationScopeApprovalHash)||!Array.isArray(g.operations)||!g.operations.length||g.operations.length>2||new Set(g.operations).size!==g.operations.length||!g.operations.every(x=>['approve','revoke'].includes(x))||!g.operations.includes(p.operation)||!N(p.worldVersion,1)||!N(p.worldMs,p.epochAt)||!N(p.expiresRealMs,1)||!N(p.expiresWorldMs,p.worldMs+1)||!K(p.mapRevision)||!K(p.releaseId)||!H(p.manifestHash)||!H(p.bundleHash)||!H(p.directoryHash)||!N(g.effectiveVersion,1)||p.worldVersion<g.effectiveVersion||!N(g.effectiveWorldMs,g.epochAt)||p.worldMs<g.effectiveWorldMs||!N(g.expiresRealMs,1)||p.expiresRealMs>g.expiresRealMs||!N(g.expiresWorldMs,p.worldMs+1)||p.expiresWorldMs>g.expiresWorldMs)return false;
 if(!historical){const observed=realNow();if(!N(observed)||g.grantId!==ap.signingApprovalId||approvalHash!==ap.signingApprovalHash||keyId!==ap.keyId||g.mapPublicKey!==ap.publicKey||observed>=g.expiresRealMs)return false}
 const root=await crypto.subtle.importKey('raw',unhex(ap.originalStationRootPublicKey),'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',root,unhex(grant.signature),enc(json(['formal-official-map-signing-scope-v1',grant.rootKeyId,g]))))return false;
 const k=await crypto.subtle.importKey('raw',unhex(g.mapPublicKey),'Ed25519',false,['verify']);return crypto.subtle.verify('Ed25519',k,unhex(sig),enc(json(['formal-official-map-station-authorization-v2',keyId,p])));
}
async function priorMap(db,h,ap){
 const w=parse(h.exactWorldBody);if(!w||JSON.stringify(w)!==h.exactWorldBody)return null;
 if(!Object.hasOwn(w,'formalSignedMapAuthorityV2'))return Object.freeze({absent:true});
 const p=w.formalSignedMapAuthorityV2;if(!exact(p,typedHeadKeys)||p.source!==headSource||!same(p,h,['epochId','epochAt'])||p.receiptActor!==ap.stationUid||!K(p.receiptId)||!H(p.receiptHash)||!N(p.effectiveVersion,1)||p.effectiveVersion>h.worldVersion||!N(p.effectiveWorldMs,h.epochAt)||p.effectiveWorldMs>h.worldMs)return null;
 const r=await dbget(db,receiptSQL,p.receiptActor,p.receiptId),b=parse(r?.command);
 if(!r||r.delta!==0||r.version!==p.effectiveVersion||r.worldMs!==p.effectiveWorldMs||b?.source!==source||b.type!=='formalSignedMapRelease'||b.authorityDomain!==authorityDomain||b.approved!==true||b.request!==p.receiptId||!same(b,p,['epochId','epochAt',...mapHeadFields,'effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||await hash(b)!==p.receiptHash||b.stationApproval?.operation!=='approve'||b.stationApproval?.requestId!==p.receiptId||b.stationApproval?.stationUid!==p.receiptActor||b.stationApproval?.formalDatabaseHash!==ap.formalDatabaseHash||b.stationApproval?.worldVersion!==r.version-1||b.stationApproval?.worldMs!==r.worldMs||!same(b.stationApproval,b,['epochId','epochAt',...mapKeys,'expiresRealMs','expiresWorldMs'])||!H(b.stationApproval?.exactWorldBodyHash)||!K(b.stationApproval?.originalReleaseApprovalId)||!H(b.stationApproval?.originalReleaseApprovalHash)||!await verifySignature(b.stationApproval,b.stationSignature,b.stationKeyId,ap,b.stationSigningGrant,true))return null;
 const revoked=await dbget(db,originalMapRevokeSQL,...revokeBind(ap.stationUid,h,p.receiptId,p.receiptHash));
 if(revoked)return null;
 return snap({absent:false,head:p,receipt:r,body:b})
}
// Private worksite/wage reader: exact current native geometry and typed D1 authority receipt, no client or money authorization.
export async function readOriginalFormalMapAuthority(env,verifyOriginalNativeMapSource,a){
 if(a!==originalFormalMapAuthority||typeof verifyOriginalNativeMapSource!=='function')return null;
 try{
 const db=env?.XILE_DB;if(!db?.prepare)return null;
 let lastReal=Date.now(),clockFailed=!N(lastReal);const realNow=()=>{const v=Date.now();if(clockFailed||!N(v,lastReal)){clockFailed=true;return null}lastReal=v;return v};
 const ap=snap(await verifyOriginalNativeMapSource(env,db)),h=snap(await dbget(db,originalMapAuthorityHeadSQL)),geo=await readOriginalSignedMapGeometry(env,a);
 if(!validNative(ap,env)||!h||!geo)return null;
 const prior=await priorMap(db,h,ap),p=prior?.head,checkedAt=realNow();
 if(!prior||prior.absent||!N(checkedAt)||!same(p,geo,mapHeadFields)||prior.body.directoryHash!==geo.directoryHash||prior.body.stationApproval.directoryHash!==geo.directoryHash||!N(p.expiresRealMs,checkedAt+1)||!N(p.expiresWorldMs,h.worldMs+1)||!same(prior.body.stationApproval,ap,['formalDatabaseHash','stationUid','entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId'])||!await verifySignature(prior.body.stationApproval,prior.body.stationSignature,prior.body.stationKeyId,ap,prior.body.stationSigningGrant,false,realNow))return null;
 const latest=await readOriginalSignedMapGeometry(env,a);
 if(env.XILE_DB!==db||!latest||!eq(latest,geo)||proofs.get(latest)?.o!==proofs.get(geo)?.o||!eq(h,await dbget(db,originalMapAuthorityHeadSQL))||!eq(prior,await priorMap(db,h,ap))||!eq(ap,snap(await verifyOriginalNativeMapSource(env,db))))return null;
 const finished=realNow();
 if(!N(finished)||finished>=p.expiresRealMs||!sameGeometryBinding(env,proofs.get(geo))||!sameGeometryBinding(env,proofs.get(latest))||!validNative(ap,env))return null;
 return snap({source:'original-current-formal-signed-map-authority-v2',originalMapHeadVerified:true,originalMapHeadPath:['formalSignedMapAuthorityV2'],originalMapReceiptId:p.receiptId,originalMapReceiptPayloadHash:p.receiptHash,originalMapReceiptActor:p.receiptActor,epochId:p.epochId,epochAt:p.epochAt,worldVersion:h.worldVersion,worldMs:h.worldMs,...Object.fromEntries(mapKeys.map(k=>[k,k==='directoryHash'?geo.directoryHash:p[k]])),expiresRealMs:p.expiresRealMs,expiresWorldMs:p.expiresWorldMs,authorizesPay:false,authorizesHire:false});
 }catch{return null}
}
// Original station approval must be genuine and separately scoped. No live key, release approval, writer lock, preservation verification or caller exists yet.
export function createOriginalFormalMapAuthorityOwner({authorize,readOriginalAuthSessionFence,verifyOriginalNativeMapSource,verifyOriginalStationMapApproval},a){
 if(a!==originalFormalMapAuthority||![authorize,readOriginalAuthSessionFence,verifyOriginalNativeMapSource,verifyOriginalStationMapApproval].every(f=>typeof f==='function'))throw Error('actual native station/map authority required');
 async function prepare(request,env,requestId,operation,auth){
  if(auth!==a||typeof requestId!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(requestId)||!['approve','revoke'].includes(operation))return null;
  try{
   const db=env?.XILE_DB;if(!db?.prepare||env.SOCIETY!=='enabled')return null;
   const actor=await authorize(request,env);if(actor!==env.XILE_OWNER_UID||!K(actor))return null;
   const session=snap(await readOriginalAuthSessionFence(request,env,actor,db)),ap=snap(await verifyOriginalNativeMapSource(env,db));
   if(session?.source!=='original-A2-session-fence-v1'||session.verified!==true||session.actor!==actor||!H(session.tokenHash)||!K(session.createdAt)||Date.parse(session.expiresAt)<=Date.now()||!validNative(ap,env))return null;
   const h=snap(await dbget(db,originalMapAuthorityHeadSQL)),geo=await readOriginalSignedMapGeometry(env,a);
   if(!h||!geo||JSON.stringify(parse(h.exactWorldBody))!==h.exactWorldBody||!N(h.worldVersion,1)||!N(h.worldVersion+1,1)||!N(h.epochAt,1)||!N(h.worldMs,h.epochAt)||!K(h.epochId))return null;
   const prior=await priorMap(db,h,ap);if(!prior||operation==='revoke'&&prior.absent)return null;
   // Existing approved head remains until explicitly replaced or revoked. A formal revocation may target previous active signed tuple only while its actual persisted receipt is exact.
   const approval=snap(await verifyOriginalStationMapApproval(request,env,actor,requestId,operation,h,geo,prior,db)),p=approval?.payload;
   if(approval?.source!=='original-explicit-station-map-authority-approval-v2'||approval.verified!==true||approval.approved!==true||!same(p,h,['epochId','epochAt','worldVersion','worldMs'])||!same(p,geo,mapKeys)||!same(p,ap,['stationUid','formalDatabaseHash','entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId'])||p.operation!==operation||p.requestId!==requestId||p.exactWorldBodyHash!==await hashBytes(enc(h.exactWorldBody))||p.predecessorReceipt!==(prior.absent?null:prior.head.receiptId)||p.predecessorHash!==(prior.absent?null:prior.head.receiptHash)||!K(p.originalReleaseApprovalId)||!H(p.originalReleaseApprovalHash)||!N(p.expiresRealMs,Date.now()+1)||!N(p.expiresWorldMs,h.worldMs+1)||!await verifySignature(p,approval.signature,approval.keyId,ap))return null;
   const old=await dbget(db,receiptSQL,actor,requestId);if(old)return Object.freeze({ok:false,requiresVerifiedOriginalReceiptReplay:true});
   const version=h.worldVersion+1,scope={epochId:h.epochId,epochAt:h.epochAt,...Object.fromEntries(mapKeys.map(k=>[k,geo[k]])),effectiveVersion:version,effectiveWorldMs:h.worldMs,expiresRealMs:p.expiresRealMs,expiresWorldMs:p.expiresWorldMs};
   const body=operation==='approve'?{source,type:'formalSignedMapRelease',authorityDomain,approved:true,request:requestId,...scope,stationApproval:p,stationKeyId:approval.keyId,stationSignature:approval.signature,stationSigningGrant:ap.signingGrant}:{source:revSource,type:'formalSignedMapReleaseRevocation',authorityDomain,approved:true,request:requestId,epochId:h.epochId,epochAt:h.epochAt,revokedReceipt:prior.head.receiptId,revokedPayloadHash:prior.head.receiptHash,stationApproval:p,stationKeyId:approval.keyId,stationSignature:approval.signature,stationSigningGrant:ap.signingGrant};
   const next=parse(h.exactWorldBody);
   if(operation==='approve'){const {directoryHash:_,...fixed}=scope;next.formalSignedMapAuthorityV2={source:headSource,...fixed,receiptActor:actor,receiptId:requestId,receiptHash:await hash(body)}}else delete next.formalSignedMapAuthorityV2;
   const original=parse(h.exactWorldBody),candidate={...next};delete original.formalSignedMapAuthorityV2;delete candidate.formalSignedMapAuthorityV2;if(!eq(original,candidate))return null;
   const latest=await readOriginalSignedMapGeometry(env,a);
   if(env.XILE_DB!==db||!latest||!eq(latest,geo)||proofs.get(latest)?.o!==proofs.get(geo)?.o||await authorize(request,env)!==actor||!eq(session,snap(await readOriginalAuthSessionFence(request,env,actor,db)))||!eq(ap,snap(await verifyOriginalNativeMapSource(env,db)))||!eq(h,await dbget(db,originalMapAuthorityHeadSQL))||!eq(prior,await priorMap(db,h,ap))||!eq(approval,snap(await verifyOriginalStationMapApproval(request,env,actor,requestId,operation,h,geo,prior,db)))||Date.now()>=p.expiresRealMs)return null;
   const guards=[headFence,sessionFence,clockFence],bind=[...headBind(h),...sessionBind(session),p.expiresRealMs];
   if(!prior.absent){guards.push(receiptFence,"NOT EXISTS("+originalMapRevokeSQL+")");bind.push(...receiptBind(prior.receipt),...revokeBind(actor,h,prior.head.receiptId,prior.head.receiptHash))}
   const insert="INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN "+guards.join(" AND ")+" THEN ? ELSE -1 END,?)";
   // No common release-writer lock exists in the observed D1 schema or current map owner.
   // A callback claiming an exclusive lock cannot make a cross-deployment D1 transaction atomic.
   // Keep only an opaque sealed private source plan with exact original guards. No native
   // commit or consume path may be installed until the genuine shared release lock/transaction
   // owner provides current deployment proof and holds the lock through the same native D1 batch.
   // Do not expose SQL, session hash or receipt payload out of this private closure.
   const ticket=Object.freeze({ok:false,source:'original-formal-map-authority-preparation-v3',prepared:true,requiresOriginalReleaseWriterTransactionOwner:true,readyForRelease:false,writes:0});
   preparedPlans.set(ticket,{db,env,request,actor,h,session,ap,geo,prior,approval,sourceReleaseProof:proofs.get(latest),receipt:{sql:insert,bind:Object.freeze([actor,requestId,JSON.stringify(body),...bind,version,h.worldMs])},world:{sql:"INSERT OR REPLACE INTO society_world VALUES(1,?,?)",bind:Object.freeze([version,JSON.stringify(next)])}});
   return ticket;
  }catch{return null}
 }
 return Object.freeze({prepare});
}
