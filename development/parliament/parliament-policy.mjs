// Pure policy for server-owned snapshots. Inputs must never come directly from a request.
// A personId is canonical across NPC↔human control changes; actorId is UID or NPC UID.
// Election-specific explicit permissions are NOT inferred from age or home address.
export const TIERS = Object.freeze(Object.fromEntries([
  ['federal','联邦议会',500,150],['state','州议会',250,100],
  ['city','市议会',150,50],['district','区议会',50,20],
].map(([level,title,seats,independent])=>[level,Object.freeze({title,seats,independent})])));
const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=128;
const same=(a,b)=>!!a&&a.personId===b.personId&&a.actorId===b.actorId&&a.kind===b.kind;
const valid=a=>a&&id(a.actorId)&&id(a.personId)&&['player','npc'].includes(a.kind);
const tier=x=>typeof x==='string'&&Object.hasOwn(TIERS,x);
const single=(list,who)=>Array.isArray(list)&&list.filter(x=>x?.personId===who.personId||
    (x?.kind===who.kind&&x?.actorId===who.actorId)).length===1&&list.find(x=>same(x,who));
// 'voter' and 'candidate' are separate rolls. Only a final, server-certified mandate
// can seat a winner; merely being allowed to vote/stand cannot grant a mandate.
export function eligible(actor,contest,roll,right){
  if(!valid(actor)||actor.active!==true||!['voter','candidate'].includes(right)||
    contest?.kind!=='election'||contest?.published!==true||!id(contest.id)||
    !tier(contest.level)||!id(contest.jurisdictionId)||!id(contest.snapshotId)||
    roll?.frozen!==true||roll.right!==right||roll.contestId!==contest.id||
    roll.snapshotId!==contest.snapshotId||roll.level!==contest.level||
    roll.jurisdictionId!==contest.jurisdictionId)return false;
  const onRoll=single(roll.members,actor);
  return !!onRoll&&onRoll.eligible===true;
}
// Must run inside the same serialized transaction as the active-mandate write.
// Never use this as a substitute for the storage-level uniqueness constraints.
export function canSeat(actor,contest,candidateRoll,certificate,activeMandates){
  if(!eligible(actor,contest,candidateRoll,'candidate')||certificate?.certified!==true||
    !same(certificate,actor)||certificate.contestId!==contest.id||
    certificate.level!==contest.level||certificate.jurisdictionId!==contest.jurisdictionId||
    certificate.snapshotId!==contest.snapshotId||!Array.isArray(activeMandates)||
    !['independent','other'].includes(certificate.slotClass)||
    (certificate.slotClass==='independent'&&certificate.independent!==true))return false;
  const t=TIERS[contest.level];
  const cap=certificate.slotClass==='independent'?t.independent:t.seats-t.independent;
  if(!Number.isSafeInteger(certificate.slot)||certificate.slot<1||certificate.slot>cap)return false;
  return activeMandates.every(m=>valid(m)&&tier(m.level)&&id(m.jurisdictionId)&&
    ['independent','other'].includes(m.slotClass)&&Number.isInteger(m.slot)&&m.slot>0&&
    m.personId!==actor.personId&&!(m.actorId===actor.actorId&&m.kind===actor.kind)&&
    !(m.level===contest.level&&m.jurisdictionId===contest.jurisdictionId&&
      m.slotClass===certificate.slotClass&&m.slot===certificate.slot));
}
