// Isolated two-connection SQLite exercising the exact SQL and Workers/D1 adapter.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createChamberVerifier} from './chamber-roster-verifier.mjs';
import {createChamberNominationRepository,createChamberHistoryReader} from './chamber-nomination-repository.mjs';
import {levels} from '../civic/rules.mjs';

const source=await readFile(new URL('./chamber-nomination-persistence.sql',import.meta.url),'utf8');
const clockSql=await readFile(process.env.XILE_WORLD_CLOCK_SQL??new URL('../../v44/core/world-clock.sql',import.meta.url),'utf8');
const sourceTiers=['federal','state','city','district'];
const worldAnchor=Date.UTC(2029,7,1);
const polity=[
 {id:'Typhoon-Coast',tier:'federal',parentId:null},
 {id:'Cypress-Shore',tier:'state',parentId:'Typhoon-Coast'},
 {id:'Old-Bayside',tier:'city',parentId:'Cypress-Shore'},
 {id:'Lighthouse-Ward',tier:'district',parentId:'Old-Bayside'},
];
const contests={
 low:{id:'lower-race',scopeId:polity[3].id,tier:'district',seats:50,reserved:20},
 high:{id:'higher-race',scopeId:polity[0].id,tier:'federal',seats:500,reserved:150},
};
const rawPerson=(cid,source='player')=>({cid,source,principalId:'account:'+cid,
 bornWorldMs:Date.UTC(1955,2,1),homeUnitId:polity[3].id,alive:true,registered:true,npcTier:'political',
 voteTiers:sourceTiers,candidateTiers:sourceTiers});
const people=[rawPerson('A'),rawPerson('B'),rawPerson('NPC-A','npc'),rawPerson('THIRD')];
const base={periodId:'term-3',ruleVersion:'frozen-rule-3',rosterRevision:'roster-13',directoryRevision:'map-22',
 frozenWorldMs:worldAnchor,nominationOpensWorldMs:worldAnchor+100,nominationClosesWorldMs:worldAnchor+1000,
 pollsOpenWorldMs:worldAnchor+1100,pollsCloseWorldMs:worldAnchor+1900,
 termStartsWorldMs:worldAnchor+2000,termEndsWorldMs:worldAnchor+3000};
const req=(cid='A',n=1,extra={})=>({cid,requestId:'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),
 lane:'reserved-independent',...extra});
const trustedSessions=new Map(people.map(p=>[Symbol(p.cid),{source:p.source,principalId:p.principalId}]));
const trust=[...trustedSessions.keys()];
const secret=new Uint8Array(32).fill(42);
const deny=async x=>{assert.equal((await x).ok,false);};
function mockD1(sqlite,d1calls) {
 const wrap={prepare(sql) {
   return {bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)??null};}};
 }};
 return {...wrap,withSession(mode){d1calls.push(mode);return wrap;}};
}
function insertContest(db,c) {
 db.prepare(`INSERT INTO xile_chamber_contest VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
  c.id,c.periodId,c.scopeId,c.tier,c.ruleVersion,c.rosterRevision,c.directoryRevision,c.frozenWorldMs,
  c.nominationOpensWorldMs,c.nominationClosesWorldMs,c.pollsOpenWorldMs,c.pollsCloseWorldMs,c.termStartsWorldMs,c.termEndsWorldMs);
}
function snapshotHistory(db,request) {
 const revision=db.prepare('SELECT revision FROM xile_chamber_history_head WHERE cid=?').get(request.cid)?.revision;
 const offices=db.prepare(`SELECT scope_id scopeId,tier,term_starts_ms termStartsWorldMs,term_ends_ms termEndsWorldMs
    FROM xile_chamber_office_term WHERE cid=?`).all(request.cid);
 const nominations=db.prepare(`SELECT n.contest_id contestId,n.lane,n.slate_id slateId,
    c.term_starts_ms termStartsWorldMs,c.term_ends_ms termEndsWorldMs,
    CASE WHEN e.nomination_id IS NULL AND s.contest_id IS NULL THEN 'pending' ELSE 'withdrawn' END status
    FROM xile_chamber_nomination n JOIN xile_chamber_contest c USING(contest_id)
    LEFT JOIN xile_chamber_nomination_end e USING(nomination_id) LEFT JOIN xile_chamber_contest_stop s USING(contest_id)
    WHERE n.cid=?`).all(request.cid);
 return {...request,revision:'r:'+revision,nominations,offices,affiliation:{kind:'independent',approvedSlates:[]}};
}
async function sandbox(t,clock=worldAnchor+100) {
 const root=await mkdtemp(join(tmpdir(),'xile-chamber-atomic-'));
 const filename=join(root,'isolated.sqlite');
 const open=()=>{const d=new DatabaseSync(filename);d.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF; PRAGMA busy_timeout=3000;');return d;};
 const a=open(),b=open(),calls=[];
 t.after(async()=>{a.close();b.close();await rm(root,{recursive:true,force:true});});
 a.exec("CREATE TABLE control_real(real_ms INTEGER NOT NULL) STRICT; CREATE VIEW xile_real_instant AS SELECT real_ms FROM control_real;");
 a.prepare('INSERT INTO control_real VALUES (?)').run(worldAnchor);
 a.exec(clockSql);
 a.exec("CREATE TABLE legacy_ballot(id); INSERT INTO legacy_ballot VALUES (1); CREATE TABLE fake_wallet(balance); INSERT INTO fake_wallet VALUES (5);");
 a.exec(source);
 a.exec(source);
 for(const p of people) a.prepare('INSERT INTO xile_chamber_history_head VALUES (?,1)').run(p.cid);
 for(const item of Object.values(contests)) insertContest(a,{...base,...item});
 const setClock=ms=>{
   assert.equal((ms-worldAnchor)%50,0);
   a.prepare('UPDATE control_real SET real_ms=?').run(worldAnchor+(ms-worldAnchor)/50);
 };
 const current=()=>a.prepare('SELECT world_ms FROM xile_world_now').get().world_ms;
 setClock(clock);assert.equal(current(),clock);
 const repo=async (sqlite=a,name='low',config={})=>{
  const c={...base,...contests[name],...config.contest};
  const readRoster=async ({cids,...ctx})=>({...ctx,rows:people.filter(x=>cids.includes(x.cid))});
  const readHistory=async request=>{
   const snap=snapshotHistory(sqlite,request);
   if(config.beforeReturnHistory) await config.beforeReturnHistory(snap);
   if(config.history) return config.history(snap);
   return snap;
  };
  const verifier=createChamberVerifier({levels,contest:c,directory:{approved:true,revision:c.directoryRevision,
    frozenWorldMs:c.frozenWorldMs,units:polity},
   franchise:{ruleVersion:c.ruleVersion,minAgeYears:18,offsetMinutes:480,leapDay:'march-1'},
   readRoster,readHistory,readWorldMs:async()=>sqlite.prepare('SELECT world_ms FROM xile_world_now').get().world_ms});
  return createChamberNominationRepository({db:mockD1(sqlite,calls),verifier,
    authenticate:async token=>trustedSessions.get(token),actorTagKey:secret});
 };
 const office=(id,cid='A',tier='federal',start=base.termStartsWorldMs,end=base.termEndsWorldMs,db=a)=>{
  const r=db.prepare('SELECT revision FROM xile_chamber_history_head WHERE cid=?').get(cid).revision;
  db.prepare('INSERT INTO xile_chamber_office_term VALUES (?,?,?,?,?,?,?,?)').run(
   id,cid,tier==='federal'?polity[0].id:polity[3].id,tier,start,end,'isolated-certified-fixture',r);
 };
 const nominateSql=`INSERT INTO xile_chamber_nomination VALUES
  (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
 function direct({cid='A',n=1,name='low',rev,overrides={}}={}) {
  const c={...base,...contests[name]};
  const row={nomination_id:crypto.randomUUID(),contest_id:c.id,cid,source:'player',actor_tag:'0'.repeat(64),
   request_id:req(cid,n).requestId,lane:'reserved-independent',slate_id:null,
   history_revision:rev??a.prepare('SELECT revision FROM xile_chamber_history_head WHERE cid=?').get(cid).revision,
   period_id:c.periodId,scope_id:c.scopeId,rule_version:c.ruleVersion,roster_revision:c.rosterRevision,directory_revision:c.directoryRevision,
   frozen_world_ms:c.frozenWorldMs,checked_world_ms:c.nominationOpensWorldMs,valid_until_world_ms:c.nominationClosesWorldMs,
   accepted_world_ms:current(),...overrides};
  a.prepare(nominateSql).run(...Object.values(row));
  return row.nomination_id;
 }
 return {a,b,calls,repo,setClock,current,office,direct};
}
test('native SQL installation is additive, repeatable, exact clock 50x and publishes no fixtures by itself',async t=>{
 const {a,current}=await sandbox(t);
 assert.equal(current(),worldAnchor+100);
 assert.deepEqual({...a.prepare('SELECT balance FROM fake_wallet').get()},{balance:5});
 assert.deepEqual({...a.prepare('SELECT id FROM legacy_ballot').get()},{id:1});
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,0);
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_office_term').get().n,0);
});
test('repository serves real human/NPC write receipts, fences exact revisions, never returns geography or account secret',async t=>{
 const {a,repo,calls}=await sandbox(t);
 const w=await repo();
 for(const [cid,login] of [['A',trust[0]],['NPC-A',trust[2]]]) {
  const actual=await w.nominate(req(cid),login);
  assert.equal(actual.ok,true);
  assert.deepEqual(Object.keys(actual).sort(),['contestId','nominationId','ok','recorded','recordedWorldMs','replayed'].sort());
  assert.equal(actual.recordedWorldMs,worldAnchor+100);
  assert.equal(a.prepare('SELECT revision FROM xile_chamber_history_head WHERE cid=?').get(cid).revision,2);
  const stored=a.prepare('SELECT source,actor_tag,roster_revision FROM xile_chamber_nomination WHERE cid=?').get(cid);
  assert.match(stored.actor_tag,/^[0-9a-f]{64}$/); assert(stored.actor_tag!==cid);
  assert.equal(stored.source,cid==='A'?'player':'npc');
  assert.equal(stored.roster_revision,'roster-13');
 }
 assert.deepEqual(calls,['first-primary','first-primary']);
 assert.equal(a.prepare('SELECT server_ms FROM xile_world_floor').get().server_ms,worldAnchor+2);
});
test('rejects client admission, geography, seat counts, raw principals and invalid lanes',async t=>{
 const {a,repo,calls}=await sandbox(t);
 const w=await repo();
 for(const x of [{admission:{eligible:true}},{region:'whatever'},{count:500},{actor:{source:'player'}},{clock:42},{slateId:'party-1'}]) {
  assert.deepEqual(await w.nominate(req('A',1,x),trust[0]),{ok:false,code:'INVALID_NOMINATION_REQUEST',status:400});
 }
 assert.equal((await w.nominate(req(),{source:'player',principalId:'account:A'})).status,401);
 assert.equal((await w.nominate(req(),trust[1])).status,403);
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,0);
 assert.equal(calls.length,1);
});
test('authorized same request reliably replays after closure, while an unauthorized actor or altered request cannot read it',async t=>{
 const {a,repo,setClock}=await sandbox(t);
 const w=await repo();
 const first=await w.nominate(req(),trust[0]);
 setClock(worldAnchor+1000);
 const again=await w.nominate(req(),trust[0]);
 assert.equal(again.nominationId,first.nominationId);assert.equal(again.replayed,true);
 assert.equal((await w.nominate(req(),trust[1])).status,403);
 assert.equal((await w.nominate(req('A',1,{lane:'party-list',slateId:'p'}),trust[0])).code,'NOMINATION_REQUEST_MISMATCH');
 assert.equal((await w.nominate(req('A',2),trust[0])).code,'NOMINATIONS_CLOSED');
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,1);
});
test('database re-evaluates the world deadline after preflight, at exact inclusive/exclusive clock boundaries',async t=>{
 const {a,repo,setClock,direct}=await sandbox(t);
 const w=await repo(a,'low',{beforeReturnHistory:()=>setClock(worldAnchor+1000)});
 assert.equal((await w.nominate(req(),trust[0])).code,'VERIFY_NOMINATION_AGAIN');
 assert.throws(()=>direct(),/stale_contest_or_clock/);
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,0);
});
test('authoritative head update after preflight invalidates write; a new verified request can use new revision',async t=>{
 const {a,b,repo}=await sandbox(t);
 const stale=await repo(a,'low',{beforeReturnHistory:()=>b.prepare("UPDATE xile_chamber_history_head SET revision=revision+1 WHERE cid='A'").run()});
 assert.equal((await stale.nominate(req(),trust[0])).code,'VERIFY_NOMINATION_AGAIN');
 assert.equal(a.prepare("SELECT revision FROM xile_chamber_history_head WHERE cid='A'").get().revision,2);
 assert.equal((await (await repo()).nominate(req('A',2),trust[0])).ok,true);
 assert.equal(a.prepare("SELECT history_revision FROM xile_chamber_nomination WHERE cid='A'").get().history_revision,2);
});
test('authenticated but unaligned immutable roster, geography or rule never permits a write',async t=>{
 const {a,repo,direct}=await sandbox(t);
 for(const contest of [{directoryRevision:'old-map'},{rosterRevision:'old-roster'},{ruleVersion:'old-law'},{periodId:'old-period'}]) {
  assert.equal((await (await repo(a,'low',{contest})).nominate(req(),trust[0])).code,'VERIFY_NOMINATION_AGAIN');
 }
 assert.throws(()=>direct({overrides:{scope_id:'alt-territory'}}),/stale_contest_or_clock/);
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,0);
});
test('an already held lower/higher term blocks the other tier even with current CAS; adjacent terms allowed',async t=>{
 const {repo,direct,office}=await sandbox(t);
 office('high-held','A','federal');
 assert.equal((await (await repo()).nominate(req('A'),trust[0])).code,'NOMINATION_CONFLICT');
 assert.throws(()=>direct({cid:'A'}),/overlapping_office/);
 office('low-held','B','district');
 assert.equal((await (await repo(undefined,'high')).nominate(req('B'),trust[1])).code,'NOMINATION_CONFLICT');
 assert.throws(()=>direct({cid:'B',name:'high'}),/overlapping_office/);
 office('adjacent','THIRD','federal',base.termStartsWorldMs-100,base.termStartsWorldMs);
 assert.equal((await (await repo()).nominate(req('THIRD'),trust[3])).ok,true);
});
test('two simultaneous tier applications from separate primary connections commit at most one',async t=>{
 const {a,b,repo,direct,office}=await sandbox(t);
 let arrive=0, release;
 const gate=new Promise(resolve=>{release=resolve;});
 const beforeReturnHistory=async()=>{if(++arrive===2) release();await gate;};
 const lo=await repo(a,'low',{beforeReturnHistory}),hi=await repo(b,'high',{beforeReturnHistory});
 const outcomes=await Promise.all([lo.nominate(req('A',1),trust[0]),hi.nominate(req('A',2),trust[0])]);
 assert.equal(outcomes.filter(x=>x.ok).length,1);
 assert.equal(outcomes.filter(x=>x.code==='VERIFY_NOMINATION_AGAIN').length,1);
 assert.throws(()=>direct({n:3,name:'high'}),/overlapping_nomination/);
 assert.throws(()=>office('external-held'),/overlapping_nomination/);
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,1);
});
test('same request with overlapping preflights returns one fresh and one identical replay',async t=>{
 const {a,b,repo}=await sandbox(t);
 let arrive=0, release;
 const gate=new Promise(resolve=>{release=resolve;});
 const beforeReturnHistory=async()=>{if(++arrive===2) release();await gate;};
 const lo=await repo(a,'low',{beforeReturnHistory}), dup=await repo(b,'low',{beforeReturnHistory});
 const outcomes=await Promise.all([lo.nominate(req(),trust[0]),dup.nominate(req(),trust[0])]);
 assert.equal(outcomes.filter(x=>x.replayed).length,1);
 assert.equal(outcomes[0].nominationId,outcomes[1].nominationId);
 assert.equal(a.prepare('SELECT count(*) n FROM xile_chamber_nomination').get().n,1);
});
test('control-plane stop between preflight and write closes the race; frozen contest is not replaceable',async t=>{
 const {a,b,repo,current,direct}=await sandbox(t);
 const w=await repo(a,'low',{beforeReturnHistory:()=>b.prepare('INSERT INTO xile_chamber_contest_stop VALUES (?,?,?)')
    .run(contests.low.id,current(),'fixture-stop')});
 assert.equal((await w.nominate(req(),trust[0])).code,'VERIFY_NOMINATION_AGAIN');
 assert.throws(()=>direct(),/stale_contest_or_clock/);
 assert.throws(()=>a.prepare("UPDATE xile_chamber_contest SET roster_revision='other'").run(),/contest_immutable/);
 assert.throws(()=>a.prepare('INSERT OR REPLACE INTO xile_chamber_history_head VALUES (?,1)').run('A'),/history_head_invalid/);
});
test('certified transition closes the nomination then imports the office under the same transaction; no simultaneous dual office',async t=>{
 const {a,repo,setClock,current,office}=await sandbox(t);
 const w=await repo();
 const n=await w.nominate(req(),trust[0]);
 assert.throws(()=>a.prepare('INSERT INTO xile_chamber_nomination_end VALUES (?,?,?,?,?)')
   .run(n.nominationId,2,current(),'awarded','fixture-cert'),/end_invalid/);
 setClock(worldAnchor+1900);
 a.exec('BEGIN IMMEDIATE');
 a.prepare('INSERT INTO xile_chamber_nomination_end VALUES (?,?,?,?,?)')
  .run(n.nominationId,2,current(),'awarded','fixture-cert');
 office('awarded-office','A','district');
 a.exec('COMMIT');
 assert.equal(a.prepare("SELECT revision FROM xile_chamber_history_head WHERE cid='A'").get().revision,4);
 assert.throws(()=>office('forbidden-dual','A','federal'),/overlapping_office/);
 assert.throws(()=>a.prepare("UPDATE xile_chamber_nomination_end SET disposition='withdrawn'").run(),/nomination_immutable/);
 assert.throws(()=>a.prepare('DELETE FROM xile_chamber_nomination').run(),/nomination_immutable/);
});

test('production-shaped primary history read provides one frozen context and rejects mismatched affiliation',async t=>{
 const {a,calls,office,direct}=await sandbox(t);
 office('external-held','B','federal');
 direct({cid:'A'});
 const db=mockD1(a,calls);
 const make=alteration=>createChamberHistoryReader({db,readAffiliation:async x=>({...x,
   affiliation:{kind:'independent',approvedSlates:[]},...alteration})});
 const ctx={worldMs:worldAnchor+100,contestId:contests.high.id,scopeId:contests.high.scopeId,
   periodId:base.periodId,ruleVersion:base.ruleVersion};
 const good=make({});
 const aFacts=await good({...ctx,cid:'A'});
 assert.equal(aFacts.revision,'r:2');
 assert.deepEqual(aFacts.nominations.map(n=>n.contestId),[contests.low.id]);
 assert.deepEqual(aFacts.offices,[]);
 assert.equal((await good({...ctx,cid:'B'})).offices[0].tier,'federal');
 for(const bad of [{historyRevision:'r:1'},{contestId:'other-race'},{scopeId:'other-scope'},{worldMs:worldAnchor+150}])
  await assert.rejects(make(bad)({...ctx,cid:'A'}),/affiliation fence mismatch/);
 await assert.rejects(good({...ctx,cid:'A',scopeId:'wrong-place'}),/history not available/);
 assert.equal(calls.length,7);
});
