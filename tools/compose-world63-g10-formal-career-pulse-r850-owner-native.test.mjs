import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createCareerPresenceEvidence} from './compose-world63-g10-formal-career-pulse-evidence.mjs';
const fx=JSON.parse(readFileSync(new URL('./fixtures/world63-g10-career-r850-native.json',import.meta.url),'utf8')),f=fx.source;
assert.equal(fx.before,'884241e8a791df49a3da105ae9573b6a3e4d1567caae771f7c14dfb625946c47');
assert.equal(fx.after,'44700ff0b829e084b4bd55421f65c475f41372366aefb8edc2da8a6434e4612e');
const sha=s=>createHash('sha256').update(s).digest('hex');
assert.deepEqual(Object.fromEntries(Object.entries(f).map(([k,v])=>[k,sha(v)])),{"before":"00719ed1e69fced3e10790b5c39ba5827a93bb712f7a38ffa86283ab05e6ee74","after":"8118e98bdc3e50ec78b63446942eeb6dbc30ef6aa7dac2a28aecb2e0162e0b22","cc":"a7f14df32c93b17bb72f47558cd7061a5c1aa5beee53fec45b5b1e511df903ec","pt":"091c0a0cc6a693b8c278d080549c567b4d02173f616fdb1b4194ffb1159028ed","U":"595a879364c9d2a08b12ab1f7e8ba34007b8c9eb609a2cd09e413abaca266111","wage":"cee2530675af1de21c7e19c765f73c4e8ae212e75116ec157481dbf1b3254439","wt":"19e285ae75dc47b9f88abc11748e9ee1eb4ab24ef53f19a2fa83ba458c6a6603","qt":"66c5926e62f2ef43769949ded4560c31a68ac8f7d36eadf42f983e0e83e59604","F8":"d99857f1483ec77ac109e647b9284a2818358d84862f83d986237ccdbc53dc15","d2":"226a887d9e65bb9d48fb169b8b3ea92ff4796fadf69085da21e32b736b56aaec","Pe":"31f8e2ae4b83037db6723412b6537eec31a51a726caa276c4662c1ac629243b8","Je":"c84ad2debf7b8c99397bf18aa64710f196374652406a19590557299f529f04ec","s0":"720790e87c23865db42c489304f80c83c7ff6850ce4d55efa83516e0ab32e0a4","w3":"99fb1bdd593ec47dc0b3776783e486e10c96db16a252ed6feec1dd62cfd14d97","Y":"f15e9a74361bac7bc5b4d0733b7172db3d3855c5f1336bb0ae73969af9e11200","U0":"a66beddd94c712d984ce3b9c505787a616a5ea92eb298d307ba2e27a36aa7cf2","ua":"dff7b701824be10523fd16fbf5b6b74f0cb7b041f14a8f8b16dfc05f260620e8","e0":"12d86e67c192ce9ab2633455f6c4c6e4dbf78ca1918bc180c37d843190656e67","a1":"02fb18d74480707c3e2568683516495fbc32242f494748d496f0169dd4306924","w1":"ac58c38231ae8470dd26788a2a86dbfc51bc5e93954b93cc7c7db571dad632e2","pulseOwnerSql":"d2a19a88faf6131f0f475b341fd07d564273a25473ca2b0f978869b23f116dbb","C7Y7":"ddcb6a24908be63384d7c099db0fd34904672d26f2c6b0b0a105418f0254ab57","oh":"1cf8411cb8f6cf90cb96dd24e58394a7dd3385d39e8ee59fdf212cbade324b6e","Ot":"25f725d6dd1583b7a165f2ce63b10d1a26276612d8fb14bdffeab6135310f25b","police":"1afbbb6d6af9cfaf1b5ef218e390e0be6d1edba0f879fff5b492cebdc89f1a4b"});
assert.equal(sha(JSON.stringify(fx.schema)),"6b543c58e07383dcfc3067b046c0f05f92c485cab65274f0c8d8de9513ab4854");
const uid='fixture-worker',observer='fixture-observer',firm=4,role=0,limit=14400000;
const clock=(worldMs,rate=1.5,revision=1)=>({worldMs,paused:false,rate,revision,motionMs:Math.floor(worldMs/rate),protocol:'world63-dual-phase-v1'});
// Unrelated visual and avatar projections deliberately stubbed; the actual
// police attendance functions execute their ordinary no-dispatch early return:
// the synthetic ordinary worker has no car, armory, case, habits or police duty.
// All cc SQL, paired presence, ordinary owner pt, tc, Wt, Qt, F8,
// receipt CAS and financial trigger are exact R850 code/metadata.
function setup(){
 let wall=10000;const ctx={crypto:globalThis.crypto,TextEncoder,structuredClone,Date:{now:()=>wall},
  Za:['takeTrade','packTrade','deliverTrade','cancelTrade'],nA:['compete','returnParcel','issueChallenge','cancelChallenge','joinChallenge','acceptChallenge','declineChallenge'],sA:['attemptSpecial','challengeRide','rideDecision','interveneRide','continueLife','keepFit','estatePay'],lA:['takeLine','openDoors','linePay','releaseLine'],mA:["sellCar","buyUsed","returnCar","rentCar","insureCar","registerCar","serviceCar","acceptRide","claimRide","abandonRide"],yA:["enlist","resign","dispatch","decline","assist","appoint"],ka:["prepareRoad","supplyDepot","buildBypass"],IA:["introduce","helpNeighbor","askFavor","introduceFriend","hireMentor"],JA:["withdrawOrder","insist","supplyFile","recuse","correction","standDown","permissionReviewRequest","permissionReviewAttest","permissionReviewResolve"],zA:["organize","donate","cook","volunteer","grant","sponsor","tutor","busSeats","openRoom"],O:['fixture-city'],l2:[[[0,0],[0,0],[0,0]]],Jt:{},Lt:{},A0:(e,x,y)=>[x,y],
  d1:()=>({fixture:true}),U5:()=>[],dh:()=>({})};
 vm.createContext(ctx);
 const code=['var '+f.U+';', 'var en=["firms","npcs","cases","projects"],Le=5e4,Im=30*Le,zt=8,A1=e=>Number.isSafeInteger(e)&&e>=0,Xt=e=>typeof e==="string"&&/^[-a-zA-Z0-9]{8,64}$/.test(e),d0=class extends Error{},E4=e=>e?.stage==="criminalHold"||e?.stage==="sentence",P=e=>e?.stage==="custody"||E4(e);',
 f.police,'const _xilePoliceFieldResponseV1={policeFieldAttendance,policeHasFieldAssignment};',f.Ot,f.C7Y7,f.oh,f.w1,'const _xlCareerPresenceV1=('+createCareerPresenceEvidence.toString()+')(w1);',f.Y,f.U0,f.w3,f.s0,f.ua,f.e0,f.a1,f.Pe,f.Je,f.wage,f.wt,f.qt,f.F8,f.d2,f.cc,f.pt,
 'async function resolveOwnerSpot(l,t,h,n,d){let S,e={formal:true},u2="formal",_mfgPresenceSnapshot=false,_careerPulseEntry=await _xlCareerPresenceV1.capture(l,t);'+f.pulseOwnerSql+';return S}',
 'globalThis.owner={cc,pt,F8,d2,Qt,Wt,resolveOwnerSpot,api:_xlCareerPresenceV1};'].join('\n');
 vm.runInContext(code,ctx);
 return {owner:ctx.owner,setWall:n=>wall=n};
}
async function mk({done=true,work=true,balance=100,frozen=0}={}){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const s of fx.schema.filter(s=>s.type==='table')) db.exec(s.sql);
 for(const s of fx.schema.filter(s=>s.type==='trigger')) db.exec(s.sql);
 const {owner:native,setWall}=setup();
 const D1={prepare(sql){let params=[];return {sql,bind(...a){params=a;return this},async first(){return db.prepare(sql).get(...params)??null},async all(){return {results:db.prepare(sql).all(...params)}},async run(){return db.prepare(sql).run(...params)},apply(){return db.prepare(sql).run(...params)}}}};
 const q=(sql,...args)=>D1.prepare(sql).bind(...args);
 for(const [id,b,l] of [[uid,balance,frozen],[observer,100,0]]){
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,id,'fixture-salt','fixture-hash',0,'2000-01-01');
  db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(id,b,id+'-fixture-card',l,'2000-01-01');
 }
 const w=work?{elapsed:limit-9000,last:1000000,done,escrow:done?12:0,checked:1000000,offSite:false}:null;
 const state={format:2,now:1000000,tick:0,people:{[uid]:{cid:'fixture-cid',generation:2,firm,role,work:w,energy:90,xp:{},history:[],review:[]},
  [observer]:{cid:'observer-cid',generation:2,firm:null,role:null,work:null,energy:90,xp:{},history:[],review:[]}},firms:{[firm]:{sector:4,city:0,open:true,sealed:0,cash:work?88:100,stock:5,staff:[uid]}}};
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v1','initial-national-world',0,1,1);
 for(const s of native.F8(D1,state,1))s.apply();
 const sample=async(wall,world,{actor=uid,room='district-0-4:1',x=420,leave=false,rate=1.5,revision=1}={})=>{
  setWall(wall);return native.cc(D1,actor,leave?{leave:true}:{room,x,y:250},wall,world,null,true,clock(world,rate,revision));
 };
 const snapshot=async()=>{const r=await native.d2(D1);const p=r.state.people[uid];return {version:r.version,worker:p,
  firm:r.state.firms[firm],bank:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,
  observer:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(observer).deposit,
  payroll:await native.Qt(D1,uid,p,r.version),receipts:db.prepare("SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor<>'' ORDER BY version").all()};};
 const stage=async(cmd,wall,world,rate=1.5)=>{
  setWall(wall);const f=await native.d2(D1),h=f.state;
  const prior=await q('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',uid,cmd.request).first();
  if(prior){if(prior.command!==JSON.stringify(cmd))throw Error('request conflict');if(f.version<prior.version)throw Error('future receipt');return {replay:true}}
  const d=clock(world,rate),spot=await native.resolveOwnerSpot(q,uid,h,cmd,d);
  const p=h.people[uid],r0=cmd.type==='pay'&&p.work?{firm:p.firm,role:p.role,done:p.work.done,elapsed:p.work.elapsed,escrow:p.work.escrow}:null;
  h.now=world;
  const delta=native.pt(h,uid,cmd,null,spot,[],null,d,null,true);
  if(r0)native.Wt(h.people[uid],{command:cmd,before:r0,amount:delta,worldMs:world});
  const ver=f.version+1;
  return {delta,spot,commit(){db.exec('BEGIN IMMEDIATE');try{
   db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(uid,cmd.request,JSON.stringify(cmd),delta,ver,world);
   for(const s of native.F8(D1,h,ver,f.previous))s.apply();db.exec('COMMIT');return {delta};
  }catch(err){db.exec('ROLLBACK');throw err}}};
 };
 return {db,native,sample,snapshot,stage,async send(cmd,wall,world,rate){const t=await stage(cmd,wall,world,rate);return t.commit?t.commit():t},close:()=>db.close()};
}
const safe=s=>JSON.stringify(s);
test('actual R850 ordinary start entry -> cc paired actual presence and pulse, private marker never returned to nearby actor',async()=>{
 const w=await mk({work:false});try{
 await w.sample(10000,1000000);const started=await w.send({type:'start',request:'fixture-start'},10001,1000001);
 assert.equal(started.delta,0);const a=await w.snapshot();assert.equal(a.worker.work.elapsed,0);assert.equal(a.worker.work.offSite,false);
 await w.sample(13000,1004500);await w.sample(16000,1009000);
 const nearby=await w.sample(16001,1009001,{actor:observer});assert.ok(nearby.nearby.length);
 assert.ok(!('_careerPresence' in nearby.nearby[0]));assert.ok(!('onlineSince' in nearby.nearby[0]));
 await w.send({type:'pulse',request:'fixture-pulse'},16002,1009003);
 const b=await w.snapshot();assert.equal(b.worker.work.elapsed,4500);assert.equal(b.worker.work.last,1009000);assert.equal(b.bank,100);
 assert.equal(b.payroll.length,0);assert.equal(b.worker.work.offSite,false);
 }finally{w.close()}
});
test('actual R850 completed task (existing escrow fixture), paired pulse, CAS, same-ID replay, exact owner pay and private ledger receipt',async()=>{
 const w=await mk();try{
 await w.sample(10000,1000000);await w.sample(13000,1004500);
 const cmd={type:'pulse',request:'fixture-pulse-a'};
 const a=await w.stage(cmd,13001,1004501),b=await w.stage(cmd,13001,1004501);a.commit();
 const one=await w.snapshot();assert.equal(one.worker.work.elapsed,limit-4500);assert.equal(one.bank,100);
 assert.throws(()=>b.commit(),/society_conflict|UNIQUE/);assert.equal(safe(await w.snapshot()),safe(one));
 assert.deepEqual(await w.send(cmd,13002,1004503),{replay:true});assert.equal(safe(await w.snapshot()),safe(one));
 await assert.rejects(()=>w.send({type:'pay',request:'fixture-too-soon'},13002,1004503),/工时、任务或薪资资金不足/);
 assert.equal(safe(await w.snapshot()),safe(one));
 await w.sample(16000,1009000);await w.send({type:'pulse',request:'fixture-pulse-b'},16001,1009001);
 const full=await w.snapshot();assert.equal(full.worker.work.elapsed,limit);assert.equal(full.worker.work.last,1009000);
 const pay={type:'pay',request:'fixture-pay-complete'};
 const p=await w.stage(pay,16002,1009003),q=await w.stage(pay,16002,1009003);assert.equal(p.delta,12);p.commit();
 const paid=await w.snapshot();assert.equal(paid.bank,112);assert.equal(paid.observer,100);assert.equal(paid.worker.work,null);assert.equal(paid.worker.xp[firm],1);assert.equal(paid.firm.cash,88);
 assert.equal(paid.payroll.length,1);assert.equal(paid.payroll[0].amountMinor,12);assert.equal(paid.payroll[0].kind,'work.paid');
 assert.throws(()=>q.commit(),/society_conflict|UNIQUE/);assert.deepEqual(await w.send(pay,16003,1009004),{replay:true});
 assert.equal(safe(await w.snapshot()),safe(paid));
 assert.equal(paid.receipts.filter(r=>r.delta!==0).length,1);
 }finally{w.close()}
});
test('leave, partial presence/outfit update, stale clock interval and generation mismatch cannot falsely accrue',async()=>{
 const w=await mk();try{
 await w.sample(10000,1000000);await w.sample(13000,1004500);await w.sample(13200,1004800,{leave:true});
 await w.send({type:'pulse',request:'fixture-after-leave'},14000,1006000);
 let b=await w.snapshot();assert.equal(b.worker.work.elapsed,limit-9000);
 await w.sample(20000,1015000);await w.sample(23000,1019500);
 w.db.prepare('UPDATE society_presence SET x=x+1 WHERE actor=?').run(uid);
 await w.send({type:'pulse',request:'fixture-partial'},23001,1019501);
 b=await w.snapshot();assert.equal(b.worker.work.elapsed,limit-9000);
 await w.sample(26000,1024000);await w.sample(29000,1028500);
 w.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE kind='people' AND entity_id=?").run(uid);
 await w.send({type:'pulse',request:'fixture-role-changed'},29001,1028501);
 b=await w.snapshot();assert.equal(b.worker.work.elapsed,limit-9000);assert.equal(b.bank,100);assert.equal(b.payroll.length,0);
 }finally{w.close()}
});
test('frozen bank rejects actual completed wage and rolls back private Wt shift receipt, xp and work',async()=>{
 const w=await mk({frozen:1});try{
 await w.sample(10000,1000000);await w.sample(13000,1004500);await w.sample(16000,1009000);
 await w.send({type:'pulse',request:'fixture-frozen-pulse'},16001,1009001);const full=await w.snapshot();assert.equal(full.worker.work.elapsed,limit);
 const pay=await w.stage({type:'pay',request:'fixture-frozen-pay'},16002,1009003);
 assert.equal(pay.delta,12);assert.throws(()=>pay.commit(),/society_bank/);
 assert.equal(safe(await w.snapshot()),safe(full));
 }finally{w.close()}
});
test('real owner start -> actual backup duty reserves wage -> 73 physical presence writes at 50x -> actual full pay once',async()=>{
 const w=await mk({work:false});try{
 await w.sample(10000,1000000,{rate:50});await w.send({type:'start',request:'fixture-full-start'},10001,1000001,50);
 const s=await w.snapshot();assert.equal(s.worker.work.elapsed,0);assert.equal(s.firm.cash,100);
 await w.sample(14000,1200000,{rate:50});await w.send({type:'backup',request:'fixture-maintenance'},14001,1200050,50);
 const reserved=await w.snapshot();assert.equal(reserved.worker.work.done,true);assert.equal(reserved.worker.work.escrow,12);
 assert.equal(reserved.firm.cash,88);assert.equal(reserved.bank,100);
 for(let i=1;i<=72;i++)await w.sample(14000+i*4000,1200000+i*200000,{rate:50});
 await w.send({type:'pulse',request:'fixture-full-pulse'},302001,15600050,50);
 const full=await w.snapshot();assert.equal(full.worker.work.elapsed,limit);assert.equal(full.worker.work.last,15600000);
 const pay={type:'pay',request:'fixture-full-pay'};await w.send(pay,302002,15600100,50);
 const settled=await w.snapshot();assert.equal(settled.bank,112);assert.equal(settled.firm.cash,88);assert.equal(settled.worker.work,null);assert.equal(settled.payroll.length,1);
 assert.deepEqual(await w.send(pay,302003,15600150,50),{replay:true});assert.equal(safe(await w.snapshot()),safe(settled));
 }finally{w.close()}
});
