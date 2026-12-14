import {signNativeV3Issue} from './official-native-v3-signing.mjs';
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

// The deployment may invoke this only for the one verified live ChatGPT owner decision.
// No HTTP header, cookie, browser session or caller-supplied title can select this path.
const RESCHEDULE_ID='c38-ref-0fdd478a-4707-403d-9799-46f222f51564';
const RESCHEDULE_PREVIOUS='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
const RESCHEDULE_MESSAGE='Sentinel_0a5d87cb7e688191a8e1c2e160a2ea02';
export async function authenticateRescheduledOwnerChat(env,id){
 const uid=env.XILE_OWNER_UID;
 need(env.ENVIRONMENT==='production'&&validName(uid)&&id===RESCHEDULE_ID,'no-delegation');
 const db=primary(env.XILE_ELECTION_DB);
 const x=await db.prepare(`SELECT g.*,e.title,e.opens_at,e.closes_at
 FROM xile_ref_owner_reschedule_provenance g JOIN civic_elections e ON e.id=g.new_id
 WHERE g.new_id=? AND e.kind='referendum' AND NOT EXISTS(
 SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)`).bind(id).first();
 need(x?.approval_source==='verified-owner-chat'&&x.approval_message_id===RESCHEDULE_MESSAGE&&x.prior_id===RESCHEDULE_PREVIOUS
  &&x.prior_manifest==='3b82451f01288fd0d7e67bf9520a6af791d42a212283e892fba91f6930adaf10'
  &&x.title==='是否同意由联邦预算为战战支付餐费？'&&x.opens_at==='2026-12-14T11:15:00.000Z'&&x.closes_at==='2026-12-14T11:30:00.000Z'
  &&Date.now()<Date.parse(x.opens_at)&&hash(x.authorization_mac)&&hash(env.XILE_PLAYER_ROLL_HMAC_HEX),'delegation-not-valid');
 const k=raw(env.XILE_PLAYER_ROLL_HMAC_HEX);
 try{
  const key=await crypto.subtle.importKey('raw',k,{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const ok=await crypto.subtle.verify('HMAC',key,raw(x.authorization_mac),bytes(['xile-owner-chat-reschedule/1',
   uid,x.prior_id,id,x.approval_message_id,x.prior_manifest,x.title,x.opens_at,x.closes_at]));
  need(ok,'delegation-provenance-invalid');
 }finally{k.fill(0);}
 return F({verified:true,role:'superadmin',officialId:uid,allowed:F(['publish-referendum'])});
}

export function createOwnerApprovalWorkerV2(resolve){
 async function run(request,env,fromOwnerChat=false,native=null){
  try{
   if(native){
    const u=new URL(request.url), site=request.headers.get('Sec-Fetch-Site');
    need(!fromOwnerChat&&u.origin===ORIGIN&&u.pathname==='/api/elections/referendum'&&!u.search&&request.method==='POST'&&
     request.headers.get('Origin')===ORIGIN&&(site===null||site==='same-origin')&&contest(native.id)&&hash(native.requestDigest)&&hash(native.sessionTag),'native owner transport');
    const headers=new Headers(request.headers);headers.set('X-Xile-Civic-Session',native.sessionTag);
    request=new Request(request.url,{method:request.method,headers});
   }
   const {id,op}=native?{id:native.id,op:'approve'}:fromOwnerChat?{id:RESCHEDULE_ID,op:'approve'}:target(request),uid=env.XILE_OWNER_UID;
   const authorize=()=>fromOwnerChat?authenticateRescheduledOwnerChat(env,id):owner(request,env,uid);
   need(env.ENVIRONMENT==='production'&&validName(uid)&&typeof resolve==='function'&&
     env.XILE_DB!==env.XILE_ELECTION_DB&&env.XILE_WORLD_DB!==env.XILE_DB&&env.XILE_WORLD_DB!==env.XILE_ELECTION_DB&&
     [env.XILE_DB,env.XILE_WORLD_DB,env.XILE_ELECTION_DB].every(db=>typeof db?.prepare==='function'),'private-config');
   await authorize();
   const {readBoundDraft,readVettedSource,readVerifiedRosters,readClock,publicPins,buildDigest}=await resolve(env);
   const pins=await custodyOwnerPinsV2(publicPins,uid);
   need(hash(buildDigest)&&buildDigest===env.BUILD_DIGEST&&env.TRUST_ROOT===pins.trustRoot,'pin');
   async function source(){
    const [d,b,r,c]=await Promise.all([readBoundDraft(id),readVettedSource(id),readVerifiedRosters(id),readClock()]);
    const {proposal:p,law,vaultRef,expiresAtUtcMs}=b;
    if(native)need(d?.requestDigest===native.requestDigest&&b.requestDigest===native.requestDigest&&d.sourceRosterId&&b.rosters?.verified===true,'native request differs from authenticated draft');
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
    return {d,p,r,c,law,vaultRef,expiresAtUtcMs,reviewDigest,vetted:b};
   }
   const {d,p,r,c,law,vaultRef,expiresAtUtcMs,reviewDigest,vetted}=await source();
   if(op==='review')return json({id,title:d.title,opensAt:d.opensAt,closesAt:d.closesAt,player:d.playerRoll,
    politicalNpc:r.politicalNpc.registered,reviewDigest});
   if(!fromOwnerChat&&!native)need(same(request.headers.get('X-Xile-Civic-Review'),reviewDigest),'review-required');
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
    await authorize();
    if(native)return json(await signNativeV3Issue({env,id,verifiedOwnerRelease:recorded,pins,vetted,ownerKey:await loadKey(env),issued:true}));
    return json({id,reviewDigest,approved:true});
   }
   const g={id,commitment:p.commitment,registry:p.registry,approvalEpoch:reviewDigest,approvalMode:MODE,
    ownerUid:uid,buildDigest,npcAuthorityDigest:p.authorityPin,trustRoot:pins.trustRoot,environment:'production',
    scope:SCOPE,kind:'referendum',preview:false,active:true,revoked:false,approvedAt:native?c.utcNowMs:c.serverMs,expiresAtUtcMs};
   if(native){
    // The authoritative D1 clock and this Worker can differ briefly. Do not
    // backdate the owner grant or accept a statement dated in the future.
    need(epoch(g.approvedAt),'native-real-clock-unavailable');
    const wait=g.approvedAt-Date.now();
    const opensUtc=Date.parse(d.opensAt);
    need(wait<=1500,'native-clock-skew');
    need(Date.now()+Math.max(0,wait)<opensUtc,'native-opening-window-elapsed');
    if(wait>0)await new Promise(done=>setTimeout(done,wait+5));
    need(Date.now()>=g.approvedAt,'native-clock-skew');
    need(Date.now()<opensUtc,'native-opening-window-elapsed');
   }
   const key=await loadKey(env);
   g.ownerSignature=await sign(key,custodyOwnerApprovalBytesV2(pins,g));
   const custody=await createOfficialOwnerCustodyV2({env,publicPins,buildDigest,readCurrentGrant:async()=>g});
   const gate=newAdministrativePublicationGate({authorize,ownerUid:uid,
    readProposal:async()=>p,readLaw:async()=>law,readTerritory:async()=>null,readClock,
    readVerifiedRosters:async()=>r,readSigningCustody:custody.readSigningCustody});
   const ticket=await gate.check(id,null);
   if(native&&ticket.ready!==true){const raw=Array.isArray(ticket.codes)?ticket.codes:[];const codes=raw.filter(x=>typeof x==='string'&&/^[a-z0-9-]{4,85}$/.test(x));console.warn('native-v3-approval-gate',...codes);throw Error('owner-approval:'+String(codes[0]||'release-proof-denied'));}
   need(ticket.ready===true&&ticket.kind==='referendum'&&hash(ticket.planDigest),'not-authorized');
   g.planDigest=ticket.planDigest;
   g.ownerConfirmation=await sign(key,custodyOwnerReleaseBytesV2(pins,g));
   const [again,checked]=await Promise.all([source(),gate.recheck(ticket,null)]);
   need(checked.ready===true&&again.reviewDigest===reviewDigest&&checked.planDigest===g.planDigest,'state-changed');
   const db=primary(env.XILE_ELECTION_DB),q=(s,...v)=>db.prepare(s).bind(...v);
   const plan=JSON.stringify(r.politicalNpc.parts.map(({first,count,registered})=>({first,count,registered})));
   await authorize();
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
   if(native){
    const updated=await createOfficialOwnerCustodyV2({env,publicPins,buildDigest,readCurrentGrant});
    const verifiedOwnerRelease=await updated.readVerifiedRelease(id);
    await authorize();
    return json(await signNativeV3Issue({env,id,verifiedOwnerRelease,pins,vetted,ownerKey:key,issued:true}));
   }
   return json({id,reviewDigest,approved:true});
  }catch(err){if(fromOwnerChat||native)throw err;return error();}
 }
 return F({fetch:(request,env)=>run(request,env),approveRescheduledFromOwnerChat:env=>run(null,env,true),approveNativeFromOriginalForm:(request,env,proof)=>run(request,env,false,proof)});
}
// Import createOwnerApprovalWorkerV2 with reviewed private modules before enabling.
// Dark deployment cannot sign even if a key is accidentally attached.
export default createOwnerApprovalWorkerV2(null);