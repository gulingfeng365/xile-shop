import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
// Two matching registry rows are required. A profile contact, shared address,
// association or simulated family label gives no permission to see deposits.
export const familySql=`SELECT a.id certificate,a.proposer,a.recipient
 FROM xile_marriage_member_v1 me JOIN xile_marriage_certificate_v1 c ON c.id=me.certificate_id
 JOIN xile_marriage_app_v1 a ON a.id=c.id
 JOIN xile_marriage_member_v1 peer ON peer.certificate_id=c.id AND peer.user_id<>me.user_id
 WHERE me.user_id=? AND a.state='issued'
 AND ((me.user_id=a.proposer AND peer.user_id=a.recipient) OR (me.user_id=a.recipient AND peer.user_id=a.proposer))
 AND (SELECT count(*) FROM xile_marriage_member_v1 WHERE certificate_id=c.id)=2`;
export async function verifiedFamily(db,user,s){
 let row;
 try{row=await db.prepare(familySql).bind(user).first()}
 catch(e){if(/no such table: (?:main\.)?xile_marriage_/i.test(e.message))return null;throw e}
 if(!row?.certificate)return null;
 const a=s.people[row.proposer],b=s.people[row.recipient];
 if(![a,b].every(p=>p?.cid&&natural(p.generation)&&p.generation>0&&!p.deceased&&
    p.lifeStatus!=='deceased'&&p.incident?.stage!=='dead')||a.cid===b.cid)return null;
 // A new certificate or character generation cannot inherit a disclosure.
 const identity=JSON.stringify([row.certificate,a.cid,a.generation,b.cid,b.generation]);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
 const key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 const terms=[a,b].map(p=>p.finance?.term).filter(t=>t?.family===key);
 return {...row,key,members:terms.length,total:terms.reduce((n,t)=>n+t.principal,0)}
}

// Server-only, opt-in read for a materialized NPC household. The birth
// manifest, current POP roster, exact identity aliases and typed bank owners
// must all agree. A missing account is unknown, never a zero-balance account.
// No provision, login, credit grant, sharing right or transfer is performed.
const rosterSql=`SELECT w.version,h.manifest_id manifest,h.member_count size,h.members_json expected,
 h.source_digest source,h.household_id household,m.ordinal,m.cid,m.generation,
 m.state_hash stateHash,m.revision,m.source_kind kind,x.formal_cid alias,
 p.principal_key principal,b.deposit,b.frozen
 FROM society_world w JOIN world63_c38_initial_household_receipt_v1 h
  ON h.epoch_id=? AND h.epoch_at=? AND h.household_id=?
  AND h.world_version<=w.version AND h.world_ms<=json_extract(w.body,'$.now')
 JOIN world63_c38_allocation_manifest a ON a.manifest_id=h.manifest_id AND a.epoch_id=h.epoch_id AND a.epoch_at=h.epoch_at
 JOIN society_pop_members m ON m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at
  AND json_extract(m.current_json,'$.household')=h.household_id
 LEFT JOIN world63_c38_alias_index x ON x.manifest_id=h.manifest_id AND x.formal_ordinal=m.ordinal
  AND x.formal_cid=m.cid AND x.generation=m.generation
 LEFT JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal
  AND p.cid=m.cid AND p.generation=m.generation
 LEFT JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL
 WHERE w.singleton=1 AND w.version=? AND h.cohort IN ('first','append')
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=h.manifest_id)
 ORDER BY m.ordinal LIMIT 5`;
const protectedRead={readOnly:true,writes:0,authorizesPayment:false,sharedWallet:false};
const reject=code=>({...protectedRead,ok:false,code});
const identity=r=>JSON.stringify([r.ordinal,r.cid,r.generation]);
export async function readFormalNpcHouseholdDeposits(db,q,authority){
 if(authority!==formalNpcEconomyPrincipalAuthority)return reject('authority');
 try{
  const actor=await readFormalNpcPrincipal(db,q,authority);
  const household=actor.current?.household;
  if(!actor.ok||typeof household!=='string'||!household.length)return reject('unverified-household');
  const read=async()=>(await db.prepare(rosterSql).bind(q.epochId,q.epochAt,household,actor.worldVersion).all()).results;
  const rows=await read(),head=rows[0];
  if(!head||head.size!==rows.length||head.size>4||!/^[a-f0-9]{64}$/.test(head.source)||
     !rows.some(r=>identity(r)===identity(actor)))return reject('incomplete-roster');
  const members=JSON.parse(head.expected);
  if(!Array.isArray(members)||members.length!==rows.length||new Set(members.map(identity)).size!==members.length||
     new Set(rows.map(r=>r.ordinal)).size!==rows.length||new Set(rows.map(r=>r.cid)).size!==rows.length)
   return reject('invalid-roster');
  let accounts=0,total=0;
  for(const r of rows){
   if(r.manifest!==head.manifest||r.expected!==head.expected||r.source!==head.source||
      r.kind!=='generated-npc'||r.alias!==r.cid||r.generation!==1||!members.some(m=>identity(m)===identity(r)))
    return reject('changed-roster');
   const principal=actor.ordinal===r.ordinal?actor:await readFormalNpcPrincipal(db,{...q,ordinal:r.ordinal},authority);
   if(!principal.ok||principal.worldVersion!==actor.worldVersion||principal.memberHash!==r.stateHash||
      principal.memberRevision!==r.revision||identity(principal)!==identity(r)||principal.current.household!==household||
      principal.nativeMarketAccount!==!!r.principal)return reject('unverified-principal');
   if(!r.principal)continue;
   if(r.principal!==principal.principalKey||r.frozen!==0||!natural(r.deposit)||r.deposit!==principal.deposit||
      !natural(total+r.deposit))return reject('unverified-deposit');
   total+=r.deposit;accounts++
  }
  if(JSON.stringify(rows)!==JSON.stringify(await read()))return reject('stale-snapshot');
  return {...protectedRead,ok:true,worldVersion:actor.worldVersion,members:rows.length,accounts,
   complete:accounts===rows.length,deposit:accounts===rows.length?total:null}
 }catch{return reject('unavailable')}
}
