// XL-RT-01 candidate: read-only, public current formal NPC render view.
// This does not activate an HTTP route, grant a session, create a resident,
// commit movement or turn a model schedule into authoritative presence.
import {label,natural,positive} from './protocol.mjs';
import {sameActor,validGrant,validPoint} from './access.mjs';
export const formalPublicNpcViewAuthority=Symbol('internal public formal NPC view only');
export const FORMAL_PUBLIC_NPC_CAPS=Object.freeze({nearUnits:1500,maxRows:12,realFreshMs:2000});
const C=FORMAL_PUBLIC_NPC_CAPS,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),text=x=>typeof x==='string'&&x.length>0&&x.length<=160,
 same=(a,b,fields)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger),
 dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),coords=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const scopeFields=['epochId','epochAt','worldVersion','mapPin','topologyHash'];
const deny=reason=>({ok:false,reason,source:'formal-public-npc-view-v1',entities:[],writes:0});
const encoder=new TextEncoder();
function exactRequest(q){return q?.mode==='current-public-v1'&&Object.keys(q).length===1}
function currentConnection(c,g,bounds,t){
 return c?.ready===true&&!c.closed&&!c.frozen&&label(c.generation)&&validGrant(c.actor,bounds,t)&&validGrant(g,bounds,t)&&
  sameActor(c.actor,g)&&same(c.actor,g,['owner','room','version'])&&c.actor?.vehicle===false&&g.vehicle===false;
}
function scopeOK(s,t){return s?.source==='existing-formal-public-owner-v1'&&s.complete===true&&s.ownerClass==='non-test-public'&&
 text(s.epochId)&&positive(s.epochAt)&&positive(s.worldVersion)&&natural(s.worldMs)&&s.worldMs>=s.epochAt&&
 natural(s.realMs)&&s.realMs<=t&&t-s.realMs<=C.realFreshMs&&hex(s.mapPin)&&hex(s.topologyHash)}
// Original formal movement head/last receipt pair: exact epoch, generation,
// sequence, route proof and current position; reject anchors alone, old
// epochs, future receipts, and anything sourced from a plan or client pose.
function actualPair(h,r,s,t,kind){
 return h?.subject_kind===kind&&r?.subject_kind===kind&&text(h.subject_key)&&text(h.cid)&&positive(h.generation)&&
 positive(h.seq)&&natural(r.expected_seq)&&r.expected_seq+1===h.seq&&
 same(h,r,['epoch_id','epoch_at','subject_key','cid','generation','world_version','world_ms','real_ms','topology_hash','x','y'])&&
 h.epoch_id===s.epochId&&h.epoch_at===s.epochAt&&h.world_version<=s.worldVersion&&h.world_ms<=s.worldMs&&
 h.world_ms>=s.epochAt&&s.worldMs-h.world_ms<=300000&&h.topology_hash===s.topologyHash&&point([h.x,h.y])&&natural(h.real_ms)&&h.real_ms<=t&&
 t-h.real_ms<=C.realFreshMs&&text(r.request_id)&&r.request_id===h.last_request&&
 point([r.x0,r.y0])&&(r.kind==='hold'?r.x0===r.x&&r.y0===r.y:r.kind==='walk'&&(r.x0===r.x||r.y0===r.y)&&Math.abs(r.x-r.x0)+Math.abs(r.y-r.y0)>0&&Math.abs(r.x-r.x0)+Math.abs(r.y-r.y0)<=80)&&
 hex(r.payload_hash)&&text(r.source_receipt)&&
 (kind==='player'?/^(direction:|interior-v1:)/.test(r.source_receipt):r.source_receipt==='routine:'+r.request_id||r.source_receipt==='interior-v1:'+r.request_id);
}
function roomOK(p,g,s,h,r,t){
 if(!p||p.verified!==true||p.actual!==true||p.public!==true||p.ownerClass!=='non-test-public'||
   p.room!==g.room||!same(p,s,['epochId','epochAt','worldVersion','mapPin','topologyHash'])||
   p.receiptId!==h.last_request||!point(p.position)||!natural(p.expiresRealMs)||p.expiresRealMs<=t)return false;
 if(g.room==='street')return p.kind==='public-street'&&p.floor===undefined&&p.venue===undefined&&coords(p.position,[h.x,h.y]);
 // Original interior extension retains a fixed EXTERIOR movement head.
 // A current private interior owner must attest the separate local pose,
 // linked to that exact exterior hold, current room and public venue.
 return p.kind==='public-retail-floor'&&p.floor===1&&text(p.venue)&&g.room===p.venue+':1'&&p.actualRoomLease===true&&
 p.interiorReceiptId===h.last_request&&r.source_receipt==='interior-v1:'+r.request_id&&r.kind==='hold'&&
 coords(p.streetAnchor,[h.x,h.y])&&['walk','hold'].includes(p.motionKind);
}
function viewerOK(s,c,bounds,t,geometry){
 const g=s?.grant,h=s?.head,r=s?.receipt;
 return scopeOK(s,t)&&currentConnection(c,g,bounds,t)&&g.epoch===s.epochId&&
 s.subject?.kind==='player'&&s.subject.uid===h?.subject_key&&s.subject.cid===h?.cid&&s.subject.generation===h?.generation&&g.life===h?.generation&&
 s.subject.viewerHandle===g.handle&&s.subject.viewerAlias===g.alias&&s.subject.owner===g.owner&&
 actualPair(h,r,s,t,'player')&&coords([g.x,g.y],s.roomProof?.position)&&roomOK(s.roomProof,g,s,h,r,t)&&geometry(s.roomProof,s)===true;
}
function candidateOK(n,s,t,bounds,geometry){
 const h=n?.head,r=n?.receipt,g=s.grant,room=n?.roomProof;
 if(!n||n.identity?.verified!==true||!['current-materialized-member','approved-compact-actual-motion'].includes(n.identity.source)||
 n.identity.lifeState!=='active'||n.identity.cid!==h?.cid||n.identity.generation!==h?.generation||
 n.identity.epochId!==s.epochId||n.identity.epochAt!==s.epochAt||
 n.identity.source==='approved-compact-actual-motion'&&n.identity.actualMotionGrant!==true||
 !actualPair(h,r,s,t,'generated-npc')||n.vehicle!==false||!roomOK(room,g,s,h,r,t)||
 !validPoint({room:g.room,x:room.position[0],y:room.position[1]},bounds)||
 dist([g.x,g.y],room.position)>C.nearUnits||geometry(room,s)!==true)return false;
 if(g.room!=='street'&&room.venue!==s.roomProof.venue)return false;
 return true;
}
// The caller supplies internal authenticated owner functions and a secret,
// never browser coordinates, identity selectors or the QA gateway. readLocal
// MUST use a bounded current owner snapshot; confirm MUST independently
// reacquire the authoritative viewer and verify exact row receipt keys.
export function createFormalPublicNpcView({
 bounds,enabled=()=>false,readViewer,readLocal,confirm,geometry,secret,now=Date.now
}={},authority){
 if(authority!==formalPublicNpcViewAuthority||!bounds||typeof readViewer!=='function'||typeof readLocal!=='function'||
 typeof confirm!=='function'||typeof geometry!=='function'||!(secret instanceof Uint8Array)||secret.length<32)throw Error('private owner required');
 const key=crypto.subtle.importKey('raw',secret.slice(),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const displayKey=async(g,h)=>{
  const raw=await crypto.subtle.sign('HMAC',await key,encoder.encode(JSON.stringify([g.world,g.epoch,g.handle,g.life,h.cid,h.generation])));
  return 'formal-npc-'+Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
 };
 return Object.freeze({async read(c,input,auth){
  if(auth!==formalPublicNpcViewAuthority||enabled()!==true||!exactRequest(input)||!c?.actor)return deny('not-enabled');
  const handle=c.generation;
  try{
   const s=await readViewer(c),t=now();
   if(!viewerOK(s,c,bounds,t,geometry))return deny('viewer-unverified');
   const batch=await readLocal(s,{limit:C.maxRows,radius:C.nearUnits});
   if(batch?.complete!==true||!text(batch.revision)||!Array.isArray(batch.rows)||batch.rows.length>C.maxRows)return deny('incomplete-owner-snapshot');
   const unique=new Set(),selected=[];
   for(const n of batch.rows){
    if(!candidateOK(n,s,t,bounds,geometry))continue;
    const id=n.head.cid+'|'+n.head.generation;
    if(unique.has(id))continue;unique.add(id);selected.push(n);
   }
   const receiptKey=n=>JSON.stringify([n.head.subject_key,n.head.cid,n.head.generation,n.head.seq,n.head.last_request,
    n.identity.source,n.identity.lifeState,n.identity.actualMotionGrant===true,n.roomProof.kind,n.roomProof.room,n.roomProof.venue??null,
    n.roomProof.floor??null,n.roomProof.position,n.roomProof.interiorReceiptId??null,n.roomProof.expiresRealMs]);
   const proofKeys=selected.map(receiptKey);
   const checked=await confirm(c,{revision:batch.revision,proofKeys,viewerReceipt:s.head.last_request});
   const last=checked?.viewer,wall=now();
   if(enabled()!==true||c.generation!==handle||checked?.revision!==batch.revision||(!Array.isArray(checked?.currentProofKeys)||checked.currentProofKeys.length>C.maxRows||new Set(checked.currentProofKeys).size!==checked.currentProofKeys.length)||
      !viewerOK(last,c,bounds,wall,geometry)||!same(last,s,scopeFields)||last.worldMs<s.worldMs||
      !same(last.head,s.head,['cid','generation','seq','last_request'])||!coords(last.roomProof.position,s.roomProof.position)||
      last.grant.room!==s.grant.room)return deny('viewer-or-owner-changed');
   if(checked.currentProofKeys.some(k=>!proofKeys.includes(k)))return deny('owner-confirmation-mismatch');
   const ok=new Set(checked.currentProofKeys),entities=[],renderRows=[];
   for(const n of selected){
    if(!ok.has(receiptKey(n))||!candidateOK(n,last,wall,bounds,geometry))continue;
    renderRows.push(n);
    entities.push({alias:await displayKey(last.grant,n.head),x:n.roomProof.position[0],y:n.roomProof.position[1],vehicle:false,
      action:(n.roomProof.kind==='public-retail-floor'?n.roomProof.motionKind:n.receipt.kind)==='walk'?'walking':'stationary',formalPresence:true,source:'formal-motion-owner',
      positionAuthority:'public-current-render-only'});
   }
   // Do not expose raw identity, owner receipt, room/venue, path, actual
   // activity reason, assets or historical coordinates. No event/write grant.
   const sentAt=now();
   if(enabled()!==true||!viewerOK(last,c,bounds,sentAt,geometry)||c.generation!==handle||renderRows.some(n=>!candidateOK(n,last,sentAt,bounds,geometry)))return deny('viewer-or-owner-changed');
   return {ok:true,source:'formal-public-npc-view-v1',entities,writes:0};
  }catch{return deny('owner-unavailable')}
 }});
}
