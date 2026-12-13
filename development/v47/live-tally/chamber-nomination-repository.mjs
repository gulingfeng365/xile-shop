// Workers/D1 adapter. Public HTTP handlers must derive authContext themselves.
// This repo cannot publish contests, write elections, or accept client admission proofs.
const id=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const lanes=new Set(['reserved-independent','party-list']);
const own=Object.hasOwn;
const isId=s=>typeof s==='string'&&id.test(s)&&s.normalize('NFC')===s;
const validSrc=s=>s==='player'||s==='npc';
const reply=(code,status)=>Object.freeze({ok:false,code,status});
const te=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const existingSql=`SELECT nomination_id,contest_id,source,actor_tag,lane,slate_id,accepted_world_ms
  FROM xile_chamber_nomination WHERE cid=?1 AND request_id=?2`;
const insertSql=`INSERT INTO xile_chamber_nomination
  (nomination_id,contest_id,cid,source,actor_tag,request_id,lane,slate_id,history_revision,period_id,
   scope_id,rule_version,roster_revision,directory_revision,frozen_world_ms,checked_world_ms,valid_until_world_ms,accepted_world_ms)
 SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,w.world_ms FROM xile_world_now w
 RETURNING nomination_id,contest_id,accepted_world_ms`;
function request(input) {
  if(!input||Array.isArray(input)||typeof input!=='object') return null;
  const keys=Object.keys(input);
  if(keys.length<3||keys.length>4||!keys.every(k=>['cid','requestId','lane','slateId'].includes(k))||
      !['cid','requestId','lane'].every(k=>own(input,k))) return null;
  const {cid,lane,requestId,slateId=null}=input;
  if(!isId(cid)||typeof requestId!=='string'||!uuid.test(requestId)||!lanes.has(lane)) return null;
  if(lane==='reserved-independent'?slateId!==null:!isId(slateId)) return null;
  return {cid,lane,requestId:requestId.toLowerCase(),slateId};
}
function revision(s) {
 const text=typeof s==='string'&&/^r:[1-9][0-9]{0,15}$/.test(s)?s.slice(2):'';
 const n=Number(text);
 if(!Number.isSafeInteger(n)||n<1||n>=Number.MAX_SAFE_INTEGER) throw new Error('Unrecognized authoritative history revision');
 return n;
}
const dbRace=/xile_chamber_(duplicate_request|stale_history|stale_contest_or_clock|overlapping_office|overlapping_nomination)/;
function accepted(row,replayed) {
 if(!row||!uuid.test(row.nomination_id??'')||!isId(row.contest_id)||!Number.isSafeInteger(row.accepted_world_ms)) throw new Error('Missing nomination write evidence');
 return Object.freeze({ok:true,recorded:true,replayed,nominationId:row.nomination_id,contestId:row.contest_id,
   recordedWorldMs:row.accepted_world_ms});
}
function sameTag(a,b) {
 if(typeof a!=='string'||typeof b!=='string'||a.length!==64||b.length!==64) return false;
 let xor=0;for(let i=0;i<64;i++) xor|=a.charCodeAt(i)^b.charCodeAt(i);
 return xor===0;
}
/**
 * `verifier` is a server-constructed createChamberVerifier instance for one
 * immutable contest, never supplied by an incoming request. `authenticate`
 * adapts an already verified account session or signed NPC service identity.
 * `actorTagKey` is a nomination-specific binding, ≥32 random bytes; stable
 * across the retry lifetime, rotated under an approved migration.
 */
export async function createChamberNominationRepository({db,verifier,authenticate,actorTagKey}={}) {
 if(!db||typeof db.prepare!=='function'||!verifier?.contest||
    typeof verifier.verifyNomination!=='function'||typeof authenticate!=='function'||
    !(actorTagKey instanceof Uint8Array)||actorTagKey.length<32) throw new TypeError('Trusted nomination repository bindings required');
 const c=verifier.contest;
 const key=await crypto.subtle.importKey('raw',actorTagKey,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Object.freeze({
   async nominate(input,authContext) {
     const requested=request(input);
     if(!requested) return reply('INVALID_NOMINATION_REQUEST',400);
     const actor=await authenticate(authContext);
     if(!validSrc(actor?.source)||!isId(actor.principalId)) return reply('AUTHENTICATION_REQUIRED',401);
     const {cid,requestId,lane,slateId}=requested;
     const actorTag=hex(await crypto.subtle.sign('HMAC',key,
       te.encode(JSON.stringify(['xile-chamber-nomination-actor/v1',actor.source,actor.principalId]))));
     const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
     const replay=async()=>{
       const old=await primary.prepare(existingSql).bind(cid,requestId).first();
       if(!old) return null;
       if(!sameTag(old.actor_tag,actorTag)||old.source!==actor.source) return reply('NOMINATION_NOT_AUTHORIZED',403);
       if(old.contest_id!==c.id||old.lane!==lane||old.slate_id!==slateId) return reply('NOMINATION_REQUEST_MISMATCH',409);
       return accepted(old,true);
     };
     const prior=await replay();
     if(prior) return prior;
     const v=await verifier.verifyNomination({actor,cid,lane,slateId});
     if(v?.eligible!==true) {
       const concurrent=await replay();
       if(concurrent) return concurrent;
       if(v?.code==='NOMINATIONS_CLOSED') return reply('NOMINATIONS_CLOSED',409);
       if(['ALREADY_RECORDED','OVERLAPPING_OFFICE_TERM','OVERLAPPING_NOMINATION','CONTEST_NOMINATION_CONFLICT'].includes(v?.code))
         return reply('NOMINATION_CONFLICT',409);
       return reply('NOMINATION_NOT_AUTHORIZED',403);
     }
     if(v.recorded!==false||v.cid!==cid||v.lane!==lane||v.slateId!==slateId||v.source!==actor.source||
       v.contestId!==c.id||v.scopeId!==c.scopeId||v.periodId!==c.periodId||
       v.rosterRevision!==c.rosterRevision||v.directoryRevision!==c.directoryRevision||
       !Number.isSafeInteger(v.checkedWorldMs)||v.checkedWorldMs<c.nominationOpensWorldMs||
       v.validUntilWorldMs!==c.nominationClosesWorldMs||v.checkedWorldMs>=v.validUntilWorldMs)
       throw new Error('Verifier result does not match trusted contest and request');
     const rev=revision(v.historyRevision);
     const nominationId=crypto.randomUUID();
     let row;
     try {
       row=await primary.prepare(insertSql).bind(nominationId,c.id,cid,actor.source,actorTag,requestId,lane,slateId,rev,
         c.periodId,c.scopeId,c.ruleVersion,c.rosterRevision,c.directoryRevision,c.frozenWorldMs,
         v.checkedWorldMs,v.validUntilWorldMs).first();
     } catch(error) {
       // Query once even for uncertain provider failures: acknowledgement may be lost.
       const stored=await replay();
       if(stored) return stored;
       if(dbRace.test(String(error))) return reply('VERIFY_NOMINATION_AGAIN',409);
       throw error;
     }
     if(!row) throw new Error('Authoritative world clock unavailable');
     if(row.nomination_id!==nominationId||row.contest_id!==c.id) throw new Error('Unexpected evidence from nomination writer');
     return accepted(row,false);
   }
 });
}

const authorityHistorySql=`SELECT h.revision,
 (SELECT json_group_array(json_object('scopeId',o.scope_id,'tier',o.tier,
          'termStartsWorldMs',o.term_starts_ms,'termEndsWorldMs',o.term_ends_ms))
  FROM xile_chamber_office_term o WHERE o.cid=h.cid
    AND o.term_starts_ms<c.term_ends_ms AND o.term_ends_ms>c.term_starts_ms) AS offices,
 (SELECT json_group_array(json_object('contestId',n.contest_id,'lane',n.lane,'slateId',n.slate_id,'status','pending',
          'termStartsWorldMs',p.term_starts_ms,'termEndsWorldMs',p.term_ends_ms))
  FROM xile_chamber_nomination n JOIN xile_chamber_contest p ON p.contest_id=n.contest_id
  WHERE n.cid=h.cid AND p.term_starts_ms<c.term_ends_ms AND p.term_ends_ms>c.term_starts_ms
    AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id)
    AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=n.contest_id)) AS nominations
 FROM xile_chamber_history_head h JOIN xile_chamber_contest c ON c.contest_id=?2
 CROSS JOIN xile_world_now w
 WHERE h.cid=?1 AND c.scope_id=?3 AND c.period_id=?4 AND c.rule_version=?5
   AND c.nomination_opens_ms<=?6 AND ?6<=w.world_ms AND w.world_ms<c.nomination_closes_ms
   AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id)`;

/**
 * Produce the verifier's readHistory callback using the same authority DB.
 * Approved party affiliations may reside in another authoritative component;
 * its trusted reader must return the same history fence after checking the
 * contest and scope. It must not use a player-supplied status or cached data
 * lacking the exact revision. Affiliation mutations sharing this fence must
 * update it atomically, or the integrator must decline the production handoff.
 */
export function createChamberHistoryReader({db,readAffiliation}={}) {
 if(!db||typeof db.prepare!=='function'||typeof readAffiliation!=='function')
   throw new TypeError('Trusted history and affiliation bindings required');
 return async function readChamberHistory(context) {
   const {cid,worldMs,contestId,scopeId,periodId,ruleVersion}=context??{};
   if(![cid,contestId,scopeId,periodId,ruleVersion].every(isId)||!Number.isSafeInteger(worldMs)||worldMs<0)
     throw new TypeError('Invalid chamber history context');
   const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
   const row=await primary.prepare(authorityHistorySql).bind(cid,contestId,scopeId,periodId,ruleVersion,worldMs).first();
   if(!row||!Number.isSafeInteger(row.revision)||row.revision<1) throw new Error('Authoritative history not available');
   const historyRevision='r:'+row.revision;
   const facts=await readAffiliation({cid,worldMs,contestId,scopeId,periodId,ruleVersion,historyRevision});
   if(!facts||facts.cid!==cid||facts.historyRevision!==historyRevision||facts.contestId!==contestId||
      facts.scopeId!==scopeId||facts.periodId!==periodId||facts.ruleVersion!==ruleVersion||facts.worldMs!==worldMs)
     throw new Error('Authoritative affiliation fence mismatch');
   const offices=JSON.parse(row.offices),nominations=JSON.parse(row.nominations);
   if(!Array.isArray(offices)||!Array.isArray(nominations)||offices.length>512||nominations.length>512)
     throw new Error('Conflicting chamber authority history');
   return {cid,worldMs,contestId,scopeId,periodId,ruleVersion,revision:historyRevision,
     affiliation:facts.affiliation,offices,nominations};
 };
}
