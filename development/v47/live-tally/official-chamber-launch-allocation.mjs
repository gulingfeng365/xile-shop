// Server-only, read-only. Bind resolveFrozenAuthority to a verifier of the
// signed contest, rule, ordered slate and roster manifest, NEVER HTTP input.
// No office assignment or result publication: recheck the stop fence at certification.
import {createChamberClosedTally} from './chamber-closed-tally.mjs';
import {deriveChamberSeats} from './chamber-seat-allocation.mjs';
import {createChamberTerritoryDirectory} from './chamber-directory.mjs';

const need=(ok,key)=>{if(!ok)throw Error('chamber-launch:'+key)};
const SQL=`SELECT c.contest_id AS contestId,c.scope_id AS scopeId,c.tier,c.rule_version AS ruleVersion,
 c.period_id AS periodId,c.directory_revision AS directoryRevision,c.roster_revision AS rosterRevision,
 c.frozen_world_ms AS frozenWorldMs,b.player_root AS playerRoot,b.npc_root AS npcRoot,
 b.player_registered AS players,b.npc_registered AS npcs,b.independent_choices AS independentCount,
 b.party_choices AS partyCount,b.ballot_format AS ballotFormat
 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
 JOIN xile_chamber_ballot_seal s USING(contest_id)
 WHERE c.contest_id=? AND b.scope_id=c.scope_id AND b.rule_version=c.rule_version
 AND b.directory_revision=c.directory_revision AND b.roster_revision=c.roster_revision
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop t WHERE t.contest_id=c.contest_id)`;

export function createOfficialChamberAllocation({db,approvalKeys,readServerUtcMs,territoryDirectory,resolveFrozenAuthority,readNationalClock=false}={}){
 need(typeof resolveFrozenAuthority==='function','missing-authority');
 const directory=territoryDirectory??createChamberTerritoryDirectory({db,approvalKeys,readServerUtcMs});
 const readTally=createChamberClosedTally(db,{readNationalClock});
 return async function allocate(contestId){
  const tally=await readTally(contestId);
  if(!tally || tally.phase!=='counted-awaiting-certification')return null;
  need(tally.ballotFormat==='one-of-two-v1','wrong-ballot-format');
  const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const pin=await primary().prepare(SQL).bind(contestId).first();
  need(pin && pin.contestId===contestId && pin.scopeId===tally.scopeId &&
   pin.tier===tally.tier && pin.ruleVersion===tally.ruleVersion && pin.ballotFormat===tally.ballotFormat &&
   pin.players===tally.source.player.registered && pin.npcs===tally.source.npc.registered &&
   pin.npcs>0,'inconsistent-basis');
  const authority=await resolveFrozenAuthority(Object.freeze({...pin}));
  need(authority?.verified===true && Object.keys(pin).every(k=>authority.pin?.[k]===pin[k]),'unverified-snapshot');
  const {law,slates,independents,directoryRoot}=authority;
  need(law?.approved===true && law.partyMethod==='sainte-lague-v1' &&
   law.tieMethod==='leave-unresolved-v1' && law.independentMethod==='highest-votes-v1','unapproved-law');
  need(slates?.length===pin.partyCount && independents?.length===pin.independentCount,'incomplete-slate');
  const dir=await directory.read({revision:pin.directoryRevision,expectedRoot:directoryRoot,frozenWorldMs:pin.frozenWorldMs});
  const territory=dir.readTerritory(pin.tier,pin.scopeId);
  need(territory?.official===true && territory.capacities[0]===law.seats &&
   territory.capacities[1]===law.independentSeats,'unverified-territory');
  const allocation=deriveChamberSeats({law,tally,slates,independents});
  const current=await primary().prepare(SQL).bind(contestId).first();
  need(current && Object.keys(pin).every(k=>current[k]===pin[k]),'stopped-or-changed');
  return {allocation,source:tally.source,directoryRoot,phase:'counted-awaiting-certification',...(tally.timeBasis?{timeBasis:tally.timeBasis,closedAt:tally.closesAt}:{})};
 };
}
