import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {fetchFormalWorkforceCapacity} from './pop-formal-workforce-capacity-runtime.mjs';
import {fetchFormalPhysicalWorksites} from './pop-formal-physical-worksites-runtime.mjs';
import {towns,address,jobAt} from '../../site/city2d-jobs.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
const S={scope:'world63-formal-workforce-capacity-v1',epochId:'national-initial-world.formal.v2',epochAt:1000,worldVersion:10,worldMs:180000000};
const job=(f,i)=>({title:'fixture role '+i,pay:12+i*2,requires:0});
function fixture(){let db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE world63_formal_job_choice_receipts(epoch_id TEXT,epoch_at INTEGER,firm_key TEXT,post_receipt TEXT,ordinal INTEGER,role_key TEXT,employer_id TEXT,outcome TEXT,shift_end INTEGER,wage_quote INTEGER,cid TEXT,generation INTEGER,sector INTEGER,world_version INTEGER,member_revision INTEGER);CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,current_json TEXT,world_version INTEGER);CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,event_type TEXT,world_version INTEGER,expected_revision INTEGER,revision INTEGER,payload_json TEXT);`);
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(S.worldVersion,JSON.stringify({format:2,now:S.worldMs}));db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',S.epochId,'initial-national-world',0,2,S.epochAt);db.prepare('INSERT INTO users VALUES(?)').run('fixture-player');const fir=(id,extra={})=>db.prepare("INSERT INTO society_entities VALUES('firms',?,10,?)").run(String(id),JSON.stringify({city:Math.floor(id/12),sector:id%12,open:true,hiring:true,sealed:0,cash:100,stock:4,branches:1,owner:null,staff:[],lastReceipt:{at:S.worldMs-100,price:18},...extra}));
 const p={requestId:'fixture-post',employerUid:'fixture-owner',ordinal:1,roleKey:'base:0',siteId:'fixture-site',shiftStart:S.worldMs+1000,shiftEnd:S.worldMs+1000+14400000,issuedAt:S.worldMs,budgetPlan:{amount:12}};
 fir(6,{formalPopPosts:[p]});fir(18);fir(0,{staff:['fixture-player']});
 const add=db.prepare("INSERT INTO society_entities VALUES('npcs',?,10,'{}')");for(const f of [0,6,18])for(let i=0;i<5;i++)add.run(String(f*5+i));db.prepare("INSERT INTO society_entities VALUES('people','fixture-player',10,?)").run(JSON.stringify({firm:0,role:0,work:{escrow:12}}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-owner',p.requestId,JSON.stringify({type:'works',op:'formal-post-generated',firm:6,request:p.requestId,ordinal:1,roleKey:p.roleKey,shiftStart:p.shiftStart,shiftEnd:p.shiftEnd}),0,9,S.worldMs);
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-player','sale1',JSON.stringify({type:'shop',firm:18,request:'sale1',price:18}),-18,9,S.worldMs);
 db.prepare('INSERT INTO world63_formal_job_choice_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(S.epochId,S.epochAt,'6',p.requestId,1,'base:0','fixture-employer','candidate-selected',p.shiftEnd,12,'fixture-cid',1,6,9,2);
 db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?)').run(S.epochId,S.epochAt,1,'fixture-cid',1,JSON.stringify({occupation:{employerId:'fixture-employer',sector:6,roleKey:'base:0',assignmentId:'fixture-assignment'}}),10);
 db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?)').run(S.epochId,S.epochAt,1,'fixture-cid',1,'appointment',10,2,3,JSON.stringify({employerId:'fixture-employer',sector:6,roleKey:'base:0',assignmentId:'fixture-assignment'}));
 const d1={prepare(sql){return{first(){return db.prepare(sql).get()},bind(...params){return{sql,params,first(){return db.prepare(sql).get(...params)}}}}},async batch(reqs){db.exec('BEGIN');try{const out=reqs.map(q=>({results:db.prepare(q.sql).all(...q.params)}));db.exec('COMMIT');return out}catch(err){db.exec('ROLLBACK');throw err}}};return{db,d1}}

const url='https://fixture.invalid/api/world/world63/society?feed=occupation-workforce-capacity',env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'},req=(q='',mode='national-63',method='GET')=>new Request(url+q,{method,headers:{'X-Xile-Map-Mode':mode}});

test('actual existing read-only workforce, owned unit and real map workplace GET remain accessible without display clock',async()=>{
 const {db,d1}=fixture();try{
 db.prepare("INSERT INTO users VALUES('other')").run();db.prepare("UPDATE society_entities SET body=json_set(body,'$.owner','fixture-player') WHERE kind='firms' AND entity_id='0'").run();
 const e={...env,XILE_DB:d1},before=db.prepare('SELECT total_changes() n').get().n;
 const bindings={towns,address,jobAt,region,simulate,expand,workplaceSpace};assert.equal(towns.length,63);
 const physicalReq=(city=0,method='GET')=>new Request('https://fixture.invalid/api/world/world63/society?feed=occupation-physical-worksites&city='+city,{method,headers:{'X-Xile-Map-Mode':'national-63'}});
 let asked=0;
 for(const scenario of ['paused','clock-behind-state','clock-unavailable']){
  const auth={authorize:async()=> 'fixture-player',readAuthority:async()=>{asked++;if(scenario==='clock-unavailable')throw Error('clock backend not reachable');return {ok:false,code:scenario}},sharedMapBindings:()=>bindings};
  let r=await fetchFormalWorkforceCapacity(req('&city=0'),e,auth);assert.equal(r.status,200,scenario+': '+await r.clone().text());let a=await r.json();assert.equal(a.selectedCity.city,0);assert.equal(a.all.units,3);assert.equal(a.all.currentReceiptLinkedAppointments,1);assert.equal(a.all.actualAvailableVacancies,null);assert.equal(a.all.approvedPayrollBudget,null);assert.equal(a.snapshotTimeBasis,'committed-world-head');assert.equal(a.displayClockRequired,false);assert.equal(a.writes,0);
  r=await fetchFormalWorkforceCapacity(req('&firm=0'),e,auth);assert.equal(r.status,200);a=await r.json();assert.equal(a.ownUnit.firmKey,'0');assert.equal(a.ownUnit.authorizesPay,false);assert.equal(a.snapshotTimeBasis,'committed-world-head');
  r=await fetchFormalPhysicalWorksites(physicalReq(),e,auth);assert.equal(r.status,200,scenario+': '+await r.clone().text());a=await r.json();assert.equal(a.all.actualUnits,3);assert.ok(a.all.verifiedPhysicalUnits>=1,'actual canonical map sites');assert.ok(a.all.uniqueWorkstations>0);assert.equal(a.all.actualVacancies,null);assert.equal(a.all.currentAttendance,null);assert.equal(a.snapshotTimeBasis,'committed-world-head');assert.equal(a.displayClockRequired,false);assert.equal(a.writes,0);
 }
 assert.equal(asked,0);assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
 const wrong={authorize:async()=> 'other',readAuthority:async()=>{throw Error('must never read display clock')},sharedMapBindings:()=>bindings};assert.equal((await fetchFormalWorkforceCapacity(req('&firm=0'),e,wrong)).status,403);
 const absent={...wrong,authorize:async()=> 'missing-user'};assert.equal((await fetchFormalWorkforceCapacity(req(),e,absent)).status,409);assert.equal((await fetchFormalPhysicalWorksites(physicalReq(),e,absent)).status,409);
 const unauth={...wrong,authorize:async()=>null};assert.equal((await fetchFormalWorkforceCapacity(req(),e,unauth)).status,401);assert.equal((await fetchFormalPhysicalWorksites(physicalReq(),e,unauth)).status,401);
 const ok={...wrong,authorize:async()=> 'fixture-player'};assert.equal((await fetchFormalWorkforceCapacity(req('','national-63','POST'),e,ok)).status,405);assert.equal((await fetchFormalPhysicalWorksites(physicalReq(0,'POST'),e,ok)).status,405);
 db.prepare('UPDATE society_world SET body=?').run('not-json');assert.equal((await fetchFormalWorkforceCapacity(req(),e,ok)).status,409);assert.equal((await fetchFormalPhysicalWorksites(physicalReq(),e,ok)).status,409);
 db.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:1,now:S.worldMs}));assert.equal((await fetchFormalWorkforceCapacity(req(),e,ok)).status,409);assert.equal((await fetchFormalPhysicalWorksites(physicalReq(),e,ok)).status,409);
 db.prepare('DELETE FROM society_world').run();assert.equal((await fetchFormalWorkforceCapacity(req(),e,ok)).status,409);assert.equal((await fetchFormalPhysicalWorksites(physicalReq(),e,ok)).status,409);
 }finally{db.close()}
});
