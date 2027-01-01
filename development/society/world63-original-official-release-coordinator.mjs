// Review-only release coordination candidate. No current binding, route,
// Cloudflare credential, formal D1 initializer or native map owner mount.
export const originalOfficialReleaseCoordinatorAuthority=Symbol('private original single release broker');
const SCRIPT='xile-world63-official',DB_ID='fa5f7920-1c13-4a0f-af78-c6ec8c621404',TABLE='world63_official_release_gate_v1';
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),UUID=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x,json=x=>JSON.stringify(canon(x)),eq=(a,b)=>json(a)===json(b),same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const enc=x=>new TextEncoder().encode(x),hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[0-9a-f]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),n=>parseInt(n,16)):null,sha=async x=>hex(await crypto.subtle.digest('SHA-256',enc(x))),parse=s=>{try{return JSON.parse(s)}catch{return null}};
function snap(x){const active=new Set();function c(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;if(!v||typeof v!=='object'||active.has(v))throw Error('nonplain release proof');active.add(v);
 const a=Array.isArray(v),p=Object.getPrototypeOf(v),d=Object.getOwnPropertyDescriptors(v),ks=Reflect.ownKeys(d);if(a?p!==Array.prototype:p!==Object.prototype&&p!==null)throw Error('nonplain release proof');if(ks.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||k!=='length'&&!d[k].enumerable))throw Error('live release proof');let z;if(a){const n=d.length.value;if(!N(n)||ks.length!==n+1)throw Error('sparse release proof');z=Array.from({length:n},(_,i)=>{if(!d[String(i)])throw Error('sparse release proof');return c(d[String(i)].value)})}else z=Object.fromEntries(ks.sort().map(k=>[k,c(d[k].value)]));active.delete(v);return Object.freeze(z)}return c(x)}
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
const tableColumns=['revision','phase','current_json','operation','lease_hash','approval_hash','queue_receipt','expected_json','observed_json','expires_real_ms','last_map_receipt_json'];
export const originalReleaseGateReadSQL='SELECT '+tableColumns.join(',')+' FROM '+TABLE+' WHERE singleton=1';
const rowFence=tableColumns.map(k=>k+' IS ?').join(' AND ');
const rowBinds=r=>tableColumns.map(k=>r[k]);
const read=async db=>{const r=await db.prepare(originalReleaseGateReadSQL).first();return r?snap(r):null};
const updateSQL='UPDATE '+TABLE+' SET '+tableColumns.map(k=>k+'=?').join(',')+' WHERE singleton=1 AND '+rowFence;
const idle=(r,current,lastMap=r.last_map_receipt_json)=>({...r,revision:r.revision+1,phase:'idle',current_json:json(current),operation:null,lease_hash:null,approval_hash:null,queue_receipt:null,expected_json:null,observed_json:null,expires_real_ms:null,last_map_receipt_json:lastMap});
const advance=(r,phase,more={})=>({...r,revision:r.revision+1,phase,...more});
const serverExpiry="CAST(unixepoch('subsec')*1000 AS INTEGER)<?";
const scopeKeys=['account','script','formalDbId','operation','queueReceipt','previous','target','releaseApprovalId','releaseApprovalHash','expiresRealMs','brokerId'];
// Authenticated original queue's actual exclusive release broker must verify
// station-granted broker signing scope. No key/default or fallback provided.
async function approvalValid(g,p,account,key){
 if(!exact(p,scopeKeys)||p.account!==account||p.script!==SCRIPT||p.formalDbId!==DB_ID||!['activate','rollback','map-authority'].includes(p.operation)||p.brokerId!==key.brokerId||!K(p.queueReceipt)||!K(p.releaseApprovalId)||!H(p.releaseApprovalHash)||!validCurrent(p.previous)||!validTarget(p.target)||!N(p.expiresRealMs)||p.expiresRealMs<=Date.now()||p.expiresRealMs-Date.now()>900000||g.keyId!==key.id||unhex(g.signature)?.length!==64)return false;
 if(!same(p.previous,p.target,['formalDbId','bindingCount','bindingTopologyHash'])||p.operation==='map-authority'&&!same(p.previous,p.target,moduleKeys)||p.operation!=='map-authority'&&p.previous.versionId===p.target.versionId)return false;
 const pub=await crypto.subtle.importKey('raw',unhex(key.publicKey),'Ed25519',false,['verify']);
 return crypto.subtle.verify('Ed25519',pub,unhex(g.signature),enc(json(['world63-original-exclusive-release-broker-v1',key.id,p])))
}
export function createOriginalOfficialReleaseCoordinator({db,account,transport,approvedBrokerKey,verifyOriginalReleaseQueueSlot},a){
 // No real approvedExclusiveBroker grant, credential ownership, DDL or
 // caller exists currently. This source must not be mounted on assertion.
 if(a!==originalOfficialReleaseCoordinatorAuthority||!db?.prepare||!transport?.request||typeof verifyOriginalReleaseQueueSlot!=='function'||!K(approvedBrokerKey?.id)||!H(approvedBrokerKey?.publicKey)||!K(approvedBrokerKey?.brokerId)||!H(approvedBrokerKey?.originalStationExclusiveBrokerGrantHash)||!/^[0-9a-f]{32}$/.test(account))return null;
 const originalDb=db,key=snap(approvedBrokerKey),tickets=new WeakMap,mapPlans=new WeakMap;
 const observe=()=>observeOriginalOfficialDeployment(transport,account,a);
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
   const current=await observe(),r=await read(db);
   if(!current||!r||r.phase!=='idle'||!validCurrent(parse(r.current_json))||!eq(current,parse(r.current_json))||!eq(p.previous,current))return null;
   // Private random lease secret is never sent or persisted. Hash only in D1.
   const token=hex(crypto.getRandomValues(new Uint8Array(32))),leaseHash=await sha(token),approvalHash=await sha(json(g));
   const next=advance(r,'held',{operation:p.operation,lease_hash:leaseHash,approval_hash:approvalHash,queue_receipt:p.queueReceipt,expected_json:json(p.target),expires_real_ms:p.expiresRealMs});
   if(!await cas(r,next,p.expiresRealMs))return null;
   const ticket=Object.freeze({source:'opaque-original-official-release-lease-v1',operation:p.operation});tickets.set(ticket,{db:originalDb,token,leaseHash,approvalHash,g,p});return ticket
  }catch{return null}
 }
 async function rowFor(ticket){
  const t=tickets.get(ticket);if(!t||t.db!==db)return null;
  const r=await read(db);if(!r||r.phase==='idle'||r.lease_hash!==t.leaseHash||r.approval_hash!==t.approvalHash||r.queue_receipt!==t.p.queueReceipt||r.operation!==t.p.operation||r.expected_json!==json(t.p.target))return null;
  return {t,r}
 }
 async function reconcile(ticket,auth){
  if(auth!==a)return null;
  try{
   const v=await rowFor(ticket);if(!v||!['external-pending','external-observed'].includes(v.r.phase))return null;
   let {r,t}=v;const observed=await observe();
   // No automatic retry after any ambiguous API response, including observation
   // of old version. Durable external-pending remains locked indefinitely.
   if(!observed||!same(observed,t.p.target,moduleKeys)||observed.deploymentId===parse(r.current_json).deploymentId)return Object.freeze({ok:false,requiresOriginalReleaseReconciliation:true});
   if(r.phase==='external-pending'){const next=advance(r,'external-observed',{observed_json:json(observed)});if(!await cas(r,next))return null;r=next}
   if(!eq(observed,parse(r.observed_json))||!eq(observed,await observe()))return null;
   const done=idle(r,observed);if(!await cas(r,done))return null;
   tickets.delete(ticket);return snap({ok:true,source:'original-single-release-broker-readback-v1',deployment:observed,verifiedAtRealMs:Date.now()})
  }catch{return null}
 }
 async function promote(ticket,auth){
  if(auth!==a)return null;
  try{
   const v=await rowFor(ticket);if(!v||v.r.phase!=='held'||!['activate','rollback'].includes(v.r.operation)||Date.now()>=v.r.expires_real_ms)return null;
   const {r,t}=v;const targetMeta=await versionMeta(transport,rootPath(account),t.p.target.versionId);if(!targetMeta||!same(targetMeta,t.p.target,['formalDbId','bindingCount','bindingTopologyHash','scriptEtag'])||!await approvalValid(t.g,t.p,account,key)||await verifyOriginalReleaseQueueSlot(t.p.queueReceipt,t.p.releaseApprovalId,t.p.releaseApprovalHash,key.originalStationExclusiveBrokerGrantHash,a)!==true||!eq(parse(r.current_json),await observe()))return null;
   // Durable pending must succeed before the one and only external promotion.
   const pending=advance(r,'external-pending');if(!await cas(r,pending,r.expires_real_ms))return null;
   if(Date.now()>=r.expires_real_ms)return Object.freeze({ok:false,requiresOriginalReleaseReconciliation:true});
   // Future sole release credential, not the Worker or user-facing route.
   // Once pending, never re-send on failure; reconcile authoritative GET.
   try{await transport.request({method:'POST',path:rootPath(account)+'/deployments',body:{strategy:'percentage',versions:[{version_id:t.p.target.versionId,percentage:100}],annotations:{'workers/message':'Original queue '+t.p.queueReceipt}}})}catch{}
   return await reconcile(ticket,a)
  }catch{return null}
 }
 async function cancelUntouched(ticket,auth){
  if(auth!==a)return null;
  try{const v=await rowFor(ticket);if(!v||v.r.phase!=='held'||!eq(parse(v.r.current_json),await observe()))return null;
   const done=idle(v.r,parse(v.r.current_json));if(!await cas(v.r,done))return null;tickets.delete(ticket);return Object.freeze({ok:true,cancelledBeforeExternal:true})
  }catch{return null}
 }
 async function prepareMapFence(ticket,mapSourceProof,auth){
  if(auth!==a)return null;
  try{
   const v=await rowFor(ticket);if(!v||v.r.phase!=='held'||v.r.operation!=='map-authority'||Date.now()>=v.r.expires_real_ms)return null;
   const {r,t}=v,observed=await observe(),p=snap(mapSourceProof);
   if(!observed||!eq(observed,parse(r.current_json))||!same(observed,t.p.target,moduleKeys)||!same(p,observed,['deploymentId','entryModuleHash','runtimeModuleHash','workerModuleHash'])||p.source!=='original-current-verified-map-native-source-v1'||!H(p.formalMapApprovalHash)||!K(p.requestId)||!K(p.stationUid)||!N(p.expectedWorldVersion)||!H(p.exactWorldBodyHash)||!eq(r,await read(db)))return null;
   // Actual native map owner must bind this exact gate predicate in its
   // own society_guard CAS and change the gate row in the SAME native
   // receipt+world D1 batch. No real native consume/caller exists today.
   const proof=Object.freeze({source:'opaque-original-map-release-fence-v1',requiresNativeMapOwner:true,readyForRelease:false,writes:0});
   const receiptRef={actor:p.stationUid,requestId:p.requestId,worldVersion:p.expectedWorldVersion};
   const end=idle(r,observed,json(receiptRef));
   const gateSQL='EXISTS(SELECT 1 FROM '+TABLE+' WHERE singleton=1 AND '+rowFence+' AND '+serverExpiry+')';
   mapPlans.set(proof,{db,leaseTicket:ticket,gateSQL,gateBinds:Object.freeze([...rowBinds(r),r.expires_real_ms]),endSQL:updateSQL,endBinds:Object.freeze([...rowBinds(end),...rowBinds(r)]),exactSource:p,expectedDeployment:observed});
   return proof
  }catch{return null}
 }
 // No consume or commit is exposed: real #2431 private map writer must
 // integrate this exact mapPlans guard atomically; source-only until then.
 return Object.freeze({acquire,promote,reconcile,cancelUntouched,prepareMapFence})
}
