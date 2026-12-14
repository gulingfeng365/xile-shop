import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createNationalChamberPublisher,readNationalProgress,publishNationalStation,FEDERAL_PARTIES,FEDERAL_SEATS,parseNationalLaunch} from './chamber-national-station.mjs';
import {createChamberClosedTally} from './chamber-closed-tally.mjs';
const schema=k=>readFileSync(new URL(k,import.meta.url),'utf8');
const sqlite=new DatabaseSync(':memory:',{enableForeignKeyConstraints:true});
sqlite.exec(`CREATE TABLE fixture_clock(world_ms INTEGER,server_ms INTEGER,day_index INTEGER,rate INTEGER);
 INSERT INTO fixture_clock VALUES(1000,61000,0,50);
 CREATE VIEW xile_world_now AS SELECT * FROM fixture_clock;
 CREATE TABLE xile_world_floor(singleton INTEGER PRIMARY KEY,server_ms INTEGER,day_index INTEGER);
 INSERT INTO xile_world_floor VALUES(1,0,0);`);
for(const name of ['chamber-nomination-persistence.sql','chamber-ballot-persistence.sql','official-chamber-launch-actor.sql',
  'official-chamber-launch-authority.sql','official-chamber-runtime-gates.sql','chamber-national-station.sql'])sqlite.exec(schema(name));
const tz=(game,server,rate=50)=>sqlite.prepare('UPDATE fixture_clock SET world_ms=?,server_ms=?,rate=?').run(game,server,rate);
const db={
 prepare(sql){
  return {bind(...args) {
   const numbered=[];
   const q=sql.replace(/\?(\d+)/g,(_,at)=>{numbered.push(args[Number(at)-1]);return '?';});
   const v=numbered.length?numbered:args;
   return {first:async()=>sqlite.prepare(q).get(...v)??null,
    run:async()=>({success:true,result:sqlite.prepare(q).run(...v)})};
  }};
 },
 async batch(a){sqlite.exec('BEGIN IMMEDIATE');try{const res=await Promise.all(a.map(s=>s.run()));sqlite.exec('COMMIT');return res;}catch(e){sqlite.exec('ROLLBACK');throw e;}}
};
const law='xile-civic-ballot-policy-2026-12-14';
const stationRows=[
 {id:'physical-a',registered:4,staffedBooths:1,serviceMs:60000,publiclyReported:true},
 {id:'physical-b',registered:3,staffedBooths:1,serviceMs:12000,publiclyReported:true},
 {id:'remote',registered:1,staffedBooths:1,serviceMs:1000,publiclyReported:false},
];
const base={contestId:'chamber-national-test',periodId:'fixture-cycle',scopeId:'fixture-nation',tier:'federal',
 ruleVersion:law,rosterRevision:'fixture-register',directoryRevision:'fixture-directory',approvalRoot:'a'.repeat(64),
 seats:500,independentSeats:150,frozenWorldMs:1000,nominationOpensWorldMs:2000,nominationClosesWorldMs:3000,
 pollsOpenWorldMs:4000,pollsCloseWorldMs:5000,termStartsWorldMs:6000,termEndsWorldMs:7000,
 opensAtMs:121000,closesAtMs:301000,stations:stationRows};
let read=0;
const publish=createNationalChamberPublisher({db,ownerUid:'sole-owner',verifySession:async a=>a,
 readFrozenProposal:async id=>{read++;assert.equal(id,'fixture-approval');return base;}});
assert.deepEqual(FEDERAL_PARTIES.map(x=>x.name),['民主联盟党','社会民主党','保守党']);
assert.deepEqual(FEDERAL_SEATS,{total:500,independent:150,party:350});
assert.equal((await publish({approvedProposalId:'fixture-approval'},{active:true,uid:'ordinary-admin',role:'owner'})).status,403);
assert.equal(read,0);
assert.equal((await publish({approvedProposalId:'fixture-approval'},{active:false,uid:'sole-owner'})).status,403);
assert.equal((await publish({approvedProposalId:'fixture-approval',tier:'state'},{active:true,uid:'sole-owner'})).status,400);
assert.equal((await publish({approvedProposalId:'fixture-approval'},{active:true,uid:'sole-owner'})).ok,true);
assert.equal((await publish({approvedProposalId:'fixture-approval'},{active:true,uid:'sole-owner'})).replayed,true);
const contest=base.contestId;
assert.equal((await readNationalProgress(db,contest)).stage,'scheduled');
sqlite.prepare("INSERT INTO xile_chamber_release_pin VALUES(?,'eligibility',?)").run(contest,'a'.repeat(64));
tz(2500,62000);
const nominate=(id,party)=> {
 const cid='candidate-'+id;
 sqlite.prepare('INSERT INTO xile_chamber_history_head VALUES(?,1)').run(cid);
 sqlite.prepare('INSERT INTO xile_chamber_nomination VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,contest,cid,'player','c'.repeat(64),cid,
  party?'party-list':'reserved-independent',party,1,base.periodId,base.scopeId,law,base.rosterRevision,base.directoryRevision,1000,2500,3000,2500);
};
assert.throws(()=>nominate('invalid','unapproved-party'),/national_unknown_party/);
nominate('independent-1',null);nominate('party-nominee','democratic-alliance');
tz(3500,64000);
const pRoot='0'.repeat(64),nRoot='1'.repeat(64);
sqlite.prepare("INSERT INTO xile_chamber_ballot_basis VALUES(?,?,?,?,?,'one-of-two-v1',?,?,?,?,?,?)").run(contest,base.scopeId,law,
 base.rosterRevision,base.directoryRevision,pRoot,nRoot,3,5,1,1);
sqlite.prepare("INSERT INTO xile_chamber_ballot_independent VALUES(?,?)").run(contest,'independent-1');
sqlite.prepare("INSERT INTO xile_chamber_ballot_party VALUES(?,?)").run(contest,'democratic-alliance');
sqlite.prepare("INSERT INTO xile_chamber_release_pin VALUES(?,'slate',?)").run(contest,'b'.repeat(64));
sqlite.prepare("INSERT INTO xile_chamber_ballot_seal VALUES(?,?)").run(contest,3500);
const vote=(id,source,station,independent=null,party='democratic-alliance',principal=id)=>{
 const a=[contest,'cid-'+id,source,'12345678-1234-4123-8123-1234567890ab',
  principal.toString(16).padStart(64,'0'),'2'.repeat(64),source==='player'?pRoot:nRoot,
  base.rosterRevision,base.directoryRevision,'one-of-two-v1',independent,party,station,id.toString(16).padStart(32,'0')];
 return sqlite.prepare('INSERT INTO xile_chamber_national_station_cast VALUES('+Array(a.length).fill('?').join(',')+')').run(...a);
};
tz(7000,120999,50);
assert.throws(()=>vote(1,'npc','physical-a'),/stale_or_closed/);
// Despite the experienced accelerated game clock, the poll uses its signed server window.
tz(7500,121000,50);
assert.equal((await readNationalProgress(db,contest)).stage,'open');
assert.throws(()=>vote(1,'npc','physical-a'),/station_service_pending/);
tz(9000,181000,50);
vote(1,'npc','physical-a');
assert.throws(()=>vote(9,'npc','physical-a'),/minute_full/);
assert.throws(()=>vote(2,'npc','physical-b','independent-1','democratic-alliance'),/invalid_choice/);
vote(2,'npc','physical-b','independent-1',null);
assert.throws(()=>vote(11,'npc','physical-b',null,'democratic-alliance',1),/UNIQUE constraint failed/);
vote(3,'player','remote');
assert.equal((await readNationalProgress(db,contest)).cast,3);
const certifyRead=createChamberClosedTally(db,{readNationalClock:true});
assert.equal((await certifyRead(contest)).phase,'open'); // shadow world deadline already passed, UTC close not reached
assert.equal((await readNationalProgress(db,contest)).choices,undefined);
assert.equal(await publishNationalStation(db,contest,'physical-a'),false);
tz(300000,241000,1);
vote(4,'npc','physical-a'); // 241000 server ms reaches next minutes bucket regardless of game speed.
tz(900000,301000,1);
assert.throws(()=>vote(7,'npc','physical-b'),/stale_or_closed/);
assert.equal((await readNationalProgress(db,contest)).cast,4);
assert.equal(await publishNationalStation(db,contest,'remote'),true);
assert.deepEqual((await readNationalProgress(db,contest)).choices,[]);
assert.throws(()=>sqlite.prepare("INSERT INTO xile_chamber_national_station_report VALUES(?,?,?,?,?)")
 .run(contest,'physical-a',2,'[{"lane":"party","id":"conservative","votes":2}]',900000),/national_station_not_verified/);
assert.equal(await publishNationalStation(db,contest,'physical-a'),true);
const partial=await readNationalProgress(db,contest);
assert.equal((await certifyRead(contest)).phase,'counting');
assert.equal(partial.reportingStations,1);assert.equal(partial.cast,4);assert.equal(partial.openedVotes,3);
assert.deepEqual(partial.choices,[{lane:'party',id:'democratic-alliance',votes:3}]);
assert.equal(await publishNationalStation(db,contest,'physical-a'),false);
assert.equal(await publishNationalStation(db,contest,'physical-b'),true);
const final=await readNationalProgress(db,contest);
assert.equal(final.stage,'counted-awaiting-certification');assert.equal(final.cast,partial.cast);
assert.equal(final.turnout,partial.turnout);
const counted=await certifyRead(contest);
assert.equal(counted.phase,'counted-awaiting-certification');assert.equal(counted.closesAt,301000);assert.equal(counted.timeBasis,'server');
assert.equal(counted.source.npc.cast+counted.source.player.cast,final.cast);
assert.equal(final.reportingStations,2);assert.equal(final.openedVotes,4);
assert.deepEqual(final.choices.map(x=>x.lane).sort(),['independent','party']);
assert.equal(sqlite.prepare('SELECT count(*) n FROM xile_chamber_national_cast_scope').get().n,0);
assert.throws(()=>parseNationalLaunch({...base,tier:'state'}),/bad-federal-plan/);
assert.throws(()=>parseNationalLaunch({...base,timeBasis:'game'}),/bad-poll-window/);
const game={...base,contestId:'chamber-opt-in-fixture',timeBasis:'game',frozenWorldMs:900000,
 nominationOpensWorldMs:910000,nominationClosesWorldMs:920000,pollsOpenWorldMs:930000,pollsCloseWorldMs:940000,
 termStartsWorldMs:950000,termEndsWorldMs:960000,opensAtMs:930000,closesAtMs:940000};
const gamePublisher=createNationalChamberPublisher({db,ownerUid:'sole-owner',verifySession:async a=>a,
 readFrozenProposal:async()=>game});
assert.equal((await gamePublisher({approvedProposalId:'fixture-game'},{active:true,uid:'sole-owner'})).ok,true);
tz(920000,6000000);
const waiting=await readNationalProgress(db,game.contestId);
assert.equal(waiting.stage,'scheduled');assert.equal(waiting.timeBasis,'game');
console.log('national chamber: owner, 3 parties, one choice, per-minute quota, incremental real station results, frozen turnout passed');
