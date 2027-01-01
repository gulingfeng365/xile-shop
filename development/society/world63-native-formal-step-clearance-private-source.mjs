// Private lexical seam for the existing signed modern map owner.
// No route or production binding. Called only by the sole optional original
// owner binder, after a separately approved native movement owner exists.
function __xileFormalNativeStepClearanceFactory({openSigned,readActive,authorize,readClock,origin,bundleDigest,releaseDigest,privateOptions}){
 if(!privateOptions||typeof privateOptions.enabled!=='function'||typeof privateOptions.readApprovedStep!=='function'||typeof privateOptions.readDynamicSnapshot!=='function'||typeof privateOptions.confirmExact!=='function')throw Error('private native movement providers required');
 const cfg=Object.freeze({enabled:privateOptions.enabled,readApprovedStep:privateOptions.readApprovedStep,readDynamicSnapshot:privateOptions.readDynamicSnapshot,confirmExact:privateOptions.confirmExact});
 const now=Date.now,cap=Object.freeze({radius:8,maxStep:80,fresh:2000,localBodies:256}),fields=['world','major','minor','frame','unitsPerMetre','revision','manifestDigest'];
 const text=x=>typeof x==='string'&&x.length>0&&x.length<=256,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),int=x=>Number.isSafeInteger(x),nat=x=>int(x)&&x>=0,pos=x=>nat(x)&&x>0;
 const eq=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
 const point=x=>Array.isArray(x)&&x.length===2&&x.every(int)&&r5(x);
 const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
 const fresh=(stamp,t)=>nat(stamp)&&stamp<=t&&t-stamp<=cap.fresh;
 const own=(o,k)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype&&Object.getPrototypeOf(o)!==null)throw Error('noncanonical owner value');const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!Object.hasOwn(d,'value'))throw Error('missing private owner field');return d.value};
 const copy=(o,ks)=>Object.freeze(Object.fromEntries(ks.map(k=>{const v=own(o,k);if(!(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=256))throw Error('noncanonical scalar');return[k,v]})));
 const cpPoint=(o,k)=>{const a=own(o,k);if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length!==2)throw Error('point');const x=Object.getOwnPropertyDescriptor(a,'0'),y=Object.getOwnPropertyDescriptor(a,'1');if(!x||!y||!Object.hasOwn(x,'value')||!Object.hasOwn(y,'value')||!point([x.value,y.value]))throw Error('point');return Object.freeze([x.value,y.value])};
 const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(s)))),n=>n.toString(16).padStart(2,'0')).join('');
 const ownerKeys=['uid','scope','cid','generation','epochId','epochAt','ownerVersion','worldVersion','worldMs','motionMs','clockRevision','releaseDigest','groundSeq','groundScene','groundX','groundY'];
 const stepKeys=['source','ownerClass','approved','approvalId','approvalRevision','expiresRealMs','operatorUid','operatorCid','operatorGeneration','operatorScope','operatorOwnerVersion','operatorAuthProofId','operatorAuthProofRevision','operatorAuthProofHash','operatorAuthCheckedRealMs','operatorAuthExpiresRealMs','epochId','epochAt','worldVersion','worldMs','motionMs','clockRevision','releaseDigest','subjectKind','ordinal','cid','generation','priorReceiptId','priorReceiptHash','priorSeq','priorTopologyHash','priorStaticMapRevision','priorStaticReleaseProof','priorWorldVersion','priorWorldMs','priorRealMs','candidateRequestId','candidatePayloadHash','kind','sourceReceipt','nativeFrameCommitted','familyApprovalVerified'];
 const dynKeys=['source','ownerClass','complete','verified','coversAllTraffic','coversAllPedestrians','coversTemporaryClosures','active','current','scene','district','receiptId','revision','receiptHash','issuedRealMs','expiresRealMs','epochId','epochAt','worldVersion','worldMs','motionMs','clockRevision','releaseDigest','subjectKind','ordinal','cid','generation','priorReceiptId','candidateRequestId','candidatePayloadHash'];
 const rowKeys=['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','seq','last_request','world_version','world_ms','real_ms','topology_hash','x','y','request_id','payload_hash','expected_seq','kind','static_revision','static_map_revision','release_proof','member_revision','registration_hash','state_hash','family_approval','current_world_version','processed_ms'];
 const headSQL=`SELECT h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.last_request,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y,
 r.request_id,r.payload_hash,r.expected_seq,r.kind,f.revision static_revision,f.static_map_revision,f.release_proof,m.revision member_revision,m.registration_hash,m.state_hash,a.approval family_approval,
 w.version current_world_version,json_extract(w.body,'$.now') processed_ms
 FROM world63_formal_motion_heads h
 JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id,r.cid,r.generation,r.expected_seq+1,r.world_version,r.world_ms,r.real_ms,r.topology_hash,r.x,r.y)
 =(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request,h.cid,h.generation,h.seq,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y)
 JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation)=(h.epoch_id,h.epoch_at,CAST(h.subject_key AS INTEGER),h.cid,h.generation)
 JOIN society_npc_economic_principals p ON (p.epoch_id,p.epoch_at,p.ordinal,p.cid,p.generation)=(m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation)
 JOIN world63_family_market_v1 a ON (a.epoch_id,a.epoch_at,a.ordinal,a.cid,a.generation)=(m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation) AND a.approval=?7
 JOIN world63_formal_motion_static_revision_v1 f ON (f.epoch_id,f.epoch_at,f.topology_hash)=(h.epoch_id,h.epoch_at,h.topology_hash)
 JOIN society_world w ON w.singleton=1 AND w.version=?8
 WHERE h.epoch_id=?1 AND h.epoch_at=?2 AND h.subject_kind='generated-npc' AND h.subject_key=CAST(?3 AS TEXT) AND h.cid=?4 AND h.generation=?5 AND h.topology_hash=?6
 AND h.seq>0 AND r.kind IN ('walk','hold') AND h.real_ms BETWEEN ?10 AND ?11 AND h.world_version<=?8 AND h.world_ms<=json_extract(w.body,'$.now')
 AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now') BETWEEN ?12 AND ?9
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE e.request_id=?1 AND e.world_ms=?2)
 AND m.source_kind='generated-npc' AND a.source_kind='generated-npc' AND m.world_version<=?8
 AND json_extract(m.current_json,'$.household')=a.household_id AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.age')>=18
 AND json_extract(m.current_json,'$.attendance.duty') IS NOT 'on-duty' AND json_extract(p.actor_json,'$.caravan') IS NULL
 AND a.issued_version<=?8 AND a.issued_ms<=?9 AND a.until_ms>?9
 AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest c WHERE c.manifest_id=a.manifest_id AND c.epoch_id=h.epoch_id AND c.epoch_at=h.epoch_at
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=c.manifest_id))
 AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 c WHERE c.approval=a.approval)
 AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 c WHERE c.approval=a.approval)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1 z WHERE z.epoch_id=f.epoch_id AND z.epoch_at=f.epoch_at AND z.revision>f.revision)`;
 function operator(raw,uid,pin){
  const s=raw?.subject,r=raw?.record,p=r?.ground?.pose,c=raw?.clock;
  if(raw?.verified!==true||raw.user!==uid||!text(raw.scope)||!pos(raw.version)||!pos(raw.worldVersion)||raw.releaseDigest!==releaseDigest||
    !text(s?.cid)||!pos(s.generation)||!text(s.epochId)||!pos(s.epochAt)||r?.scope!==raw.scope||!eq(r.subject,s,['cid','generation','epochId','epochAt'])||
    r.ground?.sourceLocation!=null||typeof raw.parkingCheckpoint!=='function'||!eq(raw.pin,pin,fields)||!eq(r.pin,pin,fields)||!eq(p?.pin,pin,fields)||!nat(p.seq)||!text(p.scene)||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite)||
    c?.paused!==false||!nat(c.worldMs)||c.worldMs<s.epochAt||!nat(c.motionMs)||!nat(c.revision))return null;
  const checkpoint=raw.parkingCheckpoint();if(!checkpoint||!hex(checkpoint.key)||checkpoint.scope!==raw.scope||checkpoint.version!==raw.version||checkpoint.record!==r||!eq(checkpoint.subject,s,['cid','generation','epochId','epochAt'])||!eq(checkpoint.pin,pin,fields))return null;
  return Object.freeze({uid,scope:raw.scope,cid:s.cid,generation:s.generation,epochId:s.epochId,epochAt:s.epochAt,ownerVersion:raw.version,worldVersion:raw.worldVersion,worldMs:c.worldMs,motionMs:c.motionMs,clockRevision:c.revision,releaseDigest,groundSeq:p.seq,groundScene:p.scene,groundX:p.point[0],groundY:p.point[1]});
 }
 const freezeStep=x=>Object.freeze({...copy(x,stepKeys),pin:copy(own(x,'pin'),fields),from:cpPoint(x,'from'),to:cpPoint(x,'to')});
 function validStep(q,op,pin,t){
  if(q.source!=='existing-original-family-market-native-step-v1'||q.ownerClass!=='non-test-public'||q.approved!==true||q.familyApprovalVerified!==true||q.nativeFrameCommitted!==true||
    !text(q.approvalId)||!text(q.approvalRevision)||!nat(q.expiresRealMs)||q.expiresRealMs<=t||q.operatorUid!==op.uid||q.operatorCid!==op.cid||q.operatorGeneration!==op.generation||
    q.operatorScope!==op.scope||q.operatorOwnerVersion!==op.ownerVersion||!text(q.operatorAuthProofId)||!text(q.operatorAuthProofRevision)||!hex(q.operatorAuthProofHash)||!fresh(q.operatorAuthCheckedRealMs,t)||!nat(q.operatorAuthExpiresRealMs)||q.operatorAuthExpiresRealMs<=t||!eq(q,op,['epochId','epochAt','worldVersion','worldMs','motionMs','clockRevision','releaseDigest'])||
    !eq(q.pin,pin,fields)||q.subjectKind!=='generated-npc'||!pos(q.ordinal)||q.ordinal>25000000||!text(q.cid)||q.generation!==1||
    !text(q.priorReceiptId)||!hex(q.priorReceiptHash)||!pos(q.priorSeq)||!hex(q.priorTopologyHash)||q.priorStaticMapRevision!==pin.manifestDigest||!hex(q.priorStaticReleaseProof)||
    !pos(q.priorWorldVersion)||q.priorWorldVersion>q.worldVersion||!nat(q.priorWorldMs)||q.priorWorldMs<q.epochAt||q.priorWorldMs>q.worldMs||q.worldMs-q.priorWorldMs>300000||!fresh(q.priorRealMs,t)||
    !text(q.candidateRequestId)||q.candidateRequestId===q.priorReceiptId||!hex(q.candidatePayloadHash))return false;
  const dx=q.to[0]-q.from[0],dy=q.to[1]-q.from[1],d=Math.abs(dx)+Math.abs(dy);
  return q.kind==='hold'?q.sourceReceipt==='direction:hold'&&d===0:q.kind==='walk'&&d>0&&d<=cap.maxStep&&(!dx||!dy)&&
    q.sourceReceipt==='direction:'+(dx>0?'east':dx<0?'west':dy>0?'south':'north');
 }
 function validHead(h,q,t){
  return h.epoch_id===q.epochId&&h.epoch_at===q.epochAt&&h.subject_kind===q.subjectKind&&h.subject_key===String(q.ordinal)&&h.cid===q.cid&&h.generation===q.generation&&
    h.last_request===q.priorReceiptId&&h.request_id===q.priorReceiptId&&h.payload_hash===q.priorReceiptHash&&h.seq===q.priorSeq&&h.expected_seq+1===h.seq&&
    h.topology_hash===q.priorTopologyHash&&h.static_map_revision===q.priorStaticMapRevision&&h.release_proof===q.priorStaticReleaseProof&&pos(h.static_revision)&&
    h.world_ms===q.priorWorldMs&&h.world_version===q.priorWorldVersion&&h.real_ms===q.priorRealMs&&fresh(h.real_ms,t)&&same([h.x,h.y],q.from)&&
    h.family_approval===q.approvalId&&pos(h.member_revision)&&hex(h.registration_hash)&&hex(h.state_hash)&&h.current_world_version===q.worldVersion&&
    nat(h.processed_ms)&&h.processed_ms>=h.world_ms&&h.processed_ms<=q.worldMs&&q.worldMs-h.processed_ms<=300000;
 }
 async function staticCheck(view,pin,q){
  const a=q.from,b=q.to,id=view.districtAt(...a);if(!text(id)||view.districtAt(...b)!==id)return null;
  const district=await view.district(id,pin),ref=view.ref(id);
  if(district?.district!==id||!hex(ref?.digest)||!eq(view.pin,pin,fields))return null;
  const block=district.at(...a),last=district.at(...b);
  if(!block||!last||block.i!==last.i||block.j!==last.j||!Array.isArray(block.walks)||!Array.isArray(block.roads))return null;
  // Convex authored perimeter sidewalk only. No crossings, interior,
  // swimming, bridging, manual-player exceptions or old-grid fallback.
  const walk=block.walks.find(w=>w2(w)&&X0(w,...a,cap.radius)&&X0(w,...b,cap.radius));
  if(!walk||!J4(block,a,b,cap.radius)||block.roads.some(r=>q0(r,a,b,cap.radius)))return null;
  const net=$4(district,null); // never pass the original legacy geometry
  const steps=Math.max(1,Math.ceil(Wl(a,b)/4));
  for(let k=0;k<=steps;k++){
   const t=k/steps,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
   for(const [dx,dy] of [[0,0],[-8,-8],[-8,8],[8,-8],[8,8]]){
    const p=[x+dx,y+dy],cell=net.lookup(Math.floor(p[0]/840),G0(p[1]));
    if(!r5(p)||view.districtAt(...p)!==id||cell.changed!==true||cell.tile||cell.bridgeWet?.length||cell.bridgeSolids?.length)return null;
   }
  }
  for(const [dx,dy] of [[0,0],[-8,-8],[-8,8],[8,-8],[8,8]])if(v5([a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy]))return null;
  if(!net.clear(a,b,cap.radius))return null;
  const result=Object.freeze({district:id,districtDigest:ref.digest,blockI:block.i,blockJ:block.j,sidewalk:Object.freeze(walk.slice()),from:a,to:b,radius:cap.radius});
  return Object.freeze({...result,geometryDigest:await sha(['native-authored-sidewalk-v1',fields.map(k=>pin[k]),result])});
 }
 function copyBodies(raw){
  let nodes=0;const rec=(v,depth)=>{if(++nodes>4096||depth>8)throw Error('dynamic proof size');if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=256)return v;
   if(Array.isArray(v)){if(Object.getPrototypeOf(v)!==Array.prototype||v.length>cap.localBodies)throw Error('dynamic proof array');return Object.freeze(Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!Object.hasOwn(d,'value'))throw Error('dynamic proof item');return rec(d.value,depth+1)}))}
   if(!v||Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error('dynamic proof object');
   return Object.freeze(Object.fromEntries(Object.keys(v).sort().map(k=>[k,rec(own(v,k),depth+1)])))};
  const out=rec(raw,0);if(!out||Object.keys(out).join(',')!=='bridges,solids,vehicles,water'||!Object.values(out).every(Array.isArray))throw Error('dynamic proof categories');
  // Y7 intentionally ignores other physical levels. A missing/malformed
  // level or an asserted nonzero level could therefore hide a collision.
  // In this narrow ground source every body MUST carry literal numeric 0;
  // no grade-separation authority exists here, so do not filter other levels.
  const exact=(x,ks)=>!!x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join(',')===ks.slice().sort().join(',');
  const number=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER;
  const vector=v=>Array.isArray(v)&&v.length===2&&v.every(number);
  const geometry=v=>Array.isArray(v)&&v.length===4&&v.every(number)&&v[2]>0&&v[3]>0&&number(v[0]+v[2])&&number(v[1]+v[3]);
  const angle=x=>number(x.angle)&&Math.abs(x.angle)<=Math.PI*2;
  const rect=x=>geometry(x.rect)&&w2(x.rect)&&angle(x)&&x.level===0;
  const solid=x=>exact(x,['rect','angle','level'])&&rect(x);
  const moving=x=>exact(x,['rect','angle','level','motion'])&&rect(x)&&vector(x.motion);
  const water=x=>exact(x,['rect','angle','level'])?rect(x):
   exact(x,['ellipse','angle','level'])&&x.level===0&&x.angle===0&&geometry(x.ellipse)&&number(x.ellipse[0]-x.ellipse[2])&&number(x.ellipse[1]-x.ellipse[3]);
  const bridge=x=>exact(x,['rect','angle','level','open'])&&rect(x)&&typeof x.open==='boolean';
  if(!out.solids.every(solid)||!out.vehicles.every(moving)||!out.water.every(water)||!out.bridges.every(bridge))throw Error('unknown physical level or invalid dynamic geometry');
  return out;
 }
 function freezeDynamic(d){const r=own(d,'coverage');if(!Array.isArray(r)||r.length!==4)throw Error('coverage');const coverage=Object.freeze(Array.from({length:4},(_,i)=>{const x=Object.getOwnPropertyDescriptor(r,String(i));if(!x||!Object.hasOwn(x,'value')||!Number.isFinite(x.value))throw Error('coverage');return x.value}));
  return Object.freeze({...copy(d,dynKeys),pin:copy(own(d,'pin'),fields),coverage,bodies:copyBodies(own(d,'bodies'))});
 }
 function validDynamic(d,q,pin,g,t){
  return d.source==='existing-native-current-complete-dynamic-geometry-v1'&&d.ownerClass==='non-test-public'&&d.active===true&&d.current===true&&d.verified===true&&
    d.complete===true&&d.coversAllTraffic===true&&d.coversAllPedestrians===true&&d.coversTemporaryClosures===true&&d.scene==='street'&&d.district===g.district&&
    eq(d.pin,pin,fields)&&eq(d,q,['epochId','epochAt','worldVersion','worldMs','motionMs','clockRevision','releaseDigest','subjectKind','ordinal','cid','generation','priorReceiptId','candidateRequestId','candidatePayloadHash'])&&
    text(d.receiptId)&&pos(d.revision)&&hex(d.receiptHash)&&fresh(d.issuedRealMs,t)&&nat(d.expiresRealMs)&&d.expiresRealMs>t&&d.expiresRealMs-d.issuedRealMs<=cap.fresh&&
    w2(d.coverage)&&d.coverage.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER)&&d.coverage[2]>0&&d.coverage[3]>0&&X0(d.coverage,...q.from,cap.radius)&&X0(d.coverage,...q.to,cap.radius)&&
    // Narrow signed ground path: never allow a bridge to cover water or use
    // a bridge exception; even a valid bridge intersecting the swept disk
    // is unsupported. Every water, solid and moving-body shape was validated.
    !d.bodies.bridges.some(x=>Mn(x,q.from,q.to,cap.radius))&&
    Y7({solids:d.bodies.solids,vehicles:d.bodies.vehicles,water:d.bodies.water,bridges:[]},q.from,q.to,{radius:cap.radius,level:0})===true;
 }
 return async function privateNativeStepClearance(env,request){
  try{
   if(cfg.enabled(env)!==true||!env?.XILE_DB?.prepare||!env.XL_MAP_296_ASSETS||readActive()!==releaseDigest||!(request instanceof Request)||new URL(request.url).origin!==origin)return null;
   const db=env.XILE_DB,assets=env.XL_MAP_296_ASSETS,uid=await authorize(request,env);
   if(!text(uid)||env.XILE_DB!==db||env.XL_MAP_296_ASSETS!==assets)return null;
   const {view,openActor}=await openSigned(env),pin=copy(view.pin,fields);
   const bound=()=>cfg.enabled(env)===true&&env.XILE_DB===db&&env.XL_MAP_296_ASSETS===assets&&readActive()===releaseDigest&&eq(view.pin,pin,fields);
   // Original openActor is read-only until its separate commit/finish methods
   // are called; this path never calls any such method, never requests a first
   // pose, migration, arrival, anchor, or player action.
   const readOp=async()=>operator(await openActor(env,{user:uid,pin,action:'pose',bundleDigest,releaseDigest}),uid,pin);
   const op=await readOp();if(!bound()||!op)return null;
   const q=freezeStep(await cfg.readApprovedStep(db,view,Object.freeze({operator:op,request})));
   if(!bound()||!validStep(q,op,pin,now()))return null;
   const stamp=now(),row=await db.prepare(headSQL).bind(q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.priorTopologyHash,q.approvalId,q.worldVersion,q.worldMs,stamp-cap.fresh,stamp,Math.max(q.epochAt,q.worldMs-300000)).first();
   const h=copy(row,rowKeys);if(!bound()||!validHead(h,q,now()))return null;
   const g=await staticCheck(view,pin,q);if(!bound()||!g)return null;
   const req=Object.freeze({operator:op,step:q,head:h,staticGeometry:g});
   const dynamic=freezeDynamic(await cfg.readDynamicSnapshot(db,view,req));
   if(!bound()||!validDynamic(dynamic,q,pin,g,now()))return null;
   const proofDigest=await sha(['formal-native-precommit-clearance-v1',op,q,h,g,dynamic]);
   const last=await readOp(),clock=await readClock(env),sameUser=await authorize(request,env);
   if(!bound()||sameUser!==uid||!eq(op,last,ownerKeys)||clock?.paused!==false||clock.worldMs!==op.worldMs||clock.motionMs!==op.motionMs||clock.revision!==op.clockRevision||!validStep(q,last,pin,now())||!validHead(h,q,now())||!validDynamic(dynamic,q,pin,g,now()))return null;
   // Original owners must confirm the actual approved step, active signed
   // view, exact current original head/receipt and full dynamic proof in one
   // current final snapshot, including independently authenticated operator.
   const final=await cfg.confirmExact(db,view,Object.freeze({...req,dynamic,proofDigest})),fo=copy(own(final,'operator'),ownerKeys),
    fq=freezeStep(own(final,'step')),fh=copy(own(final,'head'),rowKeys),fd=freezeDynamic(own(final,'dynamic')),wall=now();
   if(!bound()||own(final,'verifiedCurrentOwner')!==true||own(final,'geometryDigest')!==g.geometryDigest||!eq(fo,last,ownerKeys)||
      !eq(fq,q,['operatorAuthProofId','operatorAuthProofRevision','operatorAuthProofHash','operatorAuthCheckedRealMs','operatorAuthExpiresRealMs'])||JSON.stringify(fq)!==JSON.stringify(q)||!eq(fh,h,rowKeys)||JSON.stringify(fd)!==JSON.stringify(dynamic)||!validStep(fq,fo,pin,wall)||!validHead(fh,fq,wall)||!validDynamic(fd,fq,pin,g,wall))return null;
   // A private precommit proof CANDIDATE, not a signature, movement receipt,
   // persisted world position, current public presence or permission.
   const expiresRealMs=Math.min(q.expiresRealMs,q.operatorAuthExpiresRealMs,q.operatorAuthCheckedRealMs+cap.fresh,dynamic.expiresRealMs,q.priorRealMs+cap.fresh);if(expiresRealMs<=wall)return null;
   return Object.freeze({source:'private-native-formal-step-clearance-candidate-v1',precommit:true,formalMovementPersisted:false,formalPresence:false,formalWrites:0,
    pin,releaseDigest,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,subjectKind:q.subjectKind,subjectKey:String(q.ordinal),cid:q.cid,generation:q.generation,
    priorReceiptId:q.priorReceiptId,priorReceiptHash:q.priorReceiptHash,priorSeq:q.priorSeq,candidateRequestId:q.candidateRequestId,candidatePayloadHash:q.candidatePayloadHash,
    from:q.from,to:q.to,geometryDigest:g.geometryDigest,dynamicReceiptId:dynamic.receiptId,dynamicRevision:dynamic.revision,dynamicReceiptHash:dynamic.receiptHash,
    expiresRealMs,proofDigest});
  }catch{return null}
 };
}
