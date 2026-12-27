import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {fetchFormalHouseholdEconomy as fetcher,formalHouseholdPath as api,readFormalHouseholdEconomy} from './world63-formal-household-economy.mjs';
function fixture(){const db=new DatabaseSync(':memory:');db.exec(`
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE player_homes(user_id TEXT PRIMARY KEY,family_json TEXT);
 CREATE TABLE xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);
 CREATE TABLE xile_marriage_certificate_v1(id TEXT PRIMARY KEY);
 CREATE TABLE xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);
 INSERT INTO society_world VALUES(1,20,'{"format":2,"tick":62,"now":2000000}');
 INSERT INTO bank_accounts VALUES('self',76,0),('peer',9999,0);
 INSERT INTO player_homes VALUES('self','[{"name":"private nickname","relation":"family"}]');
 INSERT INTO xile_marriage_member_v1 VALUES('self','cert');
 INSERT INTO xile_marriage_certificate_v1 VALUES('cert');
 INSERT INTO xile_marriage_app_v1 VALUES('cert','self','peer','issued');`);
 const person={cid:'self-role-id',generation:2,lease:{unit:19,until:80},energy:95,bag:{6:1},servings:0,homeRevision:0};
 const personSQL=db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)');
 personSQL.run('people','self',20,JSON.stringify(person));personSQL.run('people','peer',20,JSON.stringify({...person,cid:'peer-private-role',lease:{unit:25,until:99}}));
 const receipt=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 receipt.run('','national-initial-world.formal.v2','initial-national-world',0,2,1000000);
 let n=0;function post(actor,kind,amount,extra={},version=++n+2,at=1200000+n){receipt.run(actor,'tx-'+actor+'-'+n+'-'+version,JSON.stringify({type:kind,...extra}),amount,version,at)}
 post('self','pay',12);post('self','homeMarket',-54,{op:'rent',price:54});
 post('self','shop',-18,{price:18});post('self','produce',-10,{op:'buy',price:10});
 post('self','shop',-99,{price:10});post('self','eat',0);post('self','clinic',-12);
 post('peer','pay',9999);post('self','pay',100000,{},21);post('self','pay',100000,{},14,999999);
 receipt.run('self','bad','malformed',-1000,19,1300000);
 const binding={prepare(sql){assert.match(sql,/^WITH/);const q=db.prepare(sql);return {bind(actor){return {async first(){return q.get({1:actor})}}}}}};
 const env={XILE_DB:binding,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 const request=(path=api,options={})=>new Request('https://game.invalid'+path,{...options,headers:{'X-Xile-Map-Mode':'national-63',...options.headers}});
 const changes=()=>db.prepare('SELECT total_changes() n').get().n;
 return {db,binding,env,request,person,personSQL,changes};
}
test('same formal actor, native residence and real posted receipts; no rights inferred from marriage or profile',async t=>{
 const f=fixture();t.after(()=>f.db.close());const before=f.changes();
 const p=await readFormalHouseholdEconomy(f.binding,'self');assert.equal(p.formal,true);assert.equal(p.readOnly,true);
 assert.deepEqual(p.residence,{kind:'rented',unit:19,until:80});assert.deepEqual(p.own,{deposit:76,accountStatus:'open',energy:95,nutritionMeals:1,servings:0});
 assert.equal(p.membership.ownFormalLife,true);assert.equal(p.membership.verifiedMembersLowerBound,1);assert.equal(p.membership.coResidentCount,null);
 assert.equal(p.membership.marriageRegistered,true);assert.equal(p.membership.namedProfileContacts,1);
 assert.equal(p.receipts.recentVerifiedPay,12);assert.equal(p.receipts.recentHousingPayments,54);assert.equal(p.receipts.recentStorePayments,18);assert.equal(p.receipts.recentProducePayments,10);
 assert.equal(p.receipts.items.length,6);assert.ok(p.receipts.items.some(x=>x.category==='eat'&&x.amount===0));
 const wire=JSON.stringify(p);for(const x of ['peer-private-role','private nickname','self-role-id','9999','100000'])assert.ok(!wire.includes(x),x);
 assert.equal(f.changes(),before);assert.equal(p.permissions.sharedWallet,false);assert.equal(p.permissions.sharedHousing,false);
});
test('expired, invalid, dead, ungenerated identity fail closed; no implicit tenancy from birth profile',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 const change=p=>f.personSQL.run('people','self',20,JSON.stringify(p));
 change({...f.person,lease:{unit:19,until:62}});assert.equal((await readFormalHouseholdEconomy(f.binding,'self')).residence.kind,'expiredLease');
 change({...f.person,homeTitle:{unit:3,serial:2}});assert.equal((await readFormalHouseholdEconomy(f.binding,'self')).residence.kind,'unverified');
 change({...f.person,lease:null,birthHome:{door:'birth-door',floor:1}});assert.equal((await readFormalHouseholdEconomy(f.binding,'self')).residence.kind,'registeredBirthResidence');
 for(const bad of [{cid:null},{generation:0},{deceased:true},{lifeStatus:'deceased'},{incident:{stage:'dead'}}]){
  change({...f.person,...bad});assert.equal(await readFormalHouseholdEconomy(f.binding,'self'),null);
 }
 assert.equal(await readFormalHouseholdEconomy(f.binding,'missing'),null);
});
test('authenticated exact GET, no request-selected UID, no writes, origin and session rechecked',async t=>{
 const f=fixture();t.after(()=>f.db.close());const before=f.changes(),auth=()=> 'self';
 for(const [path,options] of [[api+'?actor=peer',{}],[api,{headers:{origin:'https://foreign.invalid'}}],[api,{headers:{'X-Xile-Map-Mode':'preview'}}],[api+'/fake',{}]]){
  assert.equal((await fetcher(f.request(path,options),f.env,auth)).status,404);
 }
 assert.equal((await fetcher(f.request(api,{method:'POST'}),f.env,auth)).status,405);
 assert.equal((await fetcher(f.request(),{...f.env,SOCIETY:'sandbox'},auth)).status,404);
 assert.equal((await fetcher(f.request(),f.env,()=>null)).status,404);
 let calls=0;assert.equal((await fetcher(f.request(),f.env,()=>++calls===1?'self':'peer')).status,404);
 const r=await fetcher(f.request(),f.env,auth);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 assert.equal((await r.json()).own.deposit,76);const page=await fetcher(f.request(api+'/page'),f.env,auth);
 assert.equal(page.status,200);assert.match(page.headers.get('Content-Security-Policy'),/form-action 'none'/);
 const script=await fetcher(f.request(api+'/panel.js'),f.env,auth);assert.equal(script.status,200);const js=await script.text();assert.doesNotThrow(()=>new Function(js));
 assert.equal(f.changes(),before);
});

test('only posted down payments and personal term, debt, investment and study receipts are reported',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 const person={...f.person,finance:{term:{principal:500,family:'hidden-certificate'},holding:{principal:100},
  loan:{total:181,paid:61},private:'do-not-forward'}};
 f.personSQL.run('people','self',20,JSON.stringify(person));
 const add=f.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 function post(version,op,price,amount,extra={},actor='self'){
  add.run(actor,'tx-linked-'+version,JSON.stringify({type:op==='enroll'?'career':'finance',op,price,...extra}),amount,version,1999000+version)
 }
 post(11,'saveFamily',500,-500);post(12,'invest',100,-100);post(13,'repay',61,-61);
 post(14,'consumer',18,-5,{down:5,advance:13});
 post(15,'mortgage',220,-55,{down:55,advance:165});
 post(16,'enroll',30,-30);post(17,'mortgage',220,-220,{down:55,advance:165});
 post(18,'withdraw',500,501);post(19,'business',500,0);
 post(20,'saveFamily',100,-100,{},'peer');
 const before=f.changes(),snapshot=await readFormalHouseholdEconomy(f.binding,'self');
 assert.deepEqual(snapshot.finance,{termPrincipal:500,investmentPrincipal:100,remaining:120});
 assert.equal(snapshot.receipts.recentHousingPayments,54+55);
 assert.equal(snapshot.receipts.recentStorePayments,18+5);
 assert.deepEqual(snapshot.receipts.items.filter(r=>r.revision>=11).map(r=>[r.category,r.amount]),[
  ['trainingPayment',-30],['housingDownPayment',-55],['storeDownPayment',-5],
  ['loanRepayment',-61],['investment',-100],['termDeposit',-500]]);
 assert.doesNotMatch(JSON.stringify(snapshot),/hidden-certificate|do-not-forward/);
 assert.equal(f.changes(),before)
});
