// Bounded synthetic fixture only. Byte-equivalent to shard zero of the local V2 witness.
import {ISSUE_AXES,NPC_POLITICAL_PROFILE_VERSION as version} from './npc-political-profile.mjs';
import {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt} from './npc-political-v2-receipt.mjs';
const scope='fictional-npc-only',topology={population:25_000_000,shardSize:50_000,shards:500};
export async function sha(x){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
const mix=x=>{x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;};
function pin(s){return sha(['xile-npc-v2-local-synthetic-bench/1',s]);}
const t=1798103607942;
const jobs=['制造','教育','公共交通','临床','研究','零售','建筑','软件','退休','农业','法律','物流'];
const parties=Array.from({length:17},(_,i)=>Object.freeze({scope:'fictional-party',identificationBp:(i*617)%10001,
 affinity:Object.freeze(Object.fromEntries(ISSUE_AXES.map((key,j)=>[key,(mix(i*73+j)%18001)-9000])))}));
const vals=Array.from({length:97},(_,i)=>Object.freeze({scope:'fictional-values',danmeiAffinity:mix(i+201)%10001,
 creativeFreedom:mix(i+402)%10001,socialProgress:mix(i+603)%10001,pluralism:mix(i+804)%10001,heritageAttachment:mix(i+1005)%10001}));
const ms=Array.from({length:128},(_,i)=>Object.freeze({[ISSUE_AXES[i%16]]:(mix(i+91)%5201)-2600}));
export async function runPreviewNpcShard(){
 const preset={contestId:'bench-synthetic-v2-500',registry:await pin('registry'),snapshotRoot:await pin('snapshot'),identityRoot:await pin('identity'),
  population:topology.population,frozenWorldMs:t,version,memoryRoot:await pin('memory'),authorityPin:await pin('authority'),
  proposalText:'离线测试：16 轴合成政策，不是正式公投。',seed:await pin('replay-fixture-only'),
  effects:ISSUE_AXES.map((axis,i)=>({axis,change:[1,-2,-1,2][i%4],verified:true}))};
 const {commitment}=await canonicalNpcV2Preset(preset),frozen={...preset,commitment};
 const first=1,count=50_000,part=0;
 function* rows(){
  for(let ordinal=first;ordinal<first+count;ordinal++){
   const u=mix(ordinal),cid='PN'+String(ordinal).padStart(9,'0'),eligible=u%20!==0,district=u%128;
   yield {ordinal,cid,eligible,district,...(eligible?{profile:{cid,scope,snapshotRoot:frozen.snapshotRoot,identityRoot:frozen.identityRoot,
     age:18+(u%103),occupation:jobs[(u>>>4)%jobs.length],incomeBand:(u>>>9)%5,educationLevel:(u>>>11)%6,
     serviceBp:mix(ordinal+34)%10001,trustBp:mix(ordinal+69)%10001,participationBp:mix(ordinal+104)%10001,
     party:parties[(u>>>13)%parties.length], values:vals[(u>>>21)%vals.length]}}:{})};
  }
 }
 const eligible=[];
 for(let ordinal=first;ordinal<first+count;ordinal++)if(mix(ordinal)%20!==0)eligible.push('PN'+String(ordinal).padStart(9,'0'));
 const shard={part,first,count,registered:eligible.length,rollRoot:await npcV2FrozenRollRoot({...frozen,part},eligible)};
 const receipt=await createNpcV2Receipt({frozen,shard,closesAt:t+1,closedAt:t+2,gameNow:()=>t+3,runMode:'isolated-preview-only',
  readVerifiedShard:async({pin})=>({syntheticOnly:true,verified:true,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,frozenWorldMs:t,rows:rows()}),
  readVerifiedMemory:async({root})=>({verified:true,root,lookup:(_cid,district)=>ms[district]})});
 const c=receipt.counts;
 return {scope:'isolated-preview-only',part,processed:count,registered:c.registered,yes:c.yes,no:c.no,
  abstain:c.registered-c.yes-c.no,evidenceHash:await sha([part,count,receipt.ballotRoot,c])};
}
