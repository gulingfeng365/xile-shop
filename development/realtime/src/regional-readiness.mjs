// R857 central six-source readiness and scope review. No automatic
// migration, route, grant, occupancy creation, or production write.
// Only actual owner code can supply receipt verifiers and exact pins.
import {regionalSourceCategories,regionalCellsForRect,createRegionalCollisionCoordinator,regionalCollisionOwner} from '../../society/world63-regional-collision-coordinator.mjs';
import {regionalFenceManifest} from './regional-fence-manifest.mjs';
export const regionalReadinessAuthority=Symbol('private reviewed regional owner only');
const C=regionalSourceCategories;
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const uniq=a=>Array.isArray(a)&&new Set(a).size===a.length;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const same=(a,b,k)=>!!a&&!!b&&k.every(p=>a[p]===b[p]);
const keys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'];
const pick=(x,k)=>Object.fromEntries(k.map(v=>[v,x[v]]));
const validScope=s=>s&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.city)&&s.city<63&&H(s.topologyHash)&&N(s.clockRevision);
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[0]<=r[2]&&r[1]<=r[3]&&r[2]-r[0]<=720&&r[3]-r[1]<=720;
const norm=s=>s.trim().replace(/;$/,'');
const sha=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const digest=x=>sha(JSON.stringify(x));
const requiredBaseTables=['world63_bus_motion','world63_bus_vehicle_frames','society_presence','society_outfits','society_entities','society_world','society_npc_economic_principals','world63_family_vehicle_live_v1','world63_formal_motion_heads','world63_formal_motion_receipts'];
const readRows=async(db,sql,...a)=>(await db.prepare(sql).bind(...a).all()).results;
const schemaSQL="SELECT name,type,sql FROM sqlite_schema WHERE name IN (SELECT value FROM json_each(?)) ORDER BY name";
const nowLimit=2000;
function manifestOk(m){return Array.isArray(m)&&m.length>=70&&uniq(m.map(x=>x.name))&&m.every(x=>K(x.name)&&['table','index','trigger','view'].includes(x.type)&&H(x.sha))}
export async function inspectRegionalFenceSchema(db,extra=[]){
 try{
  if(!db?.prepare||!Array.isArray(extra)||extra.length>100)return null;
  const expected=[...regionalFenceManifest,...extra];
  if(!manifestOk(expected))return null;
  const names=[...new Set([...expected.map(x=>x.name),...requiredBaseTables])];
  const rows=await readRows(db,schemaSQL,JSON.stringify(names));
  if(!Array.isArray(rows)||!uniq(rows.map(x=>x.name)))return null;
  const seen=new Map(rows.map(x=>[x.name,x])),missing=[],mismatch=[];
  for(const p of expected){const r=seen.get(p.name);if(!r)missing.push(p.name);else if(r.type!==p.type||typeof r.sql!=='string'||await sha(norm(r.sql))!==p.sha)mismatch.push(p.name)}
  const missingTables=requiredBaseTables.filter(k=>seen.get(k)?.type!=='table');
  const ok=!missing.length&&!mismatch.length&&!missingTables.length;
  // Manifest match alone is a necessary schema proof, NEVER all writer proof.
  return {schemaReady:ok,expectedObjects:expected.length,matchedObjects:expected.length-missing.length-mismatch.length,missing,mismatch,missingTables,schemaDigest:ok?await digest(expected):null,writes:0}
 }catch{return null}
}
const watermarkSQL=`SELECT cell_key,category,source_owner,source_revision,receipt_id,source_digest,valid,min_x,max_x,min_y,max_y,city,topology_hash,world_version,world_ms,clock_revision,from_real_ms,through_real_ms,from_motion_ms,motion_ms
 FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key IN (SELECT value FROM json_each(?)) ORDER BY cell_key,category LIMIT 55`;
const observationSQL=`SELECT cell_key,min_x,max_x,min_y,max_y,token,valid FROM world63_region_observation_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key IN (SELECT value FROM json_each(?)) ORDER BY cell_key LIMIT 10`;
const frameSQL=`SELECT h.cell_key,h.revision,h.frame_hash,h.valid,h.min_x,h.max_x,h.min_y,h.max_y,f.city,f.topology_hash,f.world_version,f.world_ms,f.clock_revision,f.frame_json,f.from_real_ms,f.through_real_ms,f.from_motion_ms,f.motion_ms
 FROM world63_region_frame_head_v1 h JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision)
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.cell_key IN (SELECT value FROM json_each(?)) ORDER BY h.cell_key LIMIT 10`;
const dbHeadSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const sourceKeys=['category','sourceOwner','receiptId','sourceRevision','sourceDigest','complete','payload'];
const listKeys={'formal-motion':['stationaryHeadReceipts','overlayOwnerCids'],'ordinary-street':['accountedPresenceActors','sweptBodies'],'private-commercial-moving':['sweptBodies'],'public-transit':['sweptBodies'],'registered-parked':['parkedOwnerKeys'],'closures-signals':['sweptBodies']};
const hullKeys=['id','receiptId','x','y','c','s','halfLength','halfWidth','level'];
const strict=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(v=>Object.hasOwn(o,v));
const hull=h=>strict(h,hullKeys)&&K(h.id)&&K(h.receiptId)&&[h.x,h.y,h.c,h.s,h.halfLength,h.halfWidth].every(Number.isFinite)&&Math.abs(h.c*h.c+h.s*h.s-1)<.0001&&h.halfLength>0&&h.halfWidth>0&&h.halfLength<=1024&&h.halfWidth<=1024&&['surface','underpass'].includes(h.level);
function payloadOk(s){const ks=listKeys[s.category];return !!ks&&strict(s.payload,ks)&&ks.every(k=>k==='sweptBodies'?Array.isArray(s.payload[k])&&s.payload[k].length<=256&&s.payload[k].every(hull):uniq(s.payload[k])&&s.payload[k].length<=(k==='parkedOwnerKeys'?64:128)&&s.payload[k].every(K))}
const frameKeys=['cellKey','bounds','scope','expectedRevision','fromRealMs','throughRealMs','fromMotionMs','motionMs','sources'];
const sourceOk=s=>s&&Object.keys(s).length===sourceKeys.length&&sourceKeys.every(k=>Object.hasOwn(s,k))&&C.includes(s.category)&&K(s.sourceOwner)&&N(s.sourceRevision,1)&&K(s.receiptId)&&H(s.sourceDigest)&&s.complete===true&&payloadOk(s);
const validBounds=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isSafeInteger)&&b[0]<b[2]&&b[1]<b[3];
function frameOk(f,scope,wall){return strict(f,frameKeys)&&strict(f.scope,keys)&&validScope(f.scope)&&same(f.scope,scope,keys)&&K(f.cellKey)&&validBounds(f.bounds)&&N(f.expectedRevision)&&
 N(f.fromRealMs,1)&&N(f.throughRealMs,f.fromRealMs+1)&&f.throughRealMs-f.fromRealMs<=nowLimit&&wall()>=f.throughRealMs&&wall()-f.throughRealMs<=nowLimit&&
 N(f.fromMotionMs)&&N(f.motionMs,f.fromMotionMs+1)&&f.motionMs-f.fromMotionMs<=nowLimit&&Array.isArray(f.sources)&&f.sources.length===6&&f.sources.every(sourceOk)&&eq(f.sources.map(s=>s.category),C)}
function rowMatches(r,f,s){
 return r.valid===1&&r.cell_key===f.cellKey&&r.category===s.category&&r.source_owner===s.sourceOwner&&r.source_revision===s.sourceRevision&&r.receipt_id===s.receiptId&&r.source_digest===s.sourceDigest&&
 eq([r.min_x,r.min_y,r.max_x,r.max_y],f.bounds)&&r.city===f.scope.city&&r.topology_hash===f.scope.topologyHash&&r.world_version===f.scope.worldVersion&&r.world_ms===f.scope.worldMs&&r.clock_revision===f.scope.clockRevision&&
 r.from_real_ms<=f.fromRealMs&&r.through_real_ms>=f.throughRealMs&&r.from_motion_ms<=f.fromMotionMs&&r.motion_ms>=f.motionMs
}
// A provider is an original private service implementation; a caller-supplied
// JSON flag or an empty SQL count cannot stand in for a provider. Source pins
// are compiled per actual owner and checked again with its installed proof.
export function createRegionalReadinessOwner({pins=[],providers=[],readMotionContext,readProcessedClock,wall=Date.now,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,partialReader}={}){
 const map=new Map();
 for(const o of providers){
  if(!o||!C.includes(o.category)||map.has(o.category)||!K(o.sourceOwner)||!H(o.sourceHash)||typeof o.readInstalled!=='function'||typeof o.verifyFrameReceipt!=='function'||!Array.isArray(o.requiredSchemas))throw Error('invalid regional owner provider');
  map.set(o.category,o)
 }
 const pinmap=new Map();
 for(const p of pins){if(!p||!C.includes(p.category)||pinmap.has(p.category)||!K(p.sourceOwner)||!H(p.sourceHash))throw Error('invalid compiled regional owner pin');pinmap.set(p.category,p)}
 async function inspect(env,authority){
  if(authority!==regionalReadinessAuthority)return null;
  const db=env?.XILE_DB,missingOwners=[],ownerProofs=[],extra=[];
  for(const category of C){
   const p=pinmap.get(category),o=map.get(category);
   if(!p||!o||p.sourceOwner!==o.sourceOwner||p.sourceHash!==o.sourceHash||!o.requiredSchemas.length){missingOwners.push(category);continue}
   extra.push(...o.requiredSchemas);
   try{const proof=await o.readInstalled(env,regionalReadinessAuthority);
    if(proof?.verified!==true||proof.sameTransactionalDatabase!==true||proof.allWritersFenced!==true||proof.db!==db||
     proof.category!==category||proof.sourceOwner!==p.sourceOwner||proof.sourceHash!==p.sourceHash||!H(proof.proofHash))missingOwners.push(category);
    else ownerProofs.push({category,sourceOwner:p.sourceOwner,sourceHash:p.sourceHash,proofHash:proof.proofHash})
   }catch{missingOwners.push(category)}
  }
  const uniqueExtra=new Map(),base=new Map(regionalFenceManifest.map(x=>[x.name,x]));
  for(const v of extra){const p=base.get(v?.name)??uniqueExtra.get(v?.name);if(p&&!eq(p,v))return null;if(!base.has(v?.name))uniqueExtra.set(v?.name,v)}
  const schema=await inspectRegionalFenceSchema(db,[...uniqueExtra.values()]);
  const ready=!!schema?.schemaReady&&missingOwners.length===0&&ownerProofs.length===6;
  const fenceProof=ready?{verified:true,sameTransactionalDatabase:true,allWritersFenced:true,sourceCategories:[...C],proofHash:await digest([schema.schemaDigest,ownerProofs])}:null;
  return {schema,missingOwners,ownerProofs,ready,fenceProof,writes:0}
 }
 const readInstalledFenceProof=async env=>(await inspect(env,regionalReadinessAuthority))?.fenceProof??null;
 async function verifyFrameSources(env,frames,{scope,rect,cellKeys,fenceProof,observerUid,observation=null}){
  try{
   if(!validScope(scope)||!validRect(rect)||!K(observerUid)||!uniq(cellKeys)||cellKeys.length<1||cellKeys.length>9||!Array.isArray(frames)||frames.length!==cellKeys.length||!frames.every(f=>frameOk(f,scope,wall))||
     !eq([...cellKeys].sort(),frames.map(f=>f.cellKey).sort()))return false;
   const live=await inspect(env,regionalReadinessAuthority);
   if(!live?.ready||!eq(live.fenceProof,fenceProof))return false;
   const pending=observation!==null;
   if(pending&&(observation.db!==env.XILE_DB||observation.proofHash!==fenceProof?.proofHash||!K(observation.token)))return false;
   const sql=pending?observationSQL:watermarkSQL;
   const rows=await readRows(env.XILE_DB,sql,scope.epochId,scope.epochAt,JSON.stringify(cellKeys));
   if(!Array.isArray(rows)||rows.length!==(pending?cellKeys.length:6*cellKeys.length)||!uniq(rows.map(r=>pending?r.cell_key:r.cell_key+'|'+r.category)))return false;
   if(pending&&rows.some(r=>r.valid!==1||r.token!==observation.token||!eq([r.min_x,r.min_y,r.max_x,r.max_y],frames.find(f=>f.cellKey===r.cell_key)?.bounds)))return false;
   const by=new Map(rows.map(r=>[r.cell_key+'|'+r.category,r]));
   const owners=new Map(),bodies=new Map();
   for(const f of frames)for(const s of f.sources){
    if(owners.has(s.category)&&owners.get(s.category)!==s.sourceOwner)return false;owners.set(s.category,s.sourceOwner);
    for(const b of s.payload.sweptBodies??[]){if(bodies.has(b.id)&&!eq(bodies.get(b.id),b))return false;bodies.set(b.id,b);if(bodies.size>256)return false;}
    const r=by.get(f.cellKey+'|'+s.category),o=map.get(s.category),pin=live.ownerProofs.find(p=>p.category===s.category);
    if(!o||!pin||s.sourceOwner!==pin.sourceOwner||!pending&&(!r||!rowMatches(r,f,s)))return false;
    const p=await o.verifyFrameReceipt(env,{frame:f,source:s,scope,rect,sourceFence:pin,observerUid,...(pending?{observationToken:observation.token}: {})},regionalReadinessAuthority);
    if(p?.verified!==true||p.complete!==true||p.sameTransactionalDatabase!==true||p.db!==env.XILE_DB||p.sourceHash!==pin.sourceHash||p.ownerProofHash!==pin.proofHash||
      !same(p,s,['category','sourceOwner','receiptId','sourceRevision','sourceDigest'])||p.cellKey!==f.cellKey||!same(p.scope,scope,keys)||!eq(p.bounds,f.bounds)||!eq(p.payload,s.payload))return false
   }
   // Re-read same actual database watermarks after async provider reads.
   const final=await readRows(env.XILE_DB,sql,scope.epochId,scope.epochAt,JSON.stringify(cellKeys));
   return eq(rows,final)&&eq(await readInstalledFenceProof(env),fenceProof)
  }catch{return false}
 }
 async function context(env,uid,rect){
  if(typeof readMotionContext!=='function'||typeof readProcessedClock!=='function'||!K(uid)||!validRect(rect))return null;
  const [ctx,clock]=await Promise.all([readMotionContext(env,uid),readProcessedClock(env)]);
  if(!ctx||ctx.uid!==uid||ctx.clockRunning!==true||!ctx.map?.at||!['formal-motion-context-v1','formal-motion-context-v2',undefined].includes(ctx.source)||
     clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.paused!==false||clock.readyForActualActivities!==true||
     !same(ctx,clock,['epochId','epochAt','worldVersion'])||ctx.processedMs!==clock.processedWorldMs||!N(clock.clockRevision))return null;
  const city=ctx.resolveCity?.([(rect[0]+rect[2])/2,(rect[1]+rect[3])/2]),scope={epochId:ctx.epochId,epochAt:ctx.epochAt,worldVersion:ctx.worldVersion,worldMs:ctx.processedMs,city,topologyHash:ctx.topologyHash,clockRevision:clock.clockRevision};
  if(!validScope(scope))return null;
  const tiles=regionalCellsForRect(ctx.map,rect);
  if(!tiles?.length||tiles.some(t=>ctx.resolveCity?.([(t.bounds[0]+t.bounds[2])/2,(t.bounds[1]+t.bounds[3])/2])!==city))return null;
  return {ctx,clock,scope,tiles}
 }
 async function review(env,{observerUid,rect}={},authority){
  if(authority!==regionalReadinessAuthority)return null;
  try{
   const readiness=await inspect(env,authority),c=await context(env,observerUid,rect);
   const deny=(reason)=>({source:'regional-six-source-review-v2',verified:false,sourceReady:false,mayTransition:false,maySwitchCrowdRenderer:false,reason,readiness,scope:c?.scope??null,frameCount:0,writes:0});
   if(!readiness?.ready)return deny('source-owner-or-writer-fence-incomplete');
   if(!c)return deny('actual-context-unavailable');
   const cells=c.tiles.map(t=>t.cellKey),db=env.XILE_DB;
   const rows=await readRows(db,frameSQL,c.scope.epochId,c.scope.epochAt,JSON.stringify(cells));
   if(rows.length!==cells.length||!uniq(rows.map(r=>r.cell_key)))return deny('complete-frame-set-unavailable');
   const frames=[],refs=[];
   for(const r of rows){
    const f=JSON.parse(r.frame_json);
    if(r.valid!==1||!frameOk(f,c.scope,wall)||r.cell_key!==f.cellKey||r.revision!==f.expectedRevision+1||r.frame_hash!==await digest(f)||
      !eq(c.tiles.find(t=>t.cellKey===r.cell_key)?.bounds,f.bounds)||!eq([r.min_x,r.min_y,r.max_x,r.max_y],f.bounds)||
      r.city!==c.scope.city||r.topology_hash!==c.scope.topologyHash||r.world_version!==c.scope.worldVersion||r.world_ms!==c.scope.worldMs||r.clock_revision!==c.scope.clockRevision||
      r.from_real_ms!==f.fromRealMs||r.through_real_ms!==f.throughRealMs||r.from_motion_ms!==f.fromMotionMs||r.motion_ms!==f.motionMs)return deny('stale-or-invalid-frame');
    frames.push(f);refs.push([r.cell_key,r.revision,r.frame_hash])
   }
   if(frames.some(f=>!same(f,frames[0],['fromRealMs','throughRealMs','fromMotionMs','motionMs'])))return deny('mixed-frame-window');
   if(!await verifyFrameSources(env,frames,{scope:c.scope,rect,cellKeys:cells,fenceProof:readiness.fenceProof,observerUid}))return deny('source-receipt-reverification-failed');
   const [world,again]=await Promise.all([db.prepare(dbHeadSQL).first(),readRows(db,frameSQL,c.scope.epochId,c.scope.epochAt,JSON.stringify(cells))]);
   const c2=await context(env,observerUid,rect);
   if(!same(world,c.scope,['epochId','epochAt','worldVersion','worldMs'])||!eq(rows,again)||!c2||!same(c.scope,c2.scope,keys)||!eq(c.tiles,c2.tiles))return deny('frame-context-changed');
   // Pure read proof: never equate a six-source frame with an exclusive
   // family vehicle lease or permission to switch the production renderer.
   return {source:'regional-six-source-review-v2',verified:true,sourceReady:true,mayTransition:false,maySwitchCrowdRenderer:false,
    reason:'current-coverage-only-needs-owner-specific-grant',scope:c.scope,frameCount:refs.length,frameRefs:refs,throughRealMs:frames[0].throughRealMs,
    fenceProof:readiness.fenceProof,writes:0}
  }catch{return null}
 }
 // Existing #1016 generated-NPC foot exclusive lease only. It is a write
 // path, separate from read review, never family-car authority.
 const coordinator=typeof readMotionContext==='function'&&typeof readProcessedClock==='function'?createRegionalCollisionCoordinator({
  readMotionContext,readProcessedClock,collectSourceFrames,verifyFrameSources,readInstalledFenceProof,verifyMotionOwner,projectRegisteredParkedHull,now:wall}):null;
 async function acquireGeneratedFoot(env,input,authority){
  if(authority!==regionalReadinessAuthority||env?.WORLD63_REGION_FORMAL_OWNER_ROLLOUT!=='owner-reviewed-six-source-generated-foot-v1'||!coordinator)return null;
  const q=await review(env,{observerUid:input?.observerUid,rect:input?.rect},authority);
  if(!q?.sourceReady||!same(q.scope,input?.claim,keys)||!eq(q.frameRefs.map(r=>r[0]).sort(),[...(input?.cells??[])].sort()))return null;
  return coordinator.readRegionalCoverage(env,input);
 }
 async function readPositive(env,{observerUid,rect}={},authority){
  if(authority!==regionalReadinessAuthority||typeof partialReader?.inspect!=='function')return null;
  try{const c=await context(env,observerUid,rect);return c?await partialReader.inspect(env,{scope:c.scope,rect,context:c.ctx}):null}catch{return null}
 }
 return Object.freeze({inspect,review,reviewFamilyTraffic:review,readPositive,verifyFrameSources,acquireGeneratedFoot,coordinator});
}
