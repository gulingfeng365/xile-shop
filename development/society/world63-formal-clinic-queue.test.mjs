import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createFormalClinicQueue} from './world63-formal-clinic-queue.mjs';
import {performFormalClinicCare} from './world63-formal-clinic.mjs';
import {createClinicServiceRead,clinicServiceReadAuthority} from './world63-clinic-service-read.mjs';
const ddl=readFileSync(new URL('./world63-formal-clinic-queue.sql',import.meta.url),'utf8');
const m=60000;
function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);
 CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version != (SELECT version+1 FROM society_world WHERE singleton=1); END;
 CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor;
 END;`);
 sql.exec(ddl);
 let now=100000,version=1;
 const state={owner:true,afterOwnRead:null,capacity:true,duty:true,arrival:true,slots:1,seats:2,care:null,beforeBatch:null};
 sql.prepare('INSERT INTO society_world VALUES(1,?,?)').run(version,JSON.stringify({format:2,now,tick:1}));
 const put=(kind,id,p)=>sql.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)').run(kind,String(id),version,JSON.stringify(p));
 const get=(kind,id)=>JSON.parse(sql.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get(kind,String(id)).body);
 const base=id=>({cid:'cid-'+id,generation:2,health:50,energy:40});
 for(const id of ['a','b','c','doctor','nurse','unverified','doctor2']){put('people',id,base(id));sql.prepare('INSERT INTO bank_accounts VALUES(?,100)').run(id)}
 for(const [id,firm,role]of [['doctor',4,0],['nurse',4,1],['doctor2',16,0],['unverified',4,0]])put('people',id,{...base(id),firm,role,work:{done:false,offSite:false,last:now,elapsed:1}});
 put('firms',4,{sector:4,city:0,open:true,sealed:false,stock:10,cash:0,staff:['doctor','nurse']});
 put('firms',16,{sector:4,city:1,open:true,sealed:false,stock:10,cash:0,staff:['doctor2']});
 const advance=delta=>{
  now+=delta;version++;
  sql.prepare('UPDATE society_world SET version=?,body=?').run(version,JSON.stringify({format:2,now,tick:1}));
  for(const id of ['doctor','nurse','doctor2','unverified']){const p=get('people',id);if(p.work){p.work.last=now;put('people',id,p)}}
 };
 const db={prepare(text){return {bind(...args){return {text,args,
  async first(){
   if(text.includes('AS current_life FROM clinic_queue_receipts')&&state.beforeReceipt){
    const hook=state.beforeReceipt;state.beforeReceipt=null;hook();
   }
   return sql.prepare(text).get(...args);
  },
  async all(){const results=sql.prepare(text).all(...args);if(text.includes('WHERE firm=? AND actor=? AND cid=? AND generation=? ORDER BY ticket DESC')&&state.afterOwnRead){const hook=state.afterOwnRead;state.afterOwnRead=null;await hook()}return {results}}}}}},
  async batch(ops){
   if(state.beforeBatch){const run=state.beforeBatch;state.beforeBatch=null;run()}
   sql.exec('BEGIN IMMEDIATE');
   try{const result=ops.map(x=>sql.prepare(x.text).run(...x.args));sql.exec('COMMIT');return result}
   catch(e){sql.exec('ROLLBACK');throw e}
  }};
 const readAuthority=async c=>{
  if(!state.owner)return null;
  const f=get('firms',c.firmIndex),actual=get('people',c.actorId);
  const duty=(state.duty===false?[]:state.duty==='fake'?['unverified']:f.staff).map(id=>{
   const p=get('people',id);return {scope:'official-clinic-duty-v1',formal:true,kind:'player',firmIndex:c.firmIndex,worldMs:c.worldMs,actorId:id,cid:p.cid,generation:p.generation,role:p.role,checkedIn:true}});
  return {scope:'formal-clinic-queue-owner-v1',formal:true,firmIndex:c.firmIndex,worldVersion:c.worldVersion,worldMs:c.worldMs,
   capacity:state.capacity?{scope:'official-clinic-capacity-v1',formal:true,firmIndex:c.firmIndex,worldVersion:c.worldVersion,worldMs:c.worldMs,plotId:'district-'+f.city+'-4',
    capacityReceipt:'fixture-capacity-'+c.firmIndex,waitingSeats:state.seats,consultSlots:state.slots,equipmentSlots:state.slots}:null,
   duty,arrival:state.arrival?{scope:'official-clinic-arrival-v1',formal:true,cid:actual.cid,generation:actual.generation,firmIndex:c.firmIndex,worldMs:c.worldMs,arrivedAt:c.worldMs,atCounter:true}:null,
   care:typeof state.care==='function'?state.care(c):null};
 };
 const queue=createFormalClinicQueue({db,readAuthority});
 const cmd=(id,op,request,firm=4,ticket,revision)=>queue.command(id,{op,request,firm,...(op==='register'?{}:{ticket,revision})});
 const count=table=>sql.prepare('SELECT count(*) AS n FROM '+table).get().n;
 const careSnapshot=()=>({bank:sql.prepare("SELECT deposit FROM bank_accounts WHERE user_id='a'").get().deposit,p:get('people','a'),f:get('firms',4),receipts:count('society_receipts')});
 function commitCare(lease,{withoutLink=false}={}){
  const p=get('people','a'),doctor=get('people','doctor'),f=get('firms',4),s={now,tick:1,people:{a:p,doctor},firms:[]};s.firms[4]=f;
  const result=performFormalClinicCare(s,'a',4,lease.requestId,{recover:()=>{},requireArrival:true,requireProvider:true,
   atHospital:(hospital,spot)=>spot.room==='district-0-4:1',serverSpot:{room:'district-0-4:1',x:200,y:220},
   readArrival:()=>({scope:'official-clinic-arrival-v1',formal:true,cid:p.cid,generation:p.generation,firmIndex:4,worldMs:now,arrivedAt:now,atCounter:true}),
   readProvider:()=>({scope:'official-clinic-duty-v1',formal:true,kind:'player',actorId:'doctor',cid:doctor.cid,generation:doctor.generation,role:0,firmIndex:4,worldMs:now,checkedIn:true})});
  assert.equal(result.ok,true);
  sql.exec('BEGIN IMMEDIATE');
  try{
   sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN '+lease.fence.sql+' THEN ? ELSE -1 END,?)').run('a',lease.requestId,JSON.stringify({type:'clinic',firm:4,request:lease.requestId}),result.delta,...lease.fence.bind,version+1,now);
   if(!withoutLink)sql.prepare(lease.link.sql).run(...lease.link.bind);
   version++;put('people','a',p);put('firms',4,f);
   sql.prepare('UPDATE society_world SET version=?,body=?').run(version,JSON.stringify({format:2,now,tick:1}));sql.exec('COMMIT');return result;
  }catch(e){sql.exec('ROLLBACK');return {ok:false,reason:e.message}}
 }
 const careProof=(ticket,request,committed)=>c=>({scope:'official-clinic-queue-care-v1',formal:true,committed,firmIndex:c.firmIndex,worldVersion:c.worldVersion,worldMs:c.worldMs,ticket,requestId:request,
  actorId:'a',cid:'cid-a',generation:2,providerCid:'cid-doctor',providerGeneration:2,providerRole:0});
 return {sql,db,state,queue,readAuthority,cmd,count,get,put,advance,careSnapshot,commitCare,careProof,close:()=>sql.close()};
}
test('owner/capacity/duty/arrival fail closed and no writes, no invented receptionist',async t=>{
 const f=fixture();t.after(f.close);
 assert.equal((await createFormalClinicQueue({db:f.db}).command('a',{op:'register',request:'reg-zero',firm:4})).reason,'owner-unavailable');
 f.state.capacity=false;assert.equal((await f.cmd('a','register','reg-none')).reason,'formal-capacity-unavailable');f.state.capacity=true;
 f.state.duty='fake';assert.equal((await f.cmd('a','register','reg-fake')).reason,'formal-capacity-unavailable');f.state.duty=true;
 f.state.arrival=false;assert.equal((await f.cmd('a','register','reg-away')).reason,'formal-arrival-unverified');f.state.arrival=true;
 assert.equal((await f.cmd('doctor','register','reg-doct')).reason,'on-duty-provider-cannot-register');
 assert.equal(f.count('clinic_queue_receipts'),0);assert.equal(f.count('clinic_queue_tickets'),0);
});
test('FIFO, real same-city provider roles, capacity, exact idempotency and protected views',async t=>{
 const f=fixture();t.after(f.close);
 assert.equal((await f.cmd('a','register','reg-aaaa')).ticket.ticket,1);
 assert.deepEqual((await f.cmd('a','register','reg-aaaa')).replay,true);
 assert.equal((await f.cmd('b','register','reg-bbbb')).ticket.ticket,2);
 assert.equal((await f.cmd('c','register','reg-cccc')).reason,'waiting-capacity-full');
 assert.equal((await f.cmd('doctor','call','call-skip',4,2,0)).reason,'not-fifo-head');
 assert.equal((await f.cmd('unverified','call','call-fail',4,1,0)).reason,'provider-unverified');
 assert.equal((await f.cmd('doctor2','call','call-other',4,1,0)).reason,'provider-unverified');
 const called=await f.cmd('doctor','call','call-good',4,1,0);assert.equal(called.ticket.status,'called');
 assert.equal((await f.cmd('nurse','call','call-full',4,2,0)).reason,'consult-capacity-full');
 assert.equal((await f.cmd('doctor','call','call-good',4,1,0)).replay,true);
 assert.equal((await f.cmd('doctor','call','call-good',4,2,0)).reason,'request-conflict');
 const own=await f.queue.view('b',4),staff=await f.queue.view('nurse',4);
 assert.deepEqual(own.ownTickets.map(x=>x.ticket),[2]);assert.equal(own.nextTicket,undefined);assert.equal(staff.nextTicket,2);
 assert.doesNotMatch(JSON.stringify({own,staff}),/cid-|provider_actor|care_request/);
 assert.equal(f.count('clinic_queue_receipts'),3);
});
test('cancellation belongs to the same CID/generation, same clinic; patient cannot queue twice',async t=>{
 const f=fixture();t.after(f.close);
 await f.cmd('a','register','reg-aaaa');
 assert.equal((await f.cmd('a','register','reg-othr',16)).reason,'active-ticket-or-other-clinic-expiry');
 assert.equal((await f.cmd('b','cancel','can-cross',4,1,0)).reason,'not-own-active-ticket');
 const a=f.get('people','a');f.put('people','a',{...a,generation:3});
 assert.equal((await f.cmd('a','register','reg-aaaa')).reason,'request-conflict');
 assert.equal((await f.cmd('a','cancel','can-oldg',4,1,0)).reason,'not-own-active-ticket');
 assert.deepEqual((await f.queue.view('a',4)).ownTickets,[]);
 f.put('people','a',a);
 assert.equal((await f.cmd('a','cancel','can-ownn',4,1,0)).ticket.status,'cancelled');
 assert.equal((await f.cmd('a','cancel','can-ownn',4,1,0)).replay,true);
 assert.equal((await f.cmd('a','register','reg-next',16)).ticket.ticket,1);
});
test('expired state is observable without writes and persists through explicit self expiry/successful sweep',async t=>{
 const f=fixture();t.after(f.close);
 await f.cmd('a','register','reg-aaaa');f.advance(120*m);
 assert.equal((await f.queue.view('a',4)).ownTickets[0].status,'expired');
 assert.equal(f.sql.prepare('SELECT status FROM clinic_queue_tickets').get().status,'waiting');
 assert.equal((await f.cmd('a','expire','exp-ownn',4,1,0)).ticket.status,'expired');
 assert.equal(f.sql.prepare('SELECT status FROM clinic_queue_tickets').get().status,'expired');
 assert.equal((await f.cmd('a','register','reg-neww')).ticket.ticket,2);
 f.advance(120*m);await f.cmd('b','register','reg-bbbb');
 assert.equal(f.sql.prepare('SELECT status FROM clinic_queue_tickets WHERE ticket=2').get().status,'expired');
});
test('shared world CAS rejects stale authority atomically; retry exact request after new owner validation',async t=>{
 const f=fixture();t.after(f.close);f.state.beforeBatch=()=>f.advance(1);
 assert.equal((await f.cmd('a','register','reg-race')).reason,'queue-conflict-or-unavailable');
 assert.equal(f.count('clinic_queue_heads'),0);assert.equal(f.count('clinic_queue_tickets'),0);assert.equal(f.count('clinic_queue_receipts'),0);
 assert.equal((await f.cmd('a','register','reg-race')).ticket.ticket,1);
});
test('actual canonical clinic receipt is acknowledged exactly once; no queue financial or health mutation',async t=>{
 const f=fixture();t.after(f.close);
 await f.cmd('a','register','reg-aaaa');await f.cmd('doctor','call','call-good',4,1,0);
 assert.equal((await f.queue.careLease('b',4,1)).reason,'care-lease-unverified');
 const lease=await f.queue.careLease('a',4,1);assert.equal(lease.ok,true);
 assert.equal((await f.cmd('doctor','complete','done-fake',4,1,1)).reason,'canonical-care-receipt-unverified');
 const before=f.careSnapshot();assert.equal(before.bank,100);assert.equal(before.receipts,0);
 assert.equal(f.commitCare(lease).ok,true);
 const paid=f.careSnapshot();assert.deepEqual([paid.bank,paid.p.health,paid.f.stock,paid.receipts],[88,85,9,1]);
 f.state.care=f.careProof(1,lease.requestId,true);
 assert.equal((await f.cmd('nurse','complete','done-other',4,1,1)).reason,'not-assigned-provider');
 const complete=await f.cmd('doctor','complete','done-real',4,1,1);assert.equal(complete.ticket.status,'completed');
 assert.equal((await f.cmd('doctor','complete','done-real',4,1,1)).replay,true);
 assert.deepEqual(f.careSnapshot(),paid);
 assert.equal((await f.queue.careLease('a',4,1)).reason,'care-lease-unverified');
});
test('called cancellation requires explicit no-care evidence; existing atomic care fence blocks stale lease',async t=>{
 const f=fixture();t.after(f.close);
 await f.cmd('a','register','reg-aaaa');await f.cmd('doctor','call','call-good',4,1,0);
 const lease=await f.queue.careLease('a',4,1);assert.equal(lease.ok,true);
 assert.equal((await f.cmd('a','cancel','can-miss',4,1,1)).reason,'called-care-status-unverified');
 f.state.care=f.careProof(1,lease.requestId,false);
 assert.equal((await f.cmd('a','cancel','can-ownn',4,1,1)).ticket.status,'cancelled');
 const before=f.careSnapshot();assert.match(f.commitCare(lease).reason,/society_conflict/);
 assert.deepEqual(f.careSnapshot(),before);
});

test('old generation is not a phantom FIFO head or capacity occupant; next valid action invalidates the old ticket',async t=>{
 const f=fixture();t.after(f.close);
 await f.cmd('a','register','reg-aaaa');await f.cmd('b','register','reg-bbbb');
 f.put('people','a',{...f.get('people','a'),generation:3});
 assert.equal((await f.queue.view('doctor',4)).nextTicket,2);
 assert.equal((await f.cmd('doctor','call','call-oldg',4,1,0)).reason,'not-fifo-head');
 assert.equal((await f.cmd('doctor','call','call-next',4,2,0)).ticket.status,'called');
 assert.equal(f.sql.prepare('SELECT status FROM clinic_queue_tickets WHERE ticket=1').get().status,'invalidated');
});
test('two genuine providers and two confirmed physical slots permit two calls; lost capacity blocks care lease',async t=>{
 const f=fixture();t.after(f.close);f.state.slots=2;
 await f.cmd('a','register','reg-aaaa');await f.cmd('b','register','reg-bbbb');
 assert.equal((await f.cmd('doctor','call','call-onee',4,1,0)).ok,true);
 assert.equal((await f.cmd('nurse','call','call-twoo',4,2,0)).ok,true);
 assert.equal((await f.queue.careLease('b',4,2)).ok,true);
 f.state.slots=1;
 assert.equal((await f.queue.careLease('b',4,2)).reason,'care-capacity-unverified');
 f.state.slots=0;
 assert.equal((await f.queue.careLease('a',4,1)).reason,'care-lease-unverified');
});

test('legacy care without a same-transaction durable provider link is not falsely marked queue-completed',async t=>{
 const f=fixture();t.after(f.close);
 await f.cmd('a','register','reg-aaaa');await f.cmd('doctor','call','call-good',4,1,0);
 const lease=await f.queue.careLease('a',4,1);assert.equal(lease.ok,true);
 assert.equal(f.commitCare(lease,{withoutLink:true}).ok,true);
 f.state.care=f.careProof(1,lease.requestId,true);
 const before=f.careSnapshot();
 assert.equal((await f.cmd('doctor','complete','done-nolink',4,1,1)).reason,'canonical-care-receipt-unverified');
 assert.deepEqual(f.careSnapshot(),before);
 assert.throws(()=>f.sql.prepare(lease.link.sql).run(...lease.link.bind),/clinic_queue_care_link_conflict/);
});

test('lost queue response remains recoverable after physical owner lease expires; never accepts new writes',async t=>{
 const f=fixture();t.after(f.close);
 const original=await f.cmd('a','register','reg-lost');
 assert.equal(original.ok,true);
 f.state.owner=false;
 assert.deepEqual(await f.cmd('a','register','reg-lost'),{...original,replay:true});
 assert.equal((await f.cmd('a','register','reg-fresh')).reason,'owner-unverified');
 assert.equal((await f.cmd('a','register','reg-lost',16)).reason,'request-conflict');
 assert.equal((await f.cmd('b','register','reg-lost')).reason,'owner-unverified');
 assert.equal(f.count('clinic_queue_receipts'),1);assert.equal(f.count('clinic_queue_tickets'),1);
 const prior=f.get('people','a');f.put('people','a',{...prior,generation:prior.generation+1});
 assert.equal((await f.cmd('a','register','reg-lost')).reason,'request-conflict');
 assert.equal(f.count('clinic_queue_receipts'),1);
});
test('actual concurrent queue change never exposes mixed own tickets and counts at identical world version',async t=>{
 const f=fixture();t.after(f.close);
 f.state.afterOwnRead=async()=>{assert.equal((await f.cmd('a','register','reg-race')).ok,true)};
 assert.equal((await f.queue.view('a',4)).reason,'queue-snapshot-changed');
 const current=await f.queue.view('a',4);
 assert.equal(current.worldVersion,1);assert.equal(current.queueRevision,1);
 assert.equal(current.waiting,1);assert.equal(current.ownTickets.length,1);
 assert.equal(current.registrationReadiness,'active-ticket');
 assert.equal((await f.queue.view('a',16)).registrationReadiness,'active-ticket');
});
test('capacity unknown is not zero or ready; verified counts still require real current arrival',async t=>{
 const f=fixture();t.after(f.close);
 f.state.capacity=false;let v=await f.queue.view('a',4);
 assert.equal(v.capacityEvidence,'unknown');assert.equal(v.consultSlots,null);assert.equal(v.registrationReadiness,'capacity-unverified');
 f.state.capacity=true;f.state.arrival=false;v=await f.queue.view('a',4);
 assert.equal(v.capacityEvidence,'verified');assert.equal(v.consultSlots,1);assert.equal(v.registrationReadiness,'arrival-unverified');
 f.state.arrival=true;v=await f.queue.view('a',4);assert.equal(v.registrationReadiness,'ready');
 assert.equal((await f.queue.view('doctor',4)).registrationReadiness,'on-duty-provider');
 assert.equal(f.count('clinic_queue_receipts'),0);assert.equal(f.count('clinic_queue_tickets'),0);
});

test('formal clinic read adapter preserves existing care and returns unknown without an actual queue owner',async t=>{
 const f=fixture();t.after(f.close);
 const auth={ok:true,uid:'a',world:{version:1,processedMs:100000}};
 assert.equal(createClinicServiceRead({db:f.db}),null);
 const read=createClinicServiceRead({authority:clinicServiceReadAuthority,db:f.db});
 const absent=await read(auth,'a',4);
 assert.equal(absent.ordinaryCare.status,'facility-open');
 assert.equal(absent.queue.status,'unverified');assert.equal(absent.queue.waiting,null);assert.equal(absent.queue.verifiedConsultSlots,null);assert.equal(absent.queue.ownTickets,null);
 assert.equal(absent.authorizesCare,false);assert.equal(absent.authorizesAdmission,false);
 assert.equal((await read(auth,'b',4)).reason,'authority-unavailable');
 assert.equal((await read({...auth,world:{version:2,processedMs:100000}},'a',4)).reason,'world-snapshot-changed');
 // Absence of proposed queue schema does not break ordinary-care read.
 f.sql.exec('DROP TABLE clinic_queue_care_links;DROP TABLE clinic_queue_tickets;DROP TABLE clinic_queue_receipts;DROP TABLE clinic_queue_heads;');
 assert.deepEqual(await read(auth,'a',4),absent);
 assert.equal(f.count('society_receipts'),0);
});
test('same canonical clinic queue read projection only reports own ticket, with real capacity and arrival status',async t=>{
 const f=fixture();t.after(f.close);
 const read=createClinicServiceRead({authority:clinicServiceReadAuthority,db:f.db,readQueueAuthority:f.readAuthority});
 const auth={ok:true,uid:'a',world:{version:1,processedMs:100000}};
 await f.cmd('a','register','reg-proja');await f.cmd('b','register','reg-projb');
 let v=await read(auth,'a',4);
 assert.equal(v.queue.status,'verified');assert.equal(v.queue.waiting,2);assert.equal(v.queue.verifiedConsultSlots,1);
 assert.deepEqual(v.queue.ownTickets.map(x=>x.ticket),[1]);assert.equal(v.queue.registrationReadiness,'active-ticket');
 assert.doesNotMatch(JSON.stringify(v),/cid-a|cid-b|provider_actor|care_request|reg-proj/);
 f.state.capacity=false;v=await read(auth,'a',4);assert.equal(v.queue.status,'unverified');assert.equal(v.queue.verifiedConsultSlots,null);assert.equal(v.queue.waiting,2);
 f.state.owner=false;v=await read(auth,'a',4);assert.equal(v.queue.waiting,null);assert.equal(v.queue.ownTickets,null);
 assert.equal(f.count('clinic_queue_receipts'),2);assert.equal(f.count('society_receipts'),0);
});

test('role changes between canonical read and lost reply recovery block old private receipts',async t=>{
 for(const change of [{generation:3},{cid:'replacement'},{lifeStatus:'deceased'}]){
  const f=fixture();t.after(f.close);
  assert.equal((await f.cmd('a','register','reg-life')).ok,true);
  f.state.owner=false;
  f.state.beforeReceipt=()=>f.put('people','a',{...f.get('people','a'),...change});
  const reply=await f.cmd('a','register','reg-life');
  assert.deepEqual(reply,{ok:false,reason:'request-conflict'});
  assert.equal(f.count('clinic_queue_receipts'),1);assert.equal(f.count('clinic_queue_tickets'),1);
 }
});
