import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createCandidateFurnitureFloorJournal} from './xl-map-02-c-candidate-furniture-journal.mjs';
import {openPrivateCandidateFurnitureJournal} from './xl-map-02-c-candidate-furniture-sqlite.mjs';
const key={scopeDigest:'private-actor-A',sourcePinDigest:'candidate-pin-one',graphDigest:'candidate-graph-one',building:'road-947021813',floor:2};
const candidate=(k,revision,digest)=>({scope:'candidate-floor-furniture-session-v1',building:k.building,sourcePinDigest:k.sourcePinDigest,floor:k.floor,revision,sessionDigest:digest,units:[{homeId:'road-947021813#204',candidateId:'private-candidate-test'}],formalWriteAuthorized:false,mayActivate:false});
test('bounded private in-memory journal independent actor/floor and CAS conflict',async()=>{
 const j=createCandidateFurnitureFloorJournal({maxActive:2});
 const both=await Promise.all([j.compareAndSwap(key,null,candidate(key,1,'a')),j.compareAndSwap(key,null,candidate(key,1,'b'))]);
 assert.deepEqual(both.map(r=>r.status).sort(),['applied','conflict']);
 assert.equal((await j.read(key)).sessionDigest,'a');
 const b={...key,scopeDigest:'private-actor-B'};assert.equal(await j.read(b),null);assert.equal((await j.compareAndSwap(b,null,candidate(b,1,'b'))).status,'applied');
 const floor={...key,floor:1};assert.equal(await j.read(floor),null);assert.equal((await j.compareAndSwap(floor,null,candidate(floor,1,'f'))).status,'applied');assert.equal(j.metrics().residentSessions,2);assert.equal(j.metrics().evicted,1);
});
test('private encrypted temp SQLite reopen with exact pin/key, multi-handle CAS and no plaintext room ID',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'private-candidate-furniture-')),secret=Buffer.alloc(32,17),a=openPrivateCandidateFurnitureJournal({directory,secret,maxActive:4}),pin=a.journalPin;
 let b;try{
  b=openPrivateCandidateFurnitureJournal({directory,secret,expectedJournalPin:pin,maxActive:4});
  const wins=await Promise.all([a.compareAndSwap(key,null,candidate(key,1,'a')),b.compareAndSwap(key,null,candidate(key,1,'b'))]);
  assert.deepEqual(wins.map(x=>x.status).sort(),['applied','conflict']);
  assert.equal((await b.read(key)).sessionDigest,'a');
  const other={...key,scopeDigest:'private-actor-B'},floor={...key,floor:1},stale={...key,sourcePinDigest:'stale'};
  assert.equal(await a.read(other),null);assert.equal(await a.read(floor),null);assert.equal(await a.read(stale),null);
  await a.compareAndSwap(other,null,candidate(other,1,'b-other'));await b.compareAndSwap(floor,null,candidate(floor,1,'c-floor'));
  assert.equal((await b.compareAndSwap(key,'a',candidate(key,2,'a-second'))).status,'applied');assert.equal((await a.compareAndSwap(key,'a',candidate(key,2,'stale'))).status,'conflict');
  assert.equal((await b.read(other)).sessionDigest,'b-other');assert.equal((await a.read(floor)).sessionDigest,'c-floor');
  a.close();b.close();b=null;
  const raw=readFileSync(join(directory,'candidate-furniture.sqlite'));assert.equal(raw.includes('road-947021813#204'),false);assert.equal(raw.includes('private-actor-A'),false);assert.equal(raw.includes('private-candidate-test'),false);assert.equal(lstatSync(join(directory,'candidate-furniture.sqlite')).mode&0o777,0o600);
  assert.throws(()=>openPrivateCandidateFurnitureJournal({directory,secret,expectedJournalPin:'wrong',maxActive:4}));
  assert.throws(()=>openPrivateCandidateFurnitureJournal({directory,secret:Buffer.alloc(32,18),expectedJournalPin:pin,maxActive:4}));
  b=openPrivateCandidateFurnitureJournal({directory,secret,expectedJournalPin:pin,maxActive:4});
  assert.equal((await b.read(key)).sessionDigest,'a-second');assert.equal(b.metrics().residentSessions,3);assert.equal(b.metrics().privateTempOnly,true);
 }finally{a.close();b?.close();rmSync(directory,{recursive:true,force:true});}
});
