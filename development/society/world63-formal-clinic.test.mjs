import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {performFormalClinicCare,viewFormalClinicReceipts} from './world63-formal-clinic.mjs';
const patient='fixture-official-account',hospital=4;
const spot={room:'district-0-4:1',x:200,y:220,alias:'fixture'},atHospital=(f,p)=>p.room.split(':')[0]==='district-'+f.city+'-'+f.sector;
const recover=(p,amount)=>{for(const [k,h] of Object.entries(p.habits||{})){h.rising=false;h.level-=amount;h.elapsed=0;if(h.level<=0)delete p.habits[k]}};
const patientState=()=>({cid:'fixture-existing-cid',generation:2,health:50,energy:40,habits:{test:{level:70,rising:true,elapsed:100}}});
const hospitalState=()=>({city:0,sector:4,open:true,sealed:0,cash:0,stock:2,staff:[]});
function makeDb({deposit=100,frozen=0}={}){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(kind,entity_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER NOT NULL,frozen INTEGER NOT NULL);
 CREATE TABLE society_receipts(actor TEXT NOT NULL,request_id TEXT NOT NULL,command TEXT NOT NULL,delta INTEGER NOT NULL,version INTEGER NOT NULL,world_ms INTEGER NOT NULL,PRIMARY KEY(actor,request_id));
 CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version != COALESCE((SELECT version FROM society_world WHERE singleton=1),0)+1;
 SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS
 (SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991);
 END;
 CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor;
 END;`);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now:10000,tick:1}));
 db.prepare('INSERT INTO society_entities VALUES(?,?,1,?)').run('people',patient,JSON.stringify(patientState()));
 db.prepare('INSERT INTO society_entities VALUES(?,?,1,?)').run('firms',String(hospital),JSON.stringify(hospitalState()));
 db.prepare('INSERT INTO bank_accounts VALUES(?,?,?)').run(patient,deposit,frozen);
 return db;
}
const read=(db)=>{let world=db.prepare('SELECT * FROM society_world').get(),p=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body),f=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='firms'").get().body);return {version:world.version,p,f,clock:JSON.parse(world.body),bank:db.prepare('SELECT deposit,frozen FROM bank_accounts').get(),receipts:db.prepare('SELECT * FROM society_receipts').all()}};
function commitExistingClinic(db,id,{presence=spot,expectedVersion,reqFirm=hospital}={}){
 const prior=read(db),command=JSON.stringify({type:'clinic',firm:reqFirm,request:id});
 const existing=prior.receipts.find(x=>x.request_id===id);
 if(existing)return existing.command===command?{ok:true,replay:true}:{ok:false,reason:'request-conflict'};
 const state={...prior.clock,people:{[patient]:prior.p},firms:[]};state.firms[hospital]=prior.f;
 const care=performFormalClinicCare(state,patient,reqFirm,id,{recover,atHospital,serverSpot:presence});
 if(!care.ok)return care;
 db.exec('BEGIN');try{
  const v=expectedVersion??prior.version+1;
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(patient,id,command,care.delta,v,state.now);
  db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people'").run(v,JSON.stringify(prior.p));
  db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='firms'").run(v,JSON.stringify(prior.f));
  db.prepare('UPDATE society_world SET version=?').run(v);
  db.exec('COMMIT');return care;
 }catch(e){db.exec('ROLLBACK');return {ok:false,reason:e.message}}
}
test('formal same-actor hospital room, two legitimate services, exact real bank/stock/health changes and replay',()=>{const db=makeDb();let r=commitExistingClinic(db,'req-one');assert.equal(r.ok,true);assert.equal(r.receipt.hospitalPresenceVerified,true);assert.equal(r.receipt.arrivalVerified,false);assert.equal(r.receipt.providerVerified,false);let x=read(db);assert.deepEqual([x.p.health,x.p.energy,x.f.stock,x.f.cash,x.bank.deposit,x.receipts.length],[85,80,1,12,88,1]);assert.equal(x.p.habits.test.level,25);assert.equal(commitExistingClinic(db,'req-one').replay,true);assert.equal(read(db).bank.deposit,88);r=commitExistingClinic(db,'req-two');assert.equal(r.ok,true);x=read(db);assert.deepEqual([x.p.health,x.p.energy,x.f.stock,x.f.cash,x.bank.deposit,x.receipts.length],[100,100,0,24,76,2]);const before=JSON.stringify(x);assert.equal(commitExistingClinic(db,'req-three').ok,false);assert.equal(JSON.stringify(read(db)),before);db.close()});
test('bank guard rejects insufficient and frozen formal deposit atomically, including health and evidence rollback',()=>{for(const init of [{deposit:11},{frozen:1}]){const db=makeDb(init),before=JSON.stringify(read(db));assert.match(commitExistingClinic(db,'req-bank').reason,/society_bank/);assert.equal(JSON.stringify(read(db)),before);db.close()}});
test('formal revision conflict and replay conflict never charge, never update care',()=>{const db=makeDb(),before=JSON.stringify(read(db));assert.match(commitExistingClinic(db,'req-cas',{expectedVersion:1}).reason,/society_conflict/);assert.equal(JSON.stringify(read(db)),before);assert.equal(commitExistingClinic(db,'req-real').ok,true);const after=JSON.stringify(read(db));assert.equal(commitExistingClinic(db,'req-real',{reqFirm:6}).reason,'request-conflict');assert.equal(JSON.stringify(read(db)),after);db.close()});
test('missing, street or unrelated fresh presence does not allow remote care',()=>{const db=makeDb(),before=JSON.stringify(read(db));for(const presence of [null,{...spot,room:'street'},{...spot,room:'district-1-4:1'},{...spot,room:'district-0-6:1'}]){assert.equal(commitExistingClinic(db,'remote',{presence}).reason,'hospital-presence-required');assert.equal(JSON.stringify(read(db)),before)}db.close()});
test('missing formal identity or terminal historical health fails closed, no legacy resurrection',()=>{for(const change of [p=>delete p.cid,p=>p.generation=0,p=>p.health=0,p=>p.lifeStatus='deceased',p=>p.health='50']){const p=patientState();change(p);const s={now:10000,tick:1,people:{[patient]:p},firms:[]};s.firms[hospital]=hospitalState();const before=JSON.stringify(s);assert.equal(performFormalClinicCare(s,patient,hospital,'bad',{recover,atHospital,serverSpot:spot}).ok,false);assert.equal(JSON.stringify(s),before)}});
test('optional trusted movement and duty proof must match exact CID generation, hospital and formal cohort',()=>{const p=patientState(),s={now:10000,tick:1,people:{[patient]:p},firms:[],npcs:[]};s.firms[hospital]=hospitalState();s.npcs[20]={health:100};const a=()=>({scope:'official-clinic-arrival-v1',formal:true,cid:p.cid,generation:p.generation,firmIndex:hospital,worldMs:s.now,arrivedAt:9990,atCounter:true});const n=()=>({scope:'official-clinic-duty-v1',formal:true,cid:'fixture-doctor-cid',generation:1,kind:'npc',entityIndex:20,role:0,firmIndex:hospital,worldMs:s.now,checkedIn:true});const o={recover,atHospital,serverSpot:spot,requireArrival:true,requireProvider:true,readProvider:n};assert.equal(performFormalClinicCare(s,patient,hospital,'bad',{...o,readArrival:()=>({...a(),generation:1})}).reason,'formal-arrival-unverified');assert.equal(performFormalClinicCare(s,patient,hospital,'bad',{...o,readArrival:a,readProvider:()=>({...n(),formal:false})}).reason,'formal-provider-unverified');const r=performFormalClinicCare(s,patient,hospital,'good',{...o,readArrival:a});assert.equal(r.receipt.arrivalVerified,true);assert.equal(r.receipt.providerVerified,true);assert.equal(r.receipt.providerRole,0)});
test('own receipt projection excludes raw CID and old generation, never exposes fixture person IDs',()=>{const p=patientState(),s={now:10000,tick:1,people:{[patient]:p},firms:[]};s.firms[hospital]=hospitalState();performFormalClinicCare(s,patient,hospital,'own',{recover,atHospital,serverSpot:spot});const view=viewFormalClinicReceipts(p);assert.equal(view.length,1);assert.equal(view[0].cid,undefined);assert.equal(view[0].generation,undefined);assert.ok(!JSON.stringify(view).includes('fixture'));p.generation++;assert.deepEqual(viewFormalClinicReceipts(p),[])});

test('legacy existing formal CID with absent generation defaults to one for evidence, no CID or generation write',()=>{const p=patientState();delete p.generation;const s={now:10000,tick:1,people:{[patient]:p},firms:[]};s.firms[hospital]=hospitalState();const r=performFormalClinicCare(s,patient,hospital,'legacy',{recover,atHospital,serverSpot:spot});assert.equal(r.ok,true);assert.equal(r.receipt.generation,1);assert.equal(p.generation,undefined);assert.equal(p.cid,'fixture-existing-cid');assert.equal(viewFormalClinicReceipts(p).length,1);p.generation=2;assert.equal(viewFormalClinicReceipts(p).length,0);});
