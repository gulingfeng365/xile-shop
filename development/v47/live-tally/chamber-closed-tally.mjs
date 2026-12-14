// Read-only aggregate. It intentionally does not award seats or certify an election.
const ID=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const utc50=50;
const validId=id=>typeof id==='string'&&ID.test(id)&&id.normalize('NFC')===id;
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=200_000_000;
const CHECK=(ok,n)=>{if(!ok)throw Error('chamber-tally:'+n);};
const SQL=`WITH
 phase AS (
  SELECT c.contest_id,c.scope_id,c.tier,c.rule_version,c.polls_open_ms,c.polls_close_ms,w.rate,w.world_ms,
    b.ballot_format,b.player_registered,b.npc_registered,
    (s.contest_id IS NOT NULL) AS stopped,(q.contest_id IS NOT NULL) AS sealed
  FROM xile_chamber_contest c CROSS JOIN xile_world_now w
  LEFT JOIN xile_chamber_ballot_basis b USING(contest_id)
  LEFT JOIN xile_chamber_contest_stop s USING(contest_id)
  LEFT JOIN xile_chamber_ballot_seal q USING(contest_id)
  WHERE c.contest_id=?1
 ),
 eligible_snapshot AS (SELECT * FROM phase WHERE stopped=0 AND sealed=1 AND rate=50 AND world_ms>=polls_close_ms),
 vote_counts AS (
  SELECT a.source,COUNT(*) n FROM xile_chamber_anonymous_ballot a
  JOIN eligible_snapshot p USING(contest_id) GROUP BY a.source
 ),
 receipt_counts AS (
  SELECT r.source,COUNT(*) n FROM xile_chamber_ballot_receipt r
  JOIN eligible_snapshot p USING(contest_id) GROUP BY r.source
 ),
 lane_counts AS (
  SELECT a.source,'independent' lane,a.independent_nomination_id choice,COUNT(*) votes
  FROM xile_chamber_anonymous_ballot a JOIN eligible_snapshot p USING(contest_id)
  WHERE a.independent_nomination_id IS NOT NULL GROUP BY a.source,a.independent_nomination_id
  UNION ALL
  SELECT a.source,'party' lane,a.party_slate_id choice,COUNT(*) votes
  FROM xile_chamber_anonymous_ballot a JOIN eligible_snapshot p USING(contest_id)
  WHERE a.party_slate_id IS NOT NULL GROUP BY a.source,a.party_slate_id
 )
 SELECT *,
 (SELECT json_group_object(source,n) FROM vote_counts) AS ballots,
 (SELECT json_group_object(source,n) FROM receipt_counts) AS receipts,
 (SELECT json_group_array(json_object('source',source,'lane',lane,'choice',choice,'votes',votes)) FROM lane_counts) AS choices
 FROM phase`;
const nationalSQL=SQL
 .replace('c.polls_open_ms,c.polls_close_ms,w.rate,w.world_ms,',
   `coalesce(n.poll_open_ms,c.polls_open_ms) polls_open_ms,coalesce(n.poll_close_ms,c.polls_close_ms) polls_close_ms,w.rate,
     CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END world_ms,
     coalesce(n.poll_clock,'game') time_basis,(n.contest_id IS NOT NULL) national,
     CASE WHEN n.contest_id IS NULL THEN 1 ELSE
     (SELECT COUNT(*) FROM xile_chamber_national_station a WHERE a.contest_id=n.contest_id)=
     (SELECT COUNT(*) FROM xile_chamber_national_station_report a WHERE a.contest_id=n.contest_id) END station_verified,`)
 .replace('LEFT JOIN xile_chamber_ballot_basis b USING(contest_id)',
   'LEFT JOIN xile_chamber_national_release n USING(contest_id) LEFT JOIN xile_chamber_ballot_basis b USING(contest_id)')
 .replace('rate=50 AND world_ms>=polls_close_ms','(national=1 OR rate=50) AND station_verified=1 AND world_ms>=polls_close_ms');
export function createChamberClosedTally(db,{readNationalClock=false}={}){
 CHECK(typeof db?.prepare==='function','missing-authoritative-store');
 return async function read(id){
  CHECK(validId(id),'invalid-id');
  const d=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const row=await d.prepare(readNationalClock?nationalSQL:SQL).bind(id).first();
  if(!row)return null;
  CHECK((row.national===1||row.rate===utc50)&&count(row.stopped)&&count(row.sealed),'invalid-state');
  const summary={id,scopeId:row.scope_id,tier:row.tier,ruleVersion:row.rule_version,opensAt:row.polls_open_ms,closesAt:row.polls_close_ms,...(row.national===1?{timeBasis:row.time_basis}:{})};
  if(row.stopped)return {...summary,phase:'cancelled'};
  if(row.world_ms<row.polls_open_ms)return {...summary,phase:'scheduled'};
  if(!row.sealed)return {...summary,phase:'not-sealed'};
  if(row.world_ms<row.polls_close_ms)return {...summary,phase:'open'};
  if(row.national===1&&row.station_verified!==1)return {...summary,phase:'counting'};
  CHECK(['one-of-two-v1','dual-lane-v1'].includes(row.ballot_format),'rule-format');
  const ballots=JSON.parse(row.ballots),receipts=JSON.parse(row.receipts),choices=JSON.parse(row.choices);
  CHECK([ballots,receipts].every(o=>o&&Object.keys(o).every(k=>['player','npc'].includes(k)))
   &&Array.isArray(choices)&&choices.length<=40_000,'bad-aggregate-shape');
  CHECK(count(row.player_registered)&&count(row.npc_registered),'bad-registered');
  const source={player:{registered:row.player_registered,cast:ballots.player??0},npc:{registered:row.npc_registered,cast:ballots.npc??0}};
  for(const k of Object.keys(source)){
   CHECK(count(source[k].cast)&&source[k].cast=== (receipts[k]??0)&&source[k].cast<=source[k].registered,'receipt-ballot-mismatch');
   source[k].abstained=source[k].registered-source[k].cast;
  }
  const perLane={player:{independent:0,party:0},npc:{independent:0,party:0}},seen=new Set();
  for(const v of choices){
   CHECK(Object.hasOwn(source,v.source)&&['independent','party'].includes(v.lane)&&validId(v.choice)&&count(v.votes)&&v.votes>0,'invalid-choice-aggregate');
   const key=JSON.stringify([v.source,v.lane,v.choice]);CHECK(!seen.has(key),'duplicate-choice-aggregate');seen.add(key);
   perLane[v.source][v.lane]+=v.votes;
  }
  for(const s of Object.keys(source)){
   const {independent,party}=perLane[s];
   CHECK(independent<=source[s].cast&&party<=source[s].cast&&independent+party>=source[s].cast
    &&(row.ballot_format==='dual-lane-v1'||independent+party===source[s].cast),'invalid-lane-turnout');
  }
  choices.sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:a.lane<b.lane?-1:a.lane>b.lane?1:a.choice<b.choice?-1:a.choice>b.choice?1:0);
  return {...summary,phase:'counted-awaiting-certification',ballotFormat:row.ballot_format,source,choices};
 };
}
