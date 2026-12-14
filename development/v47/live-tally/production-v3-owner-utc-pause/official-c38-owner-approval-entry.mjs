// Production owner approval configuration. Signing remains gated by the
// existing live owner-session decision logic and independently verified roll.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {bindOwnerApprovalWorkerV2} from './official-owner-vetted-source.mjs';
const H=/^[a-f0-9]{64}$/,K=/^[A-Za-z0-9_-]{1,64}$/,D=/^[a-f0-9-]{36}$/;
const raw=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const need=(x,c)=>{if(!x)throw Error('c38-owner-config:'+c);};
const textPins=x=>{need(typeof x==='string'&&x.length<=16000,'pins');return JSON.parse(x);};
async function resolve(env){
 const e=env.XILE_C38_ROLL_EVIDENCE,v=env.XILE_PLAYER_ROLL_HMAC_HEX,p=env.XILE_C38_UNIQUENESS_PUB;
 need(['readPendingPackage','readPrivatePackage','readUniquenessCertificate'].every(k=>typeof e?.[k]==='function')&&
  typeof v==='string'&&H.test(v)&&typeof p==='string'&&H.test(p),'private-roll-bindings');
 const bytes=raw(v);let playerRollKey;
 try{playerRollKey=await crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);}finally{bytes.fill(0);}
 const trustedUniquenessKey=await crypto.subtle.importKey('raw',raw(p),'Ed25519',true,['verify']);
 return {publicPins:textPins(env.XILE_C38_CUSTODY_PINS),buildDigest:env.BUILD_DIGEST,
   playerRollKey,trustedUniquenessKey,approvers:textPins(env.XILE_C38_SNAPSHOT_PINS),
   readPendingPackage:id=>e.readPendingPackage(id),readPrivatePackage:d=>e.readPrivatePackage(d),
   readUniquenessCertificate:(id,root)=>e.readUniquenessCertificate(id,root)};
}
const nativeOwnerRouter=bindOwnerApprovalWorkerV2(resolve);
export default {...nativeOwnerRouter,async fetch(request,env){
 const url=new URL(request.url);if(url.pathname!=='/__private/native-v3/authority')return nativeOwnerRouter.fetch(request,env);
 if(url.origin!=='https://xn--fjqs1p.shop'||url.search||request.method!=='POST')return new Response(null,{status:404});
 try{
  const text=await request.text();if(text.length>1024)throw Error('invalid authority envelope');
  const p=JSON.parse(text);
  const original=new Request('https://xn--fjqs1p.shop/api/elections/referendum',{method:'POST',headers:request.headers});
  return await nativeOwnerRouter.approveNativeFromOriginalForm(original,env,p);
 }catch(e){
  const m=String(e?.message??e);
  const knownCustody = Object.freeze({
    'session':'owner-session-required','session-binding':'owner-session-required','current-owner':'owner-session-required',
    'native owner transport':'owner-request-invalid','private-config':'owner-configuration',
    'draft':'release-draft-ineligible','roster':'release-roster-ineligible',
    'native request differs from authenticated draft':'release-draft-binding-mismatch',
    'source roster proof unavailable':'source-roster-proof-unavailable',
    'new contest ends outside signed source window':'release-outside-signed-source-window',
    'native-clock-skew':'release-clock-skew','native-opening-window-elapsed':'opening-window-elapsed','state-changed':'release-state-changed','approval-changed':'release-approval-changed'
  });
  const short=m.startsWith('custody:')?m.slice(8):'';
  const code=m.match(/(?:native-v3-release|c38-v3-release-source|official-custody|owner-approval):([a-z0-9-]{3,80})/i)?.[1]??
    (Object.hasOwn(knownCustody,short)?knownCustody[short]:null)??
    (/D1_ERROR/i.test(m)?'database-write':/current-owner|session-binding/i.test(m)?'owner-session-required':/not-authorized/.test(m)?'release-proof-denied':'internal');
  return Response.json({code},{status:code==='owner-session-required'?403:503,headers:{'cache-control':'private,no-store'}});
 }
}};
export class C38OwnerKeyInspection extends WorkerEntrypoint {
 async fetch(){return new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});}
 // A fixed, non-approval-domain possession statement. No caller data and no
 // private export leaves this Worker. This does not approve or start any poll.
 async prove(){
  const e=this.env,p=e.OWNER_APPROVAL_ED25519_PKCS8,keyId=e.XILE_C38_OWNER_KEY_ID,version=e.CF_VERSION_METADATA?.id;
  need(arguments.length===0&&typeof keyId==='string'&&K.test(keyId)&&D.test(version??'')&&
   typeof p==='string'&&/^302e020100300506032b657004220420[a-f0-9]{64}$/.test(p),'owner-key-probe');
  const bytes=raw(p);let key;
  try{key=await crypto.subtle.importKey('pkcs8',bytes,'Ed25519',true,['sign']);}finally{bytes.fill(0);}
  const x=(await crypto.subtle.exportKey('jwk',key)).x;
  need(typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x),'ed25519-public-component');
  const pub=hex(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0)));
  const wire=new TextEncoder().encode(JSON.stringify(['xile-C38-owner-key-possession/1',keyId,version,pub]));
  return Object.freeze({keyId,version,publicKey:pub,signature:hex(await crypto.subtle.sign('Ed25519',key,wire))});
 }
}

import {WorkflowEntrypoint} from 'cloudflare:workers';
import {createOwnerVettedSourceV2} from './official-owner-vetted-source.mjs';
export class C38LivePublicationDiagnosis extends WorkflowEntrypoint {
 async run(event,step){return await step.do('Read actual signed draft prerequisites',async()=>{
 const id='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
 const safe=e=>{const s=String(e?.message||'');return /^[a-z0-9:-]{1,90}$/.test(s)?s:'unexpected-runtime-error';};
 let d;try{d=await createOwnerVettedSourceV2({...await resolve(this.env),env:this.env});}catch(e){return {configuration:safe(e)};}
 const checks={draft:()=>d.readBoundDraft(id),clock:()=>d.readClock(),source:()=>d.readVettedSource(id),rosters:()=>d.readVerifiedRosters(id)};
 return Object.fromEntries(await Promise.all(Object.entries(checks).map(async ([k,f])=>{try{await f();return [k,'ok'];}catch(e){return [k,safe(e)];}})));
 });}
}

export class C38ExactOwnerChatApproval extends WorkflowEntrypoint {
 async run(event,step){return step.do('Verify recorded owner authorization and sign the exact prepared release',async()=>{
  need(event.instanceId==='verified-owner-only-1915','wrong-approved-operation');
  const r=await bindOwnerApprovalWorkerV2(resolve).approveRescheduledFromOwnerChat(this.env);
  const x=await r.json();
  need(x.id==='c38-ref-0fdd478a-4707-403d-9799-46f222f51564'&&x.approved===true&&H.test(x.reviewDigest),'unconfirmed-grant');
  return {id:x.id,approved:true,reviewDigest:x.reviewDigest,published:false,authorizationChannel:'verified-owner-chat'};
 });}
}

import {authenticateRescheduledOwnerChat} from './official-owner-approval-worker.mjs';
import {createOwnerVettedSourceV2 as vetted} from './official-owner-vetted-source.mjs';
import {createOfficialOwnerCustodyV2 as makeReleaseCustody} from './official-custody-v2.mjs';
import {createPrimaryOwnerGrantReaderV2 as latestGrant} from './official-owner-grant.mjs';
import {bindNationalEvidence as bindPublication} from './official-r-launch-world.mjs';
import {createNpcV2PresetAuthority as presetReader} from './npc-v2-snapshot-authority.mjs';
import {createLifecycleGate as lifecycleGate} from './official-r-launch-lifecycle.mjs';
import {createOfficialCrosswalkJournal as crosswalkJournal} from './official-c38-crosswalk-journal.mjs';
const PUB_ID='c38-ref-0fdd478a-4707-403d-9799-46f222f51564',FINAL_INSTANCE='verified-owner-publish-1915';
export class C38ExactProvenancedPublication extends WorkflowEntrypoint {
 async run(event,step){
  need(event.instanceId===FINAL_INSTANCE,'wrong-publication-operation');
  const env=this.env,db=typeof env.XILE_ELECTION_DB.withSession==='function'?env.XILE_ELECTION_DB.withSession('first-primary'):env.XILE_ELECTION_DB;
  const readSeal=()=>db.prepare("SELECT s.election_id id,s.plan_digest,e.opens_at,e.closes_at FROM xile_ref_publication_seal s JOIN civic_elections e ON e.id=s.election_id WHERE e.id=?").bind(PUB_ID).first();
  const old=await step.do('Check exact real publication state',readSeal);
  if(old)return {id:PUB_ID,published:true,planDigest:old.plan_digest,opensAt:old.opens_at,closesAt:old.closes_at};
  await step.do('Verify signed roll and attest the recorded owner decision',{retries:{limit:45,delay:'2 minutes',backoff:'constant'},timeout:'4 minutes'},async()=>{
   await authenticateRescheduledOwnerChat(env,PUB_ID);
   const pkg=await env.XILE_C38_ROLL_EVIDENCE.readPendingPackage(PUB_ID);
   need(pkg?.id===PUB_ID&&H.test(pkg.manifest),'signed-roll-not-yet-ready');
   const r=await bindOwnerApprovalWorkerV2(resolve).approveRescheduledFromOwnerChat(env),x=await r.json();
   need(x.id===PUB_ID&&x.approved===true&&H.test(x.reviewDigest),'unconfirmed-grant');
   return {id:PUB_ID,approved:true,reviewDigest:x.reviewDigest};
  });
  await step.do('Attest actual signed polling-station crosswalk',{retries:{limit:3,delay:'12 seconds',backoff:'constant'},timeout:'3 minutes'},async()=>{
   await authenticateRescheduledOwnerChat(env,PUB_ID);
   const a=await env.XILE_C38_CROSSWALK_REGISTRAR.attest(PUB_ID);
   need(a?.id===PUB_ID&&a.verified===true&&a.stations===1024&&H.test(a.directoryRoot),'crosswalk-not-verified');
   return {id:PUB_ID,stations:a.stations,directoryRoot:a.directoryRoot};
  });
  return step.do('Publish through the formal verified production repository',{retries:{limit:3,delay:'12 seconds',backoff:'constant'},timeout:'5 minutes'},async()=>{
   const done=await readSeal();
   if(done)return {id:PUB_ID,published:true,planDigest:done.plan_digest,opensAt:done.opens_at,closesAt:done.closes_at};
   await authenticateRescheduledOwnerChat(env,PUB_ID);
   const conf=await resolve(env),v=await vetted({...conf,env}),W=env.XILE_C38_WORLD_EXPORT,clock=v.readClock;
   const custody=await makeReleaseCustody({env,publicPins:conf.publicPins,buildDigest:conf.buildDigest,readCurrentGrant:latestGrant(env)});
   const life=lifecycleGate({env,lifecycleAuthority:{keyId:env.XILE_C38_ORIGIN_KID,publicKey:env.XILE_C38_ORIGIN_PUB,
    readCoverage:q=>W.readCoverage(q),readBinding:q=>W.readBinding(q)}});
   const walk=crosswalkJournal({db:env.XILE_ELECTION_DB,pins:JSON.parse(env.XILE_C38_STATION_PINS)});
   const pub=bindPublication({env,inputs:{readClock:clock,civic:id=>v.readBoundDraft(id)}, ...conf,...custody,
    readApprovedPreset:presetReader({db:env.XILE_ELECTION_DB,approvers:conf.approvers,readClock:clock,readUtcNow:()=>Date.now()}),
    readApprovedCrosswalk:x=>walk.readApprovedCrosswalk(x),verifyReleaseLifecycle:async(f,a)=>{
     const l=await db.prepare('SELECT lifecycle_digest FROM xile_ref_national_lifecycle WHERE election_id=? AND basis_digest=?')
      .bind(PUB_ID,f.basisDigest).first();
     need(H.test(l?.lifecycle_digest),'missing-frozen-lifecycle');
     return life.verify(f,await v.readBoundDraft(PUB_ID),{storedDigest:l.lifecycle_digest,authority:a});
    }});
   const token=Object.freeze({}),authorize=cap=>cap===token?authenticateRescheduledOwnerChat(env,PUB_ID):null;
   const writer=await pub.publisherForContest({id:PUB_ID,authorize,ownerUid:env.XILE_OWNER_UID});
   const result=await writer.publish(PUB_ID,token);
   need(result?.published===true&&result.id===PUB_ID,'publication-rejected:'+String(result?.blockers?.join(',')||'unknown').slice(0,160));
   const confirmed=await readSeal();need(confirmed?.id===PUB_ID&&H.test(confirmed.plan_digest),'seal-readback-missing');
   return {id:PUB_ID,published:true,planDigest:confirmed.plan_digest,opensAt:confirmed.opens_at,closesAt:confirmed.closes_at};
  });
 }
}

export class C38MoveAuthorizedToMixed extends WorkflowEntrypoint{
 async run(event,step){return step.do('Publish the exact previously authorized in-game referendum',async()=>{
  const id='c38-ref-0fdd478a-4707-403d-9799-46f222f51564';
  need(event.instanceId==='owner-authorized-mixed-1915','wrong instance');
  await authenticateRescheduledOwnerChat(this.env,id);
  const r=await this.env.XILE_MIXED_AUTHORIZED_RELEASE.release(id);
  need(r?.id==='ref-0fdd478a-4707-403d-9799-46f222f51564'&&r.published_at&&r.opens_at==='2026-12-14T11:15:00.000Z','missing mixed publication evidence');
  return r;
 });}
}

export class C38V3NativeOwnerAuthority extends WorkerEntrypoint {
 async fetch(){return new Response(null,{status:404,headers:{'cache-control':'no-store'}});}
 async authorizeOriginalForm(request,proof){
   if(!(request instanceof Request)||arguments.length!==2)throw Error('one original owner form request required');
   const response=await bindOwnerApprovalWorkerV2(resolve).approveNativeFromOriginalForm(request,this.env,proof);
   return response.json();
 }
}
