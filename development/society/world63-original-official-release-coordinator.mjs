// Review-only release coordination candidate. No current binding, route,
// Cloudflare credential, formal D1 initializer or native map owner mount.
export const originalOfficialReleaseCoordinatorAuthority=Symbol('private original single release broker');
const SCRIPT='xile-world63-official',DB_ID='fa5f7920-1c13-4a0f-af78-c6ec8c621404',TABLE='world63_official_release_gate_v1';
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),UUID=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x,json=x=>JSON.stringify(canon(x)),eq=(a,b)=>json(a)===json(b),same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const enc=x=>new TextEncoder().encode(x),hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[0-9a-f]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),n=>parseInt(n,16)):null,sha=async x=>hex(await crypto.subtle.digest('SHA-256',enc(x))),parse=s=>{try{return JSON.parse(s)}catch{return null}};
function snap(x){const active=new Set();function c(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;if(!v||typeof v!=='object'||active.has(v))throw Error('nonplain release proof');active.add(v);
 const a=Array.isArray(v),p=Object.getPrototypeOf(v),d=Object.getOwnPropertyDescriptors(v),ks=Reflect.ownKeys(d);if(a?p!==Array.prototype:p!==Object.prototype&&p!==null)throw Error('nonplain release proof');if(ks.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||k!=='length'&&!d[k].enumerable))throw Error('live release proof');let z;if(a){const n=d.length.value;if(!N(n)||ks.length!==n+1)throw Error('sparse release proof');z=Array.from({length:n},(_,i)=>{if(!d[String(i)])throw Error('sparse release proof');return c(d[String(i)].value)})}else z=Object.fromEntries(ks.sort().map(k=>[k,c(d[k].value)]));active.delete(v);return Object.freeze(z)}return c(x)}
const mapStationFields=['operation','requestId','stationUid','formalDatabaseHash','epochId','epochAt','worldVersion','worldMs','exactWorldBodyHash','mapRevision','manifestHash','bundleHash','releaseId','directoryHash','entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId','originalReleaseApprovalId','originalReleaseApprovalHash','stationSigningGrantId','stationSigningGrantHash','expiresRealMs','expiresWorldMs','predecessorReceipt','predecessorHash'];
const mapSigningGrantFields=['source','grantId','stationUid','formalDatabaseHash','mapKeyId','mapPublicKey','rootKeyId','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','directoryHash','entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId','operations','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs','originalStationScopeApprovalId','originalStationScopeApprovalHash'];
async function verifyOriginalMapSigningGrant(p,grant,mapKey,status){
 if(!exact(grant,['scope','rootKeyId','signature'])||grant.rootKeyId!==mapKey.originalStationRootKeyId||unhex(grant.signature)?.length!==64)return false;
 const g=grant.scope,gh=await sha(json(grant));
 if(!exact(g,mapSigningGrantFields)||g.source!=='original-station-map-signing-scope-v1'||g.rootKeyId!==grant.rootKeyId||g.grantId!==p.stationSigningGrantId||g.grantId!==mapKey.originalStationMapSigningGrantId||gh!==p.stationSigningGrantHash||gh!==mapKey.originalStationMapSigningGrantHash||!same(g,p,['stationUid','formalDatabaseHash','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','directoryHash','entryModuleHash','runtimeModuleHash','workerModuleHash','deploymentId'])||g.mapKeyId!==mapKey.id||g.mapPublicKey!==mapKey.publicKey||!K(g.originalStationScopeApprovalId)||!H(g.originalStationScopeApprovalHash)||!Array.isArray(g.operations)||!g.operations.length||new Set(g.operations).size!==g.operations.length||!g.operations.every(x=>['approve','revoke'].includes(x))||!g.operations.includes(p.operation)||!N(g.effectiveVersion)||p.worldVersion<g.effectiveVersion||!N(g.effectiveWorldMs)||p.worldMs<g.effectiveWorldMs||!N(g.expiresRealMs)||g.expiresRealMs<Date.now()||p.expiresRealMs>g.expiresRealMs||!N(g.expiresWorldMs)||p.expiresWorldMs>g.expiresWorldMs||status?.source!=='original-native-map-signing-grant-status-v1'||status.grantId!==g.grantId||status.grantHash!==gh||status.verifiedNotRevoked!==true||!H(status.originalRevocationHeadHash)||status.originalRevocationHeadHash!==mapKey.originalSigningGrantRevocationHeadHash)return false;
 const root=await crypto.subtle.importKey('raw',unhex(mapKey.originalStationRootPublicKey),'Ed25519',false,['verify']);return crypto.subtle.verify('Ed25519',root,unhex(grant.signature),enc(json(['formal-official-map-signing-scope-v1',grant.rootKeyId,g])));
}
const moduleKeys=['versionId','modulesHash','moduleCount','entryModuleHash','runtimeModuleHash','workerModuleHash','bindingCount','bindingTopologyHash','scriptEtag','formalDbId'];
const validTarget=t=>exact(t,moduleKeys)&&UUID(t.versionId)&&H(t.modulesHash)&&N(t.moduleCount)&&t.moduleCount>=3&&H(t.entryModuleHash)&&H(t.runtimeModuleHash)&&H(t.workerModuleHash)&&N(t.bindingCount)&&t.bindingCount>=2&&H(t.bindingTopologyHash)&&H(t.scriptEtag)&&t.formalDbId===DB_ID;
const validCurrent=t=>t&&UUID(t.deploymentId)&&validTarget(Object.fromEntries(moduleKeys.map(k=>[k,t[k]])))&&Object.keys(t).length===moduleKeys.length+1;
const rootPath=account=>'/accounts/'+account+'/workers/scripts/'+SCRIPT;
function deploymentHead(r){
 const d=r?.result?.deployments?.[0];if(r?.success!==true||!UUID(d?.id)||d.versions?.length!==1||!UUID(d.versions[0].version_id)||d.versions[0].percentage!==100)throw Error('not exact single official deployment');
 return Object.freeze({deploymentId:d.id,versionId:d.versions[0].version_id})
}
async function modulePins(t){
 // Actual official content/v2 is strict UTF-8 textual multipart. Reject any
 // unfamiliar binary or duplicate module rather than silently skipping it.
 if(typeof t!=='string')throw Error('unsupported module content');
 const boundary=t.slice(0,t.indexOf('\r\n'));if(!/^--[0-9a-f]{40,100}$/.test(boundary))throw Error('bad multipart boundary');
 const chunks=t.split('\r\n'+boundary),tail=chunks.pop();if(tail!=='--\r\n')throw Error('unexpected multipart close');
 const rows=[],names=new Set;
 for(let i=0;i<chunks.length;i++){
  const c=i===0?chunks[i].slice(boundary.length):chunks[i],split=c.indexOf('\r\n\r\n');if(split<0)throw Error('bad multipart part');
  const m=c.slice(0,split).match(/^\r\nContent-Disposition: form-data; name="([A-Za-z0-9._-]+)"; filename="([^"]+)"\r\nContent-Type: (application\/javascript\+module)$/);
  if(!m||m[1]!==m[2]||names.has(m[1]))throw Error('bad module part');
  names.add(m[1]);rows.push([m[1],m[3],await sha(c.slice(split+4))]);
 }
 rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 const pin=name=>rows.find(r=>r[0]===name)?.[2];
 if(!H(pin('worker.js'))||!H(pin('world63-map296-entry.mjs'))||!H(pin('world63-map296-runtime.mjs')))throw Error('missing original module');
 return Object.freeze({modulesHash:await sha(JSON.stringify(rows)),moduleCount:rows.length,entryModuleHash:pin('world63-map296-entry.mjs'),runtimeModuleHash:pin('world63-map296-runtime.mjs'),workerModuleHash:pin('worker.js')})
}
async function publicBindingPins(r){
 const b=r?.result?.bindings,db=b?.filter(x=>x.name==='XILE_DB'),asset=b?.filter(x=>x.name==='XL_MAP_296_ASSETS');
 if(r?.success!==true||!Array.isArray(b)||new Set(b.map(x=>x.name)).size!==b.length||db.length!==1||db[0].type!=='d1'||db[0].id!==DB_ID||asset.length!==1||asset[0].type!=='assets')throw Error('formal binding mismatch');
 // Do not return raw settings, secret values or other private binding data.
 const attrs=['name','type','id','database_id','service','environment','entrypoint','namespace_id','queue_name','bucket_name','class_name'];
 const refs=b.map(x=>attrs.map(k=>x[k]??null)).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 return {formalDbId:DB_ID,bindingCount:b.length,bindingTopologyHash:await sha(JSON.stringify(refs))}
}
async function versionMeta(transport,path,id){
 const r=await transport.request({method:'GET',path:path+'/versions/'+id}),v=r?.result;
 if(r?.success!==true||v?.id!==id||!H(v.resources?.script?.etag))return null;
 const b=await publicBindingPins({success:true,result:{bindings:v.resources.bindings}});
 return {...b,scriptEtag:v.resources.script.etag}
}
async function scriptListEtag(transport,account){
 const r=await transport.request({method:'GET',path:'/accounts/'+account+'/workers/scripts'}),m=r?.result?.filter(x=>x.id===SCRIPT);
 if(r?.success!==true||m?.length!==1||!H(m[0].etag))return null;
 return m[0].etag
}
export async function observeOriginalOfficialDeployment(transport,account,authority){
 if(authority!==originalOfficialReleaseCoordinatorAuthority||typeof transport?.request!=='function'||!/^[0-9a-f]{32}$/.test(account))return null;
 try {
  const path=rootPath(account),get=path=>transport.request({method:'GET',path}),a=deploymentHead(await get(path+'/deployments'));
  const vm=await versionMeta(transport,path,a.versionId),etag=await scriptListEtag(transport,account);
  if(!vm||etag!==vm.scriptEtag)return null;
  const pins=await modulePins(await get(path+'/content/v2')),bindings=await publicBindingPins(await get(path+'/settings'));
  const b=deploymentHead(await get(path+'/deployments'));
  if(!eq(a,b)||etag!==await scriptListEtag(transport,account)||!same(vm,bindings,['formalDbId','bindingCount','bindingTopologyHash'])||!eq(vm,await versionMeta(transport,path,a.versionId)))return null;
  return snap({...a,...pins,...bindings,scriptEtag:etag})
 }catch{return null}
}
// Version-scoped GET proves immutable deployed version identity/etag and binding metadata, not bytes.
// content/v2 is script-scoped; latest upload etag can legitimately differ from active.
async function observeActiveIdentity(transport,account){
 try{const path=rootPath(account),get=path=>transport.request({method:'GET',path}),a=deploymentHead(await get(path+'/deployments')),vm=await versionMeta(transport,path,a.versionId),b=deploymentHead(await get(path+'/deployments'));
 if(!vm||!eq(a,b)||!eq(vm,await versionMeta(transport,path,a.versionId)))return null;return snap({...a,...vm})}catch{return null}
}
async function observeUploadedTarget(transport,account,target){
 try{const path=rootPath(account),vm=await versionMeta(transport,path,target.versionId),etag=await scriptListEtag(transport,account);
 if(!vm||!same(vm,target,['formalDbId','bindingCount','bindingTopologyHash','scriptEtag'])||etag!==target.scriptEtag)return null;
 const pins=await modulePins(await transport.request({method:'GET',path:path+'/content/v2'}));
 if(etag!==await scriptListEtag(transport,account)||!eq(vm,await versionMeta(transport,path,target.versionId))||!same(pins,target,['modulesHash','moduleCount','entryModuleHash','runtimeModuleHash','workerModuleHash']))return null;
 return snap({source:'original-uploaded-version-byte-readback-v1',versionId:target.versionId,scriptEtag:etag,...pins})
 }catch{return null}
}
const tableColumns=['revision','phase','current_json','operation','lease_hash','approval_hash','release_approval_id','release_approval_hash','queue_receipt','expected_json','observed_json','expires_real_ms','last_map_receipt_json'];
export const originalReleaseGateReadSQL='SELECT '+tableColumns.join(',')+' FROM '+TABLE+' WHERE singleton=1';
const rowFence=tableColumns.map(k=>k+' IS ?').join(' AND ');
const rowBinds=r=>tableColumns.map(k=>r[k]);
const read=async db=>{const r=await db.prepare(originalReleaseGateReadSQL).first();return r?snap(r):null};
const updateSQL='UPDATE '+TABLE+' SET '+tableColumns.map(k=>k+'=?').join(',')+' WHERE singleton=1 AND '+rowFence;
const idle=(r,current,lastMap=r.last_map_receipt_json)=>({...r,revision:r.revision+1,phase:'idle',current_json:json(current),operation:null,lease_hash:null,approval_hash:null,release_approval_id:null,release_approval_hash:null,queue_receipt:null,expected_json:null,observed_json:null,expires_real_ms:null,last_map_receipt_json:lastMap});
const advance=(r,phase,more={})=>({...r,revision:r.revision+1,phase,...more});
const serverExpiry="CAST(unixepoch('subsec')*1000 AS INTEGER)<?";
const scopeKeys=['account','script','formalDbId','operation','queueReceipt','previous','target','releaseApprovalId','releaseApprovalHash','expiresRealMs','brokerId','uploadEvidenceHash'];
// Authenticated original queue's actual exclusive release broker must verify
// station-granted broker signing scope. No key/default or fallback provided.
async function approvalValid(g,p,account,key,historical=false){
 if(!exact(p,scopeKeys)||p.account!==account||p.script!==SCRIPT||p.formalDbId!==DB_ID||!['activate','rollback','map-authority'].includes(p.operation)||p.brokerId!==key.brokerId||!K(p.queueReceipt)||!K(p.releaseApprovalId)||!H(p.releaseApprovalHash)||!validCurrent(p.previous)||!validTarget(p.target)||!N(p.expiresRealMs)||(!historical&&(p.expiresRealMs<=Date.now()||p.expiresRealMs-Date.now()>900000))||!(p.operation==='map-authority'?p.uploadEvidenceHash===null:H(p.uploadEvidenceHash))||g.keyId!==key.id||unhex(g.signature)?.length!==64)return false;
 if(!same(p.previous,p.target,['formalDbId','bindingCount','bindingTopologyHash'])||p.operation==='map-authority'&&!same(p.previous,p.target,moduleKeys)||p.operation!=='map-authority'&&p.previous.versionId===p.target.versionId)return false;
 const pub=await crypto.subtle.importKey('raw',unhex(key.publicKey),'Ed25519',false,['verify']);
 return crypto.subtle.verify('Ed25519',pub,unhex(g.signature),enc(json(['world63-original-exclusive-release-broker-v1',key.id,p])))
}
const recoveryFields=['account','script','formalDbId','brokerId','queueReceipt','releaseApprovalId','releaseApprovalHash','gateRowHash','gateRevision','phase','operation','originalApprovalHash','recoveryExpiresRealMs'];
const uploadKeys=['account','script','formalDbId','queueReceipt','releaseApprovalId','releaseApprovalHash','target','sourceArtifactSha256','sourceManifestHash','uploadedVersionReceiptId','uploadedVersionReceiptHash','previousVerifiedDeploymentId','evidenceKind'];
async function verifyVersionEvidence(g,p,key,transport,account,readArtifactBytes,db){
 try{
  const q=snap(g),x=q.payload;if(!exact(x,uploadKeys)||!same(x,p,['account','script','formalDbId','queueReceipt','releaseApprovalId','releaseApprovalHash'])||!eq(x.target,p.target)||!H(x.sourceArtifactSha256)||x.sourceManifestHash!==p.target.modulesHash||!K(x.uploadedVersionReceiptId)||!H(x.uploadedVersionReceiptHash)||q.keyId!==key.id||unhex(q.signature)?.length!==64||await sha(json(q))!==p.uploadEvidenceHash)return false;
  if(p.operation==='activate'?(x.evidenceKind!=='original-uploaded-candidate-byte-proof-v1'||x.previousVerifiedDeploymentId!==null):(x.evidenceKind!=='original-verified-retained-version-artifact-proof-v1'||!UUID(x.previousVerifiedDeploymentId)))return false;
  const pub=await crypto.subtle.importKey('raw',unhex(key.publicKey),'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',pub,unhex(q.signature),enc(json(['world63-original-version-artifact-proof-v1',key.id,x]))))return false;
  const artifactBytes=await readArtifactBytes(p.target.versionId,x.uploadedVersionReceiptId,x.uploadedVersionReceiptHash,db,originalOfficialReleaseCoordinatorAuthority);
  if(typeof artifactBytes!=='string'||await sha(artifactBytes)!==x.sourceArtifactSha256||!same(await modulePins(artifactBytes),p.target,['modulesHash','moduleCount','entryModuleHash','runtimeModuleHash','workerModuleHash']))return false;
  const vm=await versionMeta(transport,rootPath(account),p.target.versionId);if(!vm||!same(vm,p.target,['formalDbId','bindingCount','bindingTopologyHash','scriptEtag']))return false;
  // Newly uploaded candidate must have actual script-scoped byte readback with exact matching VERSION etag. No active claim.
  // For retained rollback where content/v2 is unavailable, a separately approved, genuine archived exact artifact proof is mandatory.
  return p.operation==='activate'?!!await observeUploadedTarget(transport,account,p.target):true;
 }catch{return false}
}
export function createOriginalOfficialReleaseCoordinator({db,account,transport,approvedBrokerKey,approvedStationMapKey,verifyOriginalReleaseQueueSlot,readOriginalVersionArtifactEvidence,readOriginalVersionArtifactBytes,verifyOriginalMapPreparedPlan,readOriginalDurableReleaseGrant,verifyOriginalSingleSendTransport},a){
 // No real approvedExclusiveBroker grant, credential ownership, DDL or
 // caller exists currently. This source must not be mounted on assertion.
 if(a!==originalOfficialReleaseCoordinatorAuthority||!db?.prepare||!transport?.request||![verifyOriginalReleaseQueueSlot,readOriginalVersionArtifactEvidence,readOriginalVersionArtifactBytes,verifyOriginalMapPreparedPlan,readOriginalDurableReleaseGrant,verifyOriginalSingleSendTransport].every(f=>typeof f==='function')||!K(approvedBrokerKey?.id)||!H(approvedBrokerKey?.publicKey)||!K(approvedBrokerKey?.brokerId)||!H(approvedBrokerKey?.originalStationExclusiveBrokerGrantHash)||!H(approvedBrokerKey?.singleSendTransportSourceHash)||typeof transport.postOfficialDeploymentOnce!=='function'||!/^[0-9a-f]{32}$/.test(account))return null;
 const originalDb=db,key=snap(approvedBrokerKey),mapKey=approvedStationMapKey?snap(approvedStationMapKey):null,tickets=new WeakMap,mapPlans=new WeakMap,mapLeaseClaims=new WeakMap,promotionClaims=new WeakSet;
 const observe=()=>observeOriginalOfficialDeployment(transport,account,a);
 // Future original release broker must deliver the actual audited private single-send adapter, absent today. Generic request/SDK POST is not accepted.
 const oneSend=async()=>{const p=await verifyOriginalSingleSendTransport(transport,originalDb,account,SCRIPT,a);return !!p&&p.transport===transport&&p.db===originalDb&&p.source==='original-official-release-single-send-transport-v1'&&p.sourceHash===key.singleSendTransportSourceHash&&p.account===account&&p.script===SCRIPT&&p.sdkRetries===0&&p.proxyRetries===0&&p.redirects==='error'&&p.singleSendPerDurablePending===true&&p.verifiesFinalDurablePendingRevision===true&&p.verifiesFinalLeaseHash===true&&p.verifiesFinalServerExpiry===true};
 // A persisted current tuple originates only from prior actual fully verified deployment observation.
 // If an upload changed script-scoped latest bytes, compare that persisted immutable version against actual deployment+version metadata; no fresh active-byte claim.
 const stillPrevious=async(current)=>{
  if(!validCurrent(current))return false;
  const full=await observe();if(full)return eq(full,current);
  // Identity fallback only when a distinct latest upload explains why full current byte observation is unavailable. Same etag + full failure is a real blocker.
  const latest=await scriptListEtag(transport,account);if(!H(latest)||latest===current.scriptEtag)return false;
  const id=await observeActiveIdentity(transport,account);
  return !!id&&same(id,current,['deploymentId','versionId','scriptEtag','formalDbId','bindingCount','bindingTopologyHash'])&&latest===await scriptListEtag(transport,account)
 };
 const artifact=async p=>p.operation==='map-authority'?null:snap(await readOriginalVersionArtifactEvidence(p.target.versionId,p.queueReceipt,originalDb,a));
  async function reconcileTarget(p,evidence){
  const full=await observe();if(full)return same(full,p.target,moduleKeys)?full:null;
  // Retained rollback bytes are independently authenticated historical artifact evidence,
  // never latest script content claimed as active. New candidate uploads require full actual byte readback.
  if(p.operation!=='rollback'||!await verifyVersionEvidence(evidence,p,key,transport,account,readOriginalVersionArtifactBytes,originalDb))return null;
  const latest=await scriptListEtag(transport,account);if(!H(latest)||latest===p.target.scriptEtag)return null;
  const observed=await observeActiveIdentity(transport,account);
  if(!observed||!same(observed,p.target,['versionId','scriptEtag','formalDbId','bindingCount','bindingTopologyHash'])||latest!==await scriptListEtag(transport,account))return null;
  return snap({deploymentId:observed.deploymentId,...p.target});
 }
 const cas=async(prev,next,expiry=null)=>{
  if(!eq(prev,await read(db)))return false;
  try{const q=await db.prepare(updateSQL+(expiry===null?'':' AND '+serverExpiry)).bind(...rowBinds(next),...rowBinds(prev),...(expiry===null?[]:[expiry])).run();if(q?.meta?.changes!==1)return false}catch{return false}
  return eq(next,await read(db))
 };
 async function acquire(grant,auth){
  if(auth!==a)return null;
  try{
   const g=snap(grant),p=g.payload;
   if(!await approvalValid(g,p,account,key)||await verifyOriginalReleaseQueueSlot(p.queueReceipt,p.releaseApprovalId,p.releaseApprovalHash,key.originalStationExclusiveBrokerGrantHash,a)!==true)return null;
   const r=await read(db),current=parse(r?.current_json);
   if(!r||r.phase!=='idle'||!eq(p.previous,current)||!await stillPrevious(current))return null;
   const evidence=await artifact(p);if(p.operation!=='map-authority'&&!await verifyVersionEvidence(evidence,p,key,transport,account,readOriginalVersionArtifactBytes,originalDb))return null;
   // Private random lease secret is never sent or persisted. Hash only in D1.
   const token=hex(crypto.getRandomValues(new Uint8Array(32))),leaseHash=await sha(token),approvalHash=await sha(json(g));
   if(!eq(g,snap(await readOriginalDurableReleaseGrant(p.queueReceipt,approvalHash,originalDb,a))))return null;
   const next=advance(r,'held',{operation:p.operation,lease_hash:leaseHash,approval_hash:approvalHash,release_approval_id:p.releaseApprovalId,release_approval_hash:p.releaseApprovalHash,queue_receipt:p.queueReceipt,expected_json:json(p.target),expires_real_ms:p.expiresRealMs});
   if(!await cas(r,next,p.expiresRealMs))return null;
   const ticket=Object.freeze({source:'opaque-original-official-release-lease-v1',operation:p.operation});tickets.set(ticket,{db:originalDb,token,leaseHash,approvalHash,g,p,evidence});return ticket
  }catch{return null}
 }
 async function rowFor(ticket){
  const t=tickets.get(ticket);if(!t||t.db!==db)return null;
  const r=await read(db);if(!r||r.phase==='idle'||r.lease_hash!==t.leaseHash||r.approval_hash!==t.approvalHash||r.release_approval_id!==t.p.releaseApprovalId||r.release_approval_hash!==t.p.releaseApprovalHash||r.queue_receipt!==t.p.queueReceipt||r.operation!==t.p.operation||r.expected_json!==json(t.p.target))return null;
  return {t,r}
 }
 // Independent actual durable grant, cryptographic broker signature and real queue authorization re-read.
 async function currentLeaseAuthority(t,r){
  if(!t||t.db!==originalDb||!r||r.phase==='idle'||r.lease_hash!==t.leaseHash||r.approval_hash!==t.approvalHash||r.release_approval_id!==t.p.releaseApprovalId||r.release_approval_hash!==t.p.releaseApprovalHash||r.queue_receipt!==t.p.queueReceipt||r.operation!==t.p.operation||r.expected_json!==json(t.p.target)||r.expires_real_ms!==t.p.expiresRealMs||Date.now()>=r.expires_real_ms)return false;
  const durable=snap(await readOriginalDurableReleaseGrant(r.queue_receipt,r.approval_hash,originalDb,a));
  return eq(durable,t.g)&&await sha(json(durable))===r.approval_hash&&await approvalValid(durable,t.p,account,key)&&await verifyOriginalReleaseQueueSlot(t.p.queueReceipt,t.p.releaseApprovalId,t.p.releaseApprovalHash,key.originalStationExclusiveBrokerGrantHash,a)===true&&eq(r,await read(db))&&Date.now()<r.expires_real_ms;
 }
 async function reconcile(ticket,auth){
  if(auth!==a)return null;
  try{
   const v=await rowFor(ticket);if(!v||!['external-pending','external-observed'].includes(v.r.phase))return null;
   let {r,t}=v;const observed=await reconcileTarget(t.p,t.evidence);
   // No automatic retry after any ambiguous API response, including observation
   // of old version. Durable external-pending remains locked indefinitely.
   if(!observed||!same(observed,t.p.target,moduleKeys)||observed.deploymentId===parse(r.current_json).deploymentId)return Object.freeze({ok:false,requiresOriginalReleaseReconciliation:true});
   if(r.phase==='external-pending'){const next=advance(r,'external-observed',{observed_json:json(observed)});if(!await cas(r,next))return null;r=next}
   if(!eq(observed,parse(r.observed_json))||!eq(observed,await reconcileTarget(t.p,t.evidence)))return null;
   const done=idle(r,observed);if(!await cas(r,done))return null;
   tickets.delete(ticket);return snap({ok:true,source:'original-single-release-broker-readback-v1',deployment:observed,verifiedAtRealMs:Date.now()})
  }catch{return null}
 }
 async function promote(ticket,auth){
  if(auth!==a||!tickets.has(ticket)||promotionClaims.has(ticket))return null;
  promotionClaims.add(ticket);
  try{
   const v=await rowFor(ticket);if(!v||v.r.phase!=='held'||!['activate','rollback'].includes(v.r.operation)||Date.now()>=v.r.expires_real_ms)return null;
   const {r,t}=v;if(!await oneSend()||!await currentLeaseAuthority(t,r))return null;const targetMeta=await versionMeta(transport,rootPath(account),t.p.target.versionId);if(!targetMeta||!same(targetMeta,t.p.target,['formalDbId','bindingCount','bindingTopologyHash','scriptEtag'])||!await approvalValid(t.g,t.p,account,key)||await verifyOriginalReleaseQueueSlot(t.p.queueReceipt,t.p.releaseApprovalId,t.p.releaseApprovalHash,key.originalStationExclusiveBrokerGrantHash,a)!==true||!await stillPrevious(parse(r.current_json))||!eq(t.evidence,await artifact(t.p))||!await verifyVersionEvidence(t.evidence,t.p,key,transport,account,readOriginalVersionArtifactBytes,originalDb))return null;
   // Durable pending must succeed before the one and only external promotion.
   const pending=advance(r,'external-pending');if(!await cas(r,pending,r.expires_real_ms))return null;
   if(Date.now()>=r.expires_real_ms||!await oneSend()||!eq(pending,await read(db))||!await currentLeaseAuthority(t,pending)||Date.now()>=r.expires_real_ms)return Object.freeze({ok:false,requiresOriginalReleaseReconciliation:true});
   // Future sole release credential, not the Worker or user-facing route.
   // Once pending, never re-send on failure; reconcile authoritative GET.
   try{await transport.postOfficialDeploymentOnce({method:'POST',path:rootPath(account)+'/deployments',retry:'never',redirect:'error',durablePendingRevision:pending.revision,durablePendingLeaseHash:pending.lease_hash,durablePendingApprovalHash:pending.approval_hash,expiresRealMs:pending.expires_real_ms,body:{strategy:'percentage',versions:[{version_id:t.p.target.versionId,percentage:100}],annotations:{'workers/message':'Original queue '+t.p.queueReceipt}}})}catch{}
   return await reconcile(ticket,a)
  }catch{return null}
 }
 async function cancelUntouched(ticket,auth){
  if(auth!==a||promotionClaims.has(ticket)||mapLeaseClaims.has(ticket))return null;
  try{const v=await rowFor(ticket);if(!v||v.r.phase!=='held'||!await stillPrevious(parse(v.r.current_json)))return null;
   const done=idle(v.r,parse(v.r.current_json));if(!await cas(v.r,done))return null;tickets.delete(ticket);return Object.freeze({ok:true,cancelledBeforeExternal:true})
  }catch{return null}
 }
 async function recover(recoveryGrant,auth){
  if(auth!==a)return null;
  try{
   const g=snap(recoveryGrant),p=g.payload,r=await read(db);
   if(!r||r.phase==='idle'||!exact(p,recoveryFields)||p.account!==account||p.script!==SCRIPT||p.formalDbId!==DB_ID||p.brokerId!==key.brokerId||p.gateRowHash!==await sha(json(r))||p.gateRevision!==r.revision||p.phase!==r.phase||p.operation!==r.operation||p.originalApprovalHash!==r.approval_hash||p.queueReceipt!==r.queue_receipt||!K(p.releaseApprovalId)||!H(p.releaseApprovalHash)||!N(p.recoveryExpiresRealMs)||p.recoveryExpiresRealMs<=Date.now()||p.recoveryExpiresRealMs-Date.now()>900000||g.keyId!==key.id||unhex(g.signature)?.length!==64)return null;
   const pub=await crypto.subtle.importKey('raw',unhex(key.publicKey),'Ed25519',false,['verify']);
   if(!await crypto.subtle.verify('Ed25519',pub,unhex(g.signature),enc(json(['world63-original-release-recovery-v1',key.id,p])))||await verifyOriginalReleaseQueueSlot(p.queueReceipt,p.releaseApprovalId,p.releaseApprovalHash,key.originalStationExclusiveBrokerGrantHash,a)!==true)return null;
   const original=snap(await readOriginalDurableReleaseGrant(r.queue_receipt,r.approval_hash,originalDb,a)),old=original?.payload;
   if(!old||await sha(json(original))!==r.approval_hash||!await approvalValid(original,old,account,key,true)||old.queueReceipt!==r.queue_receipt||old.releaseApprovalId!==r.release_approval_id||old.releaseApprovalHash!==r.release_approval_hash||old.operation!==r.operation||!eq(old.previous,parse(r.current_json))||!eq(old.target,parse(r.expected_json)))return null;
   if(r.phase==='held'){
    // No external call can start before a successful durable pending CAS.
    // Signed recovery cancels untouched, never reissues a lease or promotes.
    if(!await stillPrevious(parse(r.current_json))||!await cas(r,idle(r,parse(r.current_json)),p.recoveryExpiresRealMs))return null;
    return Object.freeze({ok:true,recoveredUntouched:true,externalCalls:0})
   }
   if(!['external-pending','external-observed'].includes(r.phase))return null;
   const ev=await artifact(old);if(!await verifyVersionEvidence(ev,old,key,transport,account,readOriginalVersionArtifactBytes,originalDb))return null;
   const observed=await reconcileTarget(old,ev);
   // Old version or an unknown/partial target remains locked. No retry/rollback here.
   if(!observed||observed.deploymentId===old.previous.deploymentId)return Object.freeze({ok:false,requiresOriginalReleaseReconciliation:true,externalCalls:0});
   let current=r;
   if(r.phase==='external-pending'){const next=advance(r,'external-observed',{observed_json:json(observed)});if(!await cas(r,next,p.recoveryExpiresRealMs))return null;current=next}
   if(!eq(parse(current.observed_json),observed)||!eq(observed,await reconcileTarget(old,ev))||!await cas(current,idle(current,observed),p.recoveryExpiresRealMs))return null;
   return snap({ok:true,reconciled:true,externalCalls:0,deployment:observed})
  }catch{return null}
 }
 async function prepareMapFence(ticket,mapOwnerCapsule,request,auth,claim=null){
  if(auth!==a||mapLeaseClaims.has(ticket)&&mapLeaseClaims.get(ticket)!==claim||!mapOwnerCapsule||!request?.headers?.get||!mapKey||!K(mapKey.stationUid)||!K(mapKey.id)||!H(mapKey.publicKey)||!H(mapKey.formalDatabaseHash)||!H(mapKey.originalStationMapSigningGrantHash)||!K(mapKey.originalStationMapSigningGrantId)||!K(mapKey.originalStationRootKeyId)||!H(mapKey.originalStationRootPublicKey)||!H(mapKey.originalSigningGrantRevocationHeadHash))return null;
  try{
   const v=await rowFor(ticket);if(!v||v.r.phase!=='held'||v.r.operation!=='map-authority'||Date.now()>=v.r.expires_real_ms)return null;
   const {r,t}=v;if(!await currentLeaseAuthority(t,r))return null;const observed=await observe();
   // Genuine original #2431 owner must expose its private capsule to this exact future native transaction owner. No current adapter/consume exists.
   const candidate=await verifyOriginalMapPreparedPlan(mapOwnerCapsule,request,originalDb,a);
   if(!candidate||candidate.db!==originalDb||candidate.request!==request)return null;
   const q=snap(candidate.proof),p=q.stationApproval,h=q.originalHead,session=q.originalSession,body=q.exactReceiptBody;
   if(!observed||!eq(observed,parse(r.current_json))||!same(observed,t.p.target,moduleKeys)||q.source!=='original-formal-map-prepared-cas-proof-v3'||!exact(p,mapStationFields)||!same(p,observed,['deploymentId','entryModuleHash','runtimeModuleHash','workerModuleHash'])||p.stationUid!==mapKey.stationUid||p.formalDatabaseHash!==mapKey.formalDatabaseHash||p.originalReleaseApprovalId!==t.p.releaseApprovalId||p.originalReleaseApprovalHash!==t.p.releaseApprovalHash||p.requestId!==q.requestId||!K(q.requestId)||!['approve','revoke'].includes(p.operation)||q.operation!==p.operation||!N(h?.worldVersion)||!N(h.worldVersion+1)||q.expectedWorldVersion!==h.worldVersion+1||!same(p,h,['worldVersion','worldMs','epochId','epochAt'])||typeof h.exactWorldBody!=='string'||JSON.stringify(parse(h.exactWorldBody))!==h.exactWorldBody||p.exactWorldBodyHash!==await sha(h.exactWorldBody)||!N(p.expiresRealMs)||p.expiresRealMs<=Date.now()||!N(p.expiresWorldMs)||p.expiresWorldMs<=h.worldMs||q.stationKeyId!==mapKey.id||unhex(q.stationSignature)?.length!==64||!same(body,p,['epochId','epochAt'])||body.request!==p.requestId||body.authorityDomain!=='formal-official-signed-map'||body.approved!==true||!eq(body.stationApproval,p)||body.stationKeyId!==q.stationKeyId||body.stationSignature!==q.stationSignature||!eq(body.stationSigningGrant,q.stationSigningGrant)||!await verifyOriginalMapSigningGrant(p,q.stationSigningGrant,mapKey,q.originalSigningGrantStatus))return null;
   const pub=await crypto.subtle.importKey('raw',unhex(mapKey.publicKey),'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',pub,unhex(q.stationSignature),enc(json(['formal-official-map-station-authorization-v2',mapKey.id,p]))))return null;
   if(p.operation==='approve'?(body.source!=='original-official-signed-map-release-v2'||body.type!=='formalSignedMapRelease'||body.effectiveVersion!==q.expectedWorldVersion||body.effectiveWorldMs!==h.worldMs||!same(body,p,['mapRevision','manifestHash','bundleHash','releaseId','directoryHash','expiresRealMs','expiresWorldMs'])):(body.source!=='original-signed-map-revocation-v1'||body.type!=='formalSignedMapReleaseRevocation'||body.revokedReceipt!==p.predecessorReceipt||body.revokedPayloadHash!==p.predecessorHash))return null;
   const raw=request.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
   if(!raw||session?.source!=='original-A2-session-fence-v1'||session.verified!==true||session.actor!==p.stationUid||session.tokenHash!==await sha(raw)||Date.parse(session.expiresAt)<=Date.now())return null;
   const sr=await db.prepare("SELECT s.user_id actor,s.expires_at expiresAt,s.created_at createdAt FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(session.tokenHash,p.stationUid).first();
   const head=await db.prepare("SELECT w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2").first();
   if(!same(sr,session,['actor','expiresAt','createdAt'])||!eq(head,h)||!eq(r,await read(db))||!eq(observed,await observe())||Date.now()>=p.expiresRealMs)return null;
   const again=await verifyOriginalMapPreparedPlan(mapOwnerCapsule,request,originalDb,a);
   if(!again||again.db!==originalDb||again.request!==request||!eq(q,snap(again.proof))||!await currentLeaseAuthority(t,r)||mapLeaseClaims.has(ticket)&&mapLeaseClaims.get(ticket)!==claim)return null;
   // This is only a matched private source preparation, NOT a combined transaction.
   // Future original #2431 native consume must add this exact gate/existing A2/head CAS
   // to its actual typed receipt and finalize this gate row in the same D1 batch.
   const proof=Object.freeze({source:'opaque-original-map-release-fence-v2',requiresNativeMapOwner:true,combinedTransaction:false,readyForRelease:false,writes:0});
   const receiptRef={actor:p.stationUid,requestId:p.requestId,worldVersion:h.worldVersion+1},end=idle(r,observed,json(receiptRef));
   const gateSQL='EXISTS(SELECT 1 FROM '+TABLE+' WHERE singleton=1 AND '+rowFence+' AND '+serverExpiry+')';
   mapPlans.set(proof,{db,leaseTicket:ticket,mapOwnerCapsule,request,gateSQL,gateBinds:Object.freeze([...rowBinds(r),r.expires_real_ms]),endSQL:updateSQL,endBinds:Object.freeze([...rowBinds(end),...rowBinds(r)]),exactSource:q,expectedDeployment:observed});
   return proof
  }catch{return null}
 }
 // No consume or commit is exposed: real #2431 private map writer must
 // integrate this exact mapPlans guard atomically; source-only until then.
 return Object.freeze({acquire,promote,reconcile,cancelUntouched,recover,prepareMapFence})
}
