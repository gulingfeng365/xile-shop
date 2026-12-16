// Server-only projection. All inputs except the requested choice must be
// resolved in one trusted snapshot. Never take actor/mandate from request JSON.
import {statute} from '../society/statutes.mjs';
import {TIERS} from './parliament-policy.mjs';

const id = s => typeof s==='string' && s.trim()===s && s.length>0 && s.length<=128;
const time = n => Number.isSafeInteger(n) && n>=0;
const deny = reason => ({status:'denied', reason});

// Same rule for citizens, including after a controller handover. Keep both
// the law applicable at the event and its revision for later review.
export function lawAtEvent(state, actor, key) {
  if (!id(actor?.personId) || !id(actor.actorId) || !['player','npc'].includes(actor.kind)
      || actor.active!==true) return deny('invalid-identity');
  if (!state || !time(state.lawRevision ?? 0) || !id(key)) return deny('invalid-law');
  const rule = statute(state,key);
  if (!rule || typeof rule.enabled!=='boolean' || key!==rule.id) return deny('invalid-law');
  return {status:rule.enabled?'applicable':'inactive',personId:actor.personId,
    statute:key,revision:state.lawRevision??0,classification:rule.classification};
}

// Admission only: cannot enact a law or trigger a site effect. Passed bills
// still require the separate certified adoption and government executor.
export function reviewStatuteVote({clock,actor,term,bill,state,online,revision}) {
  if (!time(clock?.now) || clock.paused!==false) return deny('clock');
  const now=clock.now, law=lawAtEvent(state,actor,bill?.statute);
  if (law.status==='denied') return law;
  if (!id(bill.id) || bill.stage!=='voting' || !id(bill.level) || !Object.hasOwn(TIERS,bill.level)
      || !id(bill.area) || typeof bill.enabled!=='boolean'
      || !time(bill.opens) || !time(bill.closes) || now<bill.opens || now>=bill.closes)
    return deny('bill');
  if (revision!==law.revision || bill.revision!==revision) return deny('stale-law');
  if (!id(term?.term_id) || term.person_id!==actor.personId || term.actor_id!==actor.actorId
      || term.actor_kind!==actor.kind || term.area!==bill.area || term.tier!==bill.level
      || !time(term.started_at) || term.started_at>now || term.ended_at!==null)
    return deny('mandate');
  if (actor.kind==='player' && online!==true) return {status:'waiting',reason:'personal-decision'};
  return {status:'eligible',billId:bill.id,termId:term.term_id,personId:actor.personId,
    statute:law.statute,revision:law.revision,at:now};
}
