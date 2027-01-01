// Source-only private read of an existing original materialized family motion
// receipt. No route, no new position authority, no writes, no legacy/native
// coordinate conversion. The official R1254 guard permits this original
// business path, not the unactivated #1730 routine grant proposal.
export const existingMaterializedNativeLinkAuthority=Symbol('private original motion/native linkage');
const CAP=Object.freeze({realFreshMs:2000,worldFreshMs:300000});
const nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const text=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const keys=['epochId','epochAt','ordinal','cid','generation','worldVersion','worldMs','topologyHash'];
const PF=['world','major','minor','frame','unitsPerMetre','revision','manifestDigest'];
const eq=(a,b,f)=>!!a&&!!b&&f.every(k=>a[k]===b[k]);
const xy=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a.every((x,i)=>Number.isSafeInteger(x)&&x===b[i]);
const pinOK=p=>p?.world==='YD'&&pos(p.major)&&nat(p.minor)&&text(p.frame)&&pos(p.unitsPerMetre)&&text(p.revision)&&hex(p.manifestDigest);
const fresh=(t,now)=>nat(t)&&nat(now)&&t<=now&&now-t<=CAP.realFreshMs;
const data=(o,k)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype&&Object.getPrototypeOf(o)!==null)throw Error('noncanonical owner row');let d=Object.getOwnPropertyDescriptor(o,k);if(!d||!Object.hasOwn(d,'value'))throw Error('missing owner field');return d.value;};
const one=(o,k)=>{let x=data(o,k);if(typeof x==='string'&&x.length<=512||typeof x==='number'&&Number.isSafeInteger(x)||typeof x==='boolean'||x===null)return x;throw Error('bad owner scalar')};
const copy=(o,fs)=>Object.freeze(Object.fromEntries(fs.map(k=>[k,one(o,k)])));
const scopeOK=q=>text(q.epochId)&&pos(q.epochAt)&&pos(q.ordinal)&&q.ordinal<=25000000&&text(q.cid)&&q.generation===1&&pos(q.worldVersion)&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&hex(q.topologyHash);
// Compatible with the exact existing D1 PK and R1254 formal motion guard:
// an existing materialized adult, active family-market approval, exact step
// digest = existing immutable receipt payload_hash, latest original head.
// This does NOT turn a family-market business receipt into public consent.
export const currentMaterializedFamilyMotionReadSQL=`SELECT
 h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.last_request,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y,
 r.expected_seq,r.kind,r.request_id,r.payload_hash,r.source_receipt,r.x0,r.y0,
 m.revision member_revision,m.registration_hash,m.state_hash,
 s.approval family_approval,a.manifest_id,a.issued_version,a.issued_ms,a.until_ms,
 f.revision static_revision,f.static_map_revision,f.release_proof,
 w.version current_world_version,json_extract(w.body,'$.now') current_processed_ms
 FROM world63_formal_motion_heads h
 JOIN world63_formal_motion_receipts r ON
   (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id,r.cid,r.generation,r.expected_seq+1,r.world_version,r.world_ms,r.real_ms,r.topology_hash,r.x,r.y)
   =(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request,h.cid,h.generation,h.seq,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y)
 JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation)
   =(h.epoch_id,h.epoch_at,CAST(h.subject_key AS INTEGER),h.cid,h.generation)
 JOIN world63_family_npc_steps_v1 s ON s.request_id=r.request_id AND s.digest=r.payload_hash
 JOIN world63_family_market_v1 a ON a.approval=s.approval AND
   (a.epoch_id,a.epoch_at,a.ordinal,a.cid,a.generation)=(m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation)
 JOIN society_npc_economic_principals p ON (p.epoch_id,p.epoch_at,p.ordinal,p.cid,p.generation)
   =(m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation)
 JOIN world63_formal_motion_static_revision_v1 f ON (f.epoch_id,f.epoch_at,f.topology_hash)=(h.epoch_id,h.epoch_at,h.topology_hash)
 JOIN society_world w ON w.singleton=1 AND w.version=?7
 WHERE h.epoch_id=?1 AND h.epoch_at=?2 AND h.subject_kind='generated-npc'
   AND h.subject_key=CAST(?3 AS TEXT) AND h.cid=?4 AND h.generation=?5 AND h.topology_hash=?6
   AND h.seq>0 AND h.real_ms BETWEEN ?9 AND ?10 AND h.world_ms BETWEEN ?11 AND ?8 AND h.world_version<=?7
   AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=?8
   AND json_extract(w.body,'$.now')>=h.world_ms
   AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
     AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e
       WHERE e.request_id=?1 AND e.world_ms=?2)
   AND m.source_kind='generated-npc' AND a.source_kind='generated-npc' AND m.world_version<=?7
   AND json_extract(m.current_json,'$.household')=a.household_id AND json_extract(m.current_json,'$.lifeState')='active'
   AND json_extract(m.current_json,'$.age')>=18 AND json_extract(m.current_json,'$.attendance.duty') IS NOT 'on-duty'
   AND json_extract(p.actor_json,'$.caravan') IS NULL
   AND a.issued_version<=h.world_version AND a.issued_ms<=h.world_ms AND a.until_ms>?8
   AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest c WHERE c.manifest_id=a.manifest_id AND c.epoch_id=h.epoch_id AND c.epoch_at=h.epoch_at
     AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=c.manifest_id))
   AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 c WHERE c.approval=a.approval)
   AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 c WHERE c.approval=a.approval)
   AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1 z WHERE z.epoch_id=f.epoch_id AND z.epoch_at=f.epoch_at AND z.revision>f.revision)
   AND ((r.kind='walk' AND abs(r.x-r.x0)+abs(r.y-r.y0) BETWEEN 1 AND 80 AND
     ((r.source_receipt='direction:north' AND r.x=r.x0 AND r.y<r.y0) OR (r.source_receipt='direction:south' AND r.x=r.x0 AND r.y>r.y0) OR
      (r.source_receipt='direction:east' AND r.y=r.y0 AND r.x>r.x0) OR (r.source_receipt='direction:west' AND r.y=r.y0 AND r.x<r.x0))) OR
     (r.kind='hold' AND r.source_receipt='direction:hold' AND r.x=r.x0 AND r.y=r.y0))`;
const rowFields=['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','seq','last_request','world_version','world_ms','real_ms','topology_hash','x','y',
 'expected_seq','kind','request_id','payload_hash','source_receipt','x0','y0','member_revision','registration_hash','state_hash','family_approval','manifest_id','issued_version','issued_ms','until_ms',
 'static_revision','static_map_revision','release_proof','current_world_version','current_processed_ms'];
function validRow(r,q,now){
 return r?.epoch_id===q.epochId&&r.epoch_at===q.epochAt&&r.subject_kind==='generated-npc'&&r.subject_key===String(q.ordinal)&&r.cid===q.cid&&r.generation===q.generation&&
 r.topology_hash===q.topologyHash&&pos(r.seq)&&r.expected_seq+1===r.seq&&r.request_id===r.last_request&&text(r.request_id)&&hex(r.payload_hash)&&
 fresh(r.real_ms,now)&&nat(r.world_ms)&&r.world_ms<=q.worldMs&&q.worldMs-r.world_ms<=CAP.worldFreshMs&&r.world_version<=q.worldVersion&&
 pos(r.member_revision)&&hex(r.registration_hash)&&hex(r.state_hash)&&text(r.family_approval)&&text(r.manifest_id)&&r.until_ms>q.worldMs&&
 pos(r.static_revision)&&hex(r.static_map_revision)&&hex(r.release_proof)&&r.current_world_version===q.worldVersion&&
 nat(r.current_processed_ms)&&r.current_processed_ms<=q.worldMs&&q.worldMs-r.current_processed_ms<=CAP.worldFreshMs&&r.current_processed_ms>=r.world_ms;
}
const currentKey=r=>JSON.stringify(rowFields.map(k=>r[k]));
const releaseFields=['source','ownerClass','active','sameFrame','epochId','epochAt','worldVersion','worldMs','releaseDigest','nativeTopologyHash','nativeStaticMapRevision','staticRevision','staticReleaseProof','frame','unitsPerMetre','manifestDigest','mapWorld','mapMajor','mapMinor','mapRevision','committedNativeFrame','subjectKind','subjectKey','cid','generation','ordinal','originalEpochId','originalEpochAt','originalSubjectKind','originalSubjectKey','originalReceiptId','originalReceiptHash','originalReceiptExpectedSeq','originalReceiptKind','originalSourceReceipt','originalReceiptWorldVersion','originalReceiptWorldMs','originalReceiptRealMs','originalTopologyHash','originalX0','originalY0','originalX','originalY','nativeReceiptId','nativeReceiptHash','nativeSeq','nativeRealMs','nativeWorldMs','district','scene','positionX','positionY','public','vehicle','currentDynamicClearance','clearanceSource','clearanceReceiptVerified','clearanceReceipt','clearanceRevision','clearanceHash','clearanceBindingDigest','clearanceIssuedRealMs','clearanceExpiresRealMs','clearanceWorldVersion','clearanceWorldMs','clearanceMapDigest','clearanceReleaseDigest','clearanceReceiptSubjectKind','clearanceReceiptSubjectKey','clearanceReceiptCid','clearanceReceiptGeneration','clearanceOriginalReceiptId','clearanceScene','clearanceX','clearanceY','expiresRealMs'];
// This must be issued by the original signed modern map owner together with
// the original formal motion owner. It is not a map conversion: original
// receipt coordinates must have been committed directly in the current native
// signed frame. Legacy topology or approximate coordinate correspondence is
// never a valid native motion receipt. The narrow first native format uses
// the exact signed manifest digest as the original static_map_revision; any
// different static-revision association needs separately reviewed authority.
function nativeOK(n,row,q,pin,releaseDigest,view,now){
 return n.source==='existing-native-formal-receipt-link-v1'&&n.ownerClass==='non-test-public'&&n.active===true&&n.sameFrame===true&&
 eq(n,q,['epochId','epochAt','worldVersion','worldMs'])&&n.releaseDigest===releaseDigest&&n.nativeTopologyHash===row.topology_hash&&
 n.nativeStaticMapRevision===row.static_map_revision&&row.static_map_revision===pin.manifestDigest&&n.staticRevision===row.static_revision&&n.staticReleaseProof===row.release_proof&&
 n.committedNativeFrame===true&&n.frame===pin.frame&&n.unitsPerMetre===pin.unitsPerMetre&&n.manifestDigest===pin.manifestDigest&&n.mapWorld===pin.world&&n.mapMajor===pin.major&&n.mapMinor===pin.minor&&n.mapRevision===pin.revision&&
 n.subjectKind===row.subject_kind&&n.subjectKey===row.subject_key&&n.cid===row.cid&&n.generation===row.generation&&n.ordinal===q.ordinal&&
 n.originalEpochId===row.epoch_id&&n.originalEpochAt===row.epoch_at&&n.originalSubjectKind===row.subject_kind&&n.originalSubjectKey===row.subject_key&&
 n.originalReceiptId===row.request_id&&n.originalReceiptHash===row.payload_hash&&n.originalReceiptExpectedSeq===row.expected_seq&&n.originalReceiptKind===row.kind&&n.originalSourceReceipt===row.source_receipt&&
 n.originalReceiptWorldVersion===row.world_version&&n.originalReceiptWorldMs===row.world_ms&&n.originalReceiptRealMs===row.real_ms&&n.originalTopologyHash===row.topology_hash&&n.originalX0===row.x0&&n.originalY0===row.y0&&n.originalX===row.x&&n.originalY===row.y&&
 n.nativeReceiptId===row.request_id&&n.nativeReceiptHash===row.payload_hash&&n.nativeSeq===row.seq&&n.nativeRealMs===row.real_ms&&n.nativeWorldMs===row.world_ms&&
 n.scene==='street'&&n.positionX===row.x&&n.positionY===row.y&&n.public===true&&n.vehicle===false&&n.currentDynamicClearance===true&&
 n.clearanceSource==='existing-native-current-dynamic-clearance-v1'&&n.clearanceReceiptVerified===true&&text(n.clearanceReceipt)&&pos(n.clearanceRevision)&&hex(n.clearanceHash)&&hex(n.clearanceBindingDigest)&&
 fresh(n.clearanceIssuedRealMs,now)&&nat(n.clearanceExpiresRealMs)&&n.clearanceExpiresRealMs>now&&n.clearanceExpiresRealMs-n.clearanceIssuedRealMs<=CAP.realFreshMs&&
 n.clearanceWorldVersion===q.worldVersion&&n.clearanceWorldMs===q.worldMs&&n.clearanceMapDigest===pin.manifestDigest&&n.clearanceReleaseDigest===releaseDigest&&
 n.clearanceReceiptSubjectKind===row.subject_kind&&n.clearanceReceiptSubjectKey===row.subject_key&&n.clearanceReceiptCid===row.cid&&n.clearanceReceiptGeneration===row.generation&&n.clearanceOriginalReceiptId===row.request_id&&n.clearanceScene==='street'&&
 n.clearanceX===row.x&&n.clearanceY===row.y&&nat(n.expiresRealMs)&&n.expiresRealMs>now&&n.expiresRealMs<=n.clearanceExpiresRealMs&&
 text(n.district)&&view.districtAt(row.x,row.y)===n.district;
}
// The native clearance owner's own proof hash is retained. This secondary
// binding digest only ties it to the complete exact selected event/current
// signed scene; it cannot create or substitute the native owner's proof.
const clearanceDigest=async n=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['native-public-clearance-binding-v1',n.clearanceReceipt,n.clearanceRevision,n.clearanceHash,n.clearanceIssuedRealMs,n.clearanceExpiresRealMs,n.epochId,n.epochAt,n.worldVersion,n.worldMs,n.releaseDigest,n.manifestDigest,n.mapRevision,n.frame,n.unitsPerMetre,n.subjectKind,n.subjectKey,n.cid,n.generation,n.ordinal,n.originalReceiptId,n.originalReceiptHash,n.originalReceiptExpectedSeq,n.originalTopologyHash,n.positionX,n.positionY,n.district,n.scene])))),v=>v.toString(16).padStart(2,'0')).join('');
// Exact original owner scoped private read, with no new DB boundary. The
// native proof callback is deliberately mandatory and unavailable in R1254.
// A caller may not substitute a user-selected ordinal/CID or generic QA
// scope: readOriginalScope is the original single-target signed owner, and
// readOriginalScope must return scope and independently authenticated current
// operator proof, not a caller echo. confirm must reacquire that actual current
// authenticated operator and clock/head, revalidate current approval + exact
// SQL row + current native release/dynamic clearance in one final snapshot.
export function createExistingMaterializedNativeReceiptLink({db,view,enabled=()=>false,readOriginalScope,readNativeLink,confirm,now=Date.now}={},authority){
 if(authority!==existingMaterializedNativeLinkAuthority||!db?.prepare||!pinOK(view?.pin)||typeof view.districtAt!=='function'||
 typeof enabled!=='function'||typeof readOriginalScope!=='function'||typeof readNativeLink!=='function'||typeof confirm!=='function'||typeof now!=='function')return null;
 const pin=copy(view.pin,PF),districtAt=view.districtAt;
 const bound=call=>call?.env?.XILE_DB===db&&call.view===view&&view.districtAt===districtAt&&eq(pin,view.pin,PF);
 const readRow=async q=>{const t=now();let r=await db.prepare(currentMaterializedFamilyMotionReadSQL).bind(q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.topologyHash,q.worldVersion,q.worldMs,t-CAP.realFreshMs,t,Math.max(q.epochAt,q.worldMs-CAP.worldFreshMs)).first();return r?copy(r,rowFields):null};
 const scFields=[...keys,'source','approvalId','approvalRevision','operatorUid','operatorCid','operatorGeneration','operatorScope','operatorOwnerVersion','operatorGroundSeq','expiresRealMs','releaseDigest'];
 const opFields=['uid','scope','cid','generation','epochId','epochAt','ownerVersion','worldVersion','worldMs','releaseDigest','groundSeq','scene','x','y'];
 const operatorSnapshot=(context,owner)=>{
  const r=owner?.record,g=r?.ground,p=g?.pose,sub=owner?.subject;
  if(owner?.verified!==true||owner.user!==context.user||owner.scope!==context.ownerScope||r?.scope!==owner.scope||
    !eq(sub,r.subject,['cid','generation','epochId','epochAt'])||!text(sub?.cid)||!pos(sub.generation)||!text(sub.epochId)||!pos(sub.epochAt)||
    !pos(owner.version)||!pos(owner.worldVersion)||!hex(owner.releaseDigest)||owner.clock?.paused!==false||!nat(owner.clock.worldMs)||owner.clock.worldMs<sub.epochAt||
    !eq(r.pin,pin,PF)||!eq(p?.pin,pin,PF)||!nat(p.seq)||!text(p.scene)||!Array.isArray(p.point)||p.point.length!==2||
    !p.point.every(Number.isSafeInteger))return null;
  return Object.freeze({uid:context.user,scope:owner.scope,cid:sub.cid,generation:sub.generation,epochId:sub.epochId,epochAt:sub.epochAt,
   ownerVersion:owner.version,worldVersion:owner.worldVersion,worldMs:owner.clock.worldMs,releaseDigest:owner.releaseDigest,groundSeq:p.seq,scene:p.scene,x:p.point[0],y:p.point[1]});
 };
 const proofFields=['source','verified','current','authorizationId','authorizationRevision','authorizationHash','checkedRealMs','expiresRealMs','processedMs',...opFields];
 const validOperator=(proof,actual,wall)=>proof.source==='existing-authenticated-native-operator-proof-v1'&&proof.verified===true&&proof.current===true&&
  eq(proof,actual,opFields)&&text(proof.authorizationId)&&text(proof.authorizationRevision)&&hex(proof.authorizationHash)&&fresh(proof.checkedRealMs,wall)&&
  nat(proof.expiresRealMs)&&proof.expiresRealMs>wall&&nat(proof.processedMs)&&proof.processedMs>=proof.epochAt&&proof.processedMs<=proof.worldMs&&proof.worldMs-proof.processedMs<=CAP.worldFreshMs;
 const sameAuthority=(a,b)=>eq(a,b,['authorizationId','authorizationRevision','authorizationHash','processedMs',...opFields])&&b.checkedRealMs>=a.checkedRealMs;
 const validScope=(q,op,t)=>scopeOK(q)&&q.source==='existing-approved-single-target-materialized-motion-v1'&&text(q.approvalId)&&text(q.approvalRevision)&&
  text(q.operatorUid)&&text(q.operatorCid)&&pos(q.operatorGeneration)&&nat(q.expiresRealMs)&&q.expiresRealMs>t&&hex(q.releaseDigest)&&
  q.operatorUid===op.uid&&q.operatorScope===op.scope&&q.operatorCid===op.cid&&q.operatorGeneration===op.generation&&q.operatorOwnerVersion===op.ownerVersion&&q.operatorGroundSeq===op.groundSeq&&
  eq(q,op,['epochId','epochAt','worldVersion','worldMs','releaseDigest']);
 return Object.freeze({async read(call,cap){
  try{
   if(cap!==existingMaterializedNativeLinkAuthority||enabled()!==true||!bound(call)||typeof call.recheck!=='function')return null;
   // No actor selector supplied by caller. Reacquire the real native owner
   // before the original single-target signed owner resolves the target.
   const originalContext=call.context,originalOwner=call.owner,originalRecheck=call.recheck,context=copy(originalContext,['user','ownerScope']);
   const boundCall=()=>bound(call)&&call.context===originalContext&&call.owner===originalOwner&&call.recheck===originalRecheck&&eq(copy(originalContext,['user','ownerScope']),context,['user','ownerScope']);
   const initial=operatorSnapshot(context,originalOwner),liveOwner=await originalRecheck(),op=operatorSnapshot(context,liveOwner);
   if(!boundCall()||!eq(initial,op,opFields))return null;
   const approved=await readOriginalScope(db,view,Object.freeze({context,owner:liveOwner,recheck:originalRecheck}));
   const scope=copy(data(approved,'scope'),scFields),operatorProof=copy(data(approved,'operatorProof'),proofFields);
   if(!boundCall()||!validScope(scope,op,now())||!validOperator(operatorProof,op,now()))return null;
   const row=await readRow(scope);
   if(!boundCall()||!validRow(row,scope,now())||row.current_processed_ms!==operatorProof.processedMs)return null;
   const req=Object.freeze({scope,pin,operator:op,operatorAuthorizationHash:operatorProof.authorizationHash,originalReceiptKey:currentKey(row),
    originalReceiptId:row.request_id,originalReceiptHash:row.payload_hash,originalSeq:row.seq});
   const native=copy(await readNativeLink(db,view,req),releaseFields);
   if(!boundCall()||!nativeOK(native,row,scope,pin,scope.releaseDigest,view,now())||await clearanceDigest(native)!==native.clearanceBindingDigest||!boundCall())return null;
   // A second actual native owner reacquisition must agree exactly on current
   // world clock/version, release, operator identity and owner ground head.
   // Advancing the display/elapsed clock between callbacks fails closed here;
   // a fresh request must obtain its own present scope and receipt age.
   const last=operatorSnapshot(context,await originalRecheck());
   if(!boundCall()||!eq(op,last,opFields)||!validScope(scope,last,now())||!validOperator(operatorProof,last,now()))return null;
   const checked=await confirm(db,view,req);
   const finalScope=copy(data(checked,'scope'),scFields),finalRow=copy(data(checked,'originalRow'),rowFields),finalNative=copy(data(checked,'nativeLink'),releaseFields),
    finalOperator=copy(data(checked,'operatorProof'),proofFields);
   // Final native/original owner callback must independently obtain current
   // authenticated operator proof together with the actual current world,
   // approved scope, current original row and native dynamic clearance.
   // No later async operation may intervene before this private read result.
   const wall=now();
   if(!boundCall()||enabled()!==true||!validOperator(finalOperator,last,wall)||!sameAuthority(operatorProof,finalOperator)||
     !validScope(finalScope,last,wall)||!eq(finalScope,scope,scFields)||currentKey(finalRow)!==currentKey(row)||
     !validRow(finalRow,finalScope,wall)||finalRow.current_processed_ms!==finalOperator.processedMs||
     !eq(finalNative,native,releaseFields)||!nativeOK(finalNative,finalRow,finalScope,pin,finalScope.releaseDigest,view,wall))return null;
   return {source:'private-original-native-formal-position-link-v1',actualMotionReceiptVerified:true,nativeReceiptLinked:true,
    publicPresenceAuthority:false,actualRendering:null,formalWrites:0,identity:{verified:true,source:'current-materialized-member',lifeState:'active',cid:row.cid,generation:row.generation,epochId:row.epoch_id,epochAt:row.epoch_at},
    head:Object.fromEntries(['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','seq','last_request','world_version','world_ms','real_ms','topology_hash','x','y'].map(k=>[k,row[k]])),
    receipt:Object.fromEntries(['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','expected_seq','kind','request_id','payload_hash','source_receipt','world_version','world_ms','real_ms','topology_hash','x0','y0','x','y'].map(k=>[k,row[k]])),
    nativeLink:{pin,position:[row.x,row.y],...finalNative}};
  }catch{return null}
 }});
}
