// Future private attach point for the original successful formal movement
// gateway. Not invoked by a browser or external request body. Production
// main must provide its actual waitUntil; absent it the normal HTTP owner
// stays unchanged. Does not write D1 or convert a model slot to a person.
import {committedOwnerEventAuthority} from './joined-owner-proof.mjs';
const N=n=>Number.isSafeInteger(n)&&n>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
const pin='owner-reviewed-area-positive-qa-v1';
export function createFormalPostCommitPublisher({bridge,wall=Date.now}={}){
 if(typeof bridge?.refreshCommitted!=='function'||typeof wall!=='function')throw Error('original private committed bridge required');
 function queue(request,env,{uid,q,input,result},defer){
  if(typeof defer!=='function'||env?.WORLD63_REALTIME_AREA_OBSERVED!==pin||env?.WORLD63_REALTIME_ACTIVE!=='owner-approved-realtime-v1'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||!env?.XILE_DB?.prepare||!S(uid)||uid!==q?.uid||q.clockRunning!==true||input?.op!=='step'||result?.ok!==true||result.replayed!==false||!S(input.requestId)||!N(input.expectedSeq)||!['north','south','east','west','hold'].includes(input.direction))return false;
  const v=result.head,step=input.direction==='hold'?1:2;
  if(!v||v.lastRequest!==input.requestId||v.seq!==input.expectedSeq+step||!Array.isArray(v.position)||v.position.length!==2||!v.position.every(Number.isSafeInteger)||!N(v.worldVersion)||!N(v.worldMs)||v.topologyHash!==q.topologyHash||!H(q.topologyHash))return false;
  async function publish(){
   try{const h=await env.XILE_DB.prepare(`SELECT h.*,r.kind receipt_kind,r.expected_seq receipt_expected_seq,r.payload_hash receipt_payload
    FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
    WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.seq=? AND h.last_request=? AND h.topology_hash=? AND (r.cid,r.generation,r.expected_seq+1,r.real_ms,r.world_ms,r.world_version,r.x,r.y,r.topology_hash)=(h.cid,h.generation,h.seq,h.real_ms,h.world_ms,h.world_version,h.x,h.y,h.topology_hash)`).bind(q.epochId,q.epochAt,uid,q.actorCid,q.actorGeneration,v.seq,v.lastRequest,v.topologyHash).first();
    const now=wall();if(!h||h.receipt_kind!==(input.direction==='hold'?'hold':'walk')||!H(h.receipt_payload)||!N(h.real_ms)||h.real_ms>now||now-h.real_ms>=2000||h.x!==v.position[0]||h.y!==v.position[1]||h.world_version!==v.worldVersion||h.world_ms!==v.worldMs)return false;
    const event={source:'original-owner-post-commit-v1',replayed:false,uid,cid:h.cid,generation:h.generation,receiptId:h.last_request,revision:h.seq,realMs:h.real_ms,x:h.x,y:h.y,epochId:h.epoch_id,epochAt:h.epoch_at,topologyHash:h.topology_hash,worldVersion:h.world_version,worldMs:h.world_ms};
    return bridge.refreshCommitted(request,env,event,committedOwnerEventAuthority)
   }catch{return false}
  }
  try{defer(publish().catch(()=>false));return true}catch{return false}
 }
 return Object.freeze({queue})
}
