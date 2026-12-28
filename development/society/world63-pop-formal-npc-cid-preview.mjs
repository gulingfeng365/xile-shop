// Server-side proposal only; no data mutation, no generated player identity.
// The stable candidate depends on canonical epoch and preserved economic row,
// never mutable employer name, job, position or NPC appearance.
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const validEpoch=x=>x==='national-initial-world.formal.v1'||x==='national-initial-world.formal.v2';
export async function proposeLegacyNpcCid({epochId,epochAt,expectedVersion,index,rowRevision,existingCid,existingGeneration,cidType=null,generationType=null,linkedEconomicSlot=false,
 knownCidOwners=[],historyProof=null}={}){
 const no=reason=>({ok:false,reason,canApply:false,writes:0});
 if(!validEpoch(epochId)||!nat(epochAt)||!nat(expectedVersion)||expectedVersion<1||!nat(index)||index===32||!nat(rowRevision)||rowRevision>expectedVersion||
 !Array.isArray(knownCidOwners)||!knownCidOwners.every(key)||!linkedEconomicSlot)return no('formal-row-or-epoch-unverified');
 const hasCid=cidType!==null&&cidType!=='null'||existingCid!=null,hasGen=generationType!==null&&generationType!=='null'||existingGeneration!=null;
 if(hasCid){
  if(cidType!=='text'||!key(existingCid))return no('malformed-existing-cid-preserve');
  const unique=knownCidOwners.filter(v=>v===existingCid).length===1;
  return {ok:true,index,expectedVersion,rowRevision,epochId,epochAt,existingCid,preserved:true,candidateCid:null,generation:hasGen&&generationType==='integer'&&nat(existingGeneration)&&existingGeneration>0?existingGeneration:null,
   reason:unique?'existing-cid-never-overwrite':'existing-cid-uniqueness-unverified',canApply:false,writes:0};
 }
 if(hasGen&&(generationType!=='integer'||!nat(existingGeneration)||existingGeneration<1))return no('malformed-generation-preserve');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['world63-formal-legacy-npc-cid-v1',epochId,epochAt,index])));
 const candidateCid='npc-cid-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 if(knownCidOwners.includes(candidateCid))return no('candidate-cid-already-owned');
 // A missing generation is never interpreted as generation 1 solely by
 // default; an independently verified continuity/first-life receipt is needed.
 const historyMatches=historyProof?.source==='formal-legacy-life-continuity'&&historyProof.epochId===epochId&&historyProof.epochAt===epochAt&&historyProof.index===index&&
  historyProof.rowRevision===rowRevision&&historyProof.firstLifeVerified===true;
 return {ok:true,index,rowRevision,expectedVersion,epochId,epochAt,existingCid:null,candidateCid,
  generation:hasGen?existingGeneration:historyMatches?1:null,reason:hasGen||historyMatches?'await-independent-cid-approval':'await-formal-life-history-proof',
  requiresGlobalUniquenessRecheck:true,requiresCas:true,requiresSeparateAuthorization:true,addedPopulation:0,canApply:false,writes:0};
}

