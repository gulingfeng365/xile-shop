// Private only: derive physical public approach targets from an original
// server-owned current map frame. No model-residence, business, school, or job
// rights; target is outside on public walkable geometry only.
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),N=(x,m=0,M=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=m&&x<=M,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),same=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
const publicKinds={provisioning_planning:{use:'retail',kind:'retail-visit'},learning:{use:'education',kind:'education-visit'}};
const frameKeys=['epochId','epochAt','worldVersion','topologyHash'];
const frameOK=(c,q,now)=>c&&c.clockRunning===true&&frameKeys.every(k=>c[k]===q[k])&&N(c.processedMs)&&c.processedMs===q.worldMs&&N(c.nowMs,0,now)&&now-c.nowMs<=8000&&c.map?.at&&typeof c.resolveDistrict==='function'&&typeof c.resolveCity==='function';
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),x=>x.toString(16).padStart(2,'0')).join('');
export const formalNpcPublicApproachHeadSQL=`SELECT h.x,h.y,h.last_request lastRequest,h.seq,h.real_ms realMs,h.world_ms worldMs,h.world_version worldVersion,r.payload_hash payloadHash
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.cid,r.generation,r.request_id,r.expected_seq+1,r.x,r.y,r.topology_hash,r.world_ms,r.real_ms,r.world_version)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.last_request,h.seq,h.x,h.y,h.topology_hash,h.world_ms,h.real_ms,h.world_version)
 WHERE h.epoch_id=?1 AND h.epoch_at=?2 AND h.subject_kind='generated-npc' AND h.subject_key=CAST(?3 AS TEXT) AND h.cid=?4 AND h.generation=?5 AND h.topology_hash=?6 AND h.world_ms<=?7 AND h.world_version<=?8
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND (m.ordinal=?3 OR m.cid=h.cid))
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=h.epoch_id AND l.epoch_at=h.epoch_at AND l.cid=h.cid)`;
export function createFormalNpcPublicApproachOwner({isOriginalFrame,readNearbyOriginalTiles,readOriginalApproach,legalOriginalPoint,readFrameStillCurrent,now=Date.now}={}){
 const head=(env,q)=>env.XILE_DB.prepare(formalNpcPublicApproachHeadSQL).bind(q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.topologyHash,q.worldMs,q.worldVersion).first();
 const token=(q,h,t,pos)=>sha(['generated-npc-public-map-approach-v1',...frameKeys.map(k=>q[k]),q.worldMs,q.ordinal,q.cid,q.generation,q.activity,q.originDistrict,q.city,h.lastRequest,h.seq,h.payloadHash,t.plotId,t.use,...pos]);
 async function list(env,q,c,authority){
  if(!env?.XILE_DB?.prepare||![isOriginalFrame,readNearbyOriginalTiles,readOriginalApproach,legalOriginalPoint,readFrameStillCurrent].every(f=>typeof f==='function')||!isOriginalFrame(env,c,authority)||!frameOK(c,q,now())||!N(q.ordinal,1,25000000)||!K(q.cid)||q.generation!==1||!K(q.originDistrict)||!N(q.city,0,62)||!Object.hasOwn(publicKinds,q.activity)||!xy(q.from))return [];
  try{
   const h=await head(env,q);if(!h||!same([h.x,h.y],q.from)||!H(h.payloadHash)||!K(h.lastRequest)||!N(h.seq)||!N(h.realMs,0,now())||c.resolveDistrict(q.from)!==q.originDistrict||c.resolveCity(q.from)!==q.city||!legalOriginalPoint(c.map,q.from))return [];
   const tiles=readNearbyOriginalTiles(c.map,q.from);if(!Array.isArray(tiles)||tiles.length>9)return [];
   const kind=publicKinds[q.activity],out=[],seen=new Set();
   for(const tile of tiles){if(!tile||!K(tile.key)||!Array.isArray(tile.lots))continue;
    for(const lot of tile.lots){if(!lot||lot.use!==kind.use||!K(lot.plotId)||!K(lot.name)||lot.closed||seen.has(lot.plotId))continue;
     const a=readOriginalApproach(c.map,tile,lot,q.originDistrict,q.ordinal);
     if(!a||a.candidateVenue!==lot.plotId||a.use!==lot.use||a.privateAddressVerified!==false||!xy(a.position)||c.map.at(...a.position)?.key!==tile.key||!legalOriginalPoint(c.map,a.position)||c.resolveDistrict(a.position)!==q.originDistrict||c.resolveCity(a.position)!==q.city||Math.hypot(a.position[0]-h.x,a.position[1]-h.y)>1800)continue;
     seen.add(lot.plotId);const proof=await token(q,h,lot,a.position);
     out.push(Object.freeze({verified:true,source:'same-original-map-public-approach-v1',...Object.fromEntries(frameKeys.map(k=>[k,q[k]])),worldMs:q.worldMs,venueId:lot.plotId,kind:kind.kind,city:q.city,position:Object.freeze(a.position.slice()),mapReceipt:proof,publicEntrance:true,privateAccess:false,publicApproachOnly:true,authorizesEntry:false,authorizesPurchase:false,authorizesEnrollment:false,activity:q.activity,originDistrict:q.originDistrict,ordinal:q.ordinal,cid:q.cid,generation:q.generation,priorMotionReceipt:h.lastRequest}));
     if(out.length>=32)break;
    }if(out.length>=32)break;
   }
   const h2=await head(env,q);if(!h2||h2.lastRequest!==h.lastRequest||h2.seq!==h.seq||h2.payloadHash!==h.payloadHash||!same([h2.x,h2.y],q.from)||!frameOK(c,q,now())||await readFrameStillCurrent(env,c,authority)!==true)return [];
   return out;
  }catch{return []}
 }
 return Object.freeze({list,async verify(env,target,q,c,authority){
  if(!q||target?.verified!==true||target.source!=='same-original-map-public-approach-v1'||!H(target.mapReceipt)||![...frameKeys,'worldMs','ordinal','cid','generation','originDistrict','city','activity'].every(k=>target[k]===q[k])||target.publicEntrance!==true||target.privateAccess!==false||target.publicApproachOnly!==true||target.authorizesEntry!==false||target.authorizesPurchase!==false||target.authorizesEnrollment!==false||!K(target.priorMotionReceipt))return false;
  // Re-read through the authorized frame and exact caller's committed actor
  // and head; never reconstruct the verification scope from the candidate.
  try{const out=await list(env,q,c,authority);return out.some(x=>x.mapReceipt===target.mapReceipt&&x.priorMotionReceipt===target.priorMotionReceipt&&x.venueId===target.venueId&&x.kind===target.kind&&same(x.position,target.position))}catch{return false}
 }});
}
