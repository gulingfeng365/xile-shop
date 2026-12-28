import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {patchOwnCashWeek,undoOwnCashWeek,projectOwnCashWeek} from '../world63-own-cash-week-packed.mjs';
const original=readFileSync(new URL('../../development/society/world63-formal-household-economy.mjs',import.meta.url),'utf8');
const candidate=patchOwnCashWeek(original);
const apiImport=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const current=await apiImport(candidate.source),old=await apiImport(original);
const WK=604800000,now=2000000000,epoch=now-WK-10000,baseRole={cid:'own-synthetic-life',generation:3,energy:90,homeRevision:0};
function fixture({start=epoch,time=now,head=1000}={}){
 const db=new DatabaseSync(':memory:');db.exec(`
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE INDEX native_actor_version ON society_receipts(actor,version DESC);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE player_homes(user_id TEXT PRIMARY KEY,family_json TEXT);
 CREATE TABLE xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);
 CREATE TABLE xile_marriage_certificate_v1(id TEXT PRIMARY KEY);
 CREATE TABLE xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);`);
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(head,JSON.stringify({format:2,tick:80,now:time}));
 const people=db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)');
 people.run('people','self',head,JSON.stringify(baseRole));
 people.run('people','peer',head,JSON.stringify({...baseRole,cid:'peer-secret-life'}));
 db.exec("INSERT INTO bank_accounts VALUES('self',87,0),('peer',999988,0)");
 const receipt=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 receipt.run('','national-initial-world.formal.v2','initial-national-world',0,2,start);
 let serial=0;const post=(delta,at=time-3000,kind='shop',op='buy',actor='self',v=3+serial)=>receipt.run(actor,'synthetic-'+(++serial),typeof kind==='string'&&kind==='MALFORMED'?'bad-json':JSON.stringify({type:kind,op,internal:'do-not-return',privateAccount:'hidden',price:Math.abs(delta)}),delta,v,at);
 const binding={prepare(sql){const q=db.prepare(sql);return{bind(actor){return{async first(){return q.get({1:actor})}}}}}};
 const env={XILE_DB:binding,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 const req=(tail='',method='GET',headers={})=>new Request('https://game.invalid'+current.formalHouseholdPath+tail,{method,headers:{'X-Xile-Map-Mode':'national-63',...headers}});
 return {db,people,post,binding,env,req,head,time,start,changes:()=>db.prepare('SELECT total_changes() n').get().n};
}
const statement=async f=>(await current.readFormalHouseholdEconomy(f.binding,'self')).cashWeek;
test('exact source slots / inverse and standard existing read structure retained',async t=>{
 assert.equal(undoOwnCashWeek(candidate.source,candidate.changes),original);
 assert.equal(candidate.changes.length,5);
 const f=fixture();t.after(()=>f.db.close());f.post(17,now-2000,'pay','');
 const before=f.changes(),originalView=await old.readFormalHouseholdEconomy(f.binding,'self'),next=await current.readFormalHouseholdEconomy(f.binding,'self');
 const {cashWeek,...same}=next;assert.deepEqual(same,originalView);assert.equal(cashWeek.amounts.verifiedWorkInflow,17);assert.equal(f.changes(),before);
});
test('same-epoch seven game days, signed posted deltas and category honesty, exact lower-exclusive and upper-inclusive boundary',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 f.post(30,now-WK+1,'pay','pay');f.post(-20,now,'shop','buy');f.post(7,now-20,'finance','withdraw');f.post(-5,now-20,'finance','save');
 f.post(-6,now-20,'finance','repay');f.post(-4,now-20,'study','enroll');f.post(8,now-20,'MALFORMED');f.post(-2,now-20,'unknown','');
 f.post(100000,now-WK,'pay','');f.post(100001,now-WK-1,'pay','');f.post(0,now,'pay','');f.post(999988,now,'pay','','peer');f.post(888777,now,'pay','','self',f.head+1);
 const before=f.changes();const w=await statement(f);assert.equal(w.coverage,'complete-native-window');assert.equal(w.count,8);
 assert.deepEqual(w.amounts,{inflow:45,outflow:37,net:8,verifiedWorkInflow:30,loanRepaymentOutflow:6,trainingOutflow:4,transferInflow:7,transferOutflow:5,otherInflow:8,otherOutflow:22});
 const wire=JSON.stringify(w);for(const forbidden of ['internal','privateAccount','self','peer','999988','888777','100000','MALFORMED','synthetic-'])assert.ok(!wire.includes(forbidden),forbidden);
 assert.equal(f.changes(),before);
});
test('cap and epoch are distinct partial scopes; no partial observation is a proved full week',async t=>{
 const f=fixture();t.after(()=>f.db.close());for(let i=0;i<129;i++)f.post(2,now-i,'pay','');
 const w=await statement(f);assert.equal(w.coverage,'cap-partial');assert.equal(w.amounts.inflow,256);assert.equal(w.count,128);
 const p=fixture({start:now-1000});t.after(()=>p.db.close());p.post(3,now-1,'pay','');const v=await statement(p);assert.equal(v.coverage,'epoch-partial');assert.equal(v.amounts.inflow,3);
 for(let i=0;i<128;i++)p.post(4,now-2,'pay','');assert.equal((await statement(p)).coverage,'epoch-and-cap-partial');
 const e=fixture();t.after(()=>e.db.close());const empty=await statement(e);assert.equal(empty.coverage,'complete-native-window');assert.equal(empty.count,0);assert.equal(empty.amounts.inflow,0);
});
test('clock rewind, invalid timestamp/delta, unsafe accumulation and input fail closed without destroying old household data',async t=>{
 const future=fixture();t.after(()=>future.db.close());future.post(40,now+10,'pay','');let r=await current.readFormalHouseholdEconomy(future.binding,'self');assert.equal(r.cashWeek.coverage,'unverified');assert.equal(r.cashWeek.amounts,null);assert.equal(r.own.deposit,87);
 const beforeEpoch=fixture();t.after(()=>beforeEpoch.db.close());beforeEpoch.post(4,epoch-1,'pay','');assert.equal((await statement(beforeEpoch)).coverage,'unverified');
 const badTime=fixture();t.after(()=>badTime.db.close());badTime.post(4,'not-a-time','pay','');assert.equal((await statement(badTime)).coverage,'unverified');
 const badDelta=fixture();t.after(()=>badDelta.db.close());badDelta.post('not-a-delta',now,'pay','');assert.equal((await statement(badDelta)).coverage,'unverified');
 const unsafe=fixture();t.after(()=>unsafe.db.close());unsafe.post(9007199254740991);unsafe.post(1);assert.equal((await statement(unsafe)).coverage,'unverified');
 for(const row of [null,{now,epochStart:epoch,version:9,cashWeekInvalid:0,cashWeekRows:'not-json'},{now,epochStart:epoch,version:9,cashWeekInvalid:1,cashWeekRows:'[]'}])assert.equal(projectOwnCashWeek(row).coverage,'unverified');
});
test('existing endpoint enforces ordinary current actor, GET and private response; absence/rejected account never obtains statement; no writes',async t=>{
 const f=fixture();t.after(()=>f.db.close());f.post(77,now,'pay','');f.post(999988,now,'pay','','peer');
 const before=f.changes(),auth=()=> 'self',fetcher=current.fetchFormalHouseholdEconomy;
 assert.equal((await fetcher(f.req('?actor=peer'),f.env,auth)).status,404);
 assert.equal((await fetcher(f.req('','POST'),f.env,auth)).status,405);
 assert.equal((await fetcher(f.req('','GET',{origin:'https://else.invalid'}),f.env,auth)).status,404);
 assert.equal((await fetcher(f.req(),f.env,()=>null)).status,404);
 let turns=0;assert.equal((await fetcher(f.req(),f.env,()=>++turns===1?'self':'peer')).status,404);
 const ok=await fetcher(f.req(),f.env,auth);assert.equal(ok.status,200);assert.equal(ok.headers.get('Cache-Control'),'private, no-store');
 const view=await ok.json();assert.equal(view.cashWeek.amounts.inflow,77);assert.equal(view.permissions.sharedWallet,false);assert.equal(f.changes(),before);
 const panel=await fetcher(f.req('/panel.js'),f.env,auth);assert.equal(panel.status,200);const js=await panel.text();assert.doesNotThrow(()=>new Function(js));assert.match(js,/近七个游戏日/);assert.match(js,/不是完整家庭账本/);
 f.people.run('people','self',f.head,JSON.stringify({...baseRole,lifeStatus:'deceased'}));assert.equal(await current.readFormalHouseholdEconomy(f.binding,'self'),null);
});
