// Original title examiner: independently evaluate the canonical *absence*
// field on a registered current member. This is not a licence, purchase,
// parking right, or assertion that a missing/legacy title should be replaced.
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {familyTitleOffice} from './world63-family-mobility-rights.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const read=(db,sql,...bind)=>db.prepare(sql).bind(...bind).first();
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const memberMatches=(m,q)=>same(m,q,['ordinal','cid','generation','sourceKind','stateHash'])&&m.revision===q.memberRevision;
export function openNativeFamilyTitleOffice(authority){
 if(authority!==familyTitleOffice)return null;
 async function inspect(env,scope){
  const db=env?.XILE_DB,q=scope;
  if(!db?.prepare||!q||!nat(q.worldMs)||!nat(q.memberRevision)||!q.manifestId)return null;
  try{
   const household=await readFamily(db,q),m=household?.members.find(x=>memberMatches(x,q));
   if(!m||m.lifeState!=='active'||!nat(m.age)||m.age<18)return null;
   let holderRevision;
   if(m.sourceKind==='player'){
    const row=await read(db,`SELECT e.revision AS revision FROM society_entities e JOIN users u ON u.id=e.entity_id
     WHERE e.kind='people' AND e.entity_id=? AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?
     AND json_type(e.body,'$.caravan') IS NULL`,m.sourceKey,m.cid,m.generation);
    if(!nat(row?.revision))return null;
    holderRevision=row.revision;
   }else if(m.sourceKind==='generated-npc'){
    const p=await readFormalNpcPrincipal(db,{...q,ordinal:m.ordinal},formalNpcEconomyPrincipalAuthority);
    if(!p.ok||!p.nativeMarketAccount||!p.actor||Object.hasOwn(p.actor,'caravan')||
      !same(p,q,['epochId','epochAt','ordinal','cid','generation','memberRevision','worldVersion','worldMs'])||
      p.memberHash!==q.stateHash||p.current.household!==q.householdId||!nat(p.actorRevision))return null;
    holderRevision=p.actorRevision;
   }else return null;
   // A dependent without a principal remains unresolved until its distinct
   // original absence proof exists; never manufacture an account or title.
   const resource=JSON.stringify([m.ordinal,m.cid,m.generation]);
   const old=await read(db,`SELECT evidence,prior,world_version,issued_ms,until_ms,details FROM world63_family_vehicle_rights_v1
    WHERE epoch_id=? AND epoch_at=? AND domain='vacancy' AND resource=? ORDER BY revision DESC LIMIT 1`,
    q.epochId,q.epochAt,resource);
   if(!sameFamilySnapshot(db,household,await readFamily(db,q)))return null;
   // An observation can be used only with the exact current title revision.
   // One simulated minute validity does not create ownership or permission.
   const prior=old?.evidence??null,until=q.worldMs+60000;
   if(old&&old.world_version===q.worldVersion&&old.issued_ms===q.worldMs&&old.until_ms===until&&
      JSON.parse(old.details).holderRevision===holderRevision){
    return Object.freeze({...q,verified:true,receipt:old.evidence,evidence:old.evidence,op:'issue',prior:old.prior,until,holderRevision});
   }
   const receipt='native-title-absence:'+await sha(['family-absence-v1',q.epochId,q.epochAt,q.manifestId,q.householdId,m.ordinal,m.cid,m.generation,m.revision,m.stateHash,q.worldVersion,q.worldMs,q.topologyHash,holderRevision,prior]);
   return Object.freeze({...q,verified:true,receipt,evidence:receipt,op:'issue',prior,until,holderRevision});
  }catch{return null}
 }
 const reader=async(env,scope,receipt)=>{
  const proof=await inspect(env,scope);
  return proof&&(receipt===null||receipt===proof.receipt)?proof:null;
 };
 const channel=bindFamilySource('vacancy',reader,familyTitleOffice);
 return channel?Object.freeze({channel,inspect}):null;
}
