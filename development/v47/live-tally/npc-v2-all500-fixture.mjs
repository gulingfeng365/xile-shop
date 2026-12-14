// Synthetic, local-only. Run: node --max-old-space-size=96 npc-v2-shard-stream-bench.mjs --start=0 --count=2
// Shares the original benchmark's frozen inputs and receipt format, but streams one profile at a time.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ISSUE_AXES,NPC_POLITICAL_PROFILE_VERSION as version} from './npc-political-profile.mjs';
import {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt} from './npc-political-v2-receipt.mjs';

const scope='fictional-npc-only',topology={population:25_000_000,shardSize:50_000,shards:500};
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const mix=x=>{x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;};
function pin(s){return sha(['xile-npc-v2-local-synthetic-bench/1',s]);}
const t=1798103607942;
const preset={contestId:'bench-synthetic-v2-500',registry:pin('registry'),snapshotRoot:pin('snapshot'),identityRoot:pin('identity'),
 population:topology.population,frozenWorldMs:t,version,memoryRoot:pin('memory'),authorityPin:pin('authority'),
 proposalText:'离线测试：16 轴合成政策，不是正式公投。',seed:pin('replay-fixture-only'),
 effects:ISSUE_AXES.map((axis,i)=>({axis,change:[1,-2,-1,2][i%4],verified:true}))};
const {commitment}=await canonicalNpcV2Preset(preset);
export const frozen={...preset,commitment};
const jobs=['制造','教育','公共交通','临床','研究','零售','建筑','软件','退休','农业','法律','物流'];
const parties=Array.from({length:17},(_,i)=>Object.freeze({scope:'fictional-party',identificationBp:(i*617)%10001,
 affinity:Object.freeze(Object.fromEntries(ISSUE_AXES.map((key,j)=>[key,(mix(i*73+j)%18001)-9000])))}));
const vals=Array.from({length:97},(_,i)=>Object.freeze({scope:'fictional-values',danmeiAffinity:mix(i+201)%10001,
 creativeFreedom:mix(i+402)%10001,socialProgress:mix(i+603)%10001,pluralism:mix(i+804)%10001,heritageAttachment:mix(i+1005)%10001}));
const ms=Array.from({length:128},(_,i)=>Object.freeze({[ISSUE_AXES[i%16]]:(mix(i+91)%5201)-2600}));
function rowsFor(part){
 const first=1+part*topology.shardSize,eligibleCids=[];
 for(let i=0;i<topology.shardSize;i++){
  const ordinal=first+i;if(mix(ordinal)%20!==0)eligibleCids.push('PN'+String(ordinal).padStart(9,'0'));
 }
 function* rows(){
 for(let i=0;i<topology.shardSize;i++){
  const ordinal=first+i,u=mix(ordinal), cid='PN'+String(ordinal).padStart(9,'0'),eligible=u%20!==0,district=u%128;
  const row={ordinal,cid,eligible,district};
  if(eligible){
   row.profile={cid,scope,snapshotRoot:frozen.snapshotRoot,identityRoot:frozen.identityRoot,
     age:18+(u%103),occupation:jobs[(u>>>4)%jobs.length],incomeBand:(u>>>9)%5,educationLevel:(u>>>11)%6,
     serviceBp:mix(ordinal+34)%10001,trustBp:mix(ordinal+69)%10001,participationBp:mix(ordinal+104)%10001,
     party:parties[(u>>>13)%parties.length], values:vals[(u>>>21)%vals.length]};
  }
  yield row;
 }}
 return {first,rows:rows(),eligibleCids};
}
export async function exercise(part,capturePrivateBallots){
 const wall0=performance.now(), cpu0=process.cpuUsage(),{first,rows,eligibleCids}=rowsFor(part),count=topology.shardSize;
 const shard={part,first,count,registered:eligibleCids.length,rollRoot:await npcV2FrozenRollRoot({...frozen,part},eligibleCids)};
 const receipt=await createNpcV2Receipt({frozen,shard,closesAt:t+1,closedAt:t+2,gameNow:()=>t+3,runMode:"isolated-preview-only",capturePrivateBallots,
  readVerifiedShard:async({pin,part:p,first:i,count:n,contestId})=>{
   assert.deepEqual([p,i,n,contestId,pin.scope,pin.snapshotRoot,pin.identityRoot,pin.frozenWorldMs],
    [part,first,count,frozen.contestId,scope,frozen.snapshotRoot,frozen.identityRoot,t]);
   return {syntheticOnly:true,verified:true,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,frozenWorldMs:t,rows};
  },
  readVerifiedMemory:async({pin,root,part:p})=>{
   assert.deepEqual([p,root,pin.scope],[part,frozen.memoryRoot,scope]);
   return {verified:true,root,lookup:(_cid,district)=>ms[district]};
  }});
 const c=receipt.counts;
 assert.deepEqual(Object.keys(receipt).sort(),['ballotRoot','commitment','counts','electionId','part','registry','source'].sort());
 assert.equal(receipt.part,part);assert.equal(c.registered,eligibleCids.length);assert.equal(c.invalid+c.blank,0);
 assert(c.yes+c.no<=c.registered);
 const cpu=process.cpuUsage(cpu0);
 return {receipt,part,processed:count,registered:c.registered,yes:c.yes,no:c.no,abstain:c.registered-c.yes-c.no,
  evidenceHash:sha([part,count,receipt.ballotRoot,c]),elapsedMs:+(performance.now()-wall0).toFixed(2),cpuMs:(cpu.user+cpu.system)/1000};
}

export function registeredAt(part){
 let count=0;const first=part*50000+1;
 for(let i=first;i<first+50000;i++)if(mix(i)%20!==0)count++;
 return count;
}
