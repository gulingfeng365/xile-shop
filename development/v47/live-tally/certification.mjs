// Audit only authenticated, source-verified receipts for a frozen NEW referendum.
// The caller verifies signatures, the anonymous player ballot box and NPC roots
// against the frozen rolls. This module checks coverage and arithmetic; it neither
// proves ballot membership from aggregate counts nor publishes a result.

const RULE='xile-next-referendum-equal-v1';
const CAP=100_000_000;
const MAX_PARTS=10_000;
const HASH=/^[a-f0-9]{64}$/;
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const COUNT_KEYS=['registered','yes','no','invalid','blank'];
const ALL_KEYS=[...COUNT_KEYS,'valid','cast','abstain'];
const n=(x,limit=CAP)=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
function check(condition,code) {
  if(!condition) throw new RangeError(`referendum-certification:${code}`);
}
const has=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const hash=x=>typeof x==='string'&&HASH.test(x);
const id=x=>typeof x==='string'&&ID.test(x);
const timestamp=x=>n(x,Number.MAX_SAFE_INTEGER);

function counts(input, max=CAP) {
  check(input&&typeof input==='object'&&!Array.isArray(input),'counts-object');
  check(COUNT_KEYS.every(k=>has(input,k)&&n(input[k],max)),'counts-integer');
  const {registered,yes,no,invalid,blank}=input;
  const valid=yes+no,cast=valid+invalid+blank,abstain=registered-cast;
  check(cast<=registered,'turnout-exceeds-roll');
  const c={registered,yes,no,invalid,blank,valid,cast,abstain};
  for(const key of ['valid','cast','abstain'])
    check(!has(input,key)||input[key]===c[key],`claimed-${key}-mismatch`);
  return c;
}

function lockedPlan(frozen) {
  check(frozen&&id(frozen.id)&&[frozen.registry,frozen.commitment,frozen.playerRollRoot,frozen.npcManifest].every(hash),'frozen-roots');
  check([frozen.opensAt,frozen.closesAt,frozen.closedAt].every(timestamp)
    &&frozen.opensAt<frozen.closesAt&&frozen.closedAt>=frozen.closesAt,'not-closed');
  const {playerRoll,politicalPopulation,npcParts}=frozen;
  check(n(playerRoll)&&n(politicalPopulation)&&politicalPopulation>0,'frozen-roll-size');
  check(Array.isArray(npcParts)&&npcParts.length>=1&&npcParts.length<=MAX_PARTS,'frozen-part-count');
  const plan=[];
  let first=1;
  for(const range of npcParts) {
    check(range&&n(range.first)&&range.first===first&&n(range.count)&&range.count>0&&n(range.registered,range.count),'frozen-part-range');
    const {count,registered}=range;
    plan.push({first,count,registered});
    first+=count;
    check(first<=politicalPopulation+1,'frozen-range-overflow');
  }
  check(first===politicalPopulation+1,'frozen-range-gap');
  return plan;
}

const zeros=()=>Object.fromEntries(ALL_KEYS.map(k=>[k,0]));
function append(to,from) { for(const key of ALL_KEYS) to[key]+=from[key]; }
function freezeTree(x) {
  if(x&&typeof x==='object'&&!Object.isFrozen(x)) {
    Object.freeze(x);
    for(const v of Object.values(x)) freezeTree(v);
  }
  return x;
}

export function auditVerifiedReferendum(frozen, verifiedReceipts) {
  const plan=lockedPlan(frozen);
  check(Array.isArray(verifiedReceipts)&&verifiedReceipts.length<=(plan.length+1)*8,'receipt-batch-size');
  const parts=new Map();
  const castRoots=new Set();
  for(const r of verifiedReceipts) {
    check(r&&r.electionId===frozen.id&&r.registry===frozen.registry&&r.commitment===frozen.commitment&&hash(r.ballotRoot),'receipt-frozen-binding');
    const {part,source,ballotRoot}=r;
    check(n(part,plan.length)&&((source==='player'&&part===0)||(source==='political-npc'&&part<plan.length)),'receipt-source-part');
    const expected=source==='player'?frozen.playerRoll:plan[part].registered;
    const c=counts(r.counts);
    check(c.registered===expected,'receipt-part-roll-mismatch');
    const row={source,part,ballotRoot,counts:c};
    const key=`${source}:${part}`,prior=parts.get(key);
    if(prior) check(JSON.stringify(prior)===JSON.stringify(row),'conflicting-duplicate');
    else {
      // Identical empty trees are harmless, but a root committing actual cast
      // ballots cannot legitimately be reused for a separate receipt.
      if(c.cast>0) {
        check(!castRoots.has(ballotRoot),'reused-nonempty-root');
        castRoots.add(ballotRoot);
      }
      parts.set(key,row);
    }
  }
  // Deterministic order independent of delivery; a missing zero-turnout shard
  // still needs an explicit receipt, as does a zero-person player roll.
  const npc=plan.map((_,part)=>parts.get(`political-npc:${part}`));
  const player=parts.get('player:0');
  const missing={player:!player, politicalNpc:npc.flatMap((r,i)=>r?[]:[i])};
  if(missing.player||missing.politicalNpc.length)
    return {state:'incomplete',missing,certificate:null};

  const playerTotals=player.counts,npcTotals=zeros(),combined=zeros();
  for(const row of npc) append(npcTotals,row.counts);
  append(combined,playerTotals);append(combined,npcTotals);
  // Reconcile independent source totals against the frozen plan, and use only
  // valid yes/no votes as the majority denominator. No cast votes is not a tie.
  check(playerTotals.registered===frozen.playerRoll&&npcTotals.registered===plan.reduce((a,p)=>a+p.registered,0),'source-roll-mismatch');
  const decision=combined.valid===0?'no-valid-ballots':combined.yes>combined.no?'pass':'does-not-pass';
  const certificate={
    format:'xile-referendum-certified-count/1',rule:RULE,id:frozen.id,
    registry:frozen.registry,commitment:frozen.commitment,
    playerRollRoot:frozen.playerRollRoot,npcManifest:frozen.npcManifest,
    opensAt:frozen.opensAt,closesAt:frozen.closesAt,closedAt:frozen.closedAt,
    politicalPopulation:frozen.politicalPopulation,playerRoll:frozen.playerRoll,npcParts:plan,
    player:playerTotals,politicalNpc:npcTotals,combined,decision,receipts:[player,...npc]
  };
  return {state:'complete',missing,certificate:freezeTree(certificate)};
}

export async function evidenceDigest(certificate) {
  check(certificate?.format==='xile-referendum-certified-count/1'&&certificate.rule===RULE,'digest-format');
  const bytes=new TextEncoder().encode(JSON.stringify(certificate));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
