// R1254 modern signed-map seam for actual public NPC rendering.
// Source only. Neither a movement owner nor an HTTP route. The original
// formal identity/motion owner and the actual native scene owner must supply
// complete, approved, current receipts; no model plan/anchor can satisfy it.
export const modernFormalPublicSceneAuthority=Symbol('private modern formal public scene');
export const modernFormalPublicSceneCaps=Object.freeze({radius:1500,rows:12,realFreshMs:2000,worldFreshMs:300000});
const C=modernFormalPublicSceneCaps;
const P=['world','major','minor','frame','unitsPerMetre','revision','manifestDigest'];
const E=['epochId','epochAt','worldVersion','releaseDigest'];
const I=['cid','generation','epochId','epochAt'];
const txt=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const pos=x=>nat(x)&&x>0;
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const point=x=>Array.isArray(x)&&x.length===2&&x.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER);
const eq=(a,b,k)=>a&&b&&k.every(x=>a[x]===b[x]);
const xy=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const pinOK=p=>p?.world==='YD'&&pos(p.major)&&nat(p.minor)&&txt(p.frame)&&pos(p.unitsPerMetre)&&txt(p.revision)&&hex(p.manifestDigest);
const fresh=(stamp,now,window)=>nat(stamp)&&nat(now)&&stamp<=now&&now-stamp<=window;
const no=reason=>({ok:false,available:false,source:'formal-public-native-scene-v1',reason,entities:[],formalWrites:0});
const encode=new TextEncoder();
function snapshotViewer(context,owner,view,now){
 const r=owner?.record,g=r?.ground,p=g?.pose,s=owner?.subject;
 if(!pinOK(view?.pin)||typeof view.districtAt!=='function'||owner?.verified!==true||
    !txt(context?.user)||owner.user!==context.user||!txt(context.ownerScope)||owner.scope!==context.ownerScope||
    r?.scope!==owner.scope||!eq(r.subject,s,I)||!txt(s?.cid)||!pos(s.generation)||!txt(s.epochId)||!pos(s.epochAt)||
    !pos(owner.version)||!pos(owner.worldVersion)||!hex(owner.releaseDigest)||owner.clock?.paused!==false||
    !nat(owner.clock.worldMs)||owner.clock.worldMs<s.epochAt||!nat(now)||
    !eq(r.pin,view.pin,P)||!eq(p?.pin,view.pin,P)||p?.scene!=='street'||!nat(p.seq)||!point(p.point)||
    g.sourceLocation!=null||owner.mobility?.legacy?.active||owner.mobility?.rights?.vehicle||
    r.transit?.saved||r.air?.trip||r.link?.trip||!txt(p.district)||view.districtAt(...p.point)!==p.district)return null;
 return Object.freeze({uid:context.user,scope:owner.scope,cid:s.cid,generation:s.generation,epochId:s.epochId,epochAt:s.epochAt,
  ownerVersion:owner.version,worldVersion:owner.worldVersion,worldMs:owner.clock.worldMs,releaseDigest:owner.releaseDigest,
  seq:p.seq,district:p.district,point:Object.freeze(p.point.slice()),pin:Object.freeze(Object.fromEntries(P.map(k=>[k,view.pin[k]])))});
}
function sameViewer(a,b){return eq(a,b,['uid','scope','cid','generation','ownerVersion','seq','district',...E])&&eq(a.pin,b.pin,P)&&xy(a.point,b.point)&&b.worldMs>=a.worldMs}
function grantOK(g,v,now){
 return g?.source==='existing-native-public-render-owner-v1'&&g.ownerClass==='non-test-public'&&g.active===true&&
 g.operation==='formal-public-current-render-v1'&&txt(g.id)&&txt(g.revision)&&eq(g,v,['uid','scope','cid','generation','district',...E])&&
 eq(g.pin,v.pin,P)&&nat(g.expiresRealMs)&&g.expiresRealMs>now;
}
// #1727 original current-materialized member + immutable latest head/receipt.
// This authenticates identity and the original event, NOT modern coordinates.
function originalOK(row,v,now){
 const h=row?.head,r=row?.receipt,i=row?.identity;
 return i?.verified===true&&i.source==='current-materialized-member'&&i.lifeState==='active'&&i.cid===h?.cid&&i.generation===h?.generation&&
 i.epochId===v.epochId&&i.epochAt===v.epochAt&&h?.subject_kind==='generated-npc'&&r?.subject_kind==='generated-npc'&&txt(h.subject_key)&&txt(h.cid)&&pos(h.generation)&&
 pos(h.seq)&&nat(r.expected_seq)&&r.expected_seq+1===h.seq&&eq(h,r,['epoch_id','epoch_at','subject_key','cid','generation','world_version','world_ms','real_ms','topology_hash','x','y'])&&
 h.epoch_id===v.epochId&&h.epoch_at===v.epochAt&&pos(h.world_version)&&h.world_version<=v.worldVersion&&nat(h.world_ms)&&h.world_ms>=v.epochAt&&
 h.world_ms<=v.worldMs&&v.worldMs-h.world_ms<=C.worldFreshMs&&fresh(h.real_ms,now,C.realFreshMs)&&hex(h.topology_hash)&&
 txt(r.request_id)&&r.request_id===h.last_request&&hex(r.payload_hash)&&r.source_receipt==='routine:'+r.request_id&&
 point([h.x,h.y])&&point([r.x0,r.y0])&&
 (r.kind==='hold'?r.x0===r.x&&r.y0===r.y:r.kind==='walk'&&(r.x0===r.x||r.y0===r.y)&&Math.abs(r.x-r.x0)+Math.abs(r.y-r.y0)>0&&Math.abs(r.x-r.x0)+Math.abs(r.y-r.y0)<=80);
}
function nativeOK(row,v,view,now){
 const n=row?.native,h=row?.head,r=row?.receipt;
 // The existing native current-scene owner must attest this exact original
 // event as an ALREADY COMMITTED current modern scene receipt. The legacy
 // x/y, opening anchor, public visual plan and client pose are never used.
 return n?.source==='authoritative-native-motion-receipt-v1'&&n.ownerClass==='non-test-public'&&n.actual===true&&n.committed===true&&
 n.public===true&&n.scene==='street'&&n.vehicle===false&&n.currentDynamicClearance===true&&
 eq(n,v,['epochId','epochAt','worldVersion','releaseDigest','district'])&&eq(n.pin,v.pin,P)&&
 n.subjectKind==='generated-npc'&&n.subjectKey===h.subject_key&&n.cid===h.cid&&n.generation===h.generation&&
 n.originalReceiptId===r.request_id&&n.originalReceiptHash===r.payload_hash&&n.originalSeq===h.seq&&n.originalTopologyHash===h.topology_hash&&
 txt(n.nativeReceiptId)&&txt(n.nativeRevision)&&pos(n.nativeSeq)&&n.action===r.kind&&
 fresh(n.realMs,now,C.realFreshMs)&&nat(n.expiresRealMs)&&n.expiresRealMs>now&&nat(n.worldMs)&&n.worldMs>=v.epochAt&&
 n.worldMs<=v.worldMs&&v.worldMs-n.worldMs<=C.worldFreshMs&&point(n.position)&&view.districtAt(...n.position)===v.district&&
 Math.hypot(n.position[0]-v.point[0],n.position[1]-v.point[1])<=C.radius;
}
const proofKey=row=>JSON.stringify([row.head.subject_key,row.head.cid,row.head.generation,row.head.seq,row.receipt.request_id,row.receipt.payload_hash,
 row.head.epoch_id,row.head.epoch_at,row.head.world_version,row.head.world_ms,row.head.real_ms,row.head.topology_hash,row.head.x,row.head.y,
 row.receipt.kind,row.receipt.expected_seq,row.receipt.source_receipt,row.receipt.x0,row.receipt.y0,
 row.native.nativeReceiptId,row.native.nativeRevision,row.native.nativeSeq,row.native.position,row.native.district,row.native.realMs,row.native.worldMs,
 row.native.expiresRealMs,row.native.action,row.native.originalTopologyHash]);
const snapshotRequest=v=>Object.freeze({scope:v.scope,uid:v.uid,cid:v.cid,generation:v.generation,epochId:v.epochId,epochAt:v.epochAt,
 worldVersion:v.worldVersion,worldMs:v.worldMs,releaseDigest:v.releaseDigest,ownerVersion:v.ownerVersion,seq:v.seq,district:v.district,position:v.point,
 pin:v.pin,limit:C.rows,radius:C.radius});
// Factory is mounted by the original native map owner, not a browser. Its
// callbacks are the independently authorized original owners; no defaults
// read a database. A missing/revoked provider stays unavailable.
// authorize, readCommitted and confirm must use the exact bound db and view.
// confirm must atomically (one owner snapshot) recheck the viewer native pose,
// active grant, original registry/head/last receipt, current native receipt,
// current public/dynamic-clearance proof and same active signed map release.
// The callback must return the actual fresh viewer (snapshotViewer shape),
// active grant, and fresh full rows from the same owner snapshot, not just
// a self-asserted count or a receipt key.
export function createModernFormalPublicSceneRead({db,view,enabled=()=>false,authorize,readCommitted,confirm,secret,now=Date.now}={},authority){
 if(authority!==modernFormalPublicSceneAuthority||!db||!pinOK(view?.pin)||typeof view.districtAt!=='function'||
 typeof enabled!=='function'||typeof authorize!=='function'||typeof readCommitted!=='function'||typeof confirm!=='function'||
 !(secret instanceof Uint8Array)||secret.length<32||typeof now!=='function')return null;
 const key=crypto.subtle.importKey('raw',secret.slice(),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const alias=async(v,row)=>{
  const sig=await crypto.subtle.sign('HMAC',await key,encode.encode(JSON.stringify(['modern-formal-public-v1',v.scope,v.cid,v.generation,v.epochId,v.epochAt,row.head.cid,row.head.generation])));
  return 'formal-npc-'+Array.from(new Uint8Array(sig),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
 };
 return Object.freeze({async read(call,cap){
  try{
   if(cap!==modernFormalPublicSceneAuthority||enabled()!==true||call?.env?.XILE_DB!==db||call.view!==view||
      typeof call.recheck!=='function')return no('not-enabled');
   const {context,owner,recheck}=call,t=now(),v=snapshotViewer(context,owner,view,t);
   if(!v)return no('native-viewer-unverified');
   const req=snapshotRequest(v),grant=await authorize(db,view,req);
   if(!grantOK(grant,v,now()))return no('public-render-not-authorized');
   const batch=await readCommitted(db,view,req,grant);
   if(batch?.source!=='existing-native-public-current-snapshot-v1'||batch.complete!==true||!txt(batch.revision)||
      !Array.isArray(batch.rows)||batch.rows.length>C.rows)return no('native-current-receipt-unavailable');
   const selected=[],keys=new Set(),ids=new Set();
   for(const row of batch.rows){
    if(!originalOK(row,v,now())||!nativeOK(row,v,view,now()))continue;
    const id=JSON.stringify([row.head.cid,row.head.generation]),k=proofKey(row);
    if(ids.has(id)||keys.has(k))return no('ambiguous-current-native-identity');
    ids.add(id);keys.add(k);selected.push(row);
   }
   const aliases=new Map();for(const row of selected)aliases.set(proofKey(row),await alias(v,row));
   const close=snapshotViewer(context,await recheck(),view,now());
   if(!sameViewer(v,close)||enabled()!==true)return no('native-viewer-changed');
   const exactGrant=await authorize(db,view,snapshotRequest(close));
   if(!grantOK(exactGrant,close,now())||!eq(exactGrant,grant,['id','revision']))return no('public-render-revoked');
   const checked=await confirm(db,view,snapshotRequest(close),exactGrant,Object.freeze({revision:batch.revision,proofKeys:Object.freeze([...keys])}));
   if(checked?.source!=='existing-native-public-current-snapshot-v1'||checked.complete!==true||checked.revision!==batch.revision||
      !sameViewer(close,checked.viewer)||!grantOK(checked.grant,close,now())||!eq(checked.grant,exactGrant,['id','revision'])||
      !Array.isArray(checked.rows)||checked.rows.length>selected.length)return no('current-native-proof-changed');
   const confirmed=[],used=new Set();
   for(const row of checked.rows){
    if(!originalOK(row,close,now())||!nativeOK(row,close,view,now()))return no('current-native-proof-changed');
    const k=proofKey(row);if(!keys.has(k)||used.has(k))return no('current-native-proof-changed');
    used.add(k);confirmed.push({row,dto:{alias:aliases.get(k),x:row.native.position[0],y:row.native.position[1],
      action:row.native.action==='walk'?'walking':'stationary',formalPresence:true,source:'formal-native-motion-owner',positionAuthority:'public-current-render-only'}});
   }
   // The last await was the original owners' atomic final confirmation;
   // no async work or model inference may intervene before projection.
   const final=checked.viewer,wall=now();
   if(!sameViewer(close,final)||enabled()!==true||!grantOK(checked.grant,final,wall)||confirmed.some(x=>!originalOK(x.row,final,wall)||!nativeOK(x.row,final,view,wall)))return no('native-viewer-or-receipt-changed');
   return {ok:true,available:true,source:'formal-public-native-scene-v1',viewerScope:final.scope,district:final.district,pin:final.pin,
    entities:confirmed.map(x=>x.dto),formalWrites:0,actualAttendance:null,actualPurchase:null,actualRendering:null};
  }catch{return no('native-current-proof-unavailable')}
 }});
}
