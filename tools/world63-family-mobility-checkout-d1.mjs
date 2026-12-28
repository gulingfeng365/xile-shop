// Run the original checkout and banking guards on an isolated workerd D1.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox} from '../development/society/preview.mjs';
import {checkoutFixture,world} from '../development/society/world63-family-mobility-checkout-fixture.mjs';
import {testMembers} from '../development/society/world63-family-mobility-fixture.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from '../development/society/world63-formal-motion-encounter.mjs';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';

if(!process.env.MINIFLARE_MODULE)throw Error('Set MINIFLARE_MODULE to the installed Miniflare module');
const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
const {initializeFamilyD1}=await import(process.env.FAMILY_D1_FIXTURE?pathToFileURL(process.env.FAMILY_D1_FIXTURE).href:
 './world63-family-mobility-d1-fixture.mjs');
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
 modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
 d1Persist:false,d1Databases:{DB:'checkout-test'}});
const fixture=sandbox();
try{
 const {service,head,ids}=await checkoutFixture(fixture);
 const db=await mf.getD1Database('DB'),env={XILE_DB:db};
 await initializeFamilyD1(db,fixture);
 const person=async city=>{
  const uid=ids[city],owner=testMembers[city],request=crypto.randomUUID();
  const motion={...head(),map:world,clockRunning:true,processedMs:head().worldMs,
   topologyHash:'a'.repeat(64),nowMs:Date.now(),resolveCity:()=>city};
  const door=chooseRegisteredDepotBay(world,{city,model:1}).pickup.door;
  const readApprovedAnchor=p=>({...p,topologyHash:motion.topologyHash,kind:'approved-test-anchor',
   position:[Math.round(door.x),Math.round(door.y)],receiptId:crypto.randomUUID()});
  const anchor=await initializeFormalPlayerMotion(env,{uid,requestId:crypto.randomUUID()},motion,
   {readApprovedAnchor},formalMotionEncounterAuthority);
  assert.ok(anchor.ok,anchor.code);
  const q={...head(),uid,owner,city,request,kind:'private',world,peers:[],motion,consent:true,
   clockRunning:true,processedMs:motion.worldMs};
  const {quote,reason}=await service.quote(db,q);
  assert.ok(quote,reason);
  return {q,token:{quoteRef:quote.ref},total:quote.total};
 };
 const [one,two]=await Promise.all([person(0),person(1)]);
 const hold=async({q})=>{
  const {seq}=await db.prepare('SELECT seq FROM world63_formal_motion_heads WHERE subject_key=?').bind(q.uid).first();
  q.motion={...q.motion,nowMs:Date.now()};
  const sync=await stepFormalPlayerMotion(env,q.uid,{requestId:crypto.randomUUID(),expectedSeq:seq,direction:'hold'},
   q.motion,formalMotionEncounterAuthority);
  assert.ok(sync.ok,sync.code);
 };
 const apply=(buyer,database=db)=>service.confirm(database,buyer.q,buyer.token);
 const state=()=>db.prepare(`SELECT (SELECT count(*) FROM world63_family_vehicle_checkout_v1) audits,
  (SELECT count(*) FROM society_receipts WHERE delta<>0) payments,
  (SELECT count(*) FROM society_entities WHERE kind='people' AND json_type(body,'$.caravan')='object') titles,
  (SELECT sum(deposit) FROM bank_accounts) cash,
  (SELECT version FROM society_world WHERE singleton=1) version`).first();
 const before=await state();
 const race={prepare:sql=>db.prepare(sql),async batch(rows){
  await db.prepare('UPDATE bank_accounts SET deposit=? WHERE user_id=?').bind(one.total+1,one.q.uid).run();
  return db.batch(rows);
 }};
 await hold(one);
 await assert.rejects(apply(one,race),/NOT NULL constraint failed: world63_family_vehicle_checkout_v1.vehicle_id/);
 assert.deepEqual(await state(),{...before,cash:before.cash-500000+one.total+1});
 await db.prepare('UPDATE bank_accounts SET deposit=500000 WHERE user_id=?').bind(one.q.uid).run();
 await Promise.all([hold(one),hold(two)]);
 const started=Date.now();
 const results=await Promise.allSettled([apply(one),apply(two),apply(one),apply(two)]);
 const elapsed=Date.now()-started;
 const success=results.filter(x=>x.status==='fulfilled').map(x=>x.value);
 assert.deepEqual(success.map(x=>x.replayed).sort(),[false,true],elapsed+'ms '+results.map(x=>x.reason?.message).join(' / '));
 assert.equal(results.filter(x=>x.status==='rejected').length,2);
 const winner=results[0].status==='fulfilled'?one:two;
 assert.equal((await apply(winner)).replayed,true);
 const after=await state();
 assert.deepEqual(after,{audits:1,payments:1,titles:1,cash:before.cash-winner.total,version:before.version+1});
 console.log(JSON.stringify({runtime:'workerd D1',elapsed,concurrentRequests:results.length,rollback:true,recovered:true,...after}));
}finally{
 fixture.db.close();await mf.dispose();
}
