// Private read-only ordinary street reconciliation. Browser presence is an
// alias and veto, never motion authority. Only original formal head + receipt
// can account for a visible ordinary actor. No claim of full street coverage,
// no use of attendance/model plans as coordinates, no new tables/mutations.
import {regionalReadinessAuthority} from './regional-readiness.mjs';
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min,K=v=>typeof v==='string'&&v.length>0&&v.length<=200,H=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))))].map(v=>v.toString(16).padStart(2,'0')).join('');
const validScope=s=>s&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&H(s.topologyHash)&&N(s.city)&&s.city<63&&N(s.clockRevision);
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
export const ordinaryAccountedSQL=`SELECT p.actor,p.alias,p.room,p.x,p.y,p.vehicle,p.seen,
 json_extract(e.body,'$.cid') roleCid,json_extract(e.body,'$.generation') roleGeneration,
 json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.suspended') suspended,
 json_extract(e.body,'$.incident.stage') incident,json_extract(e.body,'$.armory.case.stage') legal,
 json_extract(e.body,'$.tram') tram,json_extract(e.body,'$.railJourney') rail,json_extract(e.body,'$.caravan.vehicleParking.status') parking,
 h.cid,h.generation,h.seq,h.last_request,h.real_ms,h.x headX,h.y headY,h.world_version,h.world_ms,h.topology_hash,r.payload_hash
 FROM society_presence p INDEXED BY society_nearby
 LEFT JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
 LEFT JOIN world63_formal_motion_heads h ON h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=p.actor
 LEFT JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key
  AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash
 WHERE p.room='street' AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen BETWEEN ? AND ? ORDER BY p.actor LIMIT 129`;
const busTableSQL="SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('world63_bus_motion','world63_bus_vehicle_frames') ORDER BY name";
const busSQL=`SELECT uid,cid,generation,world_epoch,topology,revision,seq,receipt,world_ms,motion_ms,x,y FROM world63_bus_motion
 WHERE world_epoch=? AND lease IS NULL AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? ORDER BY uid,cid,generation LIMIT 129`;
const rectOk=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[0]<=r[2]&&r[1]<=r[3]&&r[2]-r[0]<=840&&r[3]-r[1]<=720;
function exactFormal(p,s,at){
 return p&&K(p.actor)&&K(p.alias)&&p.room==='street'&&p.vehicle===0&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&N(p.seen,1)&&p.seen<=at&&at-p.seen<=18000&&
 K(p.cid)&&N(p.generation,1)&&p.roleCid===p.cid&&p.roleGeneration===p.generation&&N(p.seq)&&K(p.last_request)&&H(p.payload_hash)&&p.headX===p.x&&p.headY===p.y&&
 p.topology_hash===s.topologyHash&&N(p.world_version,1)&&p.world_version<=s.worldVersion&&N(p.world_ms,s.epochAt)&&p.world_ms<=s.worldMs&&N(p.real_ms,1)&&p.real_ms<=at&&
 !p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!['dead','driving','intercept'].includes(p.incident)&&!['custody','criminalHold','sentence'].includes(p.legal)&&!p.tram&&!p.rail&&p.parking!=='driving';
}
export function createOrdinaryAccountedReader({readMotionContext,legalPoint,verifyBusFootOwner=null,wall=Date.now}={}){
 if(typeof readMotionContext!=='function'||typeof legalPoint!=='function'||typeof wall!=='function')throw Error('actual private formal owner required');
 async function capture(env,{scope,rect,observerUid},authority){
  if(authority!==regionalReadinessAuthority||!env?.XILE_DB?.batch||!validScope(scope)||!rectOk(rect)||!K(observerUid))return null;
  try{
   const db=env.XILE_DB,ctx=await readMotionContext(env,observerUid),at=wall(),s=scope,b=[rect[0]-14,rect[2]+14,rect[1]-14,rect[3]+14],args=[s.epochId,s.epochAt,...b,at-18000,at];
   if(!ctx||ctx.uid!==observerUid||ctx.clockRunning!==true||ctx.processedMs!==s.worldMs||!same(ctx,s,['epochId','epochAt','worldVersion','topologyHash'])||ctx.resolveCity?.([(rect[0]+rect[2])/2,(rect[1]+rect[3])/2])!==s.city)return null;
   const base=()=>db.batch([db.prepare(worldSQL),db.prepare(ordinaryAccountedSQL).bind(...args),db.prepare(busTableSQL)]);
   const rows=await base();if(!Array.isArray(rows)||rows.some(r=>!Array.isArray(r.results))||rows[0].results.length!==1||!same(rows[0].results[0],s,['epochId','epochAt','worldVersion','worldMs']))return null;
   const presence=rows[1].results;if(presence.length>128)return null;
   const hasBus=rows[2].results.some(x=>x.name==='world63_bus_motion')&&rows[2].results.some(x=>x.name==='world63_bus_vehicle_frames');
   let busFeet=null,busChecked=null;
   if(hasBus){try{busFeet=(await db.prepare(busSQL).bind(s.epochId+':'+s.epochAt,...b).all()).results;if(!Array.isArray(busFeet)||busFeet.length>128)busFeet=null}catch{busFeet=null}}
   const accounted=[],unaccounted=[],aliases=new Set(),cids=new Set();let fresh=0;
   for(const p of presence){
    if(exactFormal(p,s,at)&&ctx.resolveCity?.([p.x,p.y])===s.city&&await legalPoint(ctx,[p.x,p.y])===true&&!aliases.has(p.alias)&&!cids.has(p.cid)){
     aliases.add(p.alias);cids.add(p.cid);accounted.push(p);if(at-p.real_ms<2000&&at-p.seen<7000)fresh++
    }else unaccounted.push(p)
   }
   if(busFeet!==null&&typeof verifyBusFootOwner==='function'){
    busChecked=[];for(const q of busFeet){
     if(!K(q.uid)||!K(q.cid)||!N(q.generation,1)||q.world_epoch!==s.epochId+':'+s.epochAt||q.revision!==s.clockRevision||!K(q.receipt)||!Number.isSafeInteger(q.x)||!Number.isSafeInteger(q.y))continue;
     const formal=accounted.find(p=>p.actor===q.uid&&p.cid===q.cid&&p.generation===q.generation&&p.x===q.x&&p.y===q.y);
     if(!formal)continue;
     // Only the actual bus owner can bind its separate cursor/receipt to
     // this exact formal body. Equal coordinates alone are insufficient.
     const p=await verifyBusFootOwner(env,{scope:s,body:q,formalReceiptId:formal.last_request},regionalReadinessAuthority);
     if(p?.source==='verified-bus-foot-formal-link-v1'&&p.verified===true&&p.sameTransactionalDatabase===true&&p.db===db&&p.uid===q.uid&&p.cid===q.cid&&p.generation===q.generation&&p.receipt===q.receipt&&p.revision===q.revision&&p.seq===q.seq&&p.x===q.x&&p.y===q.y&&N(p.expiresRealMs,1)&&p.expiresRealMs>wall()&&p.formalReceiptId===formal.last_request)busChecked.push(q.receipt)
    }
   }
   const after=await base(),q2=await readMotionContext(env,observerUid);
   if(!eq(rows.map(r=>r.results),after.map(r=>r.results))||!q2||!same(ctx,q2,['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'])||q2.clockRunning!==true||!eq(ctx.staticMotionFence??null,q2.staticMotionFence??null)||wall()-at>2000)return null;
   if(busFeet!==null&&!eq(busFeet,(await db.prepare(busSQL).bind(s.epochId+':'+s.epochAt,...b).all()).results))return null;
   return {source:'ordinary-formal-accounted-subset-v1',scope,complete:false,rightsAuthority:false,displayAuthority:false,positionAuthority:'original-formal-receipt-only',
    presenceCount:presence.length,accountedFormalCount:accounted.length,unaccountedPresenceCount:unaccounted.length,freshFormalVisibleCount:fresh,
    busFootOwner:hasBus?(busFeet===null?'unavailable':'schema-present-owner-proof-pending'):'schema-absent',
    busFootCount:busFeet?.length??null,busFootLinkedCount:busChecked?.length??null,receiptDigest:await sha([scope,rect,accounted.map(p=>[p.actor,p.cid,p.generation,p.seq,p.last_request,p.payload_hash]),busChecked]),writes:0}
  }catch{return null}
 }
 return Object.freeze({inspect:capture})
}
