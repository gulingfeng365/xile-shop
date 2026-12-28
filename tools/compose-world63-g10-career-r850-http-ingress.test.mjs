import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createCareerPresenceEvidence} from './compose-world63-g10-formal-career-pulse-evidence.mjs';
const fx=JSON.parse(readFileSync(new URL('./fixtures/world63-g10-career-r850-native.json',import.meta.url),'utf8')),f=fx.source;
const sha=s=>createHash('sha256').update(s).digest('hex');
// Extracted from fully composed actual R850 host 44700ff0…; original sessions schema verified by sqlite_master metadata only.
const candidateDc="var dc={async scheduled(e,t){t.SOCIETY===\"enabled\"&&await j7(t)},async fetch(e,t){let n=new URL(e.url),r=n.pathname===\"/api/world/society/official-backpack\";if(r&&(t.SOCIETY!==\"sandbox\"||t.SOCIETY_OFFICIAL_BACKPACK!==\"isolated\"))return G0({},404);if(r&&e.method!==\"GET\")return G0({},405);if(!r&&(![\"enabled\",\"sandbox\"].includes(t.SOCIETY)||![\"/api/world/society\",\"/api/world/society/presence\"].includes(n.pathname)))return G0({},404);try{if(![\"GET\",\"POST\"].includes(e.method))return G0({},405);let o=t.SOCIETY===\"sandbox\"?\"trial_id\":\"__Host-xile_session\",i=e.headers.get(\"cookie\")?.split(/; */).find(l=>l.startsWith(o+\"=\"))?.slice(o.length+1),s=i&&await t.XILE_DB.prepare(\"SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?\").bind(await w1(i),new Date().toISOString()).first();if(!s)return G0({error:\"\\u8BF7\\u767B\\u5F55\\u5B98\\u7F51\\u8D26\\u53F7\"},401);if(r)try{let l=await j8(t.XILE_DB,s.user_id),c=l.slice(0,100).map(({id:f,name:d,quantity:u})=>({id:f,name:d,quantity:u}));return G0({source:\"official-owned-sku\",access:\"read-only\",items:c,truncated:l.length>c.length})}catch{return G0({error:\"\\u5B98\\u7F51\\u80CC\\u5305\\u6682\\u4E0D\\u53EF\\u7528\",code:\"official_inventory_unavailable\"},503)}let a=null;if(e.method===\"POST\"){if(e.headers.get(\"origin\")!==n.origin||e.headers.get(\"content-type\")!==\"application/json\")return G0({},403);let l=await e.text();if(l.length>800)return G0({},413);if(a=JSON.parse(l),n.pathname.endsWith(\"/presence\")){let c=await wh(t),f,d=t.SOCIETY===\"sandbox\"&&t.SOCIETY_FARM===\"isolated\"&&!a?.leave?sn(a):null;if(d){let h=await t.XILE_DB.prepare(\"SELECT json_extract(body,'$.farmTrial') AS field FROM society_entities WHERE kind='people' AND entity_id=?\").bind(s.user_id).first(),g=h?.field?JSON.parse(h.field):null,b=g&&J8(g)===d&&Number.isSafeInteger(g.startedAt)&&g.startedAt>=0&&Number.isSafeInteger(g.readyAt)&&g.readyAt-g.startedAt===Q1.cropMs?{startedAt:g.startedAt,readyAt:g.readyAt}:null;f={worldMs:c.now,paused:c.paused,plot:b,...d===N2?{}:{site:d}}}let u=f?{farmCrop:f}:{};if(c.paused)return G0({nearby:[],paused:!0,...u});let m;try{m=await t.XILE_DB.prepare(\"SELECT json_extract(body,'$.now') AS world_ms FROM society_world WHERE singleton=1\").first()}catch(h){throw new Error(\"state\",{cause:h})}if(t[u2]&&!m)throw new d0(\"\\u5168\\u56FD\\u4E16\\u754C\\u5C1A\\u672A\\u5EFA\\u7ACB\\uFF0C\\u672A\\u5199\\u5165\\u4F4D\\u7F6E\");if(t[u2]===!0&&m&&Number.isSafeInteger(m.world_ms)&&m.world_ms>c.now&&!f){c=await wh(t);if(c.paused)return G0({nearby:[],paused:!0,...u});m=await t.XILE_DB.prepare(\"SELECT json_extract(body,'$.now') AS world_ms FROM society_world WHERE singleton=1\").first();if(!m)throw new d0(\"全国世界尚未建立，未写入位置\")}if(m&&(!Number.isSafeInteger(m.world_ms)||m.world_ms>c.now))throw new Error(\"clock behind persisted world\");let p=await cc(t.XILE_DB,s.user_id,a,Date.now(),c.now,async h=>(await j7(t,s.user_id,{type:\"camera\",request:crypto.randomUUID(),event:h})).me.tickets?.find(b=>b.at===h.at&&b.key===h.key),t[u2]===!0,c._careerClock);return G0({...p,...u})}if(a?.type===\"camera\")return G0({error:\"\\u4EC5\\u9650\\u8DEF\\u53E3\\u81EA\\u52A8\\u6293\\u62CD\"},403);if(typeof a?.request!=\"string\"||!/^[-a-zA-Z0-9]{8,64}$/.test(a.request))return G0({},400)}if(n.pathname.endsWith(\"/presence\"))return G0({},405);if(e.method===\"GET\"&&n.searchParams.get(\"feed\")===\"police\")return G0(await j7(t,s.user_id,null,void 0,!0));let A=n.searchParams.get(\"crew\")?.split(\",\").slice(0,2).map(Number);return G0(await j7(t,s.user_id,a,A))}catch(o){return r?G0({error:\"\\u5B98\\u7F51\\u80CC\\u5305\\u6682\\u4E0D\\u53EF\\u7528\",code:\"official_inventory_unavailable\"},503):o instanceof d0?G0({error:o.message},409):o instanceof SyntaxError||o instanceof TypeError?G0({error:\"\\u64CD\\u4F5C\\u53C2\\u6570\\u65E0\\u6548\"},400):G0({error:\"\\u5171\\u4EAB\\u4E16\\u754C\\u6216\\u65F6\\u949F\\u6682\\u4E0D\\u53EF\\u7528\"},503)}}};",candidateWh="async function wh(e){const clock=await m2(e),{worldMs:t,paused:n,calendar:r}=clock;return{now:t,paused:n,...r?{calendar:r}:{},_careerClock:clock}}";
assert.equal(sha(candidateDc),'838f4b4cd8061f0ccb4504fdc4c57409332328785c5d1b8736855f177d10c0e1');assert.equal(sha(candidateWh),'70e90b27dce0c6d604372e4f7bd774f423d63315827b33059756798e877b6933');
assert.equal(fx.after,'44700ff0b829e084b4bd55421f65c475f41372366aefb8edc2da8a6434e4612e');
const uid='fixture-worker',observer='fixture-observer',firm=4,role=0,limit=14400000;
const clock=(worldMs,rate=1.5,revision=1)=>({worldMs,paused:false,rate,revision,motionMs:Math.floor(worldMs/rate),protocol:'world63-dual-phase-v1'});
// Unrelated visual and avatar projections deliberately stubbed; the actual
// police attendance functions execute their ordinary no-dispatch early return:
// the synthetic ordinary worker has no car, armory, case, habits or police duty.
// All cc SQL, paired presence, ordinary owner pt, tc, Wt, Qt, F8,
// receipt CAS and financial trigger are exact R850 code/metadata.
function setup(){
 let wall=10000;const ctx={crypto:globalThis.crypto,TextEncoder,structuredClone,Date:class extends Date{constructor(...a){super(...(a.length?a:[wall]))}static now(){return wall}},
  Za:['takeTrade','packTrade','deliverTrade','cancelTrade'],nA:['compete','returnParcel','issueChallenge','cancelChallenge','joinChallenge','acceptChallenge','declineChallenge'],sA:['attemptSpecial','challengeRide','rideDecision','interveneRide','continueLife','keepFit','estatePay'],lA:['takeLine','openDoors','linePay','releaseLine'],mA:["sellCar","buyUsed","returnCar","rentCar","insureCar","registerCar","serviceCar","acceptRide","claimRide","abandonRide"],yA:["enlist","resign","dispatch","decline","assist","appoint"],ka:["prepareRoad","supplyDepot","buildBypass"],IA:["introduce","helpNeighbor","askFavor","introduceFriend","hireMentor"],JA:["withdrawOrder","insist","supplyFile","recuse","correction","standDown","permissionReviewRequest","permissionReviewAttest","permissionReviewResolve"],zA:["organize","donate","cook","volunteer","grant","sponsor","tutor","busSeats","openRoom"],O:['fixture-city'],l2:[[[0,0],[0,0],[0,0]]],Jt:{},Lt:{},A0:(e,x,y)=>[x,y],
  d1:()=>({fixture:true}),U5:()=>[],dh:()=>({})};
 vm.createContext(ctx);
 const code=['var '+f.U+';', 'var en=["firms","npcs","cases","projects"],Le=5e4,Im=30*Le,zt=8,A1=e=>Number.isSafeInteger(e)&&e>=0,Xt=e=>typeof e==="string"&&/^[-a-zA-Z0-9]{8,64}$/.test(e),d0=class extends Error{},E4=e=>e?.stage==="criminalHold"||e?.stage==="sentence",P=e=>e?.stage==="custody"||E4(e);',
 f.police,'const _xilePoliceFieldResponseV1={policeFieldAttendance,policeHasFieldAssignment};',f.Ot,f.C7Y7,f.oh,f.w1,'const _xlCareerPresenceV1=('+createCareerPresenceEvidence.toString()+')(w1);',f.Y,f.U0,f.w3,f.s0,f.ua,f.e0,f.a1,f.Pe,f.Je,f.wage,f.wt,f.qt,f.F8,f.d2,f.cc,f.pt,
 'async function resolveOwnerSpot(l,t,h,n,d){let S,e={formal:true},u2="formal",_mfgPresenceSnapshot=false,_careerPulseEntry=await _xlCareerPresenceV1.capture(l,t);'+f.pulseOwnerSql+';return S}',
 'globalThis.owner={cc,pt,F8,d2,Qt,Wt,resolveOwnerSpot,api:_xlCareerPresenceV1};'].join('\n');
 vm.runInContext(code,ctx);
 return {owner:ctx.owner,setWall:n=>wall=n,installIngress({cmd,clock}){Object.assign(ctx,{URL,Request,Response,Headers,u2:'formal',G0:(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}}),m2:async()=>clock(),j7:cmd});vm.runInContext(candidateWh+'\n'+candidateDc+'\nglobalThis.httpIngress=dc.fetch;',ctx);return (req,env)=>ctx.httpIngress(req,env)}};
}
async function mk({done=true,work=true,balance=100,frozen=0}={}){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const s of fx.schema.filter(s=>s.type==='table')) db.exec(s.sql);
 for(const s of fx.schema.filter(s=>s.type==='trigger')) db.exec(s.sql);
 const {owner:native,setWall,installIngress}=setup();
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
 return {db,D1,native,sample,snapshot,stage,setWall,installIngress,async send(cmd,wall,world,rate){const t=await stage(cmd,wall,world,rate);return t.commit?t.commit():t},close:()=>db.close()};
}
test('actual R850 candidate authenticated presence HTTP ingress -> original owner fixture, rejects absent/foreign/expired sessions and bad origin',async()=>{
 const w=await mk({work:false});try{
 w.db.exec('CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)');
 const token='fixture-career-token',foreign='other-career-token',expired='expired-career-token';
 for(const [tok,user,end] of [[token,uid,'2099-01-01T00:00:00.000Z'],[foreign,observer,'2099-01-01T00:00:00.000Z'],[expired,uid,'1970-01-01T00:00:00.000Z']])w.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(sha(tok),user,end,'1970-01-01T00:00:00.000Z');
 let wall=10000,world=1000000,rate=1.5;
 // Original authenticated ingress and actual paired owner code used; full j7 outer router and clock source are deliberately stubbed.
 const ingress=w.installIngress({clock:()=>clock(world,rate),cmd:async(env,actor,c)=>{assert.equal(env.XILE_DB,w.D1);if(actor!==uid)throw Error('fixture role only');return w.send(c,wall,world,rate)}});
 const request=async(path,body,{t=token,origin='https://fixture.invalid',method='POST',ctype='application/json'}={})=>{w.setWall(wall);let headers={origin,'content-type':ctype};if(t)headers.cookie='__Host-xile_session='+t;return ingress(new Request('https://fixture.invalid'+path,{method,headers,...(method==='POST'?{body:JSON.stringify(body)}:{})}),{SOCIETY:'enabled',formal:true,XILE_DB:w.D1})};
 const pres='/api/world/society/presence',soc='/api/world/society',spot={room:'district-0-4:1',x:420,y:250};
 assert.equal((await request(pres,spot,{t:null})).status,401);assert.equal((await request(pres,spot,{t:expired})).status,401);assert.equal((await request(pres,spot,{origin:'https://foreign.invalid'})).status,403);
 assert.equal((await request(pres,spot,{ctype:'text/plain'})).status,403);assert.equal((await request(pres,spot,{method:'GET'})).status,405);
 assert.equal(w.db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0);
 assert.equal((await request(pres,spot)).status,200);
 wall++;world++;assert.equal((await request(soc,{type:'start',request:'http-start'})).status,200);
 wall=13000;world=1004500;assert.equal((await request(pres,spot)).status,200);
 wall=16000;world=1009000;assert.equal((await request(pres,spot)).status,200);
 const row=w.db.prepare("SELECT json_extract(detail,'$._careerPresence') mark FROM society_outfits WHERE actor=?").get(uid);
 assert.equal(JSON.parse(row.mark).worldAt,1009000);
 wall=16001;world=1009001;const neighbor=await request(pres,spot,{t:foreign});assert.equal(neighbor.status,200);const nr=await neighbor.json();assert.ok(nr.nearby.length>0);assert.ok(!('_careerPresence'in nr.nearby[0]));
 wall=16002;world=1009003;assert.equal((await request(soc,{type:'pulse',request:'http-pulse'})).status,200);
 let a=await w.snapshot();assert.equal(a.worker.work.elapsed,4500);assert.equal(a.bank,100);
 assert.equal((await request(soc,{type:'pulse',request:'http-pulse'})).status,200);assert.deepEqual(await w.snapshot(),a);
 wall=16003;world=1009004;assert.equal((await request(pres,{leave:true})).status,200);
 wall=16004;world=1009005;assert.equal((await request(soc,{type:'pulse',request:'http-leave-pulse'})).status,200);a=await w.snapshot();assert.equal(a.worker.work.elapsed,4500);
 }finally{w.close()}
});
test('formal presence HTTP blocks unauthenticated/invalid/paused writes; ingress explicit session and server clock only',async()=>{
 const w=await mk({work:false});try{
 w.db.exec('CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)');w.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(sha('fixture-career-token'),uid,'2099-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z');
 let paused=true;const ingress=w.installIngress({clock:()=>({...clock(1000000),paused}),cmd:async()=>{throw Error("unexpected command")}});
 const send=(body,path='/api/world/society/presence')=>ingress(new Request('https://fixture.invalid'+path,{method:'POST',headers:{origin:'https://fixture.invalid','content-type':'application/json',cookie:'__Host-xile_session=fixture-career-token'},body:JSON.stringify(body)}),{SOCIETY:'enabled',formal:true,XILE_DB:w.D1});
 let r=await send({room:'district-0-4:1',x:420,y:250});assert.equal(r.status,200);assert.equal((await r.json()).paused,true);assert.equal(w.db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0);
 paused=false;r=await send({room:'wrong',x:420,y:250});assert.equal(r.status,409);assert.equal((await send({room:'a'.repeat(1000),x:420,y:250})).status,413);assert.equal((await send({type:'pulse',request:'bad'},'/api/world/society')).status,400);
 assert.equal(w.db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0);
 }finally{w.close()}
});
