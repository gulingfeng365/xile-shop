// Integration point for the existing authenticated Worker, not a Worker
// entry or a preview. No filesystem, network client, test identity, storage
// binding, release authority or entitlement is implemented here.
import {expectRevision,requirePin,sameRevision} from './city2d-map-contract.js';

const bytes=new TextEncoder();
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
  n=>n.toString(16).padStart(2,'0')).join('');
const sha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const check=ok=>{if(!ok)throw Error('unavailable national release')};
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const refused=status=>new Response(null,{status,headers});
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const scenePaths=new Set(['scene/pose','scene/metro','scene/air','scene/link','scene/search','scene/guide','scene/crowd']);
// The original owner may generate this independent reviewed MANIFEST record
// ONLY when a real approved signed map exists. It is intentionally null in
// the current source candidate. Never embed the bundle/release digest here:
// the bundle hashes this browser source and would be self-referential.
// The actual active bundle, release and continuity receipt are supplied by
// the existing trusted owner active record, never a request or shard.
const REVIEWED_STREET_RETENTION_MANIFEST=null;
// No actual same-DB typed route-commit CAS exists yet. Do not activate
// reviewed geometry from an outer preflight receipt alone.
const REVIEWED_NATIVE_ROUTE_ATOMIC_FENCE_READY=false;
export const retentionRuntimeFenceConfigured=()=>REVIEWED_NATIVE_ROUTE_ATOMIC_FENCE_READY;
const actualOwnerScopes=new WeakMap(),reviewedLeases=new WeakMap(),verifiedRouteWitnesses=new WeakMap();
const serverHost=typeof window==='undefined'&&typeof document==='undefined';
const own=(x,k)=>Object.hasOwn(x,k);
const exactKeys=(x,keys)=>x&&typeof x==='object'&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
const equalPin=(a,b)=>{try{return sameRevision(requirePin(a),requirePin(b));}catch{return false;}};
function configuredRecord(){
  const r=REVIEWED_STREET_RETENTION_MANIFEST;
  if(r===null)return null;
  check(exactKeys(r,['format','pin','originalPin','descriptorDigest','origin'])&&
    r.format==='xl-reviewed-street-retention-manifest-v1'&&sha(r.descriptorDigest)&&
    equalPin(r.pin,r.pin)&&equalPin(r.originalPin,r.originalPin)&&!equalPin(r.pin,r.originalPin)&&
    new URL(r.origin).origin===r.origin&&new URL(r.origin).protocol==='https:');
  return Object.freeze({...r,pin:Object.freeze({...r.pin}),originalPin:Object.freeze({...r.originalPin})});
}
export const retentionDeploymentConfigured=()=>configuredRecord()!==null;
// Pure inspect-only literal: no raw, callback or setter can change it.
export const configuredRetentionManifest=()=>configuredRecord();
function expectsRetention(pin,origin){
  const r=configuredRecord();return !!(r&&equalPin(pin,r.pin)&&origin===r.origin);
}
// Reuse the original formal official map head/zero-delta typed receipt
// schema used by the native wage owner (#2422), not a CF version label or
// unsigned file hash. The sole authenticated original owner must re-read
// this record and its revocation fence on the existing outer active read;
// this module is a consumer only, with no D1 handle, write or new mint.
const mapHeadKeys=['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
const integer=(x,min)=>Number.isSafeInteger(x)&&x>=min;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
async function verifiedFormalOriginalMap(current,pin,bundleDigest,q){
  const p=current.formalMapAuthority,h=p?.head,r=p?.receipt;
  check(p?.originalMapHeadVerified===true&&p.revocationVerified===true&&p.revokedReceiptCount===0&&p.activeReleaseFenceVerified===true&&
    p.releaseDigest===current.releaseDigest&&p.bundleDigest===bundleDigest&&equalPin(p.pin,pin)&&
    exactKeys(h,mapHeadKeys)&&h.source==='original-official-signed-map-head-v2'&&
    key(p.originalMapAuthorityActor)&&h.receiptActor===p.originalMapAuthorityActor&&key(h.receiptId)&&sha(h.receiptHash)&&
    key(p.epochId)&&h.epochId===p.epochId&&integer(p.epochAt,0)&&h.epochAt===p.epochAt&&
    integer(p.worldVersion,1)&&integer(p.worldMs,p.epochAt)&&integer(h.effectiveVersion,1)&&h.effectiveVersion<=p.worldVersion&&
    integer(h.effectiveWorldMs,p.epochAt)&&h.effectiveWorldMs<=p.worldMs&&integer(h.expiresRealMs,Date.now()+1)&&integer(h.expiresWorldMs,p.worldMs+1)&&
    h.mapRevision===pin.revision&&h.manifestHash===pin.manifestDigest&&h.bundleHash===bundleDigest&&key(h.releaseId)&&
    q.originalMapAuthorityActor===p.originalMapAuthorityActor&&q.originalMapReleaseId===h.releaseId&&q.originalMapReceiptHash===h.receiptHash&&
    r?.actor===h.receiptActor&&r.requestId===h.receiptId&&r.delta===0&&r.version===h.effectiveVersion&&r.worldMs===h.effectiveWorldMs&&typeof r.command==='string'&&r.command.length<=65536);
  const v=p.revocationScope;
  check(v?.source==='original-signed-map-revocation-v1'&&v.type==='formalSignedMapReleaseRevocation'&&v.authorityDomain==='formal-official-signed-map'&&
    v.actor===h.receiptActor&&v.epochId===h.epochId&&v.epochAt===h.epochAt&&v.revokedReceipt===h.receiptId&&v.revokedPayloadHash===h.receiptHash&&v.maxVersion===p.worldVersion);
  let body,rawHead;try{body=JSON.parse(r.command);rawHead=JSON.parse(p.headRaw);}catch{check(false);}
  check(typeof p.headRaw==='string'&&p.headRaw.length<=65536&&JSON.stringify(canon(rawHead))===JSON.stringify(canon(h)));
  check(body?.source==='original-official-signed-map-release-v2'&&body.type==='formalSignedMapRelease'&&body.authorityDomain==='formal-official-signed-map'&&
    body.approved===true&&body.request===h.receiptId&&['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'].every(k=>body[k]===h[k])&&
    await digest(bytes.encode(JSON.stringify(canon(body))))===h.receiptHash);
  return Object.freeze({head:Object.freeze({...h}),headRaw:p.headRaw,receiptCommand:r.command,
    observedVersion:p.worldVersion,observedWorldMs:p.worldMs});
}
async function activeRecord(pin,bundleDigest,current,origin){
  if(!expectsRetention(pin,origin)||!retentionRuntimeFenceConfigured())return null;
  const r=configuredRecord(),q=current?.streetRetention,confirmed=current?.confirmedActivation;
  // Exact original approved bundle, release and the actual #32 position
  // fence are separate from the independently verified map authority.
  check(current?.status==='verified-active'&&current.bundleDigest===bundleDigest&&sha(current.releaseDigest)&&
    equalPin(current.pin,r.pin)&&q?.status==='formal-acceptance-verified'&&q.queue===32&&q.direction==='activate'&&q.service==='xile-world63-official'&&q.positionContinuityFenceVerified===true&&
    q.descriptorDigest===r.descriptorDigest&&sha(q.positionContinuityDigest)&&sha(q.scopePinDigest)&&sha(q.slotDigest)&&sha(q.receiptDigest)&&
    q.bundleDigest===bundleDigest&&q.releaseDigest===current.releaseDigest&&equalPin(q.pin,r.pin)&&
    key(current.workerVersion)&&confirmed?.confirmed===true&&confirmed.operationId===q.scopePinDigest&&confirmed.version===current.workerVersion&&
    confirmed.positionContinuityFenceVerified===true&&confirmed.positionContinuityDigest===q.positionContinuityDigest&&
    confirmed.originalMapAuthorityActor===q.originalMapAuthorityActor&&confirmed.originalMapReleaseId===q.originalMapReleaseId&&
    confirmed.originalMapReceiptHash===q.originalMapReceiptHash);
  const witness=await verifiedFormalOriginalMap(current,pin,bundleDigest,q);
  const formalMapAuthorityReceiptHash=witness.head.receiptHash;
  // Public digest only: bind the actual typed identity, raw head and
  // receipt without exposing the private actor or receipt body. World
  // progress alone does not churn the geometry cache.
  const formalMapAuthorityIdentityDigest=await digest(bytes.encode(JSON.stringify(canon({head:witness.head,headRaw:witness.headRaw,receiptCommand:witness.receiptCommand}))));
  const record=Object.freeze({...r,bundleDigest,releaseDigest:current.releaseDigest,
    positionContinuityDigest:q.positionContinuityDigest,scopePinDigest:q.scopePinDigest,formalMapAuthorityReceiptHash,formalMapAuthorityIdentityDigest,
    workerVersion:current.workerVersion,slotDigest:q.slotDigest,receiptDigest:q.receiptDigest,operationId:confirmed.operationId});
  verifiedRouteWitnesses.set(record,witness);
  return record;
}
function ownerMarker(r){
  return {format:r.format,bundleDigest:r.bundleDigest,releaseDigest:r.releaseDigest,
    descriptorDigest:r.descriptorDigest,positionContinuityDigest:r.positionContinuityDigest,scopePinDigest:r.scopePinDigest,formalMapAuthorityReceiptHash:r.formalMapAuthorityReceiptHash,formalMapAuthorityIdentityDigest:r.formalMapAuthorityIdentityDigest,
    workerVersion:r.workerVersion,slotDigest:r.slotDigest,receiptDigest:r.receiptDigest,operationId:r.operationId};
}
function ownerHeaders(r){
  const h=ownerMarker(r);
  return {'X-Xile-Reviewed-Map-Bundle':h.bundleDigest,'X-Xile-Reviewed-Map-Release':h.releaseDigest,
    'X-Xile-Reviewed-Street-Retention':h.descriptorDigest,'X-Xile-Position-Continuity-Receipt':h.positionContinuityDigest,
    'X-Xile-Reviewed-Map-Scope':h.scopePinDigest,'X-Xile-Formal-Map-Receipt':h.formalMapAuthorityReceiptHash,'X-Xile-Formal-Map-Identity':h.formalMapAuthorityIdentityDigest,
    'X-Xile-Reviewed-Worker-Version':h.workerVersion,'X-Xile-Reviewed-Slot':h.slotDigest,
    'X-Xile-Reviewed-Receipt':h.receiptDigest,'X-Xile-Reviewed-Operation':h.operationId};
}
const sameRecord=(a,b)=>a===null&&b===null||!!a&&!!b&&Object.keys(ownerMarker(a)).every(k=>ownerMarker(a)[k]===ownerMarker(b)[k]);
const mapPath=p=>p==='manifest.json'||p==='directory.json'||/^districts\/YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+\.json$/.test(p);
// Existing owner factory is the only source of handles in this WeakMap.
// No public function accepts a claimed active record, arbitrary raw reader,
// policy graph, scope string, or new approval callback.
export async function reviewedServerRetentionLease(handles,env){
  const scope=actualOwnerScopes.get(handles);
  if(!serverHost||!scope||!expectsRetention(scope.pin,scope.origin))return null;
  const record=await activeRecord(scope.pin,scope.bundleDigest,await scope.activeScope(env),scope.origin);
  check(record);
  const lease=Object.freeze({});
  reviewedLeases.set(lease,{record,async read(path){
    check(mapPath(path)&&sameRecord(record,await activeRecord(scope.pin,scope.bundleDigest,await scope.activeScope(env),scope.origin)));
    const ref=scope.files.get(path);check(ref);
    const payload=await scope.readAsset(scope.prefix+ref.path,env);
    check(payload instanceof ArrayBuffer||payload instanceof Uint8Array);
    const copy=new Uint8Array(payload instanceof ArrayBuffer?payload.slice(0):payload);
    check(copy.byteLength===ref.bytes&&await digest(copy)===ref.digest&&sameRecord(record,await activeRecord(scope.pin,scope.bundleDigest,await scope.activeScope(env),scope.origin)));
    return copy;
  }});
  return lease;
}
// Browser authority comes from the actual protected same-origin owner
// page AND matching owner response headers on every resource read. A raw
// digest reader, fake DOM marker or caller callback does not grant a lease.
const browserFetch=typeof window!=='undefined'&&typeof window.fetch==='function'?window.fetch.bind(window):null;
export function reviewedBrowserRetentionLease(){
  const config=configuredRecord();
  if(!config||!retentionRuntimeFenceConfigured()||!browserFetch||typeof document==='undefined'||typeof location==='undefined'||location.origin!==config.origin)return null;
  const node=document.getElementById('nationalMapBinding');
  if(!node||!document.body.hasAttribute('data-world63-owner-play'))return null;
  let page;try{page=JSON.parse(node.textContent);}catch{return null;}
  const mark=page?.reviewedStreetRetention;
  if(page?.mode!=='approved'||!equalPin(page.pin,config.pin)||page.reviewedManifestDigest!==config.pin.manifestDigest||
    !exactKeys(mark,['format','bundleDigest','releaseDigest','descriptorDigest','positionContinuityDigest','scopePinDigest','formalMapAuthorityReceiptHash','formalMapAuthorityIdentityDigest','workerVersion','slotDigest','receiptDigest','operationId'])||
    mark.format!==config.format||mark.descriptorDigest!==config.descriptorDigest||
    ![mark.bundleDigest,mark.releaseDigest,mark.positionContinuityDigest,mark.scopePinDigest,mark.formalMapAuthorityReceiptHash,mark.formalMapAuthorityIdentityDigest,mark.slotDigest,mark.receiptDigest,mark.operationId].every(sha)||!key(mark.workerVersion)||mark.operationId!==mark.scopePinDigest)return null;
  const record=Object.freeze({...config,bundleDigest:mark.bundleDigest,releaseDigest:mark.releaseDigest,
    positionContinuityDigest:mark.positionContinuityDigest,scopePinDigest:mark.scopePinDigest,formalMapAuthorityReceiptHash:mark.formalMapAuthorityReceiptHash,formalMapAuthorityIdentityDigest:mark.formalMapAuthorityIdentityDigest,
    workerVersion:mark.workerVersion,slotDigest:mark.slotDigest,receiptDigest:mark.receiptDigest,operationId:mark.operationId});
  const lease=Object.freeze({});
  reviewedLeases.set(lease,{record,async read(path){
    check(mapPath(path)&&location.origin===record.origin&&document.getElementById('nationalMapBinding')===node);
    const res=await browserFetch('/world63-map/'+record.pin.revision+'/'+path,{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store'});
    check(res.status===200&&!res.redirected&&Object.entries(ownerHeaders(record)).every(([k,v])=>res.headers.get(k)===v));
    return res.arrayBuffer();
  }});
  return lease;
}
export function reviewedRetentionLeaseRecord(lease){return reviewedLeases.get(lease)?.record??null;}
// Private server capability: exact typed D1 raw witness from the original
// actual owner, not a page marker, user, or browser bytes.
export function reviewedNativeRouteWitness(lease){
  const record=serverHost?reviewedLeases.get(lease)?.record:null;
  return record?verifiedRouteWitnesses.get(record)??null:null;
}
export function reviewedRetentionLeaseFingerprint(lease){const record=reviewedRetentionLeaseRecord(lease);return record?JSON.stringify(ownerMarker(record)):null;}
export function readReviewedRetentionBytes(lease,path,pin){
  const held=reviewedLeases.get(lease);check(held&&equalPin(pin,held.record.pin)&&mapPath(path));
  return held.read(path);
}


function policy(csp,prefix) {
  const parts=csp?.split(';');
  const match=parts?.filter(s=>/^\s*connect-src\s/i.test(s))??[];
  check(match.length===1&&!/['"]none['"]|,|\*/.test(match[0])&&!match[0].includes('/world63-map/'));
  parts[parts.indexOf(match[0])]=match[0].trimEnd()+' '+prefix;
  return parts.join(';');
}

// bundleDigest must come from the pinned owner deployment, never from a
// request or the descriptor itself. readActive must validate the current
// authoritative #32 activation (or return null while this map is inactive).
// The original scene owner still validates the character, pin and sequence
// at its own commit point. A verified account alone cannot move or board.
export async function createReviewedMapAssets({bundle,bundleDigest,origin,readActive,authorize,readAsset,scene}) {
  const data=structuredClone(bundle);
  check(sha(bundleDigest)&&await digest(bytes.encode(JSON.stringify(data)+'\n'))===bundleDigest&&
    data.format==='xl-map-02-owner-handoff-v1'&&data.status==='candidate'&&data.releaseApproved===false&&
    data.authorizesWrite===false&&[readActive,authorize,readAsset,scene].every(fn=>typeof fn==='function'));
  const pin=Object.freeze({...requirePin(data.pin)}),prefix='/world63-map/'+pin.revision+'/';
  check(/^xl-map-02-[0-9a-f]{24}$/.test(pin.revision)&&data.prefix===prefix&&
    new URL(origin).origin===origin&&new URL(origin).protocol==='https:');
  const browser='/world63-assets/national/'+pin.revision+'/';
  check(data.browser?.prefix===browser&&data.browser.links?.length===3);
  const allowed=new Set(['manifest.json','directory.json']);
  for(const id of data.districtIds){
    check(/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(id));
    allowed.add('districts/'+id+'.json');
  }
  check(allowed.size===298&&data.resources.length===298&&data.districtIds.length===296);
  const files=new Map();
  for(const row of data.resources){
    check(allowed.delete(row.path)&&sha(row.digest)&&Number.isSafeInteger(row.bytes)&&row.bytes>0&&
      row.bytes<=(row.path==='directory.json'?32:16)*1024*1024);
    files.set(row.path,row);
  }
  check(files.get('manifest.json').digest===pin.manifestDigest&&files.get('directory.json').digest===data.directoryDigest);
  async function activeScope(env) {
    const current=await readActive(env);
    if(current===null)return null;
    check(current?.status==='verified-active'&&current.bundleDigest===bundleDigest&&sha(current.releaseDigest));
    expectRevision(current.pin,pin);
    return structuredClone(current);
  }
  // The old map uses exactly its previous active release string. A future
  // reviewed map requires a separately verified new owner attestation.
  async function active(env) {
    const configured=configuredRecord();
    if(configured&&equalPin(configured.pin,pin)&&(!expectsRetention(pin,origin)||!retentionRuntimeFenceConfigured()))return null;
    const current=await readActive(env);
    if(current===null)return null;
    check(current?.status==='verified-active'&&current.bundleDigest===bundleDigest&&sha(current.releaseDigest));
    expectRevision(current.pin,pin);
    return current.releaseDigest;
  }
  async function retained(env){return expectsRetention(pin,origin)?activeRecord(pin,bundleDigest,await activeScope(env),origin):null;}

  // Decorate only the successful authorized original response. Leave auth
  // errors, redirects, legacy APIs and all unrelated controls untouched.
  async function page(request,response,env) {
    const url=new URL(request.url);
    if(url.pathname!=='/open-world'||request.method!=='GET'||response.status!==200)return response;
    try {
      check(url.origin===origin);
      const release=await active(env);
      if(!release)return response;
      const user=await authorize(request,env);
      if(typeof user!=='string'||!user.length)return refused(401);
      const h=new Headers(response.headers);
      check(/^text\/html(?:;|$)/i.test(h.get('Content-Type')));
      let text=await response.text();
      check(text.split('</head>').length===2&&text.includes('data-world63-owner-play')&&
        text.includes('data-nation="63"')&&!text.includes('nationalMapBinding'));
      // Keep the exact authorized shell including its live owner decorations.
      // Only switch its three public startup links into the new namespace.
      const seen=new Set();
      text=text.replace(/\b(href|src)="\/world63-assets\/(city2d(?:-build)?\.(?:css|js))(?:\?[^"]*)?"/g,
        (old,attr,name)=>{
          const links=data.browser.links.filter(src=>src.startsWith(browser+name+'?'));
          check(links.length===1&&!seen.has(name)&&/\?v=[A-Za-z0-9_.-]+$/.test(links[0]));
          seen.add(name);
          return attr+'="'+links[0]+'"';
        });
      check(seen.size===3);
      const retention=expectsRetention(pin,origin)?await retained(env):null;
      if(expectsRetention(pin,origin))check(retention);
      const config=json({mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest,...(retention?{reviewedStreetRetention:ownerMarker(retention)}:{})});
      const body=text.replace('</head>','<script id="nationalMapBinding" type="application/json">'+config+'</script></head>');
      h.set('Content-Security-Policy',policy(h.get('Content-Security-Policy'),origin+prefix));
      h.set('Cache-Control',headers['Cache-Control']);
      for(const key of ['Content-Length','Content-Encoding','ETag','Content-MD5','Digest'])h.delete(key);
      check(await active(env)===release&&(!retention||sameRecord(retention,await retained(env))));
      return new Response(body,{headers:h});
    }catch{return refused(503)}
  }
  async function map(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith('/world63-map/'))return null;
    if(url.origin!==origin||!url.pathname.startsWith(prefix)||url.search)return refused(404);
    const path=url.pathname.slice(prefix.length),ref=files.get(path);
    if(!ref&&!scenePaths.has(path))return refused(404);
    if(!(ref?['GET','HEAD']:['GET','POST']).includes(request.method))return refused(405);
    try {
      const user=await authorize(request,env);
      if(typeof user!=='string'||!user.length)return refused(401);
      const release=await active(env);
      if(!release)return refused(404);
      const retention=expectsRetention(pin,origin)?await retained(env):null;
      if(ref){
        // Never turn request paths into arbitrary keys. Bind the approved
        // immutable object and recheck its exact decoded bytes on each read.
        const payload=await readAsset(prefix+ref.path,env);
        check(payload instanceof ArrayBuffer||payload instanceof Uint8Array);
        const copy=new Uint8Array(payload instanceof ArrayBuffer?payload.slice(0):payload);
        check(copy.byteLength===ref.bytes&&await digest(copy)===ref.digest&&await active(env)===release&&(!retention||sameRecord(retention,await retained(env))));
        return new Response(request.method==='HEAD'?null:copy,{headers:{...headers,...(retention?ownerHeaders(retention):{}),
          'Content-Type':'application/json; charset=utf-8','ETag':'"'+ref.digest+'"'}});
      }
      if(request.headers.get('If-Match')!=='"'+pin.manifestDigest+'"')return refused(412);
      if(request.method==='POST'&&(request.headers.get('Origin')!==origin||
        request.headers.get('Content-Type')!=='application/json'))return refused(403);
      const reply=await scene(request,env,{user,action:path.slice(6),pin,bundleDigest,releaseDigest:release});
      check(reply instanceof Response&&!reply.redirected&&reply.status>=200&&
        /^application\/json(?:;|$)/i.test(reply.headers.get('Content-Type'))&&await active(env)===release&&(!retention||sameRecord(retention,await retained(env))));
      return new Response(reply.body,{status:reply.status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
    }catch{return refused(503)}
  }
  const handles=Object.freeze({page,map});
  if(serverHost&&retentionDeploymentConfigured())actualOwnerScopes.set(handles,{pin,bundleDigest,origin,activeScope,files,prefix,readAsset});
  return handles;
}
