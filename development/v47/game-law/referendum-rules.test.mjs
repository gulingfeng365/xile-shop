import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {DRAFT_POLICY, makeDraftFixture, replayDraftBundle, reviewDraft} from './referendum-rules.mjs';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const options = ['yes','no'];
const binary = (mode, n, yes, no, blank = 0, invalid = 0, rejected = 0, sponsorship = null) =>
  reviewDraft({mode, electorateSize:n, options, choices:['binding','constitutional'].includes(mode)?{yes:'yes',no:'no'}:null,
    counts:{options:{yes,no},blank,invalid,rejected}, sponsorship});
const m = (allSeats,supporters) => ({recordId:'fictional-parliament-301',allSeats,supporters});

assert.equal(DRAFT_POLICY.authority,'draft-only');
assert.throws(() => { DRAFT_POLICY.modes.binding.quorum[0] = 0; }, TypeError);
assert.equal(binary('binding',100,6,4).code,'WOULD_PASS');
assert.equal(binary('binding',100,5,5).code,'TIED');
assert.equal(binary('binding',100,7,2,0,0,1).code,'QUORUM_NOT_MET');
assert.equal(binary('binding',100,4,3,1,2).code,'WOULD_PASS');
assert.equal(binary('binding',100,0,0,5,5).code,'NO_VALID_BALLOTS');
assert.equal(binary('binding',0,0,0).code,'EMPTY_ELECTORATE');
assert.equal(binary('binding',101,10,0).code,'QUORUM_NOT_MET');
assert.equal(binary('binding',101,10,0,0,1).code,'WOULD_PASS');
assert.equal(binary('binding',1000,50,51).code,'WOULD_NOT_PASS');
assert.equal(binary('binding',1000,51,50).code,'WOULD_PASS');
assert.equal(binary('advisory',100,100,0).code,'ADVISORY_ONLY');
assert.equal(binary('test',100,100,0).code,'TEST_ONLY');
assert.equal(binary('constitutional',100,16,8,1,0,0,m(300,200)).code,'WOULD_PASS');
assert.equal(binary('constitutional',100,16,8,1,0,0,m(300,199)).code,'SPONSORSHIP_NOT_MET');
assert.equal(binary('constitutional',100,16,8,1,0,0,m(301,200)).code,'SPONSORSHIP_NOT_MET');
assert.equal(binary('constitutional',100,16,8,1,0,0,m(301,201)).code,'WOULD_PASS');
assert.equal(binary('constitutional',100,16,9,0,0,0,m(300,200)).code,'WOULD_NOT_PASS');
assert.equal(binary('constitutional',100,16,8,0,0,0,m(300,200)).code,'QUORUM_NOT_MET');
assert.equal(binary('constitutional',100,16,8,1).code,'SPONSORSHIP_NOT_MET');
assert.equal(binary('constitutional',100,25,0,0,0,0,m(300,200)).officialCertification,false);
assert.equal(binary('binding',100,100,0).legalEffect,'none');
assert.throws(() => binary('binding',100,101,0), /TURNOUT_EXCEEDS/);
assert.throws(() => binary('binding',100,-1,1), /INVALID_COUNTS/);
assert.equal(binary('binding',Number.MAX_SAFE_INTEGER,900719925474099,0).code,'QUORUM_NOT_MET');
assert.equal(binary('binding',Number.MAX_SAFE_INTEGER,900719925474100,0).code,'WOULD_PASS');
const multi = ballot => reviewDraft({mode:'binding',options:['a','b','c'],electorateSize:50,
  counts:{options:ballot,blank:0,invalid:0,rejected:0}});
assert.deepEqual(multi({a:4,b:3,c:3}).runoffOptions,null);
assert.equal(multi({a:4,b:3,c:3}).code,'RUNOFF_TIE_REQUIRES_PREDECLARED_RULE');
assert.deepEqual(multi({a:4,b:4,c:1}).runoffOptions,['a','b']);
assert.equal(multi({a:6,b:2,c:2}).selectedOption,'a');

const config = {scope:'isolated-fictional-test',id:'fixture-1',mode:'binding',options:['yes','no'],
  choices:{yes:'yes',no:'no'},electorateVersion:'fixture-roll-1',
  electors:['npc-c','npc-a','npc-b','npc-d'],opensAt:100,closesAt:200,sponsorship:null};
const poll = await makeDraftFixture(config);
const reordered = await makeDraftFixture({...config,electors:[...config.electors].reverse()});
assert.equal(poll.basis.digest,reordered.basis.digest);
const changed = await makeDraftFixture({...config,electors:['npc-a','npc-b','npc-c']});
assert.notEqual(changed.basis.electorateDigest,poll.basis.electorateDigest);
await assert.rejects(makeDraftFixture({...config,electors:['npc-a','npc-a']}), /INVALID_FIXTURE/);
await assert.rejects(makeDraftFixture({...config,scope:'production'}), /INVALID_FIXTURE/);
assert.throws(() => { poll.basis.options.push('other'); }, TypeError);

const ballot = (requestId,electorId,serverReceivedAt,mark='valid',optionId='yes') =>
  ({requestId,electorId,serverReceivedAt,mark,optionId});
assert.throws(() => poll.close(199), /NOT_READY/);
assert.equal(poll.record(ballot('early','npc-a',99)).reason,'NOT_OPEN');
assert.equal(poll.record(ballot('out','npc-unknown',100)).reason,'INELIGIBLE');
assert.deepEqual(poll.record(ballot('yes-r','npc-a',100)), {accepted:true,reason:null,replay:false});
assert.deepEqual(poll.record(ballot('yes-r','npc-a',120)), {accepted:true,reason:null,replay:true});
assert.equal(poll.record(ballot('yes-r','npc-a',120,'valid','no')).reason,'REQUEST_CONFLICT');
assert.equal(poll.record(ballot('new-r','npc-a',120)).reason,'ALREADY_ACCEPTED');
assert.equal(poll.record(ballot('blank','npc-b',121,'blank',null)).accepted,true);
assert.equal(poll.record(ballot('invalid','npc-c',122,'invalid',null)).accepted,true);
assert.equal(poll.record(ballot('late','npc-d',200)).reason,'TOO_LATE');
assert.equal(poll.record(ballot('clock','npc-d',198)).reason,'CLOCK_OUT_OF_ORDER');

const outcome = poll.close(200);
assert.deepEqual([outcome.code,outcome.participants,outcome.valid,outcome.blank,outcome.invalid,outcome.rejectedAttempts],
  ['WOULD_PASS',3,1,1,1,4]);
assert.deepEqual(poll.close(205),outcome);
assert.equal(poll.record(ballot('after','npc-d',220)).reason,'CLOSED_FIXTURE');
assert.deepEqual(poll.record(ballot('yes-r','npc-a',220)),{accepted:true,reason:null,replay:true});
const transcript = await poll.auditBundle();
assert.equal(transcript.closureTime,200);
assert.deepEqual(await replayDraftBundle(JSON.parse(JSON.stringify(transcript))),outcome);
const bad = JSON.parse(JSON.stringify(transcript));
bad.attempts[2].optionId = 'no';
await assert.rejects(replayDraftBundle(bad), /AUDIT_DIGEST_MISMATCH/);
// Construct an internally consistent checksum on a fabricated repetition: replay must still reject.
const forged = JSON.parse(JSON.stringify(transcript));
forged.attempts.push(forged.attempts[2]);
const {digest:ignored,...rest} = forged;
forged.digest = Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(JSON.stringify(['xile.fixture.audit/1',rest])))), b=>b.toString(16).padStart(2,'0')).join('');
await assert.rejects(replayDraftBundle(forged), /AUDIT_REPLAY_MISMATCH/);
console.log('PASS: 30 threshold/choice assertions plus immutable fixture, receipt, and exact audit replay assertions');
