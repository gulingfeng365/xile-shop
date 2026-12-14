// PRIVATE Worker only. One genuine owner decision; the fourth secret attests
// that decision in two different domains. No raw sign API, key export, poll,
// publication seal, votes, client-specified plan, or self-approval fallback.
import {bytes,digest,hex,raw,hash,contest,need,validName,epoch} from './official-custody-wire.mjs';
import {custodyOwnerPinsV2,custodyOwnerApprovalBytesV2,custodyOwnerReleaseBytesV2,createOfficialOwnerCustodyV2} from './official-custody-v2.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {newAdministrativePublicationGate} from './publication-gate.mjs';

const ORIGIN='https://xn--fjqs1p.shop',SCOPE='nationwide-referendum-only',MODE='single-owner-v1';
const F=Object.freeze,sha=async x=>digest(bytes(x)),primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const error=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const json=data=>Response.json(data,{headers:{'cache-control':'private,no-store'}});
const same=(a,b)=>{if(!hash(a)||!hash(b))return false;let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
async function owner(request,env,uid){
 const cookies=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 need(cookies.length===1&&/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cookies[0]),'session');
 const t=await digest(new TextEncoder().encode(cookies[0].split('=')[1]));
 const expected=await sha(['civic-session-v1',uid,t]);
 need(uid===env.XILE_OWNER_UID&&same(request.headers.get('X-Xile-Civic-Session'),expected),'session-binding');
 // Same cookie format and account schema as currentUser(). Neither the session
 // nor its hash is logged, persisted as approval evidence or sent to signers.
 const a=await primary(env.XILE_DB).prepare(`SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id
 WHERE s.token_hash=? AND s.expires_at>? AND u.id=?`).bind(t,new Date().toISOString(),uid).first();
 need(a?.id===uid,'current-owner');
 return F({verified:true,role:'superadmin',officialId:uid,allowed:F(['publish-referendum'])});
}
async function loadKey(env){
 const secret=env.OWNER_APPROVAL_ED25519_PKCS8;
 need(typeof secret==='string'&&/^302e020100300506032b657004220420[a-f0-9]{64}$/.test(secret),'missing-attestation');
 const der=raw(secret);
 try{return await crypto.subtle.importKey('pkcs8',der,'Ed25519',false,['sign']);}finally{der.fill(0);}
}
async function sign(key,msg){return hex(await crypto.subtle.sign('Ed25519',key,await msg));}
const path=/^\/api\/admin\/governance\/referendums\/(c38-ref-[A-Za-z0-9_-]{1,54})\/(review|approve)$/;
function target(req){
 const u=new URL(req.url),m=path.exec(u.pathname);
 need(u.origin===ORIGIN&&m&&!u.search&&!u.hash&&req.method==='POST'&&req.body===null&&
  req.headers.get('Origin')===ORIGIN&&req.headers.get('Sec-Fetch-Site')==='same-origin','origin');
 return {id:m[1],op:m[2]};
}
// resolve(env) is compiled into the private service, NEVER a request field.
// readBoundDraft: HMAC-checked national authoring reader. readVettedSource:
// immutable pre-seal source with proposal, law, vaultRef, expiresAtUtcMs,
// produced by verified offline C38 inputs (not readVerifiedRelease).
// readVerifiedRosters: independent full-CID uniqueness and NPC approval check.
export function createOwnerApprovalWorkerV2(resolve){
 return F({async fetch(request,env){
  try{
   const {id,op}=target(request),uid=env.XILE_OWNER_UID;
   need(env.ENVIRONMENT==='production'&&validName(uid)&&typeof resolve==='function'&&
     env.XILE_DB!==env.XILE_ELECTION_DB&&env.XILE_WORLD_DB!==env.XILE_DB&&env.XILE_WORLD_DB!==env.XILE_ELECTION_DB&&
     [env.XILE_DB,env.XILE_WORLD_DB,env.XILE_ELECTION_DB].every(db=>typeof db?.prepare==='function'),'private-config');
   await owner(request,env,uid);
   const {readBoundDraft,readVettedSource,readVerifiedRosters,readClock,publicPins,buildDigest}=await resolve(env);
   const pins=await custodyOwnerPinsV2(publicPins,uid);
   need(hash(buildDigest)&&buildDigest===env.BUILD_DIGEST&&env.TRUST_ROOT===pins.trustRoot,'pin');
   async function source(){
    const [d,b,r,c]=await Promise.all([readBoundDraft(id),readVettedSource(id),readVerifiedRosters(id),readClock()]);
    const {proposal:p,law,vaultRef,expiresAtUtcMs}=b;
    need(d.id===id&&contest(id)&&p.id===id&&p.kind==='referendum'&&d.kind===p.kind&&p.status==='approved'&&
     p.preview===false&&p.scopeId===SCOPE&&typeof d.title==='string'&&d.title.trim()&&d.title===p.proposalText&&
     d.civicRevision===p.civicRevision&&d.playerRollRoot===p.playerRollRoot&&d.playerRoll===p.playerRoll&&
     d.clockRevision===p.clockRevision&&d.opensAtGameMs===p.opensAt&&d.closesAtGameMs===p.closesAt&&
     c.revision===d.clockRevision&&c.source==='xile_world_now'&&c.rate===50&&p.clockAnchorWorldMs===c.anchorWorldMs&&
     p.clockAnchorServerMs===c.anchorServerMs&&c.worldMs===c.anchorWorldMs+(c.serverMs-c.anchorServerMs)*50&&
     p.opensAt>c.worldMs&&p.closesAt>p.opensAt&&[p.opensAt,p.closesAt].every(epoch)&&
     p.opensAt===c.anchorWorldMs+50*(Date.parse(d.opensAt)-c.anchorServerMs)&&
     p.closesAt===c.anchorWorldMs+50*(Date.parse(d.closesAt)-c.anchorServerMs)&&
     epoch(expiresAtUtcMs)&&expiresAtUtcMs>Date.parse(d.closesAt)&&pins.signers.every(k=>k.notAfter>=expiresAtUtcMs)&&
     typeof vaultRef==='string'&&/^[A-Za-z0-9._:-]{6,120}$/.test(vaultRef),'draft');
    need([p.approvalPin,p.registry,p.commitment,p.authorityPin,p.npcManifest,p.civicRevision,p.eligibilityDigest,
     p.lawDigest,p.playerRollRoot].every(hash)&&law.digest===p.lawDigest&&r.verified===true&&r.frozen===true&&
     r.pollId===id&&r.commitment===p.commitment&&r.registry===p.registry&&r.scope===SCOPE&&r.player.root===p.playerRollRoot&&
     r.player.registered===p.playerRoll&&r.politicalNpc.root===p.npcManifest&&r.politicalNpc.population>=25000000&&
     r.politicalNpc.parts.length<=2000,'roster');
    const reviewDigest=await sha(['xile-owner-review/1','production',SCOPE,id,uid,d.title,d.civicRevision,d.opensAt,d.closesAt,
     p.opensAt,p.closesAt,p.clockRevision,c.anchorWorldMs,c.anchorServerMs,p.approvalPin,p.registry,p.commitment,p.authorityPin,
     p.npcManifest,p.playerRollRoot,p.eligibilityDigest,p.lawDigest,p.playerRoll,r.politicalNpc.registered,
     r.politicalNpc.population,r.politicalNpc.identityRoot,vaultRef,buildDigest,pins.trustRoot,expiresAtUtcMs]);
    return {d,p,r,c,law,vaultRef,expiresAtUtcMs,reviewDigest};
   }
   const {d,p,r,c,law,vaultRef,expiresAtUtcMs,reviewDigest}=await source();
   if(op==='review')return json({id,title:d.title,opensAt:d.opensAt,closesAt:d.closesAt,player:d.playerRoll,
    politicalNpc:r.politicalNpc.registered,reviewDigest});
   need(same(request.headers.get('X-Xile-Civic-Review'),reviewDigest),'review-required');
   // A client may lose the response after commit. Re-read the immutable
   // decision and prove the same reviewed release; do not add a second grant.
   const readCurrentGrant=createPrimaryOwnerGrantReaderV2(env);
   const existing=await readCurrentGrant(id);
   if(existing){
    need(same(existing.approvalEpoch,reviewDigest),'different-approval');
    const v=await createOfficialOwnerCustodyV2({env,publicPins,buildDigest,readCurrentGrant});
    const recorded=await v.readVerifiedRelease(id);
    const confirmed=await v.verifySignerCustody(recorded);
    need(confirmed.verified===true&&confirmed.ownerUid===uid&&confirmed.releaseDigest===recorded.releaseDigest,'approval-changed');
    await owner(request,env,uid);
    return json({id,reviewDigest,approved:true});
   }
   const g={id,commitment:p.commitment,registry:p.registry,approvalEpoch:reviewDigest,approvalMode:MODE,
    ownerUid:uid,buildDigest,npcAuthorityDigest:p.authorityPin,trustRoot:pins.trustRoot,environment:'production',
    scope:SCOPE,kind:'referendum',preview:false,active:true,revoked:false,approvedAt:c.serverMs,expiresAtUtcMs};
   const key=await loadKey(env);
   g.ownerSignature=await sign(key,custodyOwnerApprovalBytesV2(pins,g));
   const custody=await createOfficialOwnerCustodyV2({env,publicPins,buildDigest,readCurrentGrant:async()=>g});
   const gate=newAdministrativePublicationGate({authorize:()=>owner(request,env,uid),ownerUid:uid,
    readProposal:async()=>p,readLaw:async()=>law,readTerritory:async()=>null,readClock,
    readVerifiedRosters:async()=>r,readSigningCustody:custody.readSigningCustody});
   const ticket=await gate.check(id,null);
   need(ticket.ready===true&&ticket.kind==='referendum'&&hash(ticket.planDigest),'not-authorized');
   g.planDigest=ticket.planDigest;
   g.ownerConfirmation=await sign(key,custodyOwnerReleaseBytesV2(pins,g));
   const [again,checked]=await Promise.all([source(),gate.recheck(ticket,null)]);
   need(checked.ready===true&&again.reviewDigest===reviewDigest&&checked.planDigest===g.planDigest,'state-changed');
   const db=primary(env.XILE_ELECTION_DB),q=(s,...v)=>db.prepare(s).bind(...v);
   const plan=JSON.stringify(r.politicalNpc.parts.map(({first,count,registered})=>({first,count,registered})));
   await owner(request,env,uid);
   // Atomic grant + verified plan + countersignature. No publication seal.
   // D1 rejects mismatched authority, cancellation, retired approval, repeat or
   // clock expiry; polling itself remains a separate explicit publication.
   const results=await db.batch([
    q(`INSERT INTO xile_ref_owner_custody(election_id,trust_root,approval_epoch,registry,commitment,build_digest,
     npc_authority_digest,approved_at,expires_utc_ms,owner_signature) VALUES (?,?,?,?,?,?,?,?,?,?)`,
     id,g.trustRoot,g.approvalEpoch,g.registry,g.commitment,buildDigest,g.npcAuthorityDigest,g.approvedAt,expiresAtUtcMs,g.ownerSignature),
    q(`INSERT INTO xile_ref_publication_approval(election_id,plan_digest,clock_revision,world_at_anchor,utc_at_anchor,
     opens_at_game_ms,closes_at_game_ms,registry,commitment,player_roll_root,npc_manifest,player_registered,npc_registered,
     political_population,npc_plan_json,vault_ref) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,g.planDigest,String(p.clockRevision),
     c.anchorWorldMs,c.anchorServerMs,p.opensAt,p.closesAt,p.registry,p.commitment,p.playerRollRoot,p.npcManifest,p.playerRoll,
     r.politicalNpc.registered,r.politicalNpc.population,plan,vaultRef),
    q(`INSERT INTO xile_ref_owner_plan(election_id,plan_digest,owner_confirmation)
     VALUES (?, ?, CASE WHEN CAST(unixepoch('subsec') * 1000 AS INTEGER) < ? THEN ? ELSE NULL END)`,
     id,g.planDigest,Date.parse(d.opensAt),g.ownerConfirmation)
   ]);
   need(results.length===3&&results.every(x=>x.success===true&&x.meta?.changes===1),'not-committed');
   return json({id,reviewDigest,approved:true});
  }catch{return error();}
 }});
}
// Import createOwnerApprovalWorkerV2 with reviewed private modules before enabling.
// Dark deployment cannot sign even if a key is accidentally attached.
export default createOwnerApprovalWorkerV2(null);
