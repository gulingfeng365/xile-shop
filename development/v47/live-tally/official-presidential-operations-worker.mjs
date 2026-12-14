import {WorkerEntrypoint} from 'cloudflare:workers';
import {createPresidentialBallotService} from './official-presidential-signed-ballot.mjs';
import {createNpcPartyPolicyAuthority,scoreVerifiedNpcQueueChoice} from './official-npc-party-policy.mjs';
import {formalOwnerControls} from './formal-contest-owner-controls.mjs';
const controls=env=>env.XILE_FORMAL_OWNER_CONTROLS==='1'?formalOwnerControls({db:env.WORLD,ownerUid:env.XILE_OWNER_UID,
 readPlayerSession:id=>env.PRESIDENTIAL_PRINCIPALS.gameSessionForVerifiedSiteUid(id)}):null;
const denied=()=>new Response(null,{status:404});
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
function services(env){
 if(env.XILE_PRESIDENTIAL_ENABLED!=='1'||!env.WORLD||!env.PRESIDENTIAL_SIGNED_DATA||!env.PRESIDENTIAL_PRINCIPALS)
  throw Error('presidential-not-released');
 const db=env.WORLD,ownerUid=env.XILE_OWNER_UID,proof=env.PRESIDENTIAL_SIGNED_DATA,people=env.PRESIDENTIAL_PRINCIPALS;
 const one=(text,...args)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(text).bind(...args).first();
 const readCurrentUtcMs=async()=>(await one('SELECT server_ms FROM xile_world_now'))?.server_ms;
 const readPrivatePackage=x=>proof.readPrivatePackage(x);
 const service=createPresidentialBallotService({db,ownerUid,keys:JSON.parse(env.PRESIDENTIAL_BALLOT_KEYS_JSON),readCurrentUtcMs,readPrivatePackage,
  readVerifiedMember:x=>proof.readVerifiedPresidentialMember(x),ownerControls:controls(env)});
 return {db,ownerUid,proof,people,service,readPrivatePackage,readCurrentUtcMs};
}
// Public Pages resolves authentication/origin itself; hostname fetch is closed.
export class PresidentialElectionOperations extends WorkerEntrypoint{
 fetch(){return denied();}
 async ownerContests(uid){return controls(this.env)?.list('presidential',uid)??{ok:false,status:503,code:'FORMAL_OWNER_CONTROLS_DISABLED'};}
 async ownerAction(input,uid){
  if(input?.kind!=='presidential')return {ok:false,status:400,code:'INVALID_CONTEST'};
  return controls(this.env)?.change(input,uid)??{ok:false,status:503,code:'FORMAL_OWNER_CONTROLS_DISABLED'};
 }
 async snapshot(){return services(this.env).service.list();}
 async castPlayer(contestId,input,verifiedSiteUid){
  const {service,people}=services(this.env);
  return service.cast(contestId,input,await people.gameSessionForVerifiedSiteUid(verifiedSiteUid));
 }
 async castNpcFromVerifiedQueue({contestId,jobId,queueToken}={}){
  const env=this.env,{db,ownerUid,proof,people,service,readPrivatePackage,readCurrentUtcMs}=services(env);
  if(!ID.test(contestId??'')||!ID.test(jobId??'')||typeof queueToken!=='string'||queueToken.length>256||!queueToken||
   !env.PRESIDENTIAL_NPC_PARTY_KEYS_JSON||!env.PRESIDENTIAL_SIGNED_NPC_QUEUE)throw Error('presidential-npc-queue-required');
  const policyAuth=createNpcPartyPolicyAuthority({db,keys:JSON.parse(env.PRESIDENTIAL_NPC_PARTY_KEYS_JSON),ownerUid,
   readCurrentUtcMs,readPrivatePackage,readFrozenBasis:(id,k)=>service.readNpcPartyBasis(id,k)});
  const basis=await service.readNpcPartyBasis(contestId,'presidential');
  const authority=await policyAuth.read(contestId,'presidential');
  if(!authority||!basis)throw Error('presidential-npc-policy-unpinned');
  const job=await env.PRESIDENTIAL_SIGNED_NPC_QUEUE.readVerifiedCompletion({contestId,jobId,queueToken});
  if(job?.contestId!==contestId||job.jobId!==jobId||!Number.isSafeInteger(job.completedUtcMs)||job.completedUtcMs<basis.opensAtUtcMs||job.completedUtcMs>=basis.closesAtUtcMs||job.completedUtcMs>await readCurrentUtcMs())
   throw Error('presidential-attendance-unverified');
  const session=await people.npcSessionFromQueueToken({contestId,token:queueToken,jobId});
  const pick=await scoreVerifiedNpcQueueChoice({authority,job,session,readFrozenProfile:x=>proof.readPinnedNpcPoliticalProfile(x)});
  // The service rechecks the candidate list, one vote per person and the
  // authoritative presidential opening/closing time before accepting.
  return service.cast(contestId,pick.ballot,session);
 }
}
export default {fetch:denied};
