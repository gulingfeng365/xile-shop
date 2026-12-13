// Offline synthetic workerd proof only. Never route to a live player request.
// The harness injects a single trusted immutable test range. It does not send a
// voter roster or expected ballot counts to the isolate. No D1, network or LLM.
import {createHash} from 'node:crypto';
import {createPopulation,SCHEMA} from './pop.mjs';
import {derive,rules} from './vote.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const hash=o=>sha(JSON.stringify(o));
function check(ok){if(!ok)throw Error('isolated shard mismatch')}
export default {fetch(req,env){
 const spec=env.FIXTURE;
 if(req.method!=='POST'||req.url!=='https://capacity.invalid/replay'||!spec)return new Response(null,{status:404});
 const {part,meta,profile,policy}=JSON.parse(spec);
 check(meta.scope==='isolated'&&meta.chunkSize===50000&&meta.npcSize===25000000&&meta.policyDigest===hash(policy)&&meta.profileDigest===hash(profile));
 check(profile.schema===SCHEMA&&profile.seed==='xile-v1'&&profile.size===37881356);
 const {ordinal,first,lastExclusive,sourceFirstIndex:start,sourceLastIndexExclusive:end}=part;
 check([ordinal,first,lastExclusive,start,end].every(Number.isSafeInteger));
 check(ordinal>=0&&ordinal<500&&first===ordinal*50000&&lastExclusive===first+50000);
 check(start>=0&&end<=profile.size&&end-start>=50000&&end-start<=80000);
 const {seed,size,epochMs}=profile,pop=createPopulation({size,seed,epochMs,districtCount:8});
 const {id,seed:voteSeed,worldMs,question}=policy.charter;
 const charter=rules({population:pop,kind:'referendum',id,seed:voteSeed,worldMs,question,quorumBp:0});
 check(hash(charter)===hash(policy.charter)&&pop.fingerprint===profile.fingerprint);
 const {explain}=derive(charter),roll=new Uint8Array(8*50000),votes=new Uint8Array(9*50000);
 const r=new DataView(roll.buffer),v=new DataView(votes.buffer);
 const counts={registered:0,yes:0,no:0,invalid:0,blank:0,notCast:0};
 let e=0,b=0,firstPN=0,lastPN=0;
 for(let i=start;i<end;i++){
   const p=pop.at(i,worldMs);
   if(p.tier!=='political')continue;
   const who=p.index+1;
   check(who===i+1&&who>lastPN&&p.registerable===(p.age>=18&&p.alive));
   if(!firstPN)firstPN=who;
   lastPN=who;
   r.setUint32(e,who,true);r.setUint8(e+4,p.age);r.setUint8(e+5,p.district);r.setUint8(e+6,p.station);r.setUint8(e+7,+p.registerable);
   e+=8;
   if(!p.registerable)continue;
   const t=Math.round(p.turnout*10000),z=Math.round(p.preference*100),pick=explain(who,t,z,p.party).pick;
   v.setUint32(b,who,true);v.setUint16(b+4,t,true);v.setInt8(b+6,z);v.setInt8(b+7,p.party);v.setInt8(b+8,pick);b+=9;
   counts.registered++;
   if(pick===-2)counts.notCast++;else if(pick===-1)counts.invalid++;else if(pick===0)counts.yes++;else if(pick===1)counts.no++;else throw Error('pick');
 }
 check(e===roll.length&&firstPN===part.firstMemberPN&&lastPN===part.lastMemberPN&&lastPN===end);
 return Response.json({manifestDigest:meta.digest,source:'political-npc',ordinal,first,lastExclusive,officialAgentCount:0,
   eligibilityRoot:sha(roll),ballotRoot:sha(votes.subarray(0,b)),runKey:'c38-m47-pn-v1-'+ordinal,counts});
}};
