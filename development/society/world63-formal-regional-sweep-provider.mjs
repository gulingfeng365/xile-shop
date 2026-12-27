// Internal regional swept-body reader. Canonical DB receipts and saved parking
// are real evidence; ephemeral presence is a veto only. No HTTP or writes.
// A complete scoped regional authority/lease remains mandatory because the
// existing ambient traffic and ordinary presence are NOT server-authoritative.
import {width,column,row,originY} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {fleet} from '../../site/city2d-fleet.js';
export const formalRegionalSweepAuthority=Symbol('formal regional sweep owner');
const MAX_HEADS=128,MAX_PARKED=64,MAX_EXTERNAL=256,RADIUS=320,MAX_GAP_MS=2000;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),point=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const deepFreeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))deepFreeze(x);Object.freeze(v)}return v};
const parse=v=>{try{return JSON.parse(v)}catch{return null}};
const take=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
const rectFor=s=>[Math.min(s.from[0],s.to[0])-RADIUS,Math.min(s.from[1],s.to[1])-RADIUS,Math.max(s.from[0],s.to[0])+RADIUS,Math.max(s.from[1],s.to[1])+RADIUS];
const inRect=(p,b)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
export function formalRegionalSweepCells(map,b){
 if(!map?.at||!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)||b[0]>b[2]||b[1]>b[3])return null;
 const keys=new Set();for(let i=column(b[0]);i<=column(b[2]);i++)for(let j=row(b[1]);j<=row(b[3]);j++){const t=map.at(i*width+width/2,originY(j)+220),key=Number.isSafeInteger(t?.key)&&t.key>=0?String(t.key):t?.key;if(!K(key)||keys.has(key))return null;keys.add(key);if(keys.size>9)return null}return [...keys].sort();
}
const validStep=(s,q)=>s&&xy(s.from)&&xy(s.to)&&same(s,q.scope,['epochId','epochAt','worldVersion','worldMs'])&&s.topologyHash===q.topologyHash&&H(s.topologyHash)&&N(s.ordinal,1)&&K(s.cid)&&s.generation===1&&N(s.expectedSeq)&&K(s.priorMotionReceipt)&&N(s.realMs)&&['hold','walk'].includes(s.kind)&&(s.from[0]===s.to[0]||s.from[1]===s.to[1])&&Math.abs(s.from[0]-s.to[0])+Math.abs(s.from[1]-s.to[1])<=80;
const safePoint=(map,p)=>{try{const t=map.at(...p);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)===null}catch{return false}};
function safeSegment(map,from,to){const n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/2));for(let i=0;i<=n;i++){if(!safePoint(map,from.map((x,k)=>x+(to[k]-x)*i/n)))return false}return true}
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
// Index (epoch_id,epoch_at,subject_kind,x,y) in the existing formal motion schema.
const headsSQL=`SELECT h.*,r.kind receipt_kind,r.x0,r.y0,r.payload_hash,CASE WHEN r.request_id IS NULL THEN 0 ELSE 1 END receipt_verified,
 CASE WHEN EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND (m.cid=h.cid OR h.subject_kind='generated-npc' AND m.ordinal=CAST(h.subject_key AS INTEGER))) THEN 1 ELSE 0 END overlay
 FROM world63_formal_motion_heads h LEFT JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind=? AND h.x BETWEEN ? AND ? AND h.y BETWEEN ? AND ? ORDER BY h.subject_key LIMIT 129`;
const selfSQL=`SELECT h.*,r.x0,r.y0,r.payload_hash FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=?`;
// Never promote these ordinary client-reported hints into physical authority.
// If the regional authority has not accounted for the actor, veto the sweep.
const hintSQL=`SELECT p.actor,p.x,p.y,p.vehicle,p.seen FROM society_presence p WHERE p.room='street' AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen>? ORDER BY p.actor LIMIT 129`;
const parkedSQL=`SELECT entity_id,revision,json_extract(body,'$.caravan') car FROM society_entities WHERE kind='people' AND entity_id IN (`;
const hullOK=v=>v&&[v.x,v.y,v.c,v.s,v.halfLength,v.halfWidth].every(Number.isFinite)&&Math.abs(v.c*v.c+v.s*v.s-1)<0.0001&&v.halfLength>0&&v.halfWidth>0&&v.halfLength<=1024&&v.halfWidth<=1024&&['surface','underpass'].includes(v.level);
const disk=(x,y,r=14)=>({x,y,c:1,s:0,halfLength:r,halfWidth:r,level:'surface'});
function peerHull(h){
 if(h.receipt_kind!=='walk')return disk(h.x,h.y);
 // Conservative bounding hull of full actual last movement receipt, not an
 // interpolated endpoint. Axis-aligned movement or unexpected geometry fail.
 if(!xy([h.x0,h.y0])||h.x0!==h.x&&h.y0!==h.y||Math.abs(h.x-h.x0)+Math.abs(h.y-h.y0)>80)return null;
 return {x:(h.x+h.x0)/2,y:(h.y+h.y0)/2,c:1,s:0,halfLength:Math.abs(h.x-h.x0)/2+14,halfWidth:Math.abs(h.y-h.y0)/2+14,level:'surface'};
}
export function projectVerifiedRegionalParkedHull(row,ctx,rect,authority){
 if(authority!==formalRegionalSweepAuthority)return null;
 const car=parse(row.car),p=car?.vehicleParking?.pose,style=fleet[car?.model]?.[4];
 if(!car||car.vehicleParking?.status!=='parked'||!N(row.revision,1)||!N(car.vehicleParking.revision,1)||!p||![p.x,p.y,p.angle].every(Number.isFinite)||!style||!inRect([p.x,p.y],rect)||!legalRegisteredPark(ctx.map,car,p))return null;
 const h=roadVehicleFootprint({...p,style});return h?{...h,level:'surface'}:null
}
const claimKeys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','fromRealMs','throughRealMs','clockRevision','subjectKey','cid','generation','priorMotionReceipt'];
function validCoverage(c,claim,cells,rect,now){
 return c?.verified===true&&c.source==='verified-regional-collision-owner-v1'&&same(c.claim,claim,claimKeys)&&JSON.stringify(c.cells)===JSON.stringify(cells)&&JSON.stringify(c.rect)===JSON.stringify(rect)&&c.complete===true&&c.coverage?.vehicles===true&&c.coverage?.parked===true&&c.coverage?.pedestrians===true&&c.coverage?.closures===true&&c.coverage?.movingSweeps===true&&c.coverage?.ordinaryPresenceAccounted===true&&K(c.receiptId)&&N(c.sceneRevision,1)&&N(c.fromMotionMs)&&N(c.motionMs,c.fromMotionMs+1)&&c.motionMs-c.fromMotionMs<=MAX_GAP_MS&&c.clockRevision===claim.clockRevision&&unique(c.parkedOwnerKeys)&&c.parkedOwnerKeys.length<=MAX_PARKED&&c.parkedOwnerKeys.every(K)&&unique(c.accountedPresenceActors)&&c.accountedPresenceActors.length<=MAX_HEADS&&c.accountedPresenceActors.every(K)&&unique(c.stationaryHeadReceipts)&&c.stationaryHeadReceipts.length<=MAX_HEADS&&c.stationaryHeadReceipts.every(K)&&Array.isArray(c.sweptBodies)&&c.sweptBodies.length<=MAX_EXTERNAL&&c.sweptBodies.every(hullOK)&&unique(c.overlayOwnerCids)&&c.overlayOwnerCids.length<=MAX_HEADS&&c.overlayOwnerCids.every(K)&&c.lease?.exclusive===true&&c.lease?.fencesAllCoveredWrites===true&&K(c.lease.id)&&H(c.lease.fence)&&N(c.lease.expiresRealMs,now+1)&&c.lease.expiresRealMs-now<=MAX_GAP_MS;
}
// readRegionalCoverage must be an internal canonical regional collision owner,
// not the model scene, a browser payload or a caller declaring an empty list.
// Its lease MUST remain enforced by the movement owner through commit;
// otherwise no affirmative evidence can be issued. Current live regional
// ownership is incomplete; this factory intentionally cannot infer it.
export function createFormalRegionalSweepProvider({readMotionContext,readProcessedClock,readRegionalCoverage,verifyRegionalCoverage,verifyRegionalLease,now=Date.now}={}){
 const issued=new WeakMap();
 async function snapshot(env,q,expected=null){
  const s=q?.step;if(!env?.XILE_DB?.batch||!q.scope||!N(q.city)||!K(q.observerUid)||!validStep(s,q)||![readMotionContext,readProcessedClock,readRegionalCoverage,verifyRegionalCoverage,verifyRegionalLease].every(x=>typeof x==='function'))return null;
  const db=env.XILE_DB,stamp=now();if(stamp<s.realMs||stamp-s.realMs>MAX_GAP_MS)return null;
  const ctx=await readMotionContext(env,q.observerUid),clock=await readProcessedClock(env);
  if(!ctx||ctx.source!=='formal-motion-context-v1'||ctx.uid!==q.observerUid||ctx.clockRunning!==true||ctx.processedMs!==q.scope.worldMs||!same(ctx,q.scope,['epochId','epochAt','worldVersion'])||ctx.topologyHash!==q.topologyHash||ctx.resolveCity?.(s.from)!==q.city||ctx.resolveCity?.(s.to)!==q.city||!K(ctx.resolveDistrict?.(s.from))||ctx.resolveDistrict(s.from)!==ctx.resolveDistrict(s.to)||!safeSegment(ctx.map,s.from,s.to)||clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.paused!==false||clock.readyForActualActivities!==true||!same(clock,q.scope,['epochId','epochAt','worldVersion'])||clock.processedWorldMs!==q.scope.worldMs||!N(clock.clockRevision))return null;
  const rect=rectFor(s),cells=formalRegionalSweepCells(ctx.map,rect);if(!cells)return null;
  const touched=[rect[0],rect[2],rect[1],rect[3]],r=await db.batch([db.prepare(worldSQL),db.prepare(selfSQL).bind(s.epochId,s.epochAt,String(s.ordinal)),...['player','generated-npc'].map(k=>db.prepare(headsSQL).bind(s.epochId,s.epochAt,k,...touched)),db.prepare(hintSQL).bind(...touched,stamp-18000)]);
  if(!Array.isArray(r)||r.length!==5||r.some(v=>v?.success===false||!Array.isArray(v?.results))||r[0].results.length!==1||r[1].results.length!==1)return null;
  const world=r[0].results[0],self=r[1].results[0],peers=[...r[2].results,...r[3].results],hints=r[4].results;
  if(!same(world,q.scope,['epochId','epochAt','worldVersion','worldMs'])||!self||self.cid!==s.cid||self.generation!==s.generation||self.topology_hash!==q.topologyHash||self.seq!==s.expectedSeq||self.last_request!==s.priorMotionReceipt||!point([self.x,self.y],s.from)||!H(self.payload_hash)||!N(self.real_ms)||s.realMs<=self.real_ms||s.kind==='walk'&&s.realMs-self.real_ms>MAX_GAP_MS||!Array.isArray(hints)||hints.length>MAX_HEADS||peers.length>MAX_HEADS)return null;
  // Hold after a background gap never asserts a historical physical sweep.
  const fromRealMs=Math.max(self.real_ms,s.realMs-MAX_GAP_MS),claim={...take(q.scope,['epochId','epochAt','worldVersion','worldMs']),city:q.city,topologyHash:q.topologyHash,fromRealMs,throughRealMs:s.realMs,clockRevision:clock.clockRevision,subjectKey:String(s.ordinal),cid:s.cid,generation:s.generation,priorMotionReceipt:s.priorMotionReceipt};
  const rawCoverage=expected?.coverage??await readRegionalCoverage(env,{claim,cells,rect,observerUid:q.observerUid});
  const c=rawCoverage&&deepFreeze(structuredClone(rawCoverage));
  if(!validCoverage(c,claim,cells,rect,now())||!await verifyRegionalCoverage(env,rawCoverage,{claim,cells,rect})||!await verifyRegionalLease(env,c.lease,{claim,cells,rect}))return null;
  const bodies=[],fence=[];
  for(const h of peers){
   if(h.subject_kind==='generated-npc'&&h.subject_key===String(s.ordinal))continue;
   if(h.receipt_verified!==1||h.topology_hash!==q.topologyHash||!H(h.payload_hash)||!K(h.cid)||!N(h.generation,1)||!N(h.seq)||!N(h.real_ms)||h.real_ms>s.realMs||h.world_version>q.scope.worldVersion||h.world_ms>q.scope.worldMs||h.overlay===1&&h.subject_kind==='generated-npc'&&!c.overlayOwnerCids.includes(h.cid))return null;
   if(h.real_ms<fromRealMs&&!c.stationaryHeadReceipts.includes(h.last_request))return null;
   const b=peerHull(h);if(!hullOK(b))return null;bodies.push(b);
   fence.push(['head',h.subject_kind,h.subject_key,h.seq,h.last_request,h.payload_hash,h.x,h.y,h.real_ms,h.overlay])
  }
  if(hints.some(h=>!c.accountedPresenceActors.includes(h.actor)))return null;
  fence.push(['hint-veto-snapshot',hints.map(h=>[h.actor,h.x,h.y,h.vehicle,h.seen])]);
  const parked=[];
  if(c.parkedOwnerKeys.length){const rows=(await db.prepare(parkedSQL+c.parkedOwnerKeys.map(()=>'?').join(',')+') ORDER BY entity_id').bind(...c.parkedOwnerKeys).all()).results;
   if(!Array.isArray(rows)||rows.length!==c.parkedOwnerKeys.length)return null;
   for(const v of rows){const b=projectVerifiedRegionalParkedHull(v,ctx,rect,formalRegionalSweepAuthority);if(!hullOK(b))return null;parked.push(b);fence.push(['parked',v.entity_id,v.revision,b])}
  }
  const base={epoch:s.epochId+':'+s.epochAt,revision:claim.clockRevision,worldVersion:s.worldVersion,worldMs:s.worldMs,motionMs:c.motionMs,version:c.sceneRevision};
  const digest=await hash(['formal-regional-sweep-v1',claim,cells,rect,c.receiptId,c.lease.id,c.lease.fence,fence,c.sweptBodies,c.fromMotionMs,c.motionMs]);
  return {coverage:rawCoverage,digest,claim,cells,rect,body:{verified:true,receiptId:'regional-sweep:'+digest,fromMotionMs:c.fromMotionMs,motionMs:c.motionMs,sceneRevision:c.sceneRevision,clockRevision:claim.clockRevision,surface:{...base,vehicleId:null,complete:true,bodies:parked,occupiedSeats:[],coverage:{vehicles:true,parked:true,pedestrians:true,closures:true}},regional:{...base,city:q.city,fromMotionMs:c.fromMotionMs,source:'regional-owner',coverage:{fleet:true,movingHulls:true,pedestrianExclusion:true,closures:true},exclusion:{id:String(s.ordinal),cid:s.cid,generation:s.generation},sweptBodies:bodies.concat(c.sweptBodies)}}}
 }
 return Object.freeze({
 async readRegionalSurface(env,q,authority=formalRegionalSweepAuthority){if(authority!==formalRegionalSweepAuthority)return null;try{const x=await snapshot(env,q);if(!x)return null;const evidence=deepFreeze(x.body);issued.set(evidence,x);return evidence}catch{return null}},
 async verifyRegionalSurface(env,evidence,q,authority=formalRegionalSweepAuthority){if(authority!==formalRegionalSweepAuthority)return false;try{const old=issued.get(evidence);if(!old)return false;const fresh=await snapshot(env,q,old);return !!fresh&&fresh.digest===old.digest&&await verifyRegionalLease(env,old.coverage.lease,{claim:old.claim,cells:old.cells,rect:old.rect})===true}catch{return false}}
 })
}
