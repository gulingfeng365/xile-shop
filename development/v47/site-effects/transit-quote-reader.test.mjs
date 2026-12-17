import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {webcrypto} from 'node:crypto';
import {effectArtifactBytes,makeEffectVerifier} from './effect.mjs';
import {makeD1PolicyStore,makePolicyExecutor} from './policy-executor.mjs';
import {makeD1TransitFareReader} from './transit-quote-reader.mjs';

if(!globalThis.crypto)globalThis.crypto=webcrypto;
const schema=readFileSync(new URL('./transit-pricing.sql',import.meta.url),'utf8');
const scope='xile-local',kind='transit.fare.multiplier.v1';
const req={scope,legs:[{line:'Y1',id:'Y1@20000'},{line:'S1',id:'S1@330000'}]};
const hex=bytes=>Buffer.from(bytes).toString('hex');

async function signedFixture(){
 const pins={},keys={};
 for(const [type,role] of Object.entries({'law-adoption':'law-registrar','motion-passed':'assembly-certifier',
  'cabinet-execution':'cabinet-execution'})){
  const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),kid='test-'+role;
  pins[role]={kid,publicKey:hex(await crypto.subtle.exportKey('raw',k.publicKey))};
  keys[type]={kid,privateKey:k.privateKey};
 }
 async function sign(type,body){
  const {kid,privateKey}=keys[type];
  return {kid,body,signature:hex(await crypto.subtle.sign('Ed25519',privateKey,effectArtifactBytes(type,kid,body)))};
 }
 const verify=makeEffectVerifier(pins),lawVersion='test-law-1';
 const adoption=await sign('law-adoption',{id:'law-1',lawVersion,scope,adoptedAt:10,effectiveAt:15});
 const adoptionDigest=(await verify('law-adoption',adoption)).digest;
 const motion=await sign('motion-passed',{id:'motion-1',lawVersion,adoptionDigest,scope,kind,
  multiplierBp:9000,passedAt:20,proceedingsDigest:'a'.repeat(64)});
 const motionDigest=(await verify('motion-passed',motion)).digest;
 const execution=await sign('cabinet-execution',{id:'execute-1',lawVersion,adoptionDigest,scope,kind, motionId:motion.body.id,
  motionDigest,multiplierBp:9000,confirmedAt:30,effectiveAt:100,endsAt:200,
  fundingMode:'operator-revenue-waiver',budgetMinor:0,budgetRecordDigest:'b'.repeat(64)});
 return {pins,bundle:{adoption,motion,execution},executionDigest:(await verify('cabinet-execution',execution)).digest};
}

function open(t){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(`PRAGMA foreign_keys=ON; PRAGMA temp_store=MEMORY;
   CREATE TABLE clock(now INTEGER NOT NULL); INSERT INTO clock VALUES(31);
   CREATE VIEW xile_world_now AS SELECT now AS world_ms FROM clock;
   CREATE TABLE xile_transit_ticket(id TEXT PRIMARY KEY);`);
 sqlite.exec(schema); t.after(()=>sqlite.close());
 const reads=[],store={
  prepare(sql){
   reads.push(sql);const p=sqlite.prepare(sql);
   return {bind:(...args)=>{
    const inputs=sql.includes('?1')?Object.fromEntries(args.map((a,i)=>[String(i+1),a])):args;
    const apply=fn=>Array.isArray(inputs)?fn(...inputs):fn(inputs);
    return {all:async()=>({results:apply(p.all.bind(p))}),
     first:async()=>apply(p.get.bind(p)),run:async()=>({meta:apply(p.run.bind(p))})};
   }};
  }
 };
 return {sqlite,store,reads};
}

test('real signed executor is read once per quote; no invented tariff and no ticket or charge',async t=>{
 const {sqlite,store,reads}=open(t);
 const {pins,bundle,executionDigest}=await signedFixture(),at=ms=>sqlite.prepare('UPDATE clock SET now=?').run(ms);
 const verify=makePolicyExecutor({pins,store:makeD1PolicyStore(store),readWorldTime:async()=>sqlite.prepare('SELECT world_ms FROM xile_world_now').get().world_ms});
 const read=makeD1TransitFareReader(store);
 const quote=async input=>{
  const before=reads.length;
  const result=await read(input);
  assert.equal(reads.length,before+1);
  assert.match(reads.at(-1),/xile_world_now/);
  assert.match(reads.at(-1),/xile_transit_fare_tariff_v1/);
  assert.match(reads.at(-1),/xile_verified_site_effect_v1/);
  return result;
 };
 assert.deepEqual(await quote(req),{scope,status:'tariff-unavailable',policyPhase:'none',worldNowMs:31,quote:null});
 const {execution}=bundle;
 const wrong={...execution,signature:(execution.signature[0]==='0'?'1':'0')+execution.signature.slice(1)};
 await assert.rejects(()=>verify.execute({...bundle,execution:wrong}),/BAD_AUTHORITY_SIGNATURE/);
 assert.equal((await quote(req)).policyPhase,'none');
 assert.equal((await verify.execute(bundle)).status,'recorded');
 assert.equal((await quote(req)).policyPhase,'scheduled');
 at(100);
 assert.deepEqual(await quote(req),{scope,status:'tariff-unavailable',policyPhase:'active',worldNowMs:100,quote:null});

 // This is the test's synthetic tariff approval, not a price for the game.
 sqlite.prepare('INSERT INTO xile_transit_fare_tariff_v1 VALUES(?,?,?,?,?,?,?)').run(
  scope,'fixture-tariff','v1','e'.repeat(64),50,250,JSON.stringify({Y1:15,S1:10}));
 at(49);assert.equal((await quote(req)).status,'tariff-unavailable');
 at(50);
 let row=await quote(req);
 assert.equal(row.policyPhase,'scheduled');assert.equal(row.quote.totalMinor,25);
 const baseQuote=row.quote.quoteId;
 assert.equal((await quote({scope,legs:[{line:'D1',id:'D1@20000'}]})).status,'base-fare-unavailable');
 at(99);assert.equal((await quote(req)).quote.quoteId,baseQuote);
 at(100);row=await quote(req);
 assert.equal(row.policyPhase,'active');assert.equal(row.quote.baseMinor,25);
 assert.equal(row.quote.multiplierBp,9000);assert.equal(row.quote.totalMinor,23);
 assert.equal(row.quote.executionDigest,executionDigest);
 assert.notEqual(row.quote.quoteId,baseQuote);
 at(199);assert.equal((await quote(req)).quote.quoteId,row.quote.quoteId);
 at(200);row=await quote(req);
 assert.equal(row.policyPhase,'expired');assert.equal(row.quote.totalMinor,25);
 assert.equal(row.quote.executionDigest,null);assert.equal(row.quote.quoteId,baseQuote);
 at(250);assert.equal((await quote(req)).status,'tariff-unavailable');
 for(const table of ['xile_transit_ticket','xile_transit_fare_receipt_v1']){
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM '+table).get().n,0);
 }
});
