// Worker-only glue. No client chooses a CID, party law, trust key, geography or proof.
// Service bindings read current private pins and signed UTF-8 packages. Neither a
// database row nor a supplied {verified:true} is a release approval. No private
// signing key, example geography, write to the office ledger or public route here.
import {createChamberBallotRepository,verifyChamberMembership} from './chamber-ballot-repository.mjs';
import {levels} from '../civic/rules.mjs';
import {createChamberTerritoryDirectory,createChamberCidBridge} from './chamber-directory.mjs';
import {createChamberVerifier} from './chamber-roster-verifier.mjs';
import {createChamberHistoryReader,createChamberNominationRepository} from './chamber-nomination-repository.mjs';

const need=(ok,k)=>{if(!ok)throw Error('chamber-authority:'+k)};
const id=x=>typeof x==='string'&&/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u.test(x)&&x.normalize('NFC')===x;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>=0&&x<=253402271999999;
const te=new TextEncoder();
const bytes=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16));
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&
 Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
const roles=['custodian','auditor'];
const tiers=['federal','state','city','district'];
const query=`SELECT c.contest_id AS id,c.scope_id AS scopeId,c.tier,c.rule_version AS ruleVersion,
 c.period_id AS periodId,c.directory_revision AS directoryRevision,c.roster_revision AS rosterRevision,
 c.frozen_world_ms AS frozenWorldMs,c.nomination_opens_ms AS nominationOpensWorldMs,
 c.nomination_closes_ms AS nominationClosesWorldMs,c.polls_open_ms AS pollsOpenWorldMs,
 c.polls_close_ms AS pollsCloseWorldMs,c.term_starts_ms AS termStartsWorldMs,c.term_ends_ms AS termEndsWorldMs
 FROM xile_chamber_contest c CROSS JOIN xile_world_now w WHERE c.contest_id=? AND w.rate=50
 AND w.world_ms>=c.frozen_world_ms AND NOT EXISTS
 (SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id)`;
// Each row makes a primary-key lookup, not a scan of the voter population.
const checkCandidates=`SELECT count(*) AS matched FROM json_each(?1) j
 JOIN xile_chamber_nomination n ON n.nomination_id=json_extract(j.value,'$[0]')
 JOIN xile_chamber_contest c ON c.contest_id=n.contest_id
 JOIN xile_chamber_ballot_seal a ON a.contest_id=c.contest_id
 WHERE c.contest_id=?2 AND n.cid=json_extract(j.value,'$[1]') AND n.slate_id IS json_extract(j.value,'$[2]')
 AND n.scope_id=c.scope_id AND n.rule_version=c.rule_version AND n.roster_revision=c.roster_revision
 AND n.directory_revision=c.directory_revision AND n.period_id=c.period_id AND n.frozen_world_ms=c.frozen_world_ms
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id)
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id)
 AND ((n.lane='reserved-independent' AND EXISTS(SELECT 1 FROM xile_chamber_ballot_independent i
     WHERE i.contest_id=c.contest_id AND i.nomination_id=n.nomination_id))
 OR (n.lane='party-list' AND EXISTS(SELECT 1 FROM xile_chamber_ballot_party p
     WHERE p.contest_id=c.contest_id AND p.slate_id=n.slate_id)))`;

export function chamberApprovalBytes({contestId,kind,digest,role,keyId}){
 need(id(contestId)&&['eligibility','slate'].includes(kind)&&hash(digest)&&roles.includes(role)&&id(keyId),'invalid-approval');
 return te.encode(JSON.stringify(['xile-official-chamber/1','production',contestId,kind,digest,role,keyId]));
}
function bindPolicy(p){
 need(p?.version==='xile-civic-ballot-policy-2026-12-14'&&p.format==='one-of-two-v1'&&
  p.selectionsPerEligibleVoterPerContest===1&&p.preserveExistingIndependentSeatQuotas===true&&
  JSON.stringify(p.chooseOneOf)==='["party-list","reserved-independent"]'&&
  same(p.weights,{player:1,'political-npc':1})&&p.partySeatAllocationMethod==='sainte-lague-v1'&&
  p.tiePolicy==='leave-unresolved-v1','unapproved-chamber-policy');
 return Object.freeze({version:p.version,partyMethod:p.partySeatAllocationMethod,tieMethod:p.tiePolicy,
  ballotFormat:p.format,playerWeight:p.weights.player,politicalNpcWeight:p.weights['political-npc']});
}
function trust(keys){
 need(Array.isArray(keys)&&keys.length===2&&roles.every(role=>keys.some(k=>k?.role===role))&&
  ['officialId','keyId','publicKey'].every(k=>keys[0][k]!==keys[1][k]),'independent-custody-required');
 return keys.map(k=>{
  need(id(k.officialId)&&id(k.keyId)&&hash(k.publicKey)&&time(k.notBeforeUtcMs)&&
    time(k.notAfterUtcMs)&&k.notBeforeUtcMs<k.notAfterUtcMs&&k.revokedAtUtcMs===null,'invalid-release-key');
  return Object.freeze({...k});
 });
}

export function createOfficialChamberAuthority({db,approvedPolicy,approvalKeys,releaseKeys,readServerUtcMs,territoryDirectory,
 readReleasePin,readPrivatePackage,readApprovedRoster,readPlayerIdentities,readNpcIdentities,
 readAffiliation,authenticate,actorTagKey,readProof,votingTagKey,memberTagKey,readNationalStation}={}){
 const policy=bindPolicy(approvedPolicy),keys=trust(releaseKeys);
 const directory=territoryDirectory??createChamberTerritoryDirectory({db,approvalKeys,readServerUtcMs});
 need([readReleasePin,readPrivatePackage].every(x=>typeof x==='function'),'missing-private-bindings');
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const one=(q,...p)=>primary().prepare(q).bind(...p).first();
 async function current(contestId,kind){
  const r=await readReleasePin({contestId,kind});
  const now=await readServerUtcMs();
  need(r?.contestId===contestId&&r.kind===kind&&r.enabled===true&&r.environment==='production'
   &&hash(r.digest)&&time(now)&&time(r.expiresAtUtcMs)&&now<r.expiresAtUtcMs
   &&keys.every(k=>k.notBeforeUtcMs<=now&&now<k.notAfterUtcMs),'release-disabled');
  const sealed=await one('SELECT digest FROM xile_chamber_release_pin WHERE contest_id=? AND kind=?',contestId,kind);
  need(sealed?.digest===r.digest,'release-pin-changed');
  return r.digest;
 }
 async function load(contestId,kind){
  need(id(contestId),'bad-contest');
  const digest=await current(contestId,kind);
  const maxBytes=kind==='slate'?1_250_000:8192;
  const p=await readPrivatePackage({contestId,kind,digest,maxBytes});
  const raw=p?.json;
  need(typeof raw==='string'&&raw.length<=maxBytes&&Array.isArray(p.signatures)&&p.signatures.length===2,'bad-package');
  const encoded=te.encode(raw);
  need(encoded.length<=maxBytes&&hex(await crypto.subtle.digest('SHA-256',encoded))===digest,'wrong-package-digest');
  for(const {role,keyId,publicKey} of keys){
   const s=p.signatures.find(x=>x?.keyId===keyId)?.signature;
   need(typeof s==='string'&&/^[a-f0-9]{128}$/.test(s)&&
    await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',bytes(publicKey),'Ed25519',false,['verify']),
       bytes(s),chamberApprovalBytes({contestId,kind,digest,role,keyId})),'unverified-release');
  }
  const value=JSON.parse(raw);
  need(JSON.stringify(value)===raw&&value?.contestId===contestId&&value.kind===kind,'ambiguous-document');
  return {digest,value};
 }
 async function eligibility(contestId){
  const {value:v,digest}=await load(contestId,'eligibility');
  const n=typeof readNationalStation==='function'?await one(`SELECT poll_clock timeBasis,poll_open_ms opensAtMs,poll_close_ms closesAtMs FROM xile_chamber_national_release WHERE contest_id=?`,contestId):null;
  const sql=n?query.replace(' AND w.rate=50',''):query;
  const c=await one(sql,contestId);
  need(!n||(same(n,v.pollWindow)&&hash(v.stationRoot)&&v.stationRoot!==v.rosterRoot&&Number.isSafeInteger(v.stationMembers)&&v.stationMembers>0),'signed-poll-window-or-station-proof-mismatch');
  need(same(c,v.contest)&&c.ruleVersion===policy.version&&
    ['rosterRoot','directoryRoot','playerIdentityRoot','npcIdentityRoot','distinctPrincipalAuditRoot'].every(k=>hash(v[k]))&&
    v.playerIdentityRoot!==v.npcIdentityRoot,'unresolved-freeze');
  const unit=await directory.read({revision:c.directoryRevision,expectedRoot:v.directoryRoot,frozenWorldMs:c.frozenWorldMs});
  const r=unit.readTerritory(c.tier,c.scopeId),li=levels[tiers.indexOf(c.tier)];
  need(r?.official===true&&r.capacities[0]===li?.seats&&r.capacities[1]===li?.reserved,'scope-not-approved');
  const law={...policy,tier:c.tier,scopeId:c.scopeId,seats:li.seats,independentSeats:li.reserved,
   independentMethod:'highest-votes-v1'};
  // The independent rule, age and calendar are never silently chosen here.
  need(same(law,v.law)&&v.franchise?.ruleVersion===policy.version,'signed-law-mismatch');
  const pin={revision:c.rosterRevision,directoryRevision:c.directoryRevision,periodId:c.periodId,
   frozenWorldMs:c.frozenWorldMs,playerIdentityRoot:v.playerIdentityRoot,npcIdentityRoot:v.npcIdentityRoot,
   rosterRoot:v.rosterRoot};
  const recheck=async()=>need(await current(contestId,'eligibility')===digest&&same(c,await one(sql,contestId)),'eligibility-revoked');
  return {law:{...law,approved:true},pin,digest,recheck,unit,c,v,nationalClock:n};
 }
 async function forActor(contestId,session){
  need(typeof authenticate==='function','missing-authentication');
  const a=await authenticate(session);
  need(a?.active===true&&['npc','player'].includes(a.source)&&id(a.cid)&&id(a.principalId),'no-active-character');
  const actor=Object.freeze({cid:a.cid,source:a.source,principalId:a.principalId});
  const authority=await eligibility(contestId);
  const {c,pin,unit,v,recheck,law}=authority;
  const bridge=createChamberCidBridge({pin,readApprovedRoster,readPlayerIdentities,readNpcIdentities});
  const readRoster=async req=>{
   need(req.cids.length===1&&req.cids[0]===actor.cid,'other-character');
   const data=await bridge(req),p=data.rows[0];
   need(!p||(p.principalId===actor.principalId&&p.source===actor.source),'principal-mismatch');
   return data;
  };
  const readWorldMs=async()=>{
   const r=authority.nationalClock?await one('SELECT world_ms FROM xile_world_now'):await one('SELECT world_ms FROM xile_world_now WHERE rate=?',50);
   need(time(r?.world_ms),'world-clock-unavailable');return r.world_ms;
  };
  const readHistory=async ctx=>createChamberHistoryReader({db,readAffiliation})(ctx);
  const verifier=createChamberVerifier({levels,directory:unit.verifierDirectory,
   contest:{...c,seats:law.seats,reserved:law.independentSeats},franchise:v.franchise,readRoster,readHistory,readWorldMs});
  return {actor,verifier,recheck,authority};
 }
 async function myEligibility(contestId,session){
  const {actor,verifier,recheck}=await forActor(contestId,session);
  const [e]=await verifier.selectEligible([actor.cid]);
  await recheck();
  return Object.freeze({contestId,eligible:e.eligible===true,candidate:e.candidate===true});
 }
 async function nominate(contestId,input,session){
  need(input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).every(k=>['lane','slateId','requestId'].includes(k)),'bad-nomination');
  const candidate={...input};
  const {actor,verifier,recheck}=await forActor(contestId,session);
  const guarded={contest:verifier.contest,verifyNomination:async q=>{
   const result=await verifier.verifyNomination(q);
   if(result.eligible)await recheck();
   return result;
  }};
  const repo=await createChamberNominationRepository({db,actorTagKey,authenticate:async()=>actor,verifier:guarded});
  return repo.nominate({...candidate,cid:actor.cid},session);
 }
 async function inspectSlate(pin,{c,digest,v,recheck,law}){
  const contestId=c.id;
  const slate=await load(contestId,'slate'),s=slate.value;
  need(s.eligibilityDigest===digest&&same(pin,s.pin)&&pin.scopeId===c.scopeId&&pin.tier===c.tier&&
    pin.ruleVersion===c.ruleVersion&&pin.ballotFormat===law.ballotFormat&&pin.periodId===c.periodId&&
    pin.rosterRevision===c.rosterRevision&&pin.directoryRevision===c.directoryRevision&&
    pin.frozenWorldMs===c.frozenWorldMs&&hash(pin.playerRoot)&&hash(pin.npcRoot)&&pin.npcs>0,'wrong-sealed-basis');
  const {slates,independents}=s;
  need(Array.isArray(slates)&&Array.isArray(independents)&&slates.length===pin.partyCount&&
   independents.length===pin.independentCount&&slates.length+independents.length<=2048,'invalid-slate-size');
  const rows=[],nom=new Set(),people=new Set(),groups=new Set();
  function add(x,slateId){
   need(id(x?.nominationId)&&id(x.candidateId)&&!nom.has(x.nominationId)&&!people.has(x.candidateId)&&rows.length<2048,'bad-nominee');
   nom.add(x.nominationId);people.add(x.candidateId);rows.push([x.nominationId,x.candidateId,slateId]);
  }
  for(const g of slates){
   need(id(g?.id)&&!groups.has(g.id)&&Array.isArray(g.candidates)&&g.candidates.length>0&&g.candidates.length<=500,'bad-party');
   groups.add(g.id);for(const x of g.candidates)add(x,g.id);
  }
  for(const x of independents)add(x,null);
  need(rows.length>0,'empty-slate');
  for(let n=0;n<rows.length;n+=256){
   const page=rows.slice(n,n+256);
   need((await one(checkCandidates,JSON.stringify(page),contestId))?.matched===page.length,'unavailable-nominee');
  }
  await recheck();
  need(await current(contestId,'slate')===slate.digest,'slate-revoked');
  return {verified:true,pin,law,directoryRoot:v.directoryRoot,slates,independents,slateDigest:slate.digest};
 }
 async function resolveFrozenAuthority(pin){
  return inspectSlate(pin,await eligibility(pin?.contestId));
 }
 async function sealedSlate(contestId,authority){
  const c=authority.c;
  const basis=await one(`SELECT b.player_root playerRoot,b.npc_root npcRoot,b.player_registered players,
   b.npc_registered npcs,b.independent_choices independentCount,b.party_choices partyCount,
   b.ballot_format ballotFormat FROM xile_chamber_ballot_basis b
   JOIN xile_chamber_ballot_seal s USING(contest_id) WHERE b.contest_id=?`,contestId);
  need(basis,'missing-sealed-basis');
  const pin={...basis,contestId,scopeId:c.scopeId,tier:c.tier,ruleVersion:c.ruleVersion,periodId:c.periodId,
   directoryRevision:c.directoryRevision,rosterRevision:c.rosterRevision,frozenWorldMs:c.frozenWorldMs};
  return inspectSlate(pin,authority);
 }
 // Private preflight only: no candidate IDs, voter identifiers, roots or proof.
 async function confirmSealedElection(contestId){
  const {pin,law}=await sealedSlate(contestId,await eligibility(contestId));
  return Object.freeze({contestId,tier:law.tier,scopeId:law.scopeId,ruleVersion:law.version,
   seats:law.seats,independentSeats:law.independentSeats,
   partySlates:pin.partyCount,independentCandidates:pin.independentCount,npcRegistered:pin.npcs>0});
 }
 // Single authenticated actor only, not a national bulk scheduler. Private
 // membership proofs come from the frozen registration service, never callers.
 async function cast(contestId,input,session){
  need(input&&typeof input==='object'&&!Array.isArray(input)&&
   Object.keys(input).every(k=>['requestId','partySlateId','independentNominationId'].includes(k)),'bad-ballot');
  const ballot={...input};
  const {actor,verifier,authority}=await forActor(contestId,session);
  need(typeof readProof==='function','missing-membership-proof-binding');
  await sealedSlate(contestId,authority);
  const guardedProof=async q=>{
   const proof=await readProof(q);
   await authority.recheck();
   await current(contestId,'slate');
   return proof;
  };
  const natural=typeof readNationalStation==='function'&&await one('SELECT 1 found FROM xile_chamber_national_release WHERE contest_id=?',contestId);
  const stationLookup=natural?async q=>{
   const result=await readNationalStation(q);
   if(!result||!id(result.id)||q.cid!==result.cid||q.source!==result.source||result.stationRoot!==authority.v.stationRoot
     ||result.count!==authority.v.stationMembers) return null;
   const leaf=hex(await crypto.subtle.digest('SHA-256',te.encode(JSON.stringify([
    'xile:chamber:station:leaf:v1',q.context.contestId,q.context.scopeId,q.context.rosterRevision,
    q.context.directoryRevision,q.source,q.cid,q.subjectTag,result.id
   ]))));
   if(!await verifyChamberMembership({root:authority.v.stationRoot,count:result.count,index:result.index,siblings:result.siblings,leaf}))return null;
   await authority.recheck();await current(contestId,'slate');return result;
  }:undefined;
  const repo=await createChamberBallotRepository({db,verifier,authenticate:async()=>actor,
   readProof:guardedProof,votingTagKey,memberTagKey,readNationalStation:stationLookup});
  return repo.cast({...ballot,cid:actor.cid},session);
 }
 async function publicBallot(contestId){
  const {pin,slates,independents}=await sealedSlate(contestId,await eligibility(contestId));
  const publicName=name=>typeof name==='string'&&name.normalize('NFC')===name&&name.length>=1&&name.length<=100&&
    !/[\u0000-\u001f\u007f-\u009f]/.test(name);
  need(slates.every(g=>publicName(g.publicLabel)&&g.candidates.every(c=>publicName(c.publicLabel)))&&
   independents.every(c=>publicName(c.publicLabel)),'signed-public-ballot-labels-missing');
  return {contestId,tier:pin.tier,scopeId:pin.scopeId,
   parties:slates.map(g=>({id:g.id,label:g.publicLabel,names:g.candidates.map(c=>c.publicLabel)})),
   independents:independents.map(c=>({id:c.nominationId,label:c.publicLabel}))};
 }

 async function npcPartyBasis(contestId){
  const authority=await eligibility(contestId);
  const {pin,slates,independents,slateDigest}=await sealedSlate(contestId,authority);
  return {contestId,kind:'parliamentary',frozenWorldMs:pin.frozenWorldMs,rosterDigest:authority.digest,ballotDigest:slateDigest,
   choices:[...slates.map(g=>({id:g.id,kind:'party-list',partyId:g.id})),
    ...independents.map(g=>({id:g.nominationId,kind:'independent',partyId:null}))]};
 }
 return Object.freeze({myEligibility,nominate,cast,resolveFrozenAuthority,confirmSealedElection,publicBallot,npcPartyBasis});
}

