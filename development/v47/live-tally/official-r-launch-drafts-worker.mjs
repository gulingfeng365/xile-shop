// Private Workers binding XILE_OWNER_DRAFTS only. No public URL or previews.
// Bind only after all active and rollback Pages readers enforce the reserved
// namespace. The release process supplies an expiring, version-pinned
// attestation in private deployment configuration, never in a browser request.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {createNationalDraftService} from './official-r-launch-authoring.mjs';
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const h=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
async function currentUser(r,{XILE_DB}){
 const c=(r.headers.get('Cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-xile_session='));
 if(c.length!==1||!/^__Host-xile_session=[a-zA-Z0-9_-]{43}$/.test(c[0]))return null;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c[0].split('=')[1]));
 const tokenHash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
 const user=await XILE_DB.prepare(`SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id
  WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(tokenHash).first();
 return {user,tokenHash};
}
async function resolve(env){
 if(env?.ENVIRONMENT!=='production'||!h(env.XILE_PLAYER_ROLL_HMAC_HEX)||!h(env.XILE_PAGES_WORKER_SHA256)
  ||typeof env.XILE_DRAFT_QUARANTINE!=='string'||env.XILE_DRAFT_QUARANTINE.length>2048)
  throw Error('not-configured');
 const raw=Uint8Array.from(env.XILE_PLAYER_ROLL_HMAC_HEX.match(/../g),x=>parseInt(x,16));
 try{
  const playerRollKey=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return createNationalDraftService({env,currentUser,playerRollKey,workerSha256:env.XILE_PAGES_WORKER_SHA256,
    readQuarantine:()=>JSON.parse(env.XILE_DRAFT_QUARANTINE),async readVerifiedUploadedRoster(id){
    if(!env.V3_ORIGINAL_ROSTER?.readPrivatePackage)return null;
    const d=env.XILE_ELECTION_DB, row=await d.prepare("SELECT p.election_id AS id,p.manifest,a.manifest_digest AS authorityPin FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id WHERE p.election_id=? AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id)").bind(id).first();
    if(row?.id!==id||!h(row.manifest)||!h(row.authorityPin))return null;
    const [text,proof]=await Promise.all([env.V3_ORIGINAL_ROSTER.readPrivatePackage(row.manifest),env.V3_ORIGINAL_ROSTER.readUniquenessCertificate(id,row.manifest)]);
    if(typeof text!=='string'||proof?.id!==id||proof.manifest!==row.manifest)return null;
    const packageData=JSON.parse(text);
    if(packageData.id!==id||packageData.authorityPin!==row.authorityPin)return null;
    return {...row,verified:true};
   }});
 }finally{raw.fill(0);}
}
export default class NationalDrafts extends WorkerEntrypoint {
 async fetch(request){
  const url=new URL(request.url);
  if(url.pathname==='/__private/native-v3/draft'){
   if(url.origin!=='https://xn--fjqs1p.shop'||url.search||request.method!=='POST')return deny();
   try{
    const payload=await request.text();if(payload.length>8192)return deny();
    const form=JSON.parse(payload);
    const original=new Request('https://xn--fjqs1p.shop/api/elections/referendum',{method:'POST',headers:request.headers});
    return Response.json(await (await resolve(this.env)).createNativeV3Draft(original,form),{headers:{'cache-control':'private,no-store'}});
   }catch(e){
    const m=String(e?.message??e);
    const code=m.match(/private-draft:([a-z0-9-]{3,80})/i)?.[1]??(/private draft rejected/i.test(m)?'integrity-guard':/foreign key/i.test(m)?'schema-reference':/D1_ERROR/i.test(m)?'database-write':'internal');
    return Response.json({code},{status:code==='owner-session-required'?403:code==='invalid-future-world-window'?409:503,headers:{'cache-control':'private,no-store'}});
   }
  }
  try{return await (await resolve(this.env)).handle(request)??deny();}catch{return deny();}
 }
 // Never exposed through fetch. Restrict service bindings to the national
 // authority and its single-owner review service, not arbitrary game clients.
 async readBoundDraft(id){
  try{return await (await resolve(this.env)).readBoundDraft(id);}catch{return null;}
 }
}

// Read-only service binding for the world and Pages proof verifiers. It
// cannot create drafts, even via a service-bound HTTP request.
export class C38DraftReader extends WorkerEntrypoint {
 async fetch(){return deny();}
 async readBoundDraft(id){
  try{return await (await resolve(this.env)).readBoundDraft(id);}catch{return null;}
 }
}

import {WorkflowEntrypoint} from 'cloudflare:workers';
export class C38ActualOwnerReschedule extends WorkflowEntrypoint {
 async run(event,step){return await step.do('Persist the actual authorized reschedule',async()=>{
  if(event.instanceId!=='verified-owner-1723')throw Error('not-approved-operation');
  return (await resolve(this.env)).rescheduleVerifiedOwnerMessage();
 });}
}

export class C38V3NativeDraftWriter extends WorkerEntrypoint {
 async fetch(){return deny();}
 async createFromOriginalForm(request,form){
  if(!(request instanceof Request)||arguments.length!==2)throw Error('one original authenticated submission required');
  return (await resolve(this.env)).createNativeV3Draft(request,form);
 }
}
