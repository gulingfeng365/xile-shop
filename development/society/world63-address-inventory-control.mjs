// Independent protected normal owner control; default disabled. No public role,
// credentials, occupancy, allocation or scope-signing endpoint.
export const addressInventoryPath='/api/world/world63/owner-address-inventory';
export const addressInventoryMode='owner-approved-address-inventory-v1';
export const addressInventoryWaveCap=2;
const ORIGIN='https://xn--fjqs1p.shop',CONFIRM='register-addresses-only-no-occupancy';
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,N=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(o,ks)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(typeof x==='string'?x:canonical(x));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),v=>v.toString(16).padStart(2,'0')).join('');
const hex=x=>Uint8Array.from(x.match(/../g).map(v=>parseInt(v,16)));
const unhex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const pinFields=['epochId','epochAt','worldVersion','worldMs'];
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const headers={'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Vary':'Cookie'};
const json=(value,status=200)=>Response.json(value,{status,headers});
const fail=(code,status=403)=>json({ok:false,code,assignmentWrites:0},status);
const read=(db,q,...a)=>db.prepare(q).bind(...a).first(),all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;
const headSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const groupsSQL=`SELECT g.group_offset off,g.group_digest digest,g.candidate_count n,COUNT(r.home_id) done
 FROM world63_address_inventory_group_v1 g JOIN json_each(g.entries_json) j
 LEFT JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=g.epoch_id AND r.epoch_at=g.epoch_at AND r.batch_approval_id=g.approval_id AND r.home_id=json_extract(j.value,'$[0]') AND r.geometry_sha=json_extract(j.value,'$[1]') AND r.verified_sleeping_places=json_extract(j.value,'$[2]')
 WHERE g.epoch_id=? AND g.epoch_at=? AND g.approval_id=? GROUP BY g.group_offset,g.group_digest,g.candidate_count ORDER BY g.group_offset`;
// Reuse verified geometry only for the same authoritative map object and
// exact epoch/world pin. Every preflight still re-reads map/rights and the
// original INSERT guard still fences mutations. No stale proof or cross-map.
export function createAddressGeometryMemo(verify,limit=128){
 if(typeof verify!=='function'||!N(limit)||limit<1||limit>256)throw Error('geometry memo contract');
 const maps=new WeakMap();
 return async (map,row,pin)=>{
  if(!map||typeof map!=='object'||!row?.geometrySha)return verify(map,row,pin);
  let cache=maps.get(map);if(!cache){cache=new Map();maps.set(map,cache)}
  const key=JSON.stringify([pin.epochId,pin.epochAt,pin.worldVersion,pin.worldMs,row.homeId,row.geometrySha]);
  if(cache.has(key))return cache.get(key);
  const result=await verify(map,row,pin);
  if(result?.verified===true&&result.homeId===row.homeId&&result.geometrySha===row.geometrySha&&result.epochId===pin.epochId&&result.epochAt===pin.epochAt&&result.worldVersion===pin.worldVersion){
   if(cache.size>=limit)cache.delete(cache.keys().next().value);
   const frozen=Object.freeze({...result});cache.set(key,frozen);return frozen;
  }
  return result;
 };
}
const page=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>实物住宅地址登记</title></head><body><main><h1>现有住宅地址登记（站长）</h1><p>仅登记已核实的住宅物理地址。不是分配、租售、确权或入住；不改变钱包、资产或现有住户。每批实时核对当前世界和既有权利。</p><p id="message" role="status">正在读取授权状态</p><pre id="progress"></pre><button id="inspect" type="button">刷新只读状态</button> <button id="start" type="button" disabled>按已签署范围开始或继续登记</button> <button id="pause" type="button" disabled>停止接续</button></main><script src="${addressInventoryPath}/panel.js" defer></script></body></html>`;
export const addressInventoryPanel=`const root=${JSON.stringify(addressInventoryPath)},confirm=${JSON.stringify(CONFIRM)},msg=document.querySelector('#message'),out=document.querySelector('#progress'),inspect=document.querySelector('#inspect'),start=document.querySelector('#start'),pause=document.querySelector('#pause');
let state=null,busy=false,stop=false;
function valid(v){return v&&v.ok===true&&v.scope==='address-only'&&typeof v.manifestSha==='string'&&/^[a-f0-9]{64}$/.test(v.manifestSha)&&v.scopeHomes===5743&&v.groupCount===90&&Number.isSafeInteger(v.registered)&&v.registered>=0&&Number.isSafeInteger(v.remaining)&&v.remaining>=0&&v.registered+v.remaining===v.scopeHomes&&typeof v.approved==='boolean'&&(v.blocker===null||typeof v.blocker==='string')&&(v.remaining===0?v.nextOffset===null:Number.isSafeInteger(v.nextOffset)&&v.nextOffset>=0&&v.nextOffset%64===0&&v.nextOffset<v.groupCount*64)&&v.assignmentWrites===0&&typeof v.inspectionHash==='string'&&/^[a-f0-9]{64}$/.test(v.inspectionHash)}
function render(v){state=v;out.textContent=JSON.stringify({scopeAddresses:v.scopeHomes,registered:v.registered,remaining:v.remaining,groups:v.groupCount,nextGroup:v.nextOffset,blocker:v.blocker,assignmentWrites:0},null,2);start.disabled=busy||!v.ok||!!v.blocker||v.remaining===0;msg.textContent=v.ok?(v.blocker?'已停止：'+v.blocker:v.remaining===0?'已核对登记回执，全部完成。':'只读检查通过。'):'状态不可用；请先核实，不要重复提交。'}
function invalidate(){state=null;start.disabled=true;out.textContent='当前登记状态未经核验；请刷新只读状态。';msg.textContent='状态不可用；请先核实，不要重复提交。'}
async function read(){try{const r=await fetch(root,{cache:'no-store',credentials:'same-origin'}),v=await r.json();if(!r.ok||!valid(v)){invalidate();return null}render(v);return v}catch{invalidate();return null}}
async function post(op,v){const r=await fetch(root,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,inspectionHash:v.inspectionHash,confirm})});const z=await r.json();if(!r.ok||!valid(z)){msg.textContent='登记未确认或已停止：'+(z?.code??r.status)+'；请只读刷新后再决定继续。';return null}
if(z.manifestSha!==v.manifestSha||z.scopeHomes!==v.scopeHomes||z.groupCount!==v.groupCount||z.inspectionHash===v.inspectionHash||!z.approved||op==='activate-address-only'&&(z.registered!==v.registered||z.nextOffset!==v.nextOffset)||op==='register-next-addresses'&&(z.registered<=v.registered||z.registered-v.registered>${addressInventoryWaveCap}||z.remaining>0&&z.nextOffset!==v.nextOffset&&z.nextOffset!==v.nextOffset+64)){msg.textContent='回执状态未能证明本步进展；请先刷新只读状态，不要重复提交。';return null}
render(z);if(stop&&z.remaining>0)msg.textContent='已停止接续；最后一批回执已核对。';return z}
inspect.onclick=async()=>{if(!busy)try{await read()}catch{msg.textContent='状态读取失败。'}};pause.onclick=()=>{stop=true;msg.textContent='已请求停止接续，本次已发请求仍需核验回执。'};start.onclick=async()=>{if(busy||!state||start.disabled)return;busy=true;stop=false;pause.disabled=false;start.disabled=true;inspect.disabled=true;let reconcile=false,sent=false;try{let v=await read();if(!v||v.blocker||stop)return;if(!v.approved){sent=true;v=await post('activate-address-only',v);if(!v){reconcile=true;return}}while(!stop&&!v.blocker&&v.remaining>0){msg.textContent='登记下一小批已授权实物地址…';sent=true;v=await post('register-next-addresses',v);if(!v){reconcile=true;break}}if(stop||v?.blocker)reconcile=true}catch{reconcile=sent;msg.textContent='网络结果不明，停止接续。请先核对只读状态；不要盲目重试。'}finally{if(reconcile){const notice=msg.textContent,latest=await read();if(!latest)msg.textContent=notice+'；当前状态未核实，请先手动刷新只读状态。';else if(latest.blocker)msg.textContent='已核对服务器回执，已停止：'+latest.blocker;else if(latest.remaining===0)msg.textContent='已核对登记回执，全部完成。';else msg.textContent=notice+'；服务器已核对登记 '+latest.registered+' 处，可手动继续。'}busy=false;pause.disabled=true;inspect.disabled=false;if(state)start.disabled=!state.ok||!!state.blocker||state.remaining===0}};read().catch(()=>{msg.textContent='状态读取失败。'});`;
const scopeFields=['domain','basis','approvalId','issuerKeyId','manifestSha','catalogueProofSha','geometryDigest','packedSha','epochId','epochAt','worldVersion','worldMs','maxHomes','groupCount','issuedAt','expiresAt'];
function scoped(s,m,t,currentFrame=false){return exact(s,currentFrame?[...scopeFields,'framePolicy']:scopeFields)&&s.domain===(currentFrame?'world63-address-only-inventory-approval-v2':'world63-address-only-inventory-approval-v1')&&(!currentFrame||s.framePolicy==='same-epoch-geometry-monotone-v1')&&s.basis==='formal-address-registration-only'&&
 typeof s.approvalId==='string'&&/^address-inventory-[A-Za-z0-9_.:-]{1,100}$/.test(s.approvalId)&&typeof s.issuerKeyId==='string'&&s.issuerKeyId.length>0&&s.issuerKeyId.length<=128&&
 s.manifestSha===m.manifestSha&&s.catalogueProofSha===m.catalogueSha&&s.geometryDigest===m.geometryDigest&&s.packedSha===m.packedSha&&same(s,m.pin,pinFields)&&
 s.maxHomes===5743&&s.maxHomes===m.clearCandidates&&s.groupCount===90&&s.groupCount===m.groups.length&&N(s.issuedAt)&&N(s.expiresAt)&&s.issuedAt<=t&&t<s.expiresAt&&s.expiresAt-s.issuedAt<=86400000}
export function createAddressInventoryControl({authorize,createOwner,manifest,rawCatalogue,scopeBytes,grantBytes,readFrameWitness=null,now=()=>Date.now()}={}){
 if(![authorize,createOwner,scopeBytes,grantBytes,now].every(f=>typeof f==='function')||typeof rawCatalogue!=='string'||!manifest||manifest.manifestSha!=='c1c4e67e047f6046d7b0060ca3ae3f965d0608f35b48ae64f8bad418d8217ee3')throw Error('exact address inventory runtime dependencies required');
 async function config(env){
  const {manifestSha,...body}=manifest;
  if(await sha(body)!==manifestSha||await sha(rawCatalogue)!==manifest.catalogueSha)return null;
  let c;try{c=JSON.parse(env.WORLD63_ADDRESS_ONLY_CONFIG)}catch{return null}
  if(!exact(c,['mode','scope','scopeSignatureHex','issuerPublicKeyRawHex'])||c.mode!==addressInventoryMode||!H.test(c.issuerPublicKeyRawHex)||!SIG.test(c.scopeSignatureHex)||!scoped(c.scope,manifest,now(),typeof readFrameWitness==='function'))return null;
  const pub=await crypto.subtle.importKey('raw',hex(c.issuerPublicKeyRawHex),'Ed25519',false,['verify']);
  if(!await crypto.subtle.verify('Ed25519',pub,hex(c.scopeSignatureHex),scopeBytes(c.scope)))return null;
  return {...c,pub,scopeHash:await sha([c.scope,c.scopeSignatureHex])};
 }
 async function status(env,c){
  const db=env.XILE_DB,s=c.scope,currentFrame=typeof readFrameWitness==='function';
  let h,row,revoked,groups,total,w,invalid=false;
  if(currentFrame){
   w=await readFrameWitness(db,s);
   h=w?Object.fromEntries(pinFields.map(k=>[k,w[k]])):await read(db,headSQL);
   if(!h)return null;
   // One native read snapshot for the existing owner row, immutable group
   // progress and historical frame linkage; do not repeat 5 separate reads.
   const z=await read(db,`WITH p AS (SELECT ?1 epoch_id,?2 epoch_at,?3 approval_id),
    grp AS (SELECT g.group_offset off,g.group_digest digest,g.candidate_count n,COUNT(r.home_id) done
     FROM world63_address_inventory_group_v1 g JOIN p ON (g.epoch_id,g.epoch_at,g.approval_id)=(p.epoch_id,p.epoch_at,p.approval_id)
     JOIN json_each(g.entries_json) j LEFT JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=g.epoch_id AND r.epoch_at=g.epoch_at AND r.batch_approval_id=g.approval_id AND r.home_id=json_extract(j.value,'$[0]') AND r.geometry_sha=json_extract(j.value,'$[1]') AND r.verified_sleeping_places=json_extract(j.value,'$[2]')
     GROUP BY g.group_offset,g.group_digest,g.candidate_count ORDER BY g.group_offset)
    SELECT (SELECT json_object('scope_hash',a.scope_hash,'scope_json',a.scope_json,'signature_hex',a.signature_hex,'manifest_sha',a.manifest_sha) FROM world63_address_inventory_approval_v1 a JOIN p USING(epoch_id,epoch_at,approval_id)) approval,
     EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 a JOIN p USING(epoch_id,epoch_at,approval_id)) revoked,
     (SELECT json_group_array(json_object('off',off,'digest',digest,'n',n,'done',done)) FROM grp) groups_json,
     (SELECT count(*) FROM world63_residential_unit_registration_v1 r JOIN p ON (r.epoch_id,r.epoch_at,r.batch_approval_id)=(p.epoch_id,p.epoch_at,p.approval_id)) total,
     EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1 r JOIN p ON (r.epoch_id,r.epoch_at,r.batch_approval_id)=(p.epoch_id,p.epoch_at,p.approval_id)
     WHERE r.world_version>?4 OR r.world_version<?5 OR NOT EXISTS(SELECT 1 FROM world63_address_inventory_frame_v1 f WHERE f.epoch_id=r.epoch_id AND f.epoch_at=r.epoch_at AND f.approval_id=r.batch_approval_id AND f.world_version=r.world_version AND f.geometry_digest=?6 AND f.verified_at<=r.issued_at)) invalid`,
     s.epochId,s.epochAt,s.approvalId,h.worldVersion,s.worldVersion,s.geometryDigest);
   if(!z)return null;
   row=z.approval?JSON.parse(z.approval):null;revoked=z.revoked===1;groups=JSON.parse(z.groups_json);total={n:z.total};invalid=z.invalid===1;
  }else{
   h=await read(db,headSQL);if(!h)return null;
   row=await read(db,'SELECT * FROM world63_address_inventory_approval_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',s.epochId,s.epochAt,s.approvalId);
   revoked=!!await read(db,'SELECT 1 ok FROM world63_address_inventory_revocation_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',s.epochId,s.epochAt,s.approvalId);
   groups=await all(db,groupsSQL,s.epochId,s.epochAt,s.approvalId);
   total=await read(db,'SELECT count(*) n FROM world63_residential_unit_registration_v1 WHERE epoch_id=? AND epoch_at=? AND batch_approval_id=?',s.epochId,s.epochAt,s.approvalId);
  }
  if(row&&(row.scope_hash!==c.scopeHash||row.scope_json!==canonical(s)||row.signature_hex!==c.scopeSignatureHex||row.manifest_sha!==s.manifestSha))return null;
  if(!Array.isArray(groups)||groups.length>manifest.groups.length||new Set(groups.map(x=>x.off)).size!==groups.length)return null;
  let registered=0;
  for(const g of groups){const plan=manifest.groups.find(x=>x.offset===g.off);if(!plan||g.digest!==plan.candidateDigest||g.n!==plan.candidateCount||!N(g.done)||g.done>g.n)return null;registered+=g.done}
  if(total?.n!==registered||registered>s.maxHomes||(!row&&(groups.length||registered)))return null;
  const next=manifest.groups.find(g=>(groups.find(t=>t.off===g.offset)?.done??0)<g.candidateCount);
  let blocker=revoked?'scope-revoked':!same(h,s,pinFields)?'world-pin-changed':null,frameHash=h;
  if(currentFrame&&!revoked){
   if(!w||w.geometryDigest!==s.geometryDigest)blocker='current-frame-or-geometry-unverified';
   else{
    blocker=invalid||w.latestVersion!=null&&(w.latestVersion>w.worldVersion||w.latestMs>w.worldMs||w.latestVersion===w.worldVersion&&w.latestMs!==w.worldMs)?'historical-frame-conflict':null;
    frameHash={epochId:w.epochId,epochAt:w.epochAt,geometryDigest:w.geometryDigest};
   }
  }
  const inspectionHash=await sha([c.scopeHash,frameHash,!!row,revoked,groups,registered,blocker]);
  return {ok:true,scope:'address-only',manifestSha:s.manifestSha,approved:!!row,scopeHomes:s.maxHomes,groupCount:s.groupCount,registered,remaining:s.maxHomes-registered,nextOffset:next?.offset??null,blocker,inspectionHash,assignmentWrites:0,legalVacancyVerified:0};
 }
 async function getOwner(env,request,c){
  // The project owner signer is only used for child registration grants
  // under the independently signed configured owner scope. No scope signer.
  let key=null;
  const s=c.scope;
  const readTrustedIssuer=async(id,kind)=>id===s.issuerKeyId&&['address-inventory-scope','register'].includes(kind)?{valid:true,publicKey:c.pub}:null;
  async function loadSigner(){
   if(key)return true;
   const raw=env.WORLD63_ADDRESS_ONLY_SIGNER;
   if(typeof raw!=='string'||!/^([a-f0-9]{2}){32,128}$/.test(raw))return false;
   key=await crypto.subtle.importKey('pkcs8',hex(raw),'Ed25519',false,['sign']);
   const challenge=bytes('world63-address-inventory-child-key-match:'+s.manifestSha);
   if(!await crypto.subtle.verify('Ed25519',c.pub,await crypto.subtle.sign('Ed25519',key,challenge),challenge)){key=null;return false}
   return true;
  }
  async function signChildGrant(approval,child,pin){
   if(canonical(approval)!==canonical(s)||child?.domain!=='world63-physical-unit-registration-v1'||child.basis!=='formal-address-registration-only'||child.batchApprovalId!==s.approvalId||child.issuerKeyId!==s.issuerKeyId||
    child.epochId!==s.epochId||child.epochAt!==s.epochAt||child.catalogueProofSha!==s.catalogueProofSha||child.issuedAt<s.issuedAt||child.expiresAt>s.expiresAt)return null;
   if(typeof readFrameWitness==='function'){
    if(!pin||!same(pin,s,['epochId','epochAt'])||pin.worldVersion!==child.worldVersion||!N(pin.worldMs)||pin.worldMs<s.worldMs||!N(child.worldVersion)||child.worldVersion<s.worldVersion)return null;
    const valid=await read(env.XILE_DB,`SELECT 1 ok FROM world63_address_inventory_approval_v1 a
     JOIN world63_address_inventory_frame_v1 f USING(epoch_id,epoch_at,approval_id)
     JOIN world63_address_inventory_group_v1 g USING(epoch_id,epoch_at,approval_id)
     JOIN json_each(g.entries_json) j
     JOIN world63_address_inventory_current_geometry_v1 w ON w.epochId=f.epoch_id AND w.epochAt=f.epoch_at AND w.version=f.world_version AND w.processedMs=f.world_ms
     WHERE a.epoch_id=? AND a.epoch_at=? AND a.approval_id=? AND a.scope_hash=? AND f.world_version=? AND f.world_ms=? AND f.geometry_digest=a.geometry_digest
      AND w.worksType IS f.works_type AND w.works IS f.works_json AND w.developmentType IS f.development_type AND w.development IS f.development_json AND w.fronts IS f.fronts_json
      AND json_extract(j.value,'$[0]')=? AND json_extract(j.value,'$[1]')=? AND f.verified_at<=? AND ?<a.expires_at
      AND NOT EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 r WHERE r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.approval_id=a.approval_id)`,
      s.epochId,s.epochAt,s.approvalId,c.scopeHash,pin.worldVersion,pin.worldMs,child.homeId,child.geometrySha,child.issuedAt,now());
    if(valid?.ok!==1)return null;
   }else if(child.worldVersion!==s.worldVersion)return null;
   if(!await loadSigner())return null;
   return unhex(await crypto.subtle.sign('Ed25519',key,grantBytes(child)));
  }
  if(!await loadSigner())return null;
  return createOwner({db:env.XILE_DB,manifest,rawCatalogue,now,authorizeOwner:async(e,q)=>e===env&&q===request&&!!env.XILE_OWNER_UID&&await authorize(request,env)===env.XILE_OWNER_UID,readTrustedIssuer,signChildGrant});
 }
 return Object.freeze({async fetch(request,env){
  try{
   const u=new URL(request.url);
   if(u.origin!==ORIGIN||u.search||![addressInventoryPath,addressInventoryPath+'/page',addressInventoryPath+'/panel.js'].includes(u.pathname))return fail('not-found',404);
   if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_ADDRESS_ONLY_MODE!==addressInventoryMode||!env.WORLD63_ADDRESS_ONLY_CONFIG||!env.WORLD63_ADDRESS_ONLY_SIGNER)return fail('not-found',404);
   const uid=await authorize(request,env);if(!uid)return fail('authentication-required',401);if(uid!==env.XILE_OWNER_UID)return fail('owner-required');
   const c=await config(env);if(!c)return fail('scope-disabled-or-signature-invalid');
   if(request.method==='GET'&&u.pathname===addressInventoryPath+'/page')return new Response(page,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
   if(request.method==='GET'&&u.pathname===addressInventoryPath+'/panel.js')return new Response(addressInventoryPanel,{headers:{...headers,'Content-Type':'text/javascript; charset=utf-8'}});
   if(u.pathname!==addressInventoryPath)return fail('method',405);
   if(request.method==='GET'){const v=await status(env,c);return v?json(v):fail('status-unverified',409)}
   if(request.method!=='POST')return fail('method',405);
   if(request.headers.get('Origin')!==ORIGIN||request.headers.get('Sec-Fetch-Site')!=='same-origin'||request.headers.get('Content-Type')!=='application/json'||request.headers.get('X-Xile-Map-Mode')!=='national-63')return fail('same-origin-explicit-post-required');
   const raw=await request.text();if(raw.length>1024)return fail('invalid-body',400);
   let q;try{q=JSON.parse(raw)}catch{return fail('invalid-body',400)}
   if(!exact(q,['op','inspectionHash','confirm'])||!['activate-address-only','register-next-addresses'].includes(q.op)||q.confirm!==CONFIRM||!H.test(q.inspectionHash))return fail('explicit-confirmation-required',400);
   const v=await status(env,c);if(!v||v.blocker||v.inspectionHash!==q.inspectionHash)return fail(v?.blocker??'inspection-changed',409);
   if(q.op==='register-next-addresses'&&!v.approved)return fail('signed-scope-not-activated',409);
   if(v.remaining===0)return json(v);
   const owner=await getOwner(env,request,c);if(!owner)return fail('address-owner-unavailable',503);
   const result=q.op==='activate-address-only'?await owner.activate(env,request,{scope:c.scope,signature:c.scopeSignatureHex}):await owner.registerGroup(env,request,{scope:c.scope,offset:v.nextOffset,maxChildren:addressInventoryWaveCap});
   // Do not return per-address records or child signatures; status reads exact
   // immutable receipts and the browser refreshes after every bounded step.
   if(!result?.ok)return fail(result?.code??'registration-result-unverified',409);
   const after=await status(env,c);return after?json(after):fail('readback-unverified',409);
  }catch{return fail('address-owner-unavailable',503)}
 }});
}
