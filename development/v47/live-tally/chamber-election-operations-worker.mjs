import {WorkerEntrypoint} from 'cloudflare:workers';
import {createOfficialChamberRuntime} from './official-chamber-runtime.mjs';
import {createPartyRegistrar,listRegisteredParties} from './chamber-party-registry.mjs';
import {createChamberElectionService} from './chamber-election-service.mjs';

const hidden=()=>new Response(null,{status:404});
const data=(s)=>{if(typeof s!=='string')throw Error('missing server configuration');return JSON.parse(s);};
const bytes=s=>{if(typeof s!=='string'||s.length!==64||!/^[a-f0-9]+$/.test(s))throw Error('missing chamber authority key');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16));};
// All methods require private Cloudflare service bindings. The hostname surface
// is deliberately closed; only the Pages Worker supplies its authenticated UID.
function build(env){
 if(env.XILE_CHAMBER_ENABLED!=='1'||!env.WORLD||!env.CHAMBER_SIGNED_DATA||!env.CHAMBER_PRINCIPALS)throw Error('chamber-disabled');
 const proof=env.CHAMBER_SIGNED_DATA,person=env.CHAMBER_PRINCIPALS,db=env.WORLD;
 const runtime=createOfficialChamberRuntime({db,enabled:true,approvedPolicy:data(env.CHAMBER_POLICY_JSON),
  approvalKeys:data(env.CHAMBER_MAP_APPROVAL_KEYS_JSON),releaseKeys:data(env.CHAMBER_SLATE_KEYS_JSON),
  actorTagKey:bytes(env.CHAMBER_ACTOR_TAG_SECRET),votingTagKey:bytes(env.CHAMBER_VOTING_TAG_SECRET),memberTagKey:bytes(env.CHAMBER_MEMBER_TAG_SECRET),
  readApprovedRoster:q=>proof.readApprovedRoster(q),readPlayerIdentities:q=>proof.readPlayerIdentities(q),
  readNpcIdentities:q=>proof.readNpcIdentities(q),readAffiliation:q=>proof.readAffiliation(q),
  authenticate:s=>person.authenticate(s),readProof:q=>proof.readProof(q),readReleasePin:q=>proof.readReleasePin(q),
  readPrivatePackage:q=>proof.readPrivatePackage(q),readNationalStation:q=>proof.readNationalStation(q),
  readServerUtcMs:async()=>{const w=await db.prepare('SELECT server_ms FROM xile_world_now').first();return w?.server_ms;}
 });
 const npc=env.CHAMBER_SIGNED_NPC_QUEUE;
 const runNpcAttendance=npc?async({contestId,currentMs,closesAtMs,clock,maxNpc,cast})=>{
  // The verified queue only returns completed service whose slot is due.
  // An arrival is neither a ballot nor a certification. Jobs must retry with
  // the same nonce/request ID and never be accepted at or after DB cutoff.
  const jobs=await npc.claimReady({contestId,currentMs,closesAtMs,clock,limit:maxNpc});
  if(!Array.isArray(jobs)||jobs.length>maxNpc)throw Error('npc-queue-bound');
  for(const job of jobs){
   if(!job||typeof job.jobId!=='string'||typeof job.token!=='string'||!job.ballot||
    !Number.isSafeInteger(job.completedServiceMs)||job.completedServiceMs>currentMs||job.completedServiceMs>=closesAtMs)throw Error('unverified-npc-service-slot');
   const s=await person.npcSessionFromQueueToken({contestId,token:job.token,jobId:job.jobId});
   if(!s)throw Error('npc-session-missing');
   const result=await cast(job.ballot,s);
   await npc.recordAttempt({contestId,jobId:job.jobId,accepted:result.ok===true,
    retry:result.code==='POLLING_STATION_MINUTE_FULL',code:result.ok?'ACCEPTED':result.code??'REJECTED'});
  }
  return {attempted:jobs.length};
 }:undefined;
 return createChamberElectionService({db,runtime,ownerUid:env.XILE_OWNER_UID,
  readPlayerSession:uid=>person.gameSessionForVerifiedSiteUid(uid),
  readFrozenProposal:id=>proof.readFrozenProposal(id),readPublicScope:q=>proof.readPublicScope(q),runNpcAttendance});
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
 async publish(id,uid){return build(this.env).publish(id,uid);}
}
export default {fetch:hidden,scheduled(_controller,env,ctx){
 if(env.XILE_CHAMBER_ENABLED==='1')ctx.waitUntil(build(env).tick({maxStations:8,maxNpc:40}));
}};
