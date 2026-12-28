import {beginObservation,commitObservation} from './world63-regional-writers.mjs';
// Independent server-only candidate. No public route, no migration or
// fabricated completeness. Existing formal motion/registered parking prove
// partial occupancy only. Missing all-source fence proof denies clearance.
import {width,height,column,row,originY} from '../../site/city2d-region.js';
export const regionalCollisionOwner=Symbol('verified active region coordinator');
export const regionalSourceCategories=Object.freeze(['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals']);
const N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,cell=x=>typeof x==='string'&&/^(?:0|[1-9]\d{0,14})$/.test(x)&&Number.isSafeInteger(Number(x)),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),keys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'],claimKeys=[...keys,'fromRealMs','throughRealMs','subjectKey','cid','generation','priorMotionReceipt'];
const same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]),pick=(o,k)=>Object.fromEntries(k.map(x=>[x,o[x]])),strict=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length,sort=a=>[...a].sort(),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),parse=x=>{try{return JSON.parse(x)}catch{return null}},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))deepFreeze(v);Object.freeze(o)}return o};
const MAX_MS=2000,MAX_CELLS=9,MAX_KEYS=128,MAX_BODIES=256,MAX_PARK=64;
const validScope=s=>s&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.city)&&s.city<63&&H(s.topologyHash)&&N(s.clockRevision);
const validClaim=s=>strict(s,claimKeys)&&validScope(s)&&N(s.fromRealMs,1)&&N(s.throughRealMs,s.fromRealMs+1)&&s.throughRealMs-s.fromRealMs<=MAX_MS&&K(s.subjectKey)&&K(s.cid)&&s.generation===1&&K(s.priorMotionReceipt);
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[0]<=r[2]&&r[1]<=r[3]&&r[2]-r[0]<=720&&r[3]-r[1]<=720;
const hullKeys=['id','receiptId','x','y','c','s','halfLength','halfWidth','level'];
const hull=x=>strict(x,hullKeys)&&K(x.id)&&K(x.receiptId)&&[x.x,x.y,x.c,x.s,x.halfLength,x.halfWidth].every(Number.isFinite)&&Math.abs(x.c*x.c+x.s*x.s-1)<.0001&&x.halfLength>0&&x.halfWidth>0&&x.halfLength<=1024&&x.halfWidth<=1024&&['surface','underpass'].includes(x.level);
const byCategory={
 'formal-motion':['stationaryHeadReceipts','overlayOwnerCids'],
 'ordinary-street':['accountedPresenceActors','sweptBodies'],
 'private-commercial-moving':['sweptBodies'],'public-transit':['sweptBodies'],
 'registered-parked':['parkedOwnerKeys'],'closures-signals':['sweptBodies']
};
function validPayload(s){const ks=byCategory[s?.category];if(!ks||!strict(s,['category','sourceOwner','receiptId','sourceRevision','sourceDigest','complete','payload'])||!K(s.sourceOwner)||!K(s.receiptId)||!N(s.sourceRevision,1)||!H(s.sourceDigest)||s.complete!==true||!strict(s.payload,ks))return false;
 return ks.every(k=>k==='sweptBodies'?Array.isArray(s.payload[k])&&s.payload[k].length<=MAX_BODIES&&s.payload[k].every(hull):unique(s.payload[k])&&s.payload[k].length<=(k==='parkedOwnerKeys'?MAX_PARK:MAX_KEYS)&&s.payload[k].every(K));
}
// Derive exact actual map tile IDs and rectangle bounds. Integer tile.key
// is normal in national geometry; never accept arbitrary browser IDs.
export function regionalCellsForRect(map,rect){
 if(!map?.at||!validRect(rect))return null;
 const out=[];for(let i=column(rect[0]);i<=column(rect[2]);i++)for(let j=row(rect[1]);j<=row(rect[3]);j++){
  const t=map.at(i*width+width/2,originY(j)+220);if(!t||!Number.isSafeInteger(t.key)||t.key<0||!N(i)||!Number.isSafeInteger(j))return null;
  const cellKey=String(t.key),bounds=[i*width,originY(j),(i+1)*width,originY(j+1)];
  if(out.some(v=>v.cellKey===cellKey)||out.length>=MAX_CELLS)return null;out.push({cellKey,bounds});
 }return out.sort((a,b)=>a.cellKey.localeCompare(b.cellKey));
}
const frameKeys=['cellKey','bounds','scope','expectedRevision','fromRealMs','throughRealMs','fromMotionMs','motionMs','sources'];
function validFrame(f){
 if(!strict(f,frameKeys)||!cell(f.cellKey)||!Array.isArray(f.bounds)||f.bounds.length!==4||!f.bounds.every(Number.isSafeInteger)||f.bounds[0]>=f.bounds[2]||f.bounds[1]>=f.bounds[3]||!validScope(f.scope)||!strict(f.scope,keys)||!N(f.expectedRevision)||!N(f.fromRealMs,1)||!N(f.throughRealMs,f.fromRealMs+1)||f.throughRealMs-f.fromRealMs>MAX_MS||!N(f.fromMotionMs)||!N(f.motionMs,f.fromMotionMs+1)||f.motionMs-f.fromMotionMs>MAX_MS||!Array.isArray(f.sources)||f.sources.length!==regionalSourceCategories.length||!f.sources.every(validPayload))return false;
 return eq(f.sources.map(s=>s.category),regionalSourceCategories);
}
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const headsSQL=`SELECT h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.x,h.y,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.last_request,r.kind,r.x0,r.y0,r.payload_hash FROM world63_formal_motion_heads h LEFT JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind=? AND h.x BETWEEN ? AND ? AND h.y BETWEEN ? AND ? ORDER BY h.subject_key LIMIT 129`;
const hintsSQL=`SELECT p.actor,p.seen FROM society_presence p WHERE p.room='street' AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen>? ORDER BY p.actor LIMIT 129`;
const parkedSQL=`SELECT entity_id,revision,json_extract(body,'$.caravan') car FROM society_entities WHERE kind='people' AND entity_id IN (SELECT value FROM json_each(?)) ORDER BY entity_id LIMIT 65`;
const frameSQL=`SELECT h.cell_key,h.revision,h.frame_hash,h.valid,f.frame_json FROM world63_region_frame_head_v1 h JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision) WHERE h.epoch_id=? AND h.epoch_at=? AND h.cell_key IN (SELECT value FROM json_each(?)) ORDER BY h.cell_key`;
const leaseSQL=`SELECT l.*,o.kind outcome,CASE WHEN l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) AND o.kind IS NULL AND (SELECT count(*) FROM world63_region_lease_cell_v1 c WHERE c.lease_id=l.lease_id)=json_array_length(l.refs_json) AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c WHERE c.lease_id=l.lease_id AND NOT EXISTS(SELECT 1 FROM world63_region_frame_head_v1 h WHERE h.epoch_id=c.epoch_id AND h.epoch_at=c.epoch_at AND h.cell_key=c.cell_key AND h.revision=c.revision AND h.frame_hash=c.frame_hash AND h.valid=1)) THEN 1 ELSE 0 END active FROM world63_region_lease_v1 l LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id) WHERE l.lease_id=?`;
const insertFrame=`INSERT INTO world63_region_frame_event_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
const receiptKeys=['epochId','epochAt','subjectKind','subjectKey','cid','generation','requestId','expectedSeq','kind','worldVersion','worldMs','realMs','topologyHash','x0','y0','x','y','sourceReceipt','payloadHash'];
function flatten(frames){
 const lists={parkedOwnerKeys:new Set(),accountedPresenceActors:new Set(),stationaryHeadReceipts:new Set(),overlayOwnerCids:new Set()},bodies=new Map(),owners=new Map();
 for(const f of frames)for(const s of f.sources){const prev=owners.get(s.category);if(prev&&prev!==s.sourceOwner)return null;owners.set(s.category,s.sourceOwner);
  for(const [k,v] of Object.entries(s.payload)){if(k==='sweptBodies'){for(const b of v){const old=bodies.get(b.id);if(old&&!eq(old,b))return null;bodies.set(b.id,b)}}else for(const x of v)lists[k].add(x)}
 }
 if(bodies.size>MAX_BODIES||Object.entries(lists).some(([k,v])=>v.size>(k==='parkedOwnerKeys'?MAX_PARK:MAX_KEYS)))return null;
 return {...Object.fromEntries(Object.entries(lists).map(([k,v])=>[k,sort(v)])),sweptBodies:[...bodies.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(b=>pick(b,['x','y','c','s','halfLength','halfWidth','level']))};
}
const fenceProofKeys=['verified','sameTransactionalDatabase','allWritersFenced','sourceCategories','proofHash'];
const validFence=p=>strict(p,fenceProofKeys)&&p.verified===true&&p.sameTransactionalDatabase===true&&p.allWritersFenced===true&&eq(p.sourceCategories,regionalSourceCategories)&&H(p.proofHash);
export function createRegionalCollisionCoordinator({collectSourceFrames,readMotionContext,readProcessedClock,verifyFrameSources,readInstalledFenceProof,verifyMotionOwner,projectRegisteredParkedHull,now=Date.now}={}){
 const issued=new WeakMap();
 async function context(env,scope,observerUid,rect){if(!env?.XILE_DB?.batch||!validScope(scope)||!K(observerUid)||!validRect(rect)||typeof readMotionContext!=='function'||typeof readProcessedClock!=='function')return null;
  const [ctx,clock]=await Promise.all([readMotionContext(env,observerUid),readProcessedClock(env)]);
  if(!ctx||!['formal-motion-context-v1',undefined].includes(ctx.source)||!ctx.map?.at||ctx.uid!==observerUid||ctx.clockRunning!==true||ctx.processedMs!==scope.worldMs||!same(ctx,scope,['epochId','epochAt','worldVersion','topologyHash'])||clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.paused!==false||clock.readyForActualActivities!==true||!same(clock,scope,['epochId','epochAt','worldVersion','clockRevision'])||clock.processedWorldMs!==scope.worldMs||ctx.resolveCity?.([(rect[0]+rect[2])/2,(rect[1]+rect[3])/2])!==scope.city)return null;
  const tiles=regionalCellsForRect(ctx.map,rect);return tiles&&tiles.every(t=>ctx.resolveCity?.([(t.bounds[0]+t.bounds[2])/2,(t.bounds[1]+t.bounds[3])/2])===scope.city)?{ctx,clock,tiles}:null;
 }
 async function installed(env){if(typeof readInstalledFenceProof!=='function')return null;const p=await readInstalledFenceProof(env);return validFence(p)?p:null}
 async function observedPartial(env,{claim,rect,observerUid,parkedOwnerKeys=[]},authority){
  if(authority!==regionalCollisionOwner||!validClaim(claim)||now()<claim.throughRealMs||now()-claim.throughRealMs>MAX_MS||!unique(parkedOwnerKeys)||parkedOwnerKeys.length>MAX_PARK||!parkedOwnerKeys.every(K))return null;
  try{const c=await context(env,claim,observerUid,rect);if(!c)return null;
   const db=env.XILE_DB,b=[rect[0],rect[2],rect[1],rect[3]],r=await db.batch([db.prepare(worldSQL),...['player','generated-npc'].map(k=>db.prepare(headsSQL).bind(claim.epochId,claim.epochAt,k,...b)),db.prepare(hintsSQL).bind(...b,now()-18000),db.prepare(parkedSQL).bind(JSON.stringify(parkedOwnerKeys))]);
   if(r.some(x=>!Array.isArray(x.results))||r[0].results.length!==1||!same(r[0].results[0],claim,['epochId','epochAt','worldVersion','worldMs']))return null;
   const heads=[...r[1].results,...r[2].results],hints=r[3].results,parked=r[4].results;
   if(heads.length>MAX_KEYS||hints.length>MAX_KEYS||parked.length!==parkedOwnerKeys.length||heads.some(h=>!H(h.payload_hash)||h.topology_hash!==claim.topologyHash||h.real_ms>claim.throughRealMs||h.world_version>claim.worldVersion))return null;
   const hulls=[];if(parked.length&&typeof projectRegisteredParkedHull!=='function')return null;
   for(const row of parked){const v=await projectRegisteredParkedHull(row,c.ctx,rect);if(!v)return null;hulls.push(v)}
   // NOT proof of empty region: heads are current receipts, parking keys are
   // a vetted subset only, client presence can veto but never prove occupancy.
   return {source:'verified-regional-partial-observation-v1',complete:false,lease:null,claim,cellKeys:c.tiles.map(x=>x.cellKey),canonicalHeadCount:heads.length,verifiedParkedSubsetCount:hulls.length,ordinaryPresenceHintCount:hints.length,unknownCategories:['ordinary-street','private-commercial-moving','public-transit','registered-parked-complete-roster','closures-signals-complete-sweeps'],sourceDigest:await sha([heads,hulls,hints]),writes:0,rightsAuthority:false};
  }catch{return null}
 }
 // Acquire the read token before asking the six authoritative sources.
 // Only the internal collector may atomically advance their watermarks.
 async function observeAndPublish(env,{scope,rect,observerUid},authority){
  if(authority!==regionalCollisionOwner||typeof collectSourceFrames!=='function')return {ok:false,code:'source-owner-required'};
  try{
   ({scope,rect}=deepFreeze(structuredClone({scope,rect})));
   const c=await context(env,scope,observerUid,rect),pin=await installed(env);
   if(!c||!pin)return {ok:false,code:'incomplete-region-or-writer-fence'};
   const db=env.XILE_DB,tiles=deepFreeze(c.tiles),token=await beginObservation(db,scope,tiles);
   const frames=await collectSourceFrames(env,{scope,tiles,rect,observerUid,observationToken:token});
   if(!Array.isArray(frames)||!same(frames[0]?.scope,scope,keys)||env.XILE_DB!==db)
    return {ok:false,code:'source-scope-changed'};
   return publish(env,{frames,rect,observerUid},authority,{token,proofHash:pin.proofHash,db});
  }catch{return {ok:false,code:'observation-unavailable'}}
 }
 const publishFrames=(env,input,authority)=>publish(env,input,authority,null);
 async function publish(env,{frames,rect,observerUid},authority,observation){
  if(authority!==regionalCollisionOwner||!Array.isArray(frames)||!frames.length||frames.length>MAX_CELLS||!frames.every(validFrame)||!unique(frames.map(x=>x.cellKey))||typeof verifyFrameSources!=='function')return {ok:false,code:'invalid-frame-set'};
  try{
   frames=deepFreeze(structuredClone(frames));rect=structuredClone(rect);
   const f=frames[0];if(f.throughRealMs>now()||observation&&now()-f.throughRealMs>MAX_MS)return {ok:false,code:'future-frame'};const c=await context(env,f.scope,observerUid,rect),pin=await installed(env);if(!c||!pin||!eq(sort(frames.map(x=>x.cellKey)),sort(c.tiles.map(x=>x.cellKey)))||frames.some(x=>!same(x.scope,f.scope,keys)||!same(x,f,['fromRealMs','throughRealMs','fromMotionMs','motionMs'])||!eq(x.bounds,c.tiles.find(t=>t.cellKey===x.cellKey)?.bounds)))return {ok:false,code:'incomplete-region-or-writer-fence'};
   if(!await verifyFrameSources(env,frames,{scope:f.scope,rect,cellKeys:sort(frames.map(x=>x.cellKey)),fenceProof:pin,observerUid,...(observation?{observation}: {})}))return {ok:false,code:'source-watermarks-unverified'};
   const j=await Promise.all(frames.map(async x=>({...x,frameHash:await sha(x)}))),db=env.XILE_DB;
   const rows=j.map(x=>db.prepare(insertFrame).bind(x.scope.epochId,x.scope.epochAt,x.cellKey,x.scope.city,x.scope.topologyHash,x.bounds[0],x.bounds[2],x.bounds[1],x.bounds[3],x.scope.worldVersion,x.scope.worldMs,x.scope.clockRevision,x.fromRealMs,x.throughRealMs,x.fromMotionMs,x.motionMs,x.expectedRevision,x.expectedRevision+1,x.frameHash,JSON.stringify(frames.find(f=>f.cellKey===x.cellKey))));
   if(observation){
    if(observation.db!==db||observation.proofHash!==pin.proofHash||now()-f.throughRealMs>MAX_MS)
     return {ok:false,code:'observation-changed'};
    rows.unshift(...commitObservation(db,observation.token,frames));
   }
   // Atomic batch includes every cell, every source and the read guard.
   const result=await db.batch(rows);if(!Array.isArray(result)||result.length!==rows.length||result.some(x=>x?.success===false))return {ok:false,code:'frame-commit-unknown',noResubmit:true};return {ok:true,committedFrames:j.length,frameHashes:j.map(x=>x.frameHash)};
  }catch{return {ok:false,code:'frame-commit-unknown-or-conflict',noResubmit:true}}
 }
 async function readFrames(env,claim,cells,rect){const rows=(await env.XILE_DB.prepare(frameSQL).bind(claim.epochId,claim.epochAt,JSON.stringify(cells)).all()).results;if(!Array.isArray(rows)||rows.length!==cells.length)return null;const frames=[],refs=[];
  for(const r of rows){const f=parse(r.frame_json);if(r.valid!==1||!validFrame(f)||!cells.includes(r.cell_key)||f.cellKey!==r.cell_key||r.revision!==f.expectedRevision+1||r.frame_hash!==await sha(f)||!same(f.scope,claim,keys)||f.fromRealMs>claim.fromRealMs||f.throughRealMs<claim.throughRealMs)return null;frames.push(f);refs.push([r.cell_key,r.revision,r.frame_hash])}
  if(!frames.every(f=>same(f,frames[0],['fromMotionMs','motionMs','fromRealMs','throughRealMs'])))return null;const projection=flatten(frames);return projection?{frames,refs,projection}:null
 }
 async function readRegionalCoverage(env,{claim,cells,rect,observerUid}){try{
  if(!validClaim(claim)||!unique(cells)||cells.length<1||cells.length>MAX_CELLS||!cells.every(cell)||!validRect(rect)||now()-claim.throughRealMs>MAX_MS||now()<claim.throughRealMs||typeof verifyFrameSources!=='function')return null;
  const [c,pin]=await Promise.all([context(env,claim,observerUid,rect),installed(env)]);if(!c||!pin||!eq(sort(cells),sort(c.tiles.map(x=>x.cellKey))))return null;
  const v=await readFrames(env,claim,cells,rect);if(!v||v.frames.some(f=>!eq(f.bounds,c.tiles.find(t=>t.cellKey===f.cellKey)?.bounds))||!await verifyFrameSources(env,v.frames,{scope:pick(claim,keys),rect,cellKeys:sort(cells),fenceProof:pin,observerUid}))return null;
  const issuedAt=now(),expires=issuedAt+MAX_MS,leaseId='region-lease:'+crypto.randomUUID(),claimHash=await sha(pick(claim,claimKeys)),fence=await sha([leaseId,claimHash,v.refs,pin.proofHash,issuedAt,expires]);
  await env.XILE_DB.prepare('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(leaseId,claim.epochId,claim.epochAt,claimHash,fence,JSON.stringify(pick(claim,claimKeys)),JSON.stringify(v.refs),JSON.stringify(rect),pin.proofHash,issuedAt,expires).run();
  const l=await env.XILE_DB.prepare(leaseSQL).bind(leaseId).first();if(l?.active!==1)return null;
  const lease={id:leaseId,fence,expiresRealMs:expires,exclusive:true,fencesAllCoveredWrites:true};
  const evidence=deepFreeze({source:'verified-regional-collision-owner-v1',verified:true,receiptId:'regional-frame:'+await sha([claim,v.refs,fence]),claim:{...claim},cells:[...cells],rect:[...rect],clockRevision:claim.clockRevision,sceneRevision:Math.max(...v.refs.map(r=>r[1])),fromMotionMs:v.frames[0].fromMotionMs,motionMs:v.frames[0].motionMs,complete:true,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,movingSweeps:true,ordinaryPresenceAccounted:true},...v.projection,lease});
  issued.set(evidence,{refs:v.refs,proofHash:pin.proofHash});return evidence;
 }catch{return null}}
 async function verifyRegionalLease(env,lease,{claim,cells,rect}){try{if(!validClaim(claim)||!unique(cells)||!validRect(rect)||!lease||!K(lease.id)||!H(lease.fence)||!N(lease.expiresRealMs)||lease.expiresRealMs<=now()||now()-claim.throughRealMs>MAX_MS||lease.exclusive!==true||lease.fencesAllCoveredWrites!==true)return false;
  const [l,pin,world]=await Promise.all([env.XILE_DB.prepare(leaseSQL).bind(lease.id).first(),installed(env),env.XILE_DB.prepare(worldSQL).first()]);
  return l?.active===1&&!!pin&&l.source_fence_proof===pin.proofHash&&same(world,claim,['epochId','epochAt','worldVersion','worldMs'])&&l.claim_hash===await sha(pick(claim,claimKeys))&&l.fence===lease.fence&&l.expires_real_ms===lease.expiresRealMs&&eq(parse(l.rect_json),rect)&&eq(sort(parse(l.refs_json).map(r=>r[0])),sort(cells));
 }catch{return false}}
 async function verifyRegionalCoverage(env,evidence,q){try{const proof=issued.get(evidence);if(!proof||!same(evidence.claim,q.claim,claimKeys)||!eq(evidence.cells,q.cells)||!eq(evidence.rect,q.rect))return false;const v=await readFrames(env,q.claim,q.cells,q.rect);return !!v&&eq(v.refs,proof.refs)&&await verifyRegionalLease(env,evidence.lease,q)}catch{return false}}
 async function commitFormalMotion(env,evidence,receipt,authority){if(authority!==regionalCollisionOwner||!issued.has(evidence)||!strict(receipt,receiptKeys)||receipt.subjectKind!=='generated-npc'||!H(receipt.payloadHash)||!K(receipt.requestId)||typeof verifyMotionOwner!=='function')return {ok:false,code:'motion-owner-proof-required'};
  try{const q={claim:evidence.claim,cells:evidence.cells,rect:evidence.rect},l=evidence.lease,r=receipt;
   if(!await verifyRegionalCoverage(env,evidence,q)||!same(r,q.claim,['epochId','epochAt','subjectKey','cid','generation','worldVersion','worldMs','topologyHash'])||r.realMs!==q.claim.throughRealMs||r.requestId===q.claim.priorMotionReceipt||!N(r.expectedSeq)||!xy([r.x0,r.y0])||!xy([r.x,r.y])||!['hold','walk'].includes(r.kind)||r.kind==='hold'&&(r.x!==r.x0||r.y!==r.y0)||Math.abs(r.x-r.x0)+Math.abs(r.y-r.y0)>80||r.x!==r.x0&&r.y!==r.y0||!eq(q.rect,[Math.min(r.x0,r.x)-320,Math.min(r.y0,r.y)-320,Math.max(r.x0,r.x)+320,Math.max(r.y0,r.y)+320])||!await verifyMotionOwner(env,evidence,r))return {ok:false,code:'motion-lease-or-authority-changed'};
   const db=env.XILE_DB;await db.batch([db.prepare('INSERT INTO world63_region_lease_intent_v1 VALUES(?,?,?,?)').bind(l.id,r.requestId,r.payloadHash,JSON.stringify(r)),db.prepare('INSERT INTO world63_formal_motion_receipts VALUES('+receiptKeys.map(()=>'?').join(',')+')').bind(...receiptKeys.map(k=>r[k])),db.prepare("INSERT INTO world63_region_lease_outcome_v1 VALUES(?,'committed',?,?,?)").bind(l.id,r.requestId,r.payloadHash,now())]);
   return {ok:true,receiptId:r.requestId,payloadHash:r.payloadHash,leaseId:l.id};
  }catch{return {ok:false,code:'motion-result-unknown-or-conflict',noResubmit:true}}
 }
 async function cancelLease(env,evidence,authority){if(authority!==regionalCollisionOwner||!issued.has(evidence))return false;try{await env.XILE_DB.prepare("INSERT INTO world63_region_lease_outcome_v1 VALUES(?,'cancelled',NULL,NULL,?)").bind(evidence.lease.id,now()).run();return true}catch{return false}}
 return Object.freeze({observedPartial,observeAndPublish,publishFrames,readRegionalCoverage,verifyRegionalCoverage,verifyRegionalLease,commitFormalMotion,cancelLease});
}
