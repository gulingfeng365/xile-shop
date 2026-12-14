import {WorkerEntrypoint} from 'cloudflare:workers';
import {createOfficialChamberRuntime} from './official-chamber-runtime.mjs';
import {createPartyRegistrar,listRegisteredParties} from './chamber-party-registry.mjs';
import {createNpcPartyPolicyAuthority,scoreVerifiedNpcQueueChoice} from './official-npc-party-policy.mjs';
import {createChamberElectionService} from './chamber-election-service.mjs';

import {formalOwnerControls} from './formal-contest-owner-controls.mjs';
const controls=env=>env.XILE_FORMAL_OWNER_CONTROLS==='1'?formalOwnerControls({db:env.WORLD,ownerUid:env.XILE_OWNER_UID,
 readPlayerSession:id=>env.CHAMBER_PRINCIPALS.gameSessionForVerifiedSiteUid(id)}):null;
import {createOwnerReviewedTerritoryDirectory} from './official-owner-territory-directory.mjs';
function ownerDirectory(env){
 if(env.XILE_CHAMBER_TERRITORY_MODE!=='site-owner-machine-v1')return null;
 const raw=data(env.CHAMBER_MACHINE_TERRITORY_KEYS_JSON);
 if(!Array.isArray(raw)||!raw.length||raw.length>32)throw Error('chamber-machine-territory-trust-unbound');
 const keys=new Map(raw.map(k=>[k?.id,k]));
 if(keys.size!==raw.length||raw.some(k=>typeof k?.id!=='string'||!Number.isSafeInteger(k.notBeforeUtcMs)||!Number.isSafeInteger(k.notAfterUtcMs)||k.notAfterUtcMs<=k.notBeforeUtcMs||!k.publicKey))
  throw Error('invalid-machine-territory-keys');
 const world=env.WORLD;
 const readServerUtcMs=async()=>(await world.prepare('SELECT server_ms FROM xile_world_now').first())?.server_ms;
 const verifyMachineAttestation=async({keyId,message,signature})=>{
  const k=keys.get(keyId),now=await readServerUtcMs();
  if(!Number.isSafeInteger(now)||!k||now<k.notBeforeUtcMs||now>=k.notAfterUtcMs||k.revoked===true)return false;
  try{
   const sig=Uint8Array.from(signature.match(/../g),x=>parseInt(x,16));
   return await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify']),sig,message);
  }catch{return false;}
 };
 return createOwnerReviewedTerritoryDirectory({db:world,ownerUid:env.XILE_OWNER_UID,readServerUtcMs,verifyMachineAttestation});
}
const hidden=()=>new Response(null,{status:404});
const data=(s)=>{if(typeof s!=='string')throw Error('missing server configuration');return JSON.parse(s);};
const bytes=s=>{if(typeof s!=='string'||s.length!==64||!/^[a-f0-9]+$/.test(s))throw Error('missing chamber authority key');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));};
// All methods require private Cloudflare service bindings. The hostname surface
// is deliberately closed; only the Pages Worker supplies its authenticated UID.
function build(env){
 if(env.XILE_CHAMBER_ENABLED!=='1'||!env.WORLD||!env.CHAMBER_SIGNED_DATA||!env.CHAMBER_PRINCIPALS)throw Error('chamber-disabled');
 const proof=env.CHAMBER_SIGNED_DATA,person=env.CHAMBER_PRINCIPALS,db=env.WORLD;
 const territoryDirectory=ownerDirectory(env);
 const runtime=createOfficialChamberRuntime({db,enabled:true,approvedPolicy:data(env.CHAMBER_POLICY_JSON),
  ...(territoryDirectory?{territoryDirectory}:{approvalKeys:data(env.CHAMBER_MAP_APPROVAL_KEYS_JSON)}),releaseKeys:data(env.CHAMBER_SLATE_KEYS_JSON),
  actorTagKey:bytes(env.CHAMBER_ACTOR_TAG_SECRET),votingTagKey:bytes(env.CHAMBER_VOTING_TAG_SECRET),memberTagKey:bytes(env.CHAMBER_MEMBER_TAG_SECRET),
  readApprovedRoster:q=>proof.readApprovedRoster(q),readPlayerIdentities:q=>proof.readPlayerIdentities(q),
  readNpcIdentities:q=>proof.readNpcIdentities(q),readAffiliation:q=>proof.readAffiliation(q),
  authenticate:s=>person.authenticate(s),readProof:q=>proof.readProof(q),readReleasePin:q=>proof.readReleasePin(q),
  readPrivatePackage:q=>proof.readPrivatePackage(q),readNationalStation:q=>proof.readNationalStation(q),
  readServerUtcMs:async()=>{const w=await db.prepare('SELECT server_ms FROM xile_world_now').first();return w?.server_ms;}
 });
 const npc=env.CHAMBER_SIGNED_NPC_QUEUE;
 async function pinnedNpcPartyPolicy(contestId){
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const installed=await primary.prepare("SELECT 1 present FROM sqlite_master WHERE name='xile_npc_party_policy_pin' AND type='table'").first();
  if(!installed)return null;
  const exists=await primary.prepare("SELECT 1 present FROM xile_npc_party_policy_pin WHERE contest_id=? AND kind='parliamentary'").bind(contestId).first();
  if(!exists)return null;
  if(!env.CHAMBER_NPC_PARTY_KEYS_JSON||!env.CHAMBER_SIGNED_DATA?.readPinnedNpcPoliticalProfile)
   throw Error('signed-npc-party-provider-unbound');
  const authority=createNpcPartyPolicyAuthority({db,keys:data(env.CHAMBER_NPC_PARTY_KEYS_JSON),ownerUid:env.XILE_OWNER_UID,
   readCurrentUtcMs:async()=>{const row=await primary.prepare('SELECT server_ms FROM xile_world_now').first();return row?.server_ms;},
   readFrozenBasis:(id)=>runtime.npcPartyBasis(id),readPrivatePackage:x=>proof.readPrivatePackage(x)});
  const pin=await authority.read(contestId);
  if(!pin)throw Error('npc-party-policy-pin-disappeared');
  return pin;
 }
 const runNpcAttendance=npc?async({contestId,currentMs,closesAtMs,clock,maxNpc,cast})=>{
  // The verified queue only returns completed service whose slot is due.
  // An arrival is neither a ballot nor a certification. Jobs must retry with
  // the same nonce/request ID and never be accepted at or after DB cutoff.
  const policy=await pinnedNpcPartyPolicy(contestId);
  const jobs=await npc.claimReady({contestId,currentMs,closesAtMs,clock,limit:maxNpc});
  if(!Array.isArray(jobs)||jobs.length>maxNpc)throw Error('npc-queue-bound');
  for(const job of jobs){
   if(!job||typeof job.jobId!=='string'||typeof job.token!=='string'||(!policy&&!job.ballot)||
    !Number.isSafeInteger(job.completedServiceMs)||job.completedServiceMs>currentMs||job.completedServiceMs>=closesAtMs)throw Error('unverified-npc-service-slot');
   const s=await person.npcSessionFromQueueToken({contestId,token:job.token,jobId:job.jobId});
   if(!s)throw Error('npc-session-missing');
   // A choice score does not alter this already verified attendance slot.
   // The generic runtime still checks identity, rules and signature at cast.
   const ballot=policy?(await scoreVerifiedNpcQueueChoice({authority:policy,job,session:s,
     readFrozenProfile:x=>proof.readPinnedNpcPoliticalProfile(x)})).ballot:job.ballot;
   const result=await cast(ballot,s);
   await npc.recordAttempt({contestId,jobId:job.jobId,accepted:result.ok===true,
    retry:result.code==='POLLING_STATION_MINUTE_FULL',code:result.ok?'ACCEPTED':result.code??'REJECTED'});
  }
  return {attempted:jobs.length};
 }:undefined;
 return createChamberElectionService({db,runtime,ownerUid:env.XILE_OWNER_UID,
  readPlayerSession:uid=>person.gameSessionForVerifiedSiteUid(uid),
  readFrozenProposal:id=>proof.readFrozenProposal(id),readPublicScope:q=>proof.readPublicScope(q),runNpcAttendance,ownerControls:controls(env)});
}
export class ChamberElectionOperations extends WorkerEntrypoint {
 fetch(){return hidden();}
 async snapshot(tier,uid){return build(this.env).snapshot(tier,uid);}
 async progress(id){return build(this.env).progress(id);}
 async cast(id,input,uid){return build(this.env).cast(id,input,uid);}
 async registerParty(input,uid){
  const env=this.env;if(!env.WORLD||!env.CHAMBER_PRINCIPALS)throw Error('party-registrar-unbound');
  return createPartyRegistrar({db:env.WORLD,readPlayerSession:id=>env.CHAMBER_PRINCIPALS.gameSessionForVerifiedSiteUid(id)})(input,uid);
 }
 async partyDirectory(){return listRegisteredParties(this.env.WORLD);}
 async registerMachineAttestedTerritory(expectedRoot,uid){
  const env=this.env;
  if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID||
    !await env.CHAMBER_PRINCIPALS?.gameSessionForVerifiedSiteUid(uid))return {ok:false,status:404,code:'NOT_FOUND'};
  const directory=ownerDirectory(env);
  if(!directory)return {ok:false,status:503,code:'OWNER_TERRITORY_MODE_DISABLED'};
  const material=env.CHAMBER_OWNER_TERRITORY_MATERIAL;
  if(typeof material?.issuePinnedTerritory!=='function')return {ok:false,status:503,code:'OWNER_TERRITORY_MATERIAL_UNBOUND'};
  const input=await material.issuePinnedTerritory(expectedRoot);
  if(input?.root!==expectedRoot)return {ok:false,status:409,code:'OWNER_TERRITORY_ROOT_MISMATCH'};
  return directory.register(input);
 }
 async ownerContests(uid){return controls(this.env)?.list('parliamentary',uid)??{ok:false,status:503,code:'FORMAL_OWNER_CONTROLS_DISABLED'};}
 async ownerAction(input,uid){
  if(input?.kind!=='parliamentary')return {ok:false,status:400,code:'INVALID_CONTEST'};
  return controls(this.env)?.change(input,uid)??{ok:false,status:503,code:'FORMAL_OWNER_CONTROLS_DISABLED'};
 }
 async publish(id,uid){return build(this.env).publish(id,uid);}
}
export default {fetch:hidden,scheduled(_controller,env,ctx){
 if(env.XILE_CHAMBER_ENABLED==='1')ctx.waitUntil(build(env).tick({maxStations:8,maxNpc:40}));
}};
