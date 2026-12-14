import {buildNpcPoliticalProfile,scoreNpcPolicy,NPC_POLITICAL_PROFILE_VERSION,ISSUE_AXES} from './npc-political-profile.mjs';
const FORMAT='xile-fictional-npc-v2-receipt';
const HASH=/^[a-f0-9]{64}$/;
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const CID=/^PN[0-9]{9}$/;
const inside=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const check=(b,w)=>{if(!b)throw Error('npc-v2-receipt:'+w);};
const encode=new TextEncoder();
const bytes=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(JSON.stringify(x))));
const hex=x=>Array.from(x,b=>b.toString(16).padStart(2,'0')).join('');
const peer=x=>typeof x==='string'&&HASH.test(x);
// ChaCha20 block at indexed counters; derive one independent key per contest.
// Different NPC ordinal lanes use separate words for attendance and ballot.
function wordPair(key){
 const base=new Uint32Array(16),work=new Uint32Array(16),view=new DataView(key.buffer,key.byteOffset,key.byteLength);
 base.set([0x61707865,0x3320646e,0x79622d32,0x6b206574]);
 for(let i=0;i<8;i++)base[4+i]=view.getUint32(i*4,true);
 const rot=(n,b)=>(n<<b)|(n>>>(32-b));
 function quarter(a,b,c,d){
  work[a]+=work[b];work[d]=rot(work[d]^work[a],16);
  work[c]+=work[d];work[b]=rot(work[b]^work[c],12);
  work[a]+=work[b];work[d]=rot(work[d]^work[a],8);
  work[c]+=work[d];work[b]=rot(work[b]^work[c],7);
 }
 let previous=-1;
 return ordinal=>{
  const index=ordinal-1,block=index>>>3,word=(index&7)*2;
  if(block!==previous){
   base[12]=block;work.set(base);
   for(let r=0;r<10;r++){
    quarter(0,4,8,12);quarter(1,5,9,13);quarter(2,6,10,14);quarter(3,7,11,15);
    quarter(0,5,10,15);quarter(1,6,11,12);quarter(2,7,8,13);quarter(3,4,9,14);
   }
   for(let j=0;j<16;j++)work[j]+=base[j];
   previous=block;
  }
  return [work[word],work[word+1]];
 };
}
export function canonicalNpcV2SourceContext(context){
 if(context===undefined)return undefined;
 check(context&&typeof context==='object'&&!Array.isArray(context)&&Object.keys(context).length===3
  &&inside(context.clockRevision,1,2147483647)&&peer(context.profileLogicDigest)&&peer(context.privateTraitsRoot),'invalid-signed-source-context');
 return Object.freeze({clockRevision:context.clockRevision,profileLogicDigest:context.profileLogicDigest,privateTraitsRoot:context.privateTraitsRoot});
}
export async function canonicalNpcV2Preset({contestId,registry,snapshotRoot,identityRoot,population,frozenWorldMs,effects,version,memoryRoot,seed,authorityPin,proposalText,sourceContext}){
 check(typeof contestId==='string'&&ID.test(contestId)&&[registry,snapshotRoot,identityRoot,memoryRoot,seed].every(peer)
   &&inside(population,1,100_000_000)&&inside(frozenWorldMs,1767225600000,253402271999999)
   &&version===NPC_POLITICAL_PROFILE_VERSION&&peer(authorityPin)&&typeof proposalText==='string'
   &&proposalText.length>0&&proposalText.length<=750,'bad-frozen-contract');
 // Validate effect dimension and duplicate rules with non-sensitive synthetic fixtures.
 const keys=new Set();
 check(Array.isArray(effects)&&inside(effects.length,1,ISSUE_AXES.length),'missing-verified-policy');
 for(const x of effects){
  check(ISSUE_AXES.includes(x?.axis)&&x.verified===true&&inside(x.change,-2,2)&&x.change!==0&&!keys.has(x.axis),'unverified-duplicate-policy');
  keys.add(x.axis);
 }
 const record=effects.map(x=>[x.axis,x.change]).sort(([a],[b])=>a<b?-1:a>b?1:0);
 const data=[FORMAT,'preset',contestId,registry,snapshotRoot,identityRoot,population,frozenWorldMs,record,version,memoryRoot,authorityPin,proposalText,seed];
 const lineage=canonicalNpcV2SourceContext(sourceContext);
 if(lineage)data.push(['signed-source-context',lineage.clockRevision,lineage.profileLogicDigest,lineage.privateTraitsRoot]);
 const commitment=hex(await bytes(data));
 return {commitment,record};
}
export async function createNpcV2Receipt({frozen,shard,readVerifiedShard,readVerifiedMemory,gameNow,closesAt,closedAt,runMode='official',capturePrivateBallots}){
 check(typeof readVerifiedShard==='function'&&typeof readVerifiedMemory==='function'&&typeof gameNow==='function'
  &&inside(closesAt,1,Number.MAX_SAFE_INTEGER)&&inside(closedAt,closesAt,Number.MAX_SAFE_INTEGER)
  &&inside(await gameNow(),closedAt,Number.MAX_SAFE_INTEGER),'unclosed-or-unverified-sources');
 const parsed=await canonicalNpcV2Preset(frozen);
 check(frozen.commitment===parsed.commitment&&inside(shard?.part,0,Math.ceil(frozen.population/50000)-1)&&peer(shard?.rollRoot),'stale-frozen-contract');
 const first=1+shard.part*50000,count=Math.min(50000,frozen.population-first+1);
 check(shard.first===first&&shard.count===count&&inside(shard.registered,0,count),'wrong-part');
 const pin=Object.freeze({scope:'fictional-npc-only',snapshotRoot:frozen.snapshotRoot,identityRoot:frozen.identityRoot,frozenWorldMs:frozen.frozenWorldMs,population:frozen.population,...canonicalNpcV2SourceContext(frozen.sourceContext)});
 const batch=await readVerifiedShard({pin,first,count,part:shard.part,contestId:frozen.contestId});
 const rows=batch?.rows;
 const boundedRows=Array.isArray(rows)?rows.length===count:
  (typeof rows?.[Symbol.asyncIterator]==='function'||typeof rows?.[Symbol.iterator]==='function')&&typeof rows!=='string';
 check(batch?.verified===true&&batch.snapshotRoot===pin.snapshotRoot&&batch.identityRoot===pin.identityRoot&&batch.frozenWorldMs===pin.frozenWorldMs
  &&boundedRows,'wrong-verified-shard');
 check(batch.syntheticOnly!==true||runMode==='isolated-preview-only','synthetic-source-not-official');
 const memory=await readVerifiedMemory({pin,root:frozen.memoryRoot,part:shard.part});
 check(memory?.verified===true&&memory.root===frozen.memoryRoot&&typeof memory.lookup==='function','wrong-memory-version');
 const draw=wordPair(await bytes([FORMAT,'draw',frozen.contestId,frozen.commitment,frozen.seed]));
 check(capturePrivateBallots===undefined||typeof capturePrivateBallots==='function','invalid-private-capture');
 const roll=[],ballots=[],seen=new Set(),packed=capturePrivateBallots?new Uint8Array(Math.ceil(count/4)):null;
 let yes=0,no=0,offset=0;
 for await(const row of rows){
   check(offset<count&&row?.ordinal===first+offset&&typeof row.eligible==='boolean'&&CID.test(row.cid??'')&&!seen.has(row.cid),'duplicate-or-incomplete-identity');
   offset++;
   seen.add(row.cid);
   if(!row.eligible)continue;
   const character=row.profile;
   check(character?.cid===row.cid,'misbound-character');
   const profile=buildNpcPoliticalProfile({character,pin,memory:memory.lookup(row.cid,row.district)});
   const score=scoreNpcPolicy(profile,frozen.effects), [turn,choice]=draw(row.ordinal);
   const vote=turn*10000>=score.turnoutBp*4294967296?'abstain':choice*10000<score.yesBp*4294967296?'yes':'no';
   roll.push(row.cid);
   ballots.push([row.cid,vote]);
   if(packed){const i=offset-1,code=vote==='yes'?2:vote==='no'?3:1;packed[i>>2]|=code<<((i&3)*2);}
   yes+=Number(vote==='yes');no+=Number(vote==='no');
 }
 check(offset===count&&roll.length===shard.registered
   &&hex(await bytes([FORMAT,'roll',frozen.contestId,frozen.commitment,shard.part,roll]))===shard.rollRoot,'modified-frozen-roll');
 const receipt=Object.freeze({electionId:frozen.contestId,source:'political-npc',part:shard.part,registry:frozen.registry,
   commitment:frozen.commitment,ballotRoot:hex(await bytes([FORMAT,'ballot',frozen.seed,frozen.commitment,shard.part,ballots])),
   counts:Object.freeze({registered:roll.length,yes,no,invalid:0,blank:0})});
 if(packed){
  try{await capturePrivateBallots({receipt,count,packed});}finally{packed.fill(0);}
 }
 return receipt;
}
// Used by the trusted freeze/import job, never by clients.
export const npcV2FrozenRollRoot=async ({contestId,commitment,part},eligibleCids)=>{
 check(Array.isArray(eligibleCids)&&eligibleCids.every(x=>CID.test(x))&&new Set(eligibleCids).size===eligibleCids.length,'bad-eligible-roll');
 return hex(await bytes([FORMAT,'roll',contestId,commitment,part,eligibleCids]));
};
