// Consent-only formal household registry. Deploy only after approved additive
// schema migration. No client-provided CID/generation, no shared occupancy or
// asset right is inferred from being a registered family member.
import {membershipPage,membershipPanelJS} from './world63-formal-household-membership-panel.mjs';
export const membershipPath='/api/world/world63/household-membership';
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s===s.trim()&&!/\s/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
const scopeFor=r=>digest(['xile-household-formal-life-v1',r.uid,r.cid,r.generation,r.epoch]);
const sameRole=(a,b)=>a&&b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation&&a.epoch===b.epoch;
async function role(db,uid){
 if(!db?.prepare||!id(uid))return null;
 const r=await db.prepare('SELECT uid,cid,generation,epoch FROM xile_household_verified_role_v1 WHERE uid=?').bind(uid).first();
 return r&&r.uid===uid&&id(r.cid)&&integer(r.generation)&&r.generation>0&&id(r.epoch)?r:null;
}
const params=r=>[r.uid,r.cid,r.generation,r.epoch];
export async function membershipView(db,actor){
 const r=await role(db,actor);if(!r)return null;
 const a=params(r),scope=await scopeFor(r);
 const groupQuery=`SELECT g.id,g.revision,CASE WHEN g.owner_uid=?1 AND g.owner_cid=?2 AND g.owner_generation=?3 THEN 1 ELSE 0 END AS amOwner,
 EXISTS(SELECT 1 FROM xile_household_verified_role_v1 o WHERE o.uid=g.owner_uid AND o.cid=g.owner_cid AND o.generation=g.owner_generation AND o.epoch=g.epoch) AS ownerActive
 FROM xile_household_member_v1 m JOIN xile_household_group_v1 g ON m.group_id=g.id
 WHERE m.uid=?1 AND m.cid=?2 AND m.generation=?3 AND m.epoch=?4 AND m.left_ms IS NULL AND g.closed_ms IS NULL`;
 const queryGroup=()=>db.prepare(groupQuery).bind(...a).first(),g=await queryGroup();
 const members=g? (await db.prepare(`SELECT CAST(u.public_uid+100000 AS TEXT) AS publicUid,
  CASE WHEN m.uid=?1 AND m.cid=?2 AND m.generation=?3 THEN 1 ELSE 0 END AS self
  FROM xile_household_member_v1 m JOIN xile_household_verified_role_v1 r ON r.uid=m.uid AND r.cid=m.cid AND r.generation=m.generation AND r.epoch=m.epoch
  JOIN player_uids u ON u.user_id=m.uid WHERE m.group_id=?4 AND m.left_ms IS NULL ORDER BY self DESC,u.public_uid LIMIT 64`)
  .bind(r.uid,r.cid,r.generation,g.id).all()).results:[];
 const incoming=(await db.prepare(`SELECT i.id,i.revision,CAST(u.public_uid+100000 AS TEXT) AS inviterPublicUid,
  EXISTS(SELECT 1 FROM xile_household_group_v1 g JOIN xile_household_verified_role_v1 r
   ON r.uid=g.owner_uid AND r.cid=g.owner_cid AND r.generation=g.owner_generation AND r.epoch=g.epoch
   WHERE g.id=i.group_id AND g.closed_ms IS NULL) AS ownerActive
  FROM xile_household_invite_v1 i JOIN player_uids u ON u.user_id=i.inviter_uid WHERE i.invitee_uid=?1 AND i.invitee_cid=?2 AND i.invitee_generation=?3 AND i.epoch=?4 AND i.state='pending' ORDER BY i.updated_ms DESC LIMIT 64`).bind(...a).all()).results;
 const outgoing=g?.amOwner===1?(await db.prepare(`SELECT i.id,i.revision,CAST(u.public_uid+100000 AS TEXT) AS inviteePublicUid
  FROM xile_household_invite_v1 i JOIN player_uids u ON u.user_id=i.invitee_uid
  WHERE i.group_id=?1 AND i.inviter_uid=?2 AND i.inviter_cid=?3 AND i.inviter_generation=?4 AND i.epoch=?5 AND i.state='pending'
  ORDER BY i.updated_ms DESC LIMIT 64`).bind(g.id,...a).all()).results:[];
 const confirmed=await queryGroup();
 if(!sameRole(r,await role(db,actor))||confirmed?.id!==g?.id||confirmed?.revision!==g?.revision)return null;
 // Active membership list uses verified same-life identities. This is NOT
 // a same-address/occupancy list or a joint household account.
 return {ok:true,formal:true,scope,group:g?{id:g.id,revision:g.revision,owner:g.amOwner===1,ownerActive:g.ownerActive===1,
  activeRegisteredMembers:members.map(x=>({publicUid:x.publicUid,self:x.self===1}))}:null,
  incoming:incoming.map(x=>({id:x.id,revision:x.revision,inviterPublicUid:x.inviterPublicUid,ownerActive:x.ownerActive===1})),outgoing,
  permissions:{sharedOccupancy:false,sharedTitle:false,sharedWallet:false,automaticTransactions:false}};
}
function parse(input){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||!uuid(input.requestId)||!hex(input.scope))return null;
 const action=input.action,create=action==='create',invite=action==='invite';
 if(!['create','invite','accept','decline','cancel','leave','close'].includes(action))return null;
 const allowed=['action','requestId','scope',...(create?[]:['subject','expectedRevision']),...(invite?['targetPublicUid']:[])];
 if(Object.keys(input).length!==allowed.length||Object.keys(input).some(k=>!allowed.includes(k)))return null;
 if(!create&&(!hex(input.subject)||!integer(input.expectedRevision)||input.expectedRevision<1))return null;
 if(invite&&(!integer(input.targetPublicUid)||input.targetPublicUid<100000||input.targetPublicUid>999999999999))return null;
 return {action,requestId:input.requestId.toLowerCase(),scope:input.scope,subject:create?null:input.subject,
  expectedRevision:create?null:input.expectedRevision,targetPublicUid:invite?input.targetPublicUid:null};
}
const error=(code,status=409)=>({status,value:{ok:false,error:code}});
export async function executeMembershipCommand(db,actor,input,now=Date.now()){
 const q=parse(input);if(!q||!integer(now))return error('invalid-command',400);
 const r=await role(db,actor);if(!r||q.scope!==await scopeFor(r))return error('formal-life-changed');
 const key=await digest(['xile-household-command-v1',...params(r),q.requestId]),payload=JSON.stringify(q);
 const prior=()=>db.prepare('SELECT payload FROM xile_household_command_v1 WHERE id=? AND actor_uid=? AND actor_cid=? AND actor_generation=? AND epoch=?').bind(key,...params(r)).first();
 const replay=async p=>{if(p.payload!==payload)return error('request-id-used');const fresh=await membershipView(db,actor);return fresh&&fresh.scope===q.scope?{status:200,value:{...fresh,replayed:true}}:error('formal-life-changed')};
 let old=await prior();if(old)return replay(old);
 let target=null;
 if(q.action==='invite'){
  target=await db.prepare(`SELECT r.uid,r.cid,r.generation,r.epoch FROM player_uids u JOIN xile_household_verified_role_v1 r ON r.uid=u.user_id
   WHERE u.public_uid=? AND r.epoch=?`).bind(q.targetPublicUid-100000,r.epoch).first();
  if(!target||!id(target.uid)||!id(target.cid)||target.uid===r.uid||!integer(target.generation)||target.generation<1)return error('target-unavailable');
 }
 // The BEFORE/AFTER triggers revalidate native life/epoch/owner/invite/CAS in
 // the same atomic INSERT. We never execute separate debit or membership writes.
 try{
  const changed=await db.prepare(`INSERT INTO xile_household_command_v1(id,actor_uid,actor_cid,actor_generation,epoch,request_id,kind,subject,target_uid,target_cid,target_generation,expected_revision,payload,created_ms)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(key,...params(r),q.requestId,q.action,q.subject,target?.uid??null,target?.cid??null,target?.generation??null,q.expectedRevision,payload,now).run();
  if(changed?.success!==true||changed.meta?.changes!==1)throw Error('unconfirmed');
 }catch{
  old=await prior();if(old)return replay(old);
  return error('consent-or-version-conflict');
 }
 const fresh=await membershipView(db,actor);if(!fresh||fresh.scope!==q.scope)return error('formal-life-changed');
 return {status:200,value:{...fresh,replayed:false}};
}
const headers={'Cache-Control':'private, no-store',Vary:'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(q,status=200)=>Response.json(q,{status,headers});
export async function fetchFormalHouseholdMembership(request,env,authorize){
 const u=new URL(request.url),origin=request.headers.get('origin'),site=request.headers.get('sec-fetch-site');
 if(u.protocol!=='https:'||![membershipPath,membershipPath+'/page',membershipPath+'/panel.js'].includes(u.pathname)||u.search||u.hash||env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||
  env.WORLD63_HOUSEHOLD_REGISTRY!=='consent-v1'||typeof authorize!=='function'||
  origin&&origin!==u.origin||site&&site!=='same-origin'&&!(site==='none'&&u.pathname!==membershipPath))return json({ok:false,error:'unavailable'},404);
 let actor;try{actor=await authorize(request,env)}catch{return json({ok:false,error:'unavailable'},404)}if(!id(actor))return json({ok:false,error:'unavailable'},404);
 if(u.pathname!==membershipPath){
  if(request.method!=='GET')return json({ok:false,error:'unsupported'},405);
  const html=u.pathname.endsWith('/page');
  return new Response(html?membershipPage:membershipPanelJS,{headers:{...headers,'Content-Type':html?'text/html; charset=utf-8':'application/javascript; charset=utf-8',
   'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
 }
 if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return json({ok:false,error:'unavailable'},404);

 try{
  if(request.method==='GET'){
   const q=await membershipView(env.XILE_DB,actor);
   return q&&await authorize(request,env)===actor?json(q):json({ok:false,error:'unavailable'},409);
  }
  if(request.method!=='POST')return json({ok:false,error:'unsupported'},405);
  if(origin!==u.origin||!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return json({ok:false,error:'invalid-origin'},403);
  const text=await request.text();if(text.length>4096)return json({ok:false,error:'too-large'},413);
  let data;try{data=JSON.parse(text)}catch{return json({ok:false,error:'invalid-command'},400)}if(await authorize(request,env)!==actor)return json({ok:false,error:'unavailable'},404);
  const result=await executeMembershipCommand(env.XILE_DB,actor,data);return json(result.value,result.status);
 }catch{return json({ok:false,error:'registry-unavailable'},503)}
}
