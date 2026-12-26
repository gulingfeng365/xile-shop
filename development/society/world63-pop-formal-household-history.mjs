// C38 compatibility is a READ-ONLY alias, never inferred from rank or index.
// The authoritative old census, and both directions of a separately reviewed
// mapping, must agree. Until then the frozen POP household remains provisional.
import {generatedHouseholdAuthority,readGeneratedNpcHousehold} from './world63-pop-formal-generated-household.mjs';
const schema='c38-census-1';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x===x.trim()&&!/\s/.test(x);
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const fields=['epochId','epochAt','ordinal','populationReference','cid','generation','historicalCid','sourceIndex','householdIndex','mappingId','proofHash','status','schema'];
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const identityFields=fields.slice(0,6);
const pending=status=>({status,alias:null,readOnly:true,authoritativeCidUnchanged:true});
export async function readHistoricalAlias(q,authority,adapter){
 if(authority!==generatedHouseholdAuthority||!q||!identityFields.every(k=>Object.hasOwn(q,k))||q.generation!==1||!nat(q.ordinal)||q.ordinal===0||!adapter?.lookupForward||!adapter?.lookupReverse||!adapter?.readHistoricalSource)return pending('awaiting-c38-proof');
 try{
  const a=await adapter.lookupForward(Object.fromEntries(identityFields.map(k=>[k,q[k]])));
  if(!a||a.status!=='verified')return pending('awaiting-c38-proof');
  if(a.schema!==schema||!same(a,q,identityFields)||!key(a.mappingId)||!hash(a.proofHash)||!nat(a.sourceIndex)||!nat(a.householdIndex)||typeof a.historicalCid!=='string'||!/^PN\d{9}$/.test(a.historicalCid))return pending('conflict');
  // C38 selected source indexes and accepted rank are not interchangeable;
  // rely on the historical source rather than recomputing PN from sourceIndex.
  const ref={historicalCid:a.historicalCid,sourceIndex:a.sourceIndex};
  const [b,c]=await Promise.all([adapter.lookupReverse(ref),adapter.readHistoricalSource(ref)]);
  if(!b||!c)return pending('awaiting-c38-proof');
  if(!same(a,b,fields)||!same(a,c,['historicalCid','sourceIndex','householdIndex']))return pending('conflict');
  return {status:'verified',alias:{historicalCid:a.historicalCid,sourceIndex:a.sourceIndex,householdIndex:a.householdIndex,householdReference:schema+':household:'+a.householdIndex,mappingId:a.mappingId,proofHash:a.proofHash},readOnly:true,authoritativeCidUnchanged:true};
 }catch{return pending('awaiting-c38-proof')}
}
export async function readHistoricalHousehold(db,q,authority,adapter){
 if(authority!==generatedHouseholdAuthority)return null;
 const current=await readGeneratedNpcHousehold(db,q,authority);if(!current)return null;
 const members=[];
 for(const x of current.initial.members){const id={epochId:q.epochId,epochAt:q.epochAt,ordinal:x.ordinal,populationReference:x.populationReference,cid:x.cid,generation:x.generation};members.push({ordinal:x.ordinal,...await readHistoricalAlias(id,authority,adapter)})}
 const verified=members.filter(x=>x.status==='verified'),keys=new Set(verified.map(x=>x.alias.householdIndex)),sources=new Set(verified.map(x=>x.alias.sourceIndex)),cids=new Set(verified.map(x=>x.alias.historicalCid));
 const conflict=members.some(x=>x.status==='conflict')||keys.size>1||sources.size!==verified.length||cids.size!==verified.length;
 const agrees=!conflict&&verified.length===members.length;
 return {readOnly:true,provisionalModelReference:current.initial.reference,status:conflict?'conflict':agrees?'verified-cohort-only':'awaiting-c38-proof',historicalHouseholdReference:agrees?verified[0].alias.householdReference:null,members,completeHistoricalHousehold:false,permanentFamilyId:null,authoritativeCidUnchanged:true,kinship:null,title:null,addedPopulation:0};
}
