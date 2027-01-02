// R1260 original registered vehicle regional precondition. Source-only.
// No route, D1 writer, lease, collision grant, or historical position claim.
export const nativeManifest='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
export const categories=Object.freeze(['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals']);
const N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const keys=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const exact=(a,b,ns)=>ns.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const stop=code=>Object.freeze({source:'registered-prefix-regional-readiness-v1',code,metadataExact:false,dynamicCoverageVerified:false,committable:false,writes:0});
const phaseKeys=['v','seen','worldMs','motionMs','clockRevision','rate'];
const clockOK=c=>c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&[1.5,50].includes(c.rate)&&N(c.worldMs)&&N(c.motionMs)&&N(c.revision);
const phaseOK=p=>keys(p,phaseKeys)&&p.v===1&&N(p.seen,1)&&N(p.worldMs)&&N(p.motionMs)&&N(p.clockRevision)&&[1.5,50].includes(p.rate);
// Future original authenticated cc's actual server receive stamp and actual
// careerClock only. Never use a client timestamp, display calendar or clock
// reconstruction. Store this optional private phase with the same existing
// accepted registeredMotion in the original paired CAS, not another write.
function originalPhase(serverSeen,careerClock){
 if(!N(serverSeen,1)||!clockOK(careerClock))return null;
 return Object.freeze({v:1,seen:serverSeen,worldMs:careerClock.worldMs,motionMs:careerClock.motionMs,clockRevision:careerClock.revision,rate:careerClock.rate});
}
export function originalRegisteredMotionPhase(motion,serverSeen,careerClock){
 return motion?.seen===serverSeen?originalPhase(serverSeen,careerClock):null;
}
// Future original authenticated cc handler owns this factory privately.
// No current caller, no public route or token serialization.
export function createOriginalRegisteredRequestPhaseCapture(){
 const issued=new WeakMap();
 function capture(db,uid,serverSeen,careerClock){
  const phase=originalPhase(serverSeen,careerClock);
  if(!db||typeof db!=='object'||!K(uid)||!phase)return null;
  const token=Object.freeze({source:'original-private-registered-request-phase-v1'});
  issued.set(token,Object.freeze({db,uid,phase}));return token;
 }
 function take(db,uid,token){
  if(!token||typeof token!=='object')return null;
  const v=issued.get(token);issued.delete(token);
  return v&&v.db===db&&v.uid===uid?v.phase:null;
 }
 return Object.freeze({capture,take});
}
export function attachOriginalRegisteredMotionPhase(motion,serverSeen,careerClock){
 const p=originalRegisteredMotionPhase(motion,serverSeen,careerClock);
 return p?Object.freeze({...motion,anchorPhase:p}):null;
}
// Original owner binds *current* original request receipt stamp/clock as a
// private request value too, not a field in the raw path envelope.
export function originalRegionalPhasePair(anchor,current,serverThrough){
 if(!phaseOK(anchor)||!phaseOK(current)||current.seen!==serverThrough||current.seen<=anchor.seen||
    current.seen-anchor.seen>2000||current.clockRevision!==anchor.clockRevision||current.rate!==anchor.rate||
    current.motionMs<=anchor.motionMs||current.motionMs-anchor.motionMs>2000||current.worldMs<anchor.worldMs)return null;
 return Object.freeze({fromRealMs:anchor.seen,throughRealMs:current.seen,fromMotionMs:anchor.motionMs,motionMs:current.motionMs,clockRevision:current.clockRevision});
}
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const samePose=(a,b)=>pose(a)&&pose(b)&&a.x===b.x&&a.y===b.y&&Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<1e-9;
// Original #1497 collision region rect max720, distinct from its actual
// registered CAS invalidation bbox (+/-1536, still retained by #2641).
// Do not manufacture a smaller prefix from an unobserved intermediate.
export function originalShortRegionRect(steps,dim){
 if(!Array.isArray(steps)||!steps.length||steps.length>256||!Array.isArray(dim)||![dim[0],dim[1]].every(n=>Number.isFinite(n)&&n>0))return null;
 let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity,prev=null;
 const margin=Math.ceil(Math.hypot(dim[0],dim[1]))+2;
 for(let i=0;i<steps.length;i++){
  const s=steps[i];if(s.seq!==i+1||!pose(s.from)||!pose(s.to)||prev&&!samePose(prev,s.from))return null;
  for(const p of [s.from,s.to]){loX=Math.min(loX,p.x);loY=Math.min(loY,p.y);hiX=Math.max(hiX,p.x);hiY=Math.max(hiY,p.y)}
  prev=s.to;
 }
 const rect=[loX-margin,loY-margin,hiX+margin,hiY+margin];
 return rect.every(Number.isSafeInteger)&&rect[2]-rect[0]<=720&&rect[3]-rect[1]<=720?Object.freeze(rect):null;
}
// The actual #1651 signed water map world supplies original tile.key,x,y,dy
// and urbanCity. Walk every intersecting native half-open tile; no browser
// cell IDs or inferred city. Narrow urban path only: missing city/geometry
// is unavailable. Native tile heights 560 or 720, width840.
export function originalRegionalCells(world,rect){
 if(!world?.at||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isSafeInteger)||rect[0]>rect[2]||rect[1]>rect[3]||
    rect[2]-rect[0]>720||rect[3]-rect[1]>720)return null;
 const all=[];let y=rect[1],city=null;
 while(y<=rect[3]){
  let x=rect[0],rowEnd=null;
  while(x<=rect[2]){
   const t=world.at(x,y);
   if(!t||!N(t.key)||!Number.isSafeInteger(t.x)||!Number.isSafeInteger(t.y)||t.x%840!==0||![0,160].includes(t.dy)||
    !N(t.urbanCity)||t.urbanCity>=63||x<t.x||x>=t.x+840||y<t.y||y>=t.y+560+t.dy)return null;
   const yEnd=t.y+560+t.dy;
   if(rowEnd!==null&&rowEnd!==yEnd||city!==null&&city!==t.urbanCity||all.some(c=>c.cellKey===String(t.key))||all.length>=9)return null;
   city=t.urbanCity;rowEnd=yEnd;all.push(Object.freeze({cellKey:String(t.key),bounds:Object.freeze([t.x,t.y,t.x+840,yEnd])}));x=t.x+840;
  }
  if(rowEnd===null||rowEnd<=y)return null;y=rowEnd;
 }
 return Object.freeze({city,cells:Object.freeze(all.sort((a,b)=>a.cellKey.localeCompare(b.cellKey)))});
}
const scopeKeys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'];
const validScope=s=>K(s?.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.city)&&s.city<63&&s.topologyHash===nativeManifest&&N(s.clockRevision);
const frameKeys=['cellKey','bounds','scope','expectedRevision','fromRealMs','throughRealMs','fromMotionMs','motionMs','sources'];
const payloadKeys={'formal-motion':['stationaryHeadReceipts','overlayOwnerCids'],'ordinary-street':['accountedPresenceActors','sweptBodies'],'private-commercial-moving':['sweptBodies'],'public-transit':['sweptBodies'],'registered-parked':['parkedOwnerKeys'],'closures-signals':['sweptBodies']};
const hullKeys=['id','receiptId','x','y','c','s','halfLength','halfWidth','level'];
const hull=x=>keys(x,hullKeys)&&K(x.id)&&K(x.receiptId)&&[x.x,x.y,x.c,x.s,x.halfLength,x.halfWidth].every(Number.isFinite)&&Math.abs(x.c*x.c+x.s*x.s-1)<.0001&&x.halfLength>0&&x.halfWidth>0&&x.halfLength<=1024&&x.halfWidth<=1024&&['surface','underpass'].includes(x.level);
function validSource(s){const ks=payloadKeys[s?.category];return !!ks&&keys(s,['category','sourceOwner','receiptId','sourceRevision','sourceDigest','complete','payload'])&&K(s.sourceOwner)&&K(s.receiptId)&&N(s.sourceRevision,1)&&H(s.sourceDigest)&&s.complete===true&&keys(s.payload,ks)&&ks.every(k=>Array.isArray(s.payload[k])&&(k==='sweptBodies'?s.payload[k].length<=256&&s.payload[k].every(hull):s.payload[k].length<=(k==='parkedOwnerKeys'?64:128)&&new Set(s.payload[k]).size===s.payload[k].length&&s.payload[k].every(K)))}
const sameBounds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===4&&b.length===4&&a.every((x,i)=>x===b[i]);
const windowOK=(f,p)=>N(f.fromRealMs,1)&&N(f.throughRealMs,f.fromRealMs+1)&&f.throughRealMs-f.fromRealMs<=2000&&N(f.fromMotionMs)&&N(f.motionMs,f.fromMotionMs+1)&&f.motionMs-f.fromMotionMs<=2000&&f.fromRealMs<=p.fromRealMs&&f.throughRealMs>=p.throughRealMs&&f.fromMotionMs<=p.fromMotionMs&&f.motionMs>=p.motionMs;
export const worldSQL="SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
export const frameSQL="SELECT h.cell_key,h.revision,h.frame_hash,h.valid,h.min_x,h.max_x,h.min_y,h.max_y,f.frame_json,f.city,f.topology_hash,f.world_version,f.world_ms,f.clock_revision,f.from_real_ms,f.through_real_ms,f.from_motion_ms,f.motion_ms FROM world63_region_frame_head_v1 h JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision) WHERE h.epoch_id=? AND h.epoch_at=? AND h.cell_key IN (SELECT value FROM json_each(?)) ORDER BY h.cell_key";
export const watermarkSQL="SELECT cell_key,category,source_owner,source_revision,receipt_id,source_digest,valid,min_x,max_x,min_y,max_y,city,topology_hash,world_version,world_ms,clock_revision,from_real_ms,through_real_ms,from_motion_ms,motion_ms FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key IN (SELECT value FROM json_each(?)) ORDER BY cell_key,category";
export const activeLeaseSQL="SELECT count(DISTINCT l.lease_id) n FROM world63_region_lease_v1 l JOIN world63_region_lease_cell_v1 c USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id) WHERE c.epoch_id=? AND c.epoch_at=? AND c.cell_key IN (SELECT value FROM json_each(?)) AND o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const rowScope=(r,s)=>r.city===s.city&&r.topology_hash===s.topologyHash&&r.world_version===s.worldVersion&&r.world_ms===s.worldMs&&r.clock_revision===s.clockRevision;
const rowBounds=r=>[r.min_x,r.min_y,r.max_x,r.max_y];
const rowWindow=r=>({fromRealMs:r.from_real_ms,throughRealMs:r.through_real_ms,fromMotionMs:r.from_motion_ms,motionMs:r.motion_ms});
async function verifyMetadata(scope,cells,phase,frames,watermarks){
 if(frames.length!==cells.length||watermarks.length!==cells.length*6)return null;
 const owners=new Map(),refs=[],marks=[];let firstFrame=null;
 for(const c of cells){
  const r=frames.find(x=>x.cell_key===c.cellKey),f=parse(r?.frame_json);
  if(!r||r.valid!==1||!keys(f,frameKeys)||f.cellKey!==c.cellKey||!sameBounds(f.bounds,c.bounds)||!sameBounds(rowBounds(r),c.bounds)||
   !keys(f.scope,scopeKeys)||!exact(f.scope,scope,scopeKeys)||!rowScope(r,scope)||!N(f.expectedRevision)||r.revision!==f.expectedRevision+1||
   !H(r.frame_hash)||r.frame_hash!==await sha(f)||!windowOK(f,phase)||!exact(rowWindow(r),f,['fromRealMs','throughRealMs','fromMotionMs','motionMs'])||
   !Array.isArray(f.sources)||f.sources.length!==6||!f.sources.every(validSource)||!f.sources.every((s,i)=>s.category===categories[i])||
   firstFrame&&!exact(firstFrame,f,['fromRealMs','throughRealMs','fromMotionMs','motionMs']))return null;
  firstFrame??=f;
  for(const s of f.sources){
   if(s.category==='ordinary-street'&&s.sourceOwner!=='native-ordinary-ground-v1')return null;
   if(owners.has(s.category)&&owners.get(s.category)!==s.sourceOwner)return null;owners.set(s.category,s.sourceOwner);
   const w=watermarks.find(x=>x.cell_key===c.cellKey&&x.category===s.category);
   if(!w||w.valid!==1||!sameBounds(rowBounds(w),c.bounds)||!rowScope(w,scope)||!windowOK(rowWindow(w),f)||
     w.source_owner!==s.sourceOwner||w.source_revision!==s.sourceRevision||w.receipt_id!==s.receiptId||w.source_digest!==s.sourceDigest)return null;
   marks.push([c.cellKey,s.category,s.sourceOwner,s.sourceRevision,s.receiptId,s.sourceDigest,w.min_x,w.min_y,w.max_x,w.max_y,w.from_real_ms,w.through_real_ms,w.from_motion_ms,w.motion_ms]);
  }
  refs.push([c.cellKey,r.revision,r.frame_hash]);
 }
 return {refs,marks};
}

// These are exact read-only predicates for a future original owner atomic
// commit; they are NOT a lease or source proof. No statement is run here.
export function regionalMetadataFence(scope,refs,marks){
 if(!validScope(scope)||!Array.isArray(refs)||!refs.length||refs.length>9||!Array.isArray(marks)||marks.length!==refs.length*6)return null;
 const frameKeys=refs.map(r=>r?.[0]);
 if(new Set(frameKeys).size!==refs.length||refs.some(r=>!Array.isArray(r)||r.length!==3||!K(r[0])||!N(r[1],1)||!H(r[2])))return null;
 if(marks.some(m=>!Array.isArray(m)||m.length!==14||!frameKeys.includes(m[0])||!categories.includes(m[1])||!K(m[2])||!N(m[3],1)||!K(m[4])||!H(m[5])||!m.slice(6).every(Number.isSafeInteger))||
  frameKeys.some(k=>categories.some(c=>marks.filter(m=>m[0]===k&&m[1]===c).length!==1)))return null;
 const sql=`EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE e.request_id=? AND e.world_ms=?)
 AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM world63_region_frame_head_v1 h JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision)
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.cell_key=json_extract(j.value,'$[0]') AND h.revision=json_extract(j.value,'$[1]') AND h.frame_hash=json_extract(j.value,'$[2]') AND h.valid=1 AND f.city=? AND f.topology_hash=? AND f.world_version=? AND f.world_ms=? AND f.clock_revision=?))
 AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM world63_region_source_watermark_v1 w
 WHERE w.epoch_id=? AND w.epoch_at=? AND w.cell_key=json_extract(j.value,'$[0]') AND w.category=json_extract(j.value,'$[1]') AND w.source_owner=json_extract(j.value,'$[2]') AND w.source_revision=json_extract(j.value,'$[3]') AND w.receipt_id=json_extract(j.value,'$[4]') AND w.source_digest=json_extract(j.value,'$[5]') AND w.valid=1
 AND w.min_x=json_extract(j.value,'$[6]') AND w.min_y=json_extract(j.value,'$[7]') AND w.max_x=json_extract(j.value,'$[8]') AND w.max_y=json_extract(j.value,'$[9]') AND w.from_real_ms=json_extract(j.value,'$[10]') AND w.through_real_ms=json_extract(j.value,'$[11]') AND w.from_motion_ms=json_extract(j.value,'$[12]') AND w.motion_ms=json_extract(j.value,'$[13]') AND w.city=? AND w.topology_hash=? AND w.world_version=? AND w.world_ms=? AND w.clock_revision=?))
 AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c JOIN world63_region_lease_v1 l USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id) WHERE c.epoch_id=? AND c.epoch_at=? AND c.cell_key IN(SELECT value FROM json_each(?)) AND o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER))`;
 const phase=[scope.epochId,scope.epochAt,scope.city,scope.topologyHash,scope.worldVersion,scope.worldMs,scope.clockRevision];
 return Object.freeze({sql,bind:Object.freeze([scope.worldVersion,scope.worldMs,scope.epochId,scope.epochAt,JSON.stringify(refs),...phase,JSON.stringify(marks),...phase,scope.epochId,scope.epochAt,JSON.stringify(frameKeys)]),committable:false});
}

// A known-complete read is not a clearance. Installed watermark insert only
// rejects active lease, not arbitrary forged producer data. An independently
// authenticated original six-source verifier is still mandatory; this
// candidate exposes no positive collision or permission result.
export function createRegisteredPrefixRegionReadiness({readPrivateStage,readProcessedClock,readOriginalCurrentPhase}={}){
 const privateStages=new WeakMap();
 async function read(env,uid,token){
  try{
   if(!env?.XILE_DB?.batch||typeof readPrivateStage!=='function'||typeof readProcessedClock!=='function'||typeof readOriginalCurrentPhase!=='function')return stop('original-private-owners-missing');
   const stage=readPrivateStage(token),s=stage?.s,head=s?.head,db=env.XILE_DB;
   if(token?.source!=='world63-registered-drive-short-raw-prefix-review-v1'||token?.committable!==false||stage?.env!==env||stage.uid!==uid||
    !head||head.geometryPin!==nativeManifest||stage.map?.pin!==nativeManifest||stage.envelope?.binding?.anchorRef!==head.anchorRef||
    !await stage.map.check())return stop('original-signed-stage-missing');
   // This phase is required from the actual persisted original accepted
   // motion. Current R1260 ordinary Fo did not record it; fail closed.
   const anchor=s.motion?.anchorPhase;
   if(!phaseOK(anchor)||anchor.seen!==head.seen)return stop('original-accepted-motion-phase-missing');
   const current=await readOriginalCurrentPhase(env,uid,stage);
   const phase=originalRegionalPhasePair(anchor,current,stage.envelope.now);
   if(!phase)return stop('original-server-phase-window-unproved');
   const clock=await readProcessedClock(env);
   if(clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.paused!==false||clock.readyForActualActivities!==true||
    clock.epochId!==head.epochId||clock.epochAt!==head.epochWorldMs||clock.clockRevision!==phase.clockRevision||
    !N(clock.processedWorldMs,head.epochWorldMs)||!N(clock.authoritativeWorldMs)||clock.authoritativeWorldMs<clock.processedWorldMs||clock.authoritativeWorldMs>=head.accessExpires)return stop('original-processed-clock-unavailable');
   const geo=s.parking.nativePositionGeometry(stage.map.world),dim=geo.models[s.style],rect=originalShortRegionRect(stage.envelope.steps,dim),cellScope=rect&&originalRegionalCells(stage.map.world,rect);
   if(!cellScope)return stop('native-short-region-geometry-unproved');
   const scope={epochId:head.epochId,epochAt:head.epochWorldMs,worldVersion:clock.worldVersion,worldMs:clock.processedWorldMs,city:cellScope.city,topologyHash:nativeManifest,clockRevision:clock.clockRevision};
   if(!validScope(scope))return stop('original-processed-scope-unavailable');
   const bind=[scope.epochId,scope.epochAt,JSON.stringify(cellScope.cells.map(c=>c.cellKey))];
   const batches=await db.batch([db.prepare(worldSQL),db.prepare(frameSQL).bind(...bind),db.prepare(watermarkSQL).bind(...bind),db.prepare(activeLeaseSQL).bind(...bind)]);
   if(!Array.isArray(batches)||batches.length!==4||batches.some(b=>b.success!==true||!Array.isArray(b.results)))return stop('regional-metadata-unavailable');
   const [world,frames,marks,leases]=batches.map(b=>b.results);
   if(world.length!==1||!exact(world[0],scope,['epochId','epochAt','worldVersion','worldMs'])||leases.length!==1||leases[0].n!==0)return stop('regional-world-or-overlap-changed');
   if(frames.length!==cellScope.cells.length||marks.length!==cellScope.cells.length*6)return stop('six-source-frame-coverage-missing');
   const exactRows=await verifyMetadata(scope,cellScope.cells,phase,frames,marks);
   if(!exactRows)return stop('regional-frame-or-watermark-mismatch');
   // Exact actual raw row reread, not just matching count. Future original
   // car-specific transaction must repeat all frame/lease/source fences.
   const second=await db.batch([db.prepare(worldSQL),db.prepare(frameSQL).bind(...bind),db.prepare(watermarkSQL).bind(...bind),db.prepare(activeLeaseSQL).bind(...bind)]);
   const latestClock=await readProcessedClock(env);
   if(env.XILE_DB!==db||!Array.isArray(second)||second.length!==4||second.some(b=>b.success!==true||!Array.isArray(b.results))||JSON.stringify(second.map(b=>b.results))!==JSON.stringify(batches.map(b=>b.results))||
     !await stage.map.check()||Date.now()<phase.throughRealMs||Date.now()-phase.throughRealMs>2000||
     !N(latestClock?.authoritativeWorldMs)||latestClock.authoritativeWorldMs>=head.accessExpires||!exact(latestClock,clock,['source','ok','epochId','epochAt','worldVersion','processedWorldMs','clockRevision','paused','readyForActualActivities']))return stop('regional-source-reread-changed');
   const out=Object.freeze({source:'registered-prefix-regional-readiness-v1',code:'original-six-source-verifier-and-registered-lease-missing',metadataExact:true,dynamicCoverageVerified:false,committable:false,writes:0,cellCount:cellScope.cells.length});
   const fence=regionalMetadataFence(scope,exactRows.refs,exactRows.marks);if(!fence)return stop('regional-metadata-fence-unavailable');
   privateStages.set(out,{db,uid,scope,phase,rect,cells:cellScope.cells,refs:exactRows.refs,marks:exactRows.marks,fence});
   return out;
  }catch{return stop('regional-readiness-unavailable')}
 }
 function takePrivateMetadata(token){const value=privateStages.get(token);privateStages.delete(token);return value??null}
 return Object.freeze({read,takePrivateMetadata});
}
