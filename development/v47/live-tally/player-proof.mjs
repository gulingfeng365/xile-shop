// Internal candidate. No HTTP handler or write route. Never return source IDs,
// receipt fingerprints, or anonymous nonces. Existing civic tables remain read-only.
import {referendumReceiptBytes} from './receipt-auth.mjs';

const FORMAT='xile-civic-player-proof/1';
const RECEIPT='xile-referendum-receipt/1';
const MAX_ROLL=1000; // existing owner-publication cap; hold larger rolls for audit
const ID=/^[A-Za-z0-9_-]{1,64}$/;
const KEY=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HASH=/^[a-f0-9]{64}$/;
const NONCE=/^[a-f0-9]{32}$/;
const ISO=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const utf8=new TextEncoder();
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const canonical=x=>utf8.encode(JSON.stringify(x));
const digest=async x=>hex(await crypto.subtle.digest('SHA-256',canonical(x)));
const valid=(s,re)=>typeof s==='string'&&re.test(s);
const check=(x,m)=>{if(!x)throw new Error(m);};

// One SQLite statement, one clock and one snapshot. ?2 controls the only path
// able to read ballot option data, and SQLite still checks authoritative close.
const SNAPSHOT_SQL=`
WITH poll AS MATERIALIZED (
 SELECT e.id,e.kind,e.title,e.opens_at,e.closes_at,p.published_at,
        strftime('%Y-%m-%dT%H:%M:%fZ','now') AS server_now
 FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id
 WHERE e.id=?1
), cap AS MATERIALIZED(
 SELECT *,(SELECT count(*) FROM civic_roll r WHERE r.election_id=poll.id) AS registered
 FROM poll
), selected AS MATERIALIZED(
 SELECT * FROM cap
 WHERE registered BETWEEN 1 AND ${MAX_ROLL}
   AND ((?2=0 AND server_now<opens_at) OR (?2=1 AND server_now>=closes_at))
)
SELECT s.*,
 (SELECT json_group_array(user_id) FROM
   (SELECT r.user_id FROM civic_roll r WHERE r.election_id=s.id ORDER BY r.user_id)) AS roster_json,
 (SELECT json_group_array(json_array(id, position, label)) FROM
   (SELECT o.id,o.position,o.label FROM civic_options o WHERE o.election_id=s.id ORDER BY o.position)) AS options_json,
 CASE WHEN ?2=1 THEN (SELECT count(*) FROM civic_receipts r WHERE r.election_id=s.id) END AS receipt_count,
 CASE WHEN ?2=1 THEN (SELECT count(*) FROM civic_receipts r WHERE r.election_id=s.id
   AND NOT EXISTS (SELECT 1 FROM civic_roll f WHERE f.election_id=s.id AND f.user_id=r.user_id)) END AS orphan_receipts,
 CASE WHEN ?2=1 THEN (SELECT count(*) FROM civic_ballots b WHERE b.election_id=s.id) END AS ballot_count,
 CASE WHEN ?2=1 THEN (SELECT json_group_array(json_array(nonce,option_id)) FROM
   (SELECT b.nonce,b.option_id FROM civic_ballots b WHERE b.election_id=s.id ORDER BY b.nonce LIMIT ${MAX_ROLL+1})) END AS ballots_json
FROM selected s`;

const validDate=s=>valid(s,ISO)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
function checkHmac(key){
 check(key?.type==='secret'&&key.algorithm?.name==='HMAC'&&key.algorithm.hash?.name==='SHA-256'
   &&key.algorithm.length>=256&&key.usages?.includes('sign'),'trusted player-roll HMAC key required');
}
async function snapshot(db, playerRollKey, electionId, closed) {
 check(valid(electionId,ID),'invalid election ID');
 check(typeof db?.prepare==='function','trusted civic database required');
 checkHmac(playerRollKey);
 // D1 primary anchors guard against stale reads if replication is enabled.
 const session=typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const row=await session.prepare(SNAPSHOT_SQL).bind(electionId,closed?1:0).first();
 check(row&&row.id===electionId&&(row.kind==='referendum'||row.kind==='election')
   &&typeof row.title==='string'&&[...row.title].length>=1&&[...row.title].length<=150
   &&[row.opens_at,row.closes_at,row.published_at,row.server_now].every(validDate)
   &&row.published_at<row.opens_at&&row.opens_at<row.closes_at
   &&(closed?row.server_now>=row.closes_at:row.server_now<row.opens_at),
   'expected bounded, published civic poll in the required server window');
 const roll=JSON.parse(row.roster_json), options=JSON.parse(row.options_json);
 check(Array.isArray(roll)&&roll.length===row.registered&&roll.length>=1&&roll.length<=MAX_ROLL
   &&roll.every(x=>typeof x==='string'&&x.length>=1&&x.length<=128&&x===x.trim())&&new Set(roll).size===roll.length,
   'invalid frozen player electorate');
 check(Array.isArray(options)&&options.length>=2&&options.length<=20
   &&options.every((x,i)=>Array.isArray(x)&&x.length===3&&valid(x[0],ID)&&x[1]===i+1
     &&typeof x[2]==='string'&&x[2].trim()===x[2]&&[...x[2]].length>=1&&[...x[2]].length<=100)
   &&new Set(options.map(o=>o[0])).size===options.length,'invalid published options');
 const civicRevision=await digest([FORMAT,'civic-revision',row.id,row.kind,row.title,row.published_at,row.opens_at,row.closes_at,options]);
 // A keyed commitment avoids publishing a dictionary-testable hash of a
 // small electorate's private account IDs. The key never leaves this role.
 const playerRollRoot=hex(await crypto.subtle.sign('HMAC',playerRollKey,canonical([FORMAT,'player-roll',civicRevision,roll])));
 const basis={electionId,kind:row.kind,civicRevision,playerRollRoot,playerRoll:roll.length,
   publishedAt:row.published_at,opensAt:row.opens_at,closesAt:row.closes_at};
 if(!closed)return Object.freeze(basis);

 const ballots=JSON.parse(row.ballots_json), votes=new Map(options.map(x=>[x[0],0]));
 check(Array.isArray(ballots)&&row.orphan_receipts===0&&row.receipt_count===row.ballot_count
   &&row.ballot_count===ballots.length&&ballots.length<=roll.length,'civic receipts, ballots or eligibility do not reconcile');
 const seen=new Set();
 for(const ballot of ballots) {
  check(Array.isArray(ballot)&&ballot.length===2&&valid(ballot[0],NONCE)
    &&!seen.has(ballot[0])&&votes.has(ballot[1]),'invalid anonymous civic ballot');
  seen.add(ballot[0]);
  votes.set(ballot[1],votes.get(ballot[1])+1);
 }
 // Random ballot nonces make this commitment opaque; no nonce or receipt
 // fingerprint is passed to the signer/consumer. The legacy schema deliberately
 // does not link a receipt's voter identity to an anonymous choice.
 const ballotRoot=await digest([FORMAT,'anonymous-ballots',civicRevision,ballots]);
 return Object.freeze({...basis,ballotRoot,cast:ballots.length,notCast:roll.length-ballots.length,
   options:Object.freeze([...votes].map(([id,count])=>Object.freeze({id,count})))});
}

// Called by a trusted new-poll publication service after civic publication but
// before it opens. Persist civicRevision and playerRollRoot with the frozen plan.
export async function freezePlayerCivicBasis({db,playerRollKey},electionId) {
 return snapshot(db,playerRollKey,electionId,false);
}

export function newCivicPlayerProofProducer({db,playerRollKey,keyId,signingKey,loadFrozenPlan}={}) {
 checkHmac(playerRollKey);
 check(valid(keyId,KEY)&&signingKey?.type==='private'&&signingKey.algorithm?.name==='Ed25519'
   &&signingKey.usages?.includes('sign')&&typeof loadFrozenPlan==='function','trusted player receipt signing services required');
 async function ready(electionId) {
  check(valid(electionId,ID),'invalid election ID');
  // This is a server dependency, not a caller-provided plan or vote total.
  const loaded=await loadFrozenPlan(electionId);
  const plan=loaded&&Object.freeze({...loaded});
  check(plan?.electionId===electionId&&valid(plan.civicRevision,HASH)&&valid(plan.playerRollRoot,HASH)
    &&Number.isSafeInteger(plan.playerRoll)&&plan.playerRoll>=1&&plan.playerRoll<=MAX_ROLL,
    'no approved, frozen player evidence plan');
  const proof=await snapshot(db,playerRollKey,electionId,true);
  check(proof.civicRevision===plan.civicRevision&&proof.playerRollRoot===plan.playerRollRoot
    &&proof.playerRoll===plan.playerRoll,'frozen civic version or player electorate changed');
  return {plan,proof};
 }
 return Object.freeze({
  // Multi-option elections also use this result. No final certified status is implied.
  async readClosed(electionId) {return (await ready(electionId)).proof;},
  async issueReferendum(electionId) {
   const {plan,proof}=await ready(electionId);
   check(proof.kind==='referendum'&&valid(plan.registry,HASH)&&valid(plan.commitment,HASH),'frozen referendum binding required');
   const approved=[['yes',plan.yesOption],['no',plan.noOption],['invalid',plan.invalidOption??null],['blank',plan.blankOption??null]];
   const assigned=approved.filter(([,id])=>id!==null).map(([,id])=>id);
   const options=new Map(proof.options.map(x=>[x.id,x.count]));
   check(valid(plan.yesOption,ID)&&valid(plan.noOption,ID)&&assigned.length===options.size
     &&new Set(assigned).size===assigned.length&&assigned.every(id=>options.has(id)),'explicit one-to-one frozen ballot meaning required');
   const counts=Object.freeze({registered:proof.playerRoll,...Object.fromEntries(approved.map(([meaning,id])=>[meaning,id===null?0:options.get(id)]))});
   const body=Object.freeze({electionId,source:'player',part:0,registry:plan.registry,commitment:plan.commitment,ballotRoot:proof.ballotRoot,counts});
   const signature=hex(await crypto.subtle.sign('Ed25519',signingKey,referendumReceiptBytes(body,keyId)));
   return Object.freeze({format:RECEIPT,keyId,signature,body});
  }
 });
}
