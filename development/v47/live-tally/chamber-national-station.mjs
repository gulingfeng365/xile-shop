// National chamber delta. These methods are composed on private server bindings, not exposed as arbitrary RPC.
const CANDIDATE_ID=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const HASH=/^[a-f0-9]{64}$/;
const OFFICE_VERSION='xile-civic-ballot-policy-2026-12-14';
const MAX_TIME=253402214399999;
const validId=s=>typeof s==='string'&&CANDIDATE_ID.test(s)&&s.normalize('NFC')===s;
const t=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_TIME;
const n=(v,max=200000000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const fail=(status,code)=>Object.freeze({ok:false,status,code});
const require=(x,e)=>{if(!x)throw Error('national-chamber:'+e);};
export const FEDERAL_PARTIES=Object.freeze([
 Object.freeze({id:'democratic-alliance',name:'民主联盟党'}),
 Object.freeze({id:'social-democratic',name:'社会民主党'}),
 Object.freeze({id:'conservative',name:'保守党'}),
]);
export const FEDERAL_SEATS=Object.freeze({total:500,independent:150,party:350});
const legalPhaseOrder=['frozenWorldMs','nominationOpensWorldMs','nominationClosesWorldMs','pollsOpenWorldMs','pollsCloseWorldMs','termStartsWorldMs','termEndsWorldMs'];
export function parseNationalLaunch(plan){
 const scopes=['contestId','periodId','scopeId','rosterRevision','directoryRevision'];
 require(plan&&scopes.every(k=>validId(plan[k]))&&/^chamber-/.test(plan.contestId)&&plan.tier==='federal'&&plan.ruleVersion===OFFICE_VERSION,'bad-federal-plan');
 require(HASH.test(plan.approvalRoot??'')&&legalPhaseOrder.every(k=>t(plan[k])),'bad-signed-plan');
 const [frozen,nomOpen,nomClose,pollOpen,pollClose,termStart,termEnd]=legalPhaseOrder.map(k=>plan[k]);
 require(frozen<=nomOpen&&nomOpen<nomClose&&nomClose<=pollOpen&&pollOpen<pollClose&&pollClose<=termStart&&termStart<termEnd,'bad-world-schedule');
 const timeBasis=plan.timeBasis??'server';
 const opensAtMs=plan.opensAtMs,closesAtMs=plan.closesAtMs;
 require(['server','game'].includes(timeBasis)&&t(opensAtMs)&&t(closesAtMs)&&opensAtMs<closesAtMs&&
  (timeBasis!=='game'||opensAtMs===pollOpen&&closesAtMs===pollClose),'bad-poll-window');
 require(plan.seats===FEDERAL_SEATS.total&&plan.independentSeats===FEDERAL_SEATS.independent,'seat-law-mismatch');
 require(Array.isArray(plan.stations)&&plan.stations.length>0&&plan.stations.length<=2048,'missing-signed-stations');
 const seen=new Set();
 const stations=plan.stations.map(x=>{
  require(validId(x?.id)&&!seen.has(x.id)&&n(x.registered)&&n(x.staffedBooths,100000)&&x.staffedBooths>=1&&n(x.serviceMs,3600000)&&x.serviceMs>=1000&&
   typeof x.publiclyReported==='boolean','bad-station');
  seen.add(x.id);
  return Object.freeze({id:x.id,registered:x.registered,staffedBooths:x.staffedBooths,serviceMs:x.serviceMs,publiclyReported:x.publiclyReported});
 });
 require(stations.some(x=>x.publiclyReported),'no-public-station');
 return Object.freeze({...Object.fromEntries(scopes.map(k=>[k,plan[k]])),...Object.fromEntries(legalPhaseOrder.map(k=>[k,plan[k]])),
  approvalRoot:plan.approvalRoot,timeBasis,opensAtMs,closesAtMs,stations:Object.freeze(stations)});
}
// verifySession obtains the authenticated account ID from the service's real
// host-only session cookie. readFrozenProposal belongs to the signed private
// publication authority: it must verify federal directory/eligibility/poll-window
// and station roots. No request-supplied objects, claims or keys are accepted.
export function createNationalChamberPublisher({db,ownerUid,verifySession,readFrozenProposal}={}){
 require(typeof db?.prepare==='function'&&typeof db?.batch==='function'&&typeof ownerUid==='string'&&ownerUid.length!==0&&
  typeof verifySession==='function'&&typeof readFrozenProposal==='function','launch-unbound');
 const isOwner=async ctx=>{const session=await verifySession(ctx);return session?.active===true&&session?.uid===ownerUid;};
 return async function publish(input,session){
  if(!await isOwner(session))return fail(403,'SUPER_ADMIN_REQUIRED');
  if(!input||Object.keys(input).length!==1||!Object.hasOwn(input,'approvedProposalId')||!validId(input.approvedProposalId))return fail(400,'INVALID_PROPOSAL');
  const approved=await readFrozenProposal(input.approvedProposalId);
  if(!approved)return fail(409,'APPROVED_PROPOSAL_NOT_FOUND');
  const p=parseNationalLaunch(approved);
  if(!await isOwner(session))return fail(403,'SUPER_ADMIN_REQUIRED');
  const root=db.prepare('SELECT approved_proposal_root FROM xile_chamber_national_release WHERE contest_id=?').bind(p.contestId);
  const prior=await root.first();
  if(prior)return prior.approved_proposal_root===p.approvalRoot
   ?{ok:true,contestId:p.contestId,replayed:true,phase:'prepared-awaiting-signed-ballot'}:fail(409,'CONTEST_ID_TAKEN');
  const insert=db.prepare(`INSERT INTO xile_chamber_contest (contest_id,period_id,scope_id,tier,rule_version,roster_revision,directory_revision,
   frozen_world_ms,nomination_opens_ms,nomination_closes_ms,polls_open_ms,polls_close_ms,term_starts_ms,term_ends_ms)
   VALUES (?,?,?,'federal',?,?,?,?,?,?,?,?,?,?)`).bind(p.contestId,p.periodId,p.scopeId,OFFICE_VERSION,p.rosterRevision,p.directoryRevision,...legalPhaseOrder.map(k=>p[k]));
  const marker=db.prepare(`INSERT INTO xile_chamber_national_release(contest_id,approved_proposal_root,approved_world_ms,poll_clock,poll_open_ms,poll_close_ms)
   SELECT ?,?,w.world_ms,?,?,? FROM xile_world_now w`).bind(p.contestId,p.approvalRoot,p.timeBasis,p.opensAtMs,p.closesAtMs);
  const stations=db.prepare(`INSERT INTO xile_chamber_national_station(contest_id,station_id,registered,staffed_booths,service_ms,publish_individually)
   SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.registered'),json_extract(value,'$.staffedBooths'),json_extract(value,'$.serviceMs'),
    json_extract(value,'$.publiclyReported') FROM json_each(?)`).bind(p.contestId,JSON.stringify(p.stations));
  try {
   const results=await db.batch([insert,marker,stations]);
   require(results?.every(x=>x.success===true),'launch-not-committed');
  }catch(error){
   const raced=await root.first();
   if(raced?.approved_proposal_root===p.approvalRoot)return {ok:true,contestId:p.contestId,replayed:true,phase:'prepared-awaiting-signed-ballot'};
   if(raced)return fail(409,'CONTEST_ID_TAKEN');
   throw error;
  }
  return {ok:true,contestId:p.contestId,replayed:false,phase:'prepared-awaiting-signed-ballot'};
 };
}

export const PUBLISH_STATION_SQL=`WITH listed AS (
 SELECT a.independent_nomination_id independent,a.party_slate_id party
 FROM xile_chamber_national_station_ballot j JOIN xile_chamber_anonymous_ballot a USING(contest_id,ballot_nonce)
 WHERE j.contest_id=?1 AND j.station_id=?2
 ), choices AS (
 SELECT 'independent' lane,independent id,count(*) votes FROM listed WHERE independent IS NOT NULL GROUP BY independent
 UNION ALL SELECT 'party',party,count(*) FROM listed WHERE party IS NOT NULL GROUP BY party
 ), json_choices AS (
 SELECT json_group_array(json_object('lane',lane,'id',id,'votes',votes)) value
 FROM (SELECT lane,id,votes FROM choices ORDER BY lane,id)
 )
 INSERT INTO xile_chamber_national_station_report(contest_id,station_id,ballots_received,choices_json,reported_world_ms)
 SELECT s.contest_id,s.station_id,(SELECT count(*) FROM listed),v.value,w.world_ms
 FROM xile_chamber_national_station s JOIN xile_chamber_national_release r USING(contest_id)
 JOIN xile_chamber_ballot_seal b USING(contest_id) CROSS JOIN xile_world_now w CROSS JOIN json_choices v
 WHERE s.contest_id=?1 AND s.station_id=?2 AND r.poll_close_ms<=(CASE r.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop WHERE contest_id=s.contest_id)
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_national_station_report q WHERE q.contest_id=s.contest_id AND q.station_id=s.station_id)
 RETURNING station_id`;
// Only the private queue calls this once genuine ballot input for that station
// has closed. The count commit is its publication: no pre-counted batches to replay.
export async function publishNationalStation(db,contestId,stationId){
 require(validId(contestId)&&validId(stationId),'bad-station-request');
 return Boolean(await primary(db).prepare(PUBLISH_STATION_SQL).bind(contestId,stationId).first());
}

const progress=`WITH p AS (
 SELECT r.contest_id,r.poll_clock,r.poll_open_ms,r.poll_close_ms,
 (CASE r.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END) current_ms,
 EXISTS(SELECT 1 FROM xile_chamber_contest_stop t WHERE t.contest_id=r.contest_id) stopped,
 EXISTS(SELECT 1 FROM xile_chamber_ballot_seal s WHERE s.contest_id=r.contest_id) sealed
 FROM xile_chamber_national_release r CROSS JOIN xile_world_now w WHERE r.contest_id=?1
 ), counted AS (
 SELECT j.ballots_received,j.choices_json,s.publish_individually FROM xile_chamber_national_station_report j
 JOIN xile_chamber_national_station s USING(contest_id,station_id) JOIN p USING(contest_id)
 WHERE p.stopped=0 AND p.sealed=1 AND p.current_ms>=p.poll_close_ms
 ), summary AS (
 SELECT (SELECT coalesce(sum(sm.ballots_received),0) FROM xile_chamber_national_station_total sm WHERE sm.contest_id=p.contest_id) AS "cast",
 (SELECT coalesce(sum(st.registered),0) FROM xile_chamber_national_station st WHERE st.contest_id=p.contest_id) registered,
 (SELECT count(*) FROM xile_chamber_national_station st WHERE st.contest_id=p.contest_id AND st.publish_individually=1) public_stations,
 (SELECT count(*) FROM xile_chamber_national_station st WHERE st.contest_id=p.contest_id AND st.publish_individually=0) private_stations,
 (SELECT count(*) FROM counted WHERE publish_individually=1) reported,
 (SELECT count(*) FROM counted WHERE publish_individually=0) private_reported
 FROM p
 ), aggregates AS (
 SELECT json_extract(j.value,'$.lane') lane,json_extract(j.value,'$.id') id,sum(json_extract(j.value,'$.votes')) votes
 FROM counted c JOIN json_each(c.choices_json) j GROUP BY lane,id
 ), results AS (
 SELECT json_group_array(json_object('lane',lane,'id',id,'votes',votes)) choices FROM aggregates
 ) SELECT p.*,s.*,results.choices FROM p CROSS JOIN summary s CROSS JOIN results`;
export async function readNationalProgress(db,contestId){
 require(validId(contestId),'bad-contest-request');
 const row=await primary(db).prepare(progress).bind(contestId).first();
 if(!row)return null;
 const base={contestId,timeBasis:row.poll_clock,opensAtMs:row.poll_open_ms,closesAtMs:row.poll_close_ms};
 if(row.stopped)return {...base,stage:'cancelled'};
 if(row.current_ms<row.poll_open_ms)return {...base,stage:'scheduled'};
 if(!row.sealed)return {...base,stage:'awaiting-signed-ballot'};
 require(n(row.cast)&&n(row.registered)&&row.cast<=row.registered,'invalid-turnout');
 const totals={registered:row.registered,cast:row.cast,turnout:row.registered?row.cast/row.registered:0};
 if(row.current_ms<row.poll_close_ms)return {...base,...totals,stage:'open'};
 const visible=row.reported>0&&row.private_reported===row.private_stations;
 const choices=visible?JSON.parse(row.choices):[];
 require(choices.every(x=>['independent','party'].includes(x.lane)&&validId(x.id)&&n(x.votes)),'invalid-counted-choices');
 const openedVotes=visible?choices.reduce((a,x)=>a+x.votes,0):null;
 const final=visible&&row.reported===row.public_stations;
 require(openedVotes===null||openedVotes<=row.cast&&(!final||openedVotes===row.cast),'count-turnout-mismatch');
 return {...base,...totals,stage:final?'counted-awaiting-certification':'counting',
  reportingStations:row.reported,totalStations:row.public_stations,openedVotes,choices};
}
