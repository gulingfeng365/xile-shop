// Native SQLite, two connections, same SQL as Workers adapter; SYNTHETIC ONLY.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {levels} from '../civic/rules.mjs';
import {createChamberVerifier} from './chamber-roster-verifier.mjs';
import {createChamberNominationRepository,createChamberHistoryReader} from './chamber-nomination-repository.mjs';
import {createChamberBallotRepository, createChamberSubjectTagger,chamberBallotLeaf,chamberBallotParent,verifyChamberMembership} from './chamber-ballot-repository.mjs';

const source=await readFile(new URL('./chamber-ballot-persistence.sql',import.meta.url),'utf8');
const clockSource=await readFile(process.env.XILE_WORLD_CLOCK_SQL??new URL('../../v44/core/world-clock.sql',import.meta.url),'utf8');
const nomSource=await readFile(new URL('./chamber-nomination-persistence.sql',import.meta.url),'utf8');
const epoch=Date.UTC(2030,5,5),scopeId='fixture-blue-harbor-district';
const continent=[
 {id:'fictional-federation',tier:'federal',parentId:null},
 {id:'blue-state',tier:'state',parentId:'fictional-federation'},
 {id:'north-ferry-city',tier:'city',parentId:'blue-state'},
 {id:scopeId,tier:'district',parentId:'north-ferry-city'},
 {id:'red-quay-district',tier:'district',parentId:'north-ferry-city'},
];
const T=['federal','state','city','district'];
const contest=(id='chamber-fixture',scope=scopeId)=>{
 return {id,scopeId:scope,periodId:'period1',tier:'district',ruleVersion:'law-test',seats:50,reserved:20,
  directoryRevision:'dir-test',rosterRevision:'roster-test',frozenWorldMs:epoch,nominationOpensWorldMs:epoch+100,
  nominationClosesWorldMs:epoch+1000,pollsOpenWorldMs:epoch+1100,pollsCloseWorldMs:epoch+1900,
  termStartsWorldMs:epoch+2000,termEndsWorldMs:epoch+5000};
};
const context=c=>({contestId:c.id,scopeId:c.scopeId,periodId:c.periodId,ruleVersion:c.ruleVersion,
 directoryRevision:c.directoryRevision,rosterRevision:c.rosterRevision});
const nonce=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const person=(cid,extras={})=>({cid,source:'player',principalId:'actor:'+cid,homeUnitId:scopeId,
 bornWorldMs:Date.UTC(1991,2,6),alive:true,registered:true,candidateTiers:T,voteTiers:T,...extras});
const voters=[person('PLAYER1'),person('PLAYER2'),person('PLAYER3'),person('NPC1',{source:'npc',npcTier:'political'}),
  person('EXCLUDED'),person('OTHER-DISTRICT',{homeUnitId:'red-quay-district'}),person('INDEPENDENT'),person('PARTY')];
const sessions=new Map(voters.map(v=>[v.cid,Symbol(v.cid)]));
const auth=async tok=>{const x=voters.find(v=>sessions.get(v.cid)===tok);return x?{source:x.source,principalId:x.principalId}:null;};
const hmacMember=new Uint8Array(32).fill(51),hmacVoting=new Uint8Array(32).fill(52),hmacNom=new Uint8Array(32).fill(53);
const tagger=await createChamberSubjectTagger(hmacMember);
function mock(db) {
 const w={prepare(sql){return {bind(...v){return {first:async()=>db.prepare(sql).get(...v)??null,
    run:async()=>db.prepare(sql).run(...v)};}};}};
 return {...w,withSession(mode){assert.equal(mode,'first-primary');return w;}};
}
function insertContest(db,c) {
 db.prepare('INSERT INTO xile_chamber_contest VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(c.id,c.periodId,c.scopeId,c.tier,
  c.ruleVersion,c.rosterRevision,c.directoryRevision,c.frozenWorldMs,c.nominationOpensWorldMs,c.nominationClosesWorldMs,
  c.pollsOpenWorldMs,c.pollsCloseWorldMs,c.termStartsWorldMs,c.termEndsWorldMs);
}
async function roll(c,selected,source) {
 const x=context(c),N=selected.length,leaves=await Promise.all(selected.map(async cid=>{
   const v=voters.find(p=>p.cid===cid);assert.equal(v.source,source);
   const i={context:x,cid,source,principalId:v.principalId};
   return chamberBallotLeaf({...i,subjectTag:await tagger(i)});
 }));
 const slots=2**Math.ceil(Math.log2(N));
 const layers=[[...leaves,...new Array(slots-N).fill('f'.repeat(64))]];
 while(layers.at(-1).length>1) {
   const row=layers.at(-1);
   layers.push(await Promise.all(row.filter((_,i)=>!(i%2)).map((_,i)=>chamberBallotParent(row[2*i],row[2*i+1]))));
 }
 const root=layers.at(-1)[0];
 const proofs=new Map(selected.map((cid,index)=>[cid,{context:x,cid,source,root,count:N,index,
   siblings:layers.slice(0,-1).map((layer,k)=>layer[(index>>k)^1])}]));
 return {root,count:N,proofs};
}
async function bench(t,{mode='one-of-two-v1',seal=true}={}) {
 const dir=await mkdtemp(join(tmpdir(),'xile-chamber-ballot-')),file=join(dir,'simulated.sqlite');
 const open=()=>{const db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=OFF; PRAGMA busy_timeout=2500;');return db;};
 const a=open(),b=open();
 t.after(async()=>{a.close();b.close();await rm(dir,{recursive:true,force:true});});
 a.exec('CREATE TABLE mock_real(real_ms INTEGER) STRICT; CREATE VIEW xile_real_instant AS SELECT real_ms FROM mock_real;');
 a.prepare('INSERT INTO mock_real VALUES (?)').run(epoch);
 a.exec(clockSource);a.exec(nomSource);
 a.exec('CREATE TABLE prior_ballots(id TEXT); INSERT INTO prior_ballots VALUES(\'unchanged\');');
 a.exec(source);a.exec(source);
 const c=contest(),other=contest('second-fixture','red-quay-district');
 [c,other].forEach(k=>insertContest(a,k));
 for(const v of voters) a.prepare('INSERT INTO xile_chamber_history_head VALUES(?,1)').run(v.cid);
 const setClock=w=>{assert.equal((w-epoch)%50,0);a.prepare('UPDATE mock_real SET real_ms=?').run(epoch+(w-epoch)/50);};
 setClock(c.nominationOpensWorldMs);
 const current=()=>a.prepare('SELECT world_ms FROM xile_world_now').get().world_ms;
 function verifier(db,k=c) {
  const m=mock(db);
  return createChamberVerifier({levels,contest:k,franchise:{ruleVersion:k.ruleVersion,minAgeYears:18,leapDay:'march-1',offsetMinutes:480},
   directory:{approved:true,revision:k.directoryRevision,frozenWorldMs:k.frozenWorldMs,units:continent},
   readRoster:async ({cids,...ctx})=>({...ctx,rows:voters.filter(x=>cids.includes(x.cid))}),
   readWorldMs:async()=>db.prepare('SELECT world_ms FROM xile_world_now').get().world_ms,
   readHistory:createChamberHistoryReader({db:m,readAffiliation:async ctx=>({...ctx,
     affiliation:ctx.cid==='PARTY'?{kind:'party',approvedSlates:['frozen-slate']}:{kind:'independent',approvedSlates:[]}})}),
  });
 }
 const nominee=await createChamberNominationRepository({db:mock(a),verifier:verifier(a),authenticate:auth,actorTagKey:hmacNom});
 const neighbor=await createChamberNominationRepository({db:mock(a),verifier:verifier(a,other),authenticate:auth,actorTagKey:hmacNom});
 const ind=await nominee.nominate({cid:'INDEPENDENT',requestId:nonce(40),lane:'reserved-independent'},sessions.get('INDEPENDENT'));
 const part=await nominee.nominate({cid:'PARTY',requestId:nonce(41),lane:'party-list',slateId:'frozen-slate'},sessions.get('PARTY'));
 const otherInd=await neighbor.nominate({cid:'OTHER-DISTRICT',requestId:nonce(42),lane:'reserved-independent'},sessions.get('OTHER-DISTRICT'));
 assert(ind.ok&&part.ok&&otherInd.ok);
 setClock(c.nominationClosesWorldMs);
 const player=await roll(c,['PLAYER1','PLAYER2','PLAYER3'],'player'),npc=await roll(c,['NPC1'],'npc');
 a.prepare('INSERT INTO xile_chamber_ballot_basis VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(
  c.id,c.scopeId,c.ruleVersion,c.rosterRevision,c.directoryRevision,mode,player.root,npc.root,player.count,npc.count,1,1);
 const sealBasis=()=>a.prepare('INSERT INTO xile_chamber_ballot_seal VALUES (?,?)').run(c.id,current());
 const addChoices=()=>{
  a.prepare('INSERT INTO xile_chamber_ballot_independent VALUES (?,?)').run(c.id,ind.nominationId);
  a.prepare('INSERT INTO xile_chamber_ballot_party VALUES (?,?)').run(c.id,'frozen-slate');
 };
 const voter=(cid='PLAYER1',n=1,choices={independentNominationId:ind.nominationId})=>({cid,requestId:nonce(n),...choices});
 const repository=async(db=a,changeProof)=>{
  return createChamberBallotRepository({db:mock(db),verifier:verifier(db),authenticate:auth,
   readProof:async arg=>{
     const proof=(arg.source==='player'?player:npc).proofs.get(arg.cid);
     return changeProof?await changeProof(proof,arg):proof;
   },votingTagKey:hmacVoting,memberTagKey:hmacMember});
 };
 if(seal){addChoices();sealBasis();setClock(c.pollsOpenWorldMs);}
 const count=table=>a.prepare('SELECT count(*) n FROM '+table).get().n;
 return {a,b,c,other,otherInd,ind,part,player,npc,setClock,current,sealBasis,addChoices,voter,repository,count,verifier};
}
test('additive compiled SQL uses actual clock and does not seed ballots/electorate or edit legacy',async t=>{
 const {a,count}=await bench(t);
 assert.equal(count('xile_chamber_ballot_receipt'),0);
 assert.equal(count('xile_chamber_anonymous_ballot'),0);
 assert.equal(a.prepare('SELECT id FROM prior_ballots').get().id,'unchanged');
});
test('sealed candidates/slates match the same contest, nominated lane and immutable published rows',async t=>{
 const {a,c,ind,part,otherInd,sealBasis,addChoices}=await bench(t,{seal:false});
 const independent=a.prepare('INSERT INTO xile_chamber_ballot_independent VALUES (?,?)');
 const party=a.prepare('INSERT INTO xile_chamber_ballot_party VALUES (?,?)');
 assert.throws(()=>sealBasis(),/cannot_seal/);
 assert.throws(()=>independent.run(c.id,otherInd.nominationId),/invalid_independent/);
 assert.throws(()=>independent.run(c.id,part.nominationId),/invalid_independent/);
 assert.throws(()=>party.run(c.id,'not-frozen'),/invalid_slate/);
 addChoices();sealBasis();
 assert.throws(()=>independent.run(c.id,ind.nominationId),/invalid_independent/);
 assert.throws(()=>a.prepare('DELETE FROM xile_chamber_ballot_independent').run(),/immutable/);
 assert.throws(()=>a.prepare('UPDATE xile_chamber_ballot_basis SET ballot_format=\'dual-lane-v1\'').run(),/immutable/);
});
test('human and NPC ballots are accepted once with no stored choice/receipt join',async t=>{
 const {a,c,voter,repository,count}=await bench(t);
 const w=await repository();
 assert.deepEqual(await w.cast(voter(),sessions.get('PLAYER1')),{ok:true,accepted:true,replayed:false});
 assert.deepEqual(await w.cast(voter('NPC1'),sessions.get('NPC1')),{ok:true,accepted:true,replayed:false});
 assert.equal(count('xile_chamber_ballot_receipt'),2);assert.equal(count('xile_chamber_anonymous_ballot'),2);
 const aCols=new Set(a.prepare('PRAGMA table_info(xile_chamber_anonymous_ballot)').all().map(x=>x.name));
 const rCols=new Set(a.prepare('PRAGMA table_info(xile_chamber_ballot_receipt)').all().map(x=>x.name));
 assert.deepEqual([...aCols].filter(x=>rCols.has(x)).sort(),['contest_id','source']);
 assert.deepEqual(a.prepare('SELECT DISTINCT source FROM xile_chamber_anonymous_ballot WHERE contest_id=? ORDER BY source').all(c.id).map(x=>x.source),['npc','player']);
});
test('identity-bound Merkle proof defeats wrong principal, missing eligibility and missing approved root membership',async t=>{
 const {voter,repository,count}=await bench(t);
 const w=await repository();
 for(const [cid,session] of [['PLAYER1','PLAYER2'],['EXCLUDED','EXCLUDED'],['OTHER-DISTRICT','OTHER-DISTRICT'],['NPC1','PLAYER1']]){
  assert.equal((await w.cast(voter(cid),sessions.get(session))).code,'BALLOT_NOT_AUTHORIZED');
 }
 assert.equal((await w.cast(voter(),{principalId:'actor:PLAYER1',source:'player'})).status,401);
 for(const extra of [{proof:{}},{root:'x'},{count:1},{geo:'x'},{source:'npc'}]){
  assert.equal((await w.cast({...voter(),...extra},sessions.get('PLAYER1'))).code,'INVALID_BALLOT_REQUEST');
 }
 assert.equal(count('xile_chamber_anonymous_ballot'),0);
});
test('Merkle path checks count, context, depth, sibling hash and allowed index, including odd roll pad',async t=>{
 const {c,player,voter,repository,count}=await bench(t);
 const ctx=context(c),proof=player.proofs.get('PLAYER3');
 const subjectTag=await tagger({context:ctx,cid:'PLAYER3',source:'player',principalId:'actor:PLAYER3'});
 const leaf=await chamberBallotLeaf({context:ctx,cid:'PLAYER3',source:'player',subjectTag});
 assert(await verifyChamberMembership({...proof,leaf}));
 assert.equal(await verifyChamberMembership({...proof,index:3,leaf}),false);
 for(const alteration of [{count:4},{index:4},{siblings:['f'.repeat(64)]},{siblings:['0'.repeat(64),'1'.repeat(64)]},{root:'a'.repeat(64)},
    {context:{...ctx,directoryRevision:'stale'}}]){
  const v=await repository(undefined,p=>({...p,...alteration}));
  assert.equal((await v.cast(voter('PLAYER3'),sessions.get('PLAYER3'))).code,'BALLOT_NOT_AUTHORIZED');
 }
 assert.equal(count('xile_chamber_anonymous_ballot'),0);
});
test('wrong frozen choices roll back the provisional receipt; explicit one-choice rule applies',async t=>{
 const {voter,repository,ind,otherInd,count}=await bench(t);
 const w=await repository();
 for(const picks of [{independentNominationId:otherInd.nominationId},{partySlateId:'unknown-list'},
   {independentNominationId:ind.nominationId,partySlateId:'frozen-slate'}]) {
  assert.equal((await w.cast(voter('PLAYER1',1,picks),sessions.get('PLAYER1'))).code,'INVALID_BALLOT_CHOICE');
  assert.equal(count('xile_chamber_ballot_receipt'),0);
 }
 assert.equal((await w.cast(voter('PLAYER1',1,{partySlateId:'frozen-slate'}),sessions.get('PLAYER1'))).ok,true);
 assert.equal(count('xile_chamber_ballot_receipt'),1);
});
test('approved two-lane format accepts one envelope carrying both approved choices, never two receipts',async t=>{
 const {a,c,ind,voter,repository,count}=await bench(t,{mode:'dual-lane-v1'});
 const w=await repository();
 assert.equal((await w.cast(voter('PLAYER1',1,{independentNominationId:ind.nominationId,partySlateId:'frozen-slate'}),sessions.get('PLAYER1'))).ok,true);
 assert.equal((await w.cast(voter('PLAYER1',2),sessions.get('PLAYER1'))).code,'BALLOT_ALREADY_CAST');
 const row=a.prepare('SELECT independent_nomination_id id,party_slate_id slate FROM xile_chamber_anonymous_ballot WHERE contest_id=?').get(c.id);
 assert.deepEqual({...row},{id:ind.nominationId,slate:'frozen-slate'});assert.equal(count('xile_chamber_ballot_receipt'),1);
});
test('opens inclusively, closes exclusively under the authoritative 50× clock; matching retry remains safe',async t=>{
 const {c,setClock,voter,repository,count}=await bench(t);
 // This fixture hasn't cast; monotonic floor remains at its nomination time.
 setClock(c.pollsOpenWorldMs-50);
 const w=await repository();
 assert.equal((await w.cast(voter(),sessions.get('PLAYER1'))).code,'BALLOT_NOT_OPEN');
 setClock(c.pollsOpenWorldMs);
 assert.equal((await w.cast(voter(),sessions.get('PLAYER1'))).ok,true);
 setClock(c.pollsCloseWorldMs);
 assert.equal((await w.cast(voter('PLAYER2'),sessions.get('PLAYER2'))).code,'BALLOT_NOT_OPEN');
 assert.equal((await w.cast(voter(),sessions.get('PLAYER1'))).replayed,true);
 assert.equal((await w.cast(voter('PLAYER1',1,{partySlateId:'frozen-slate'}),sessions.get('PLAYER1'))).code,'BALLOT_ALREADY_CAST');
 assert.equal((await w.cast(voter(),sessions.get('PLAYER2'))).status,403);
 assert.equal(count('xile_chamber_anonymous_ballot'),1);
});
test('one-vote race from independent connections, in which both proof checks have already started',async t=>{
 const {a,b,voter,repository,count}=await bench(t);
 let arrived=0,release;const gate=new Promise(ok=>{release=ok;});
 const hook=async p=>{if(++arrived===2) release();await gate;return p;};
 const [x,y]=await Promise.all([repository(a,hook),repository(b,hook)]);
 const results=await Promise.all([x.cast(voter('PLAYER1',1),sessions.get('PLAYER1')),
  y.cast(voter('PLAYER1',2,{partySlateId:'frozen-slate'}),sessions.get('PLAYER1'))]);
 assert.equal(results.filter(r=>r.ok).length,1);assert.equal(results.filter(r=>r.code==='BALLOT_ALREADY_CAST').length,1);
 assert.equal(count('xile_chamber_anonymous_ballot'),1);assert.equal(count('xile_chamber_ballot_receipt'),1);
});
test('same operator request from independent connections yields one write and one same-result replay',async t=>{
 const {a,b,voter,repository,count}=await bench(t);
 let arrived=0,release;const gate=new Promise(ok=>{release=ok;});
 const hook=async p=>{if(++arrived===2)release();await gate;return p;};
 const [x,y]=await Promise.all([repository(a,hook),repository(b,hook)]);
 const r=await Promise.all([x.cast(voter(),sessions.get('PLAYER1')),y.cast(voter(),sessions.get('PLAYER1'))]);
 assert(r.every(x=>x.ok));assert.equal(r.filter(x=>x.replayed).length,1);assert.equal(count('xile_chamber_ballot_receipt'),1);
});
test('database refuses close and administrative stop racing with already verified membership',async t=>{
 const {a,b,c,voter,repository,count,setClock,current}=await bench(t);
 const older=await repository(a,p=>{setClock(c.pollsCloseWorldMs);return p;});
 assert.equal((await older.cast(voter(),sessions.get('PLAYER1'))).code,'BALLOT_NOT_OPEN');
 assert.equal(count('xile_chamber_ballot_receipt'),0);
 // No ballot committed a clock floor; isolated fixture can move real stand-in.
 setClock(c.pollsOpenWorldMs);
 const halted=await repository(a,p=>{b.prepare('INSERT INTO xile_chamber_contest_stop VALUES (?,?,?)')
  .run(c.id,current(),'operator-stop-fixture');return p;});
 assert.equal((await halted.cast(voter(),sessions.get('PLAYER1'))).code,'BALLOT_NOT_OPEN');
 assert.equal(count('xile_chamber_anonymous_ballot'),0);
});

test('one authenticated player across two frozen CIDs returns 409 and only one ballot',async t=>{
 const other=voters.find(v=>v.cid==='PLAYER2'), saved=other.principalId;
 try {
  other.principalId=voters.find(v=>v.cid==='PLAYER1').principalId;
  const {a,b,repository,voter,count}=await bench(t);
  a.exec(await readFile(new URL('./official-chamber-launch-actor.sql',import.meta.url),'utf8'));
  const first=await repository(a), second=await repository(b);
  assert.equal((await first.cast(voter('PLAYER1',100),sessions.get('PLAYER1'))).ok,true);
  const retry=await second.cast(voter('PLAYER2',101,{partySlateId:'frozen-slate'}),sessions.get('PLAYER2'));
  assert.deepEqual(retry,{ok:false,code:'BALLOT_ALREADY_CAST',status:409});
  assert.equal(count('xile_chamber_ballot_receipt'),1);
  assert.equal(count('xile_chamber_anonymous_ballot'),1);
 } finally {other.principalId=saved;}
});
