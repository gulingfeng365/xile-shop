import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createClinicQueueEvidenceOwner,clinicQueueEvidenceAuthority,clinicGeometryReference,encodeClinicOwnerEvidence} from './world63-clinic-queue-evidence-owner.mjs';
import {performFormalClinicCare} from './world63-formal-clinic.mjs';
const ddl=readFileSync(new URL('./world63-formal-clinic-queue.sql',import.meta.url),'utf8');
const geom=JSON.parse(readFileSync(new URL('./world63-clinic-owner-geometry-proof.json',import.meta.url),'utf8'));
const epochId='national-initial-world.formal.v1',epochAt=1000,firm=4,room='district-0-4:1';
async function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);
 CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version != COALESCE((SELECT version+1 FROM society_world WHERE singleton=1),1); END;
 CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END;
 CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);`);
 sql.exec(ddl);let worldVersion=7,worldMs=500000;
 const now=()=>Date.now()+state.wallOffset;
 const state={wallOffset:0,sceneRevision:9,leaseId:'fixture-scene-lease',leaseHeld:true,leaseUntil:Date.now()+8000,
  capacity:true,positions:true,patient:true,provider:true,alterCapacity:null,alterPosition:null,afterSign:null,mapCity:0,forceDifferentScene:false};
 const updateWorld=()=>sql.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(worldVersion,JSON.stringify({format:2,now:worldMs,tick:1}));
 sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,1,epochAt);updateWorld();
 const put=(kind,id,p)=>sql.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)').run(kind,String(id),worldVersion,JSON.stringify(p));
 const get=(kind,id)=>JSON.parse(sql.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get(kind,String(id)).body);
 const revision=(kind,id)=>sql.prepare('SELECT revision FROM society_entities WHERE kind=? AND entity_id=?').get(kind,String(id)).revision;
 const p=id=>({cid:'fixture-'+id,generation:2,health:50,energy:40});
 put('people','a',p('a'));put('people','doctor',{...p('doctor'),firm,role:0,work:{done:false,offSite:false,last:worldMs,elapsed:20000}});
 put('firms',firm,{city:0,sector:4,open:true,sealed:false,stock:10,cash:0,staff:['doctor']});
 sql.prepare("INSERT INTO bank_accounts VALUES('a',100)").run();
 sql.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run('a','fixture-alias',room,420,250,0,Date.now());
 const db={prepare(text){return {bind(...args){return {text,args,async first(){return sql.prepare(text).get(...args)},async all(){return {results:sql.prepare(text).all(...args)}}}}}},
  async batch(ops){sql.exec('BEGIN IMMEDIATE');try{const out=ops.map(x=>sql.prepare(x.text).run(...x.args));sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 const resource=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),presence=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const sign=async(payload,key)=>({payload,signature:Buffer.from(await crypto.subtle.sign('Ed25519',key,encodeClinicOwnerEvidence(payload))).toString('base64url')});
 const head=()=>({epochId,epochAt,worldVersion,worldMs});
 const getVerifiedMap=async()=>({...head(),map:{source:'current packed geometry fixture',city:state.mapCity}});
 const workplaceSpace=(map,id,floor)=>floor===1?geom.spaces.find(s=>s.city===map.city&&s.plotId===id):null;
 let sceneReads=0;
 const readSceneHead=async()=>({...head(),scope:'authoritative-clinic-scene-head-v1',sceneRevision:state.sceneRevision+(state.forceDifferentScene&&++sceneReads%2===0?1:0),
  ownerLeaseId:state.leaseId,ownerLeaseHeld:state.leaseHeld,leaseUntilRealMs:state.leaseUntil});
 const readSignedEvidence=async ctx=>{
  const base={formal:true,epochId,epochAt,firmIndex:firm,worldVersion,worldMs,geometrySha:ctx.geometrySha,issuedRealMs:now()-1,expiresRealMs:now()+7000};
  let cap={...base,scope:'world63-clinic-capacity-signed-v1',source:'formal-clinic-resource-owner',proofId:'fixture-capacity',plotId:'district-0-4',room,
   waitingStationIds:[room+'/waiting'],consultations:[{patientStationId:room+'/service',providerStationId:room+'/base-0',role:0,equipmentId:'fixture-device',equipmentReceipt:'fixture-device-receipt'}]};
  if(state.alterCapacity)cap=state.alterCapacity(cap);
  const capacity=state.capacity?await sign(cap,resource.privateKey):null;
  const positions=[];
  if(state.positions&&state.patient&&ctx.actorId==='a'){
   let claim={...base,scope:'world63-clinic-position-signed-v1',source:'authoritative-scene',proofId:'fixture-patient-proof',kind:'patient',actorId:'a',cid:get('people','a').cid,generation:get('people','a').generation,
    actorRevision:revision('people','a'),employerRevision:revision('firms',firm),sceneRevision:ctx.sceneRevision,sceneLeaseId:ctx.sceneLeaseId,room,stationId:room+'/service',position:[420,250],role:null,shiftStart:null,checkedInAt:null,attendanceReceipt:null};
   if(state.alterPosition)claim=state.alterPosition(claim);positions.push(await sign(claim,presence.privateKey));
  }
  if(state.positions&&state.provider){
   let claim={...base,scope:'world63-clinic-position-signed-v1',source:'authoritative-duty-scene',proofId:'fixture-provider-proof',kind:'provider',actorId:'doctor',cid:get('people','doctor').cid,generation:get('people','doctor').generation,
    actorRevision:revision('people','doctor'),employerRevision:revision('firms',firm),sceneRevision:ctx.sceneRevision,sceneLeaseId:ctx.sceneLeaseId,room,stationId:room+'/base-0',position:[420,153],role:0,shiftStart:worldMs-30000,checkedInAt:worldMs-20000,attendanceReceipt:'fixture-existing-check-in'};
   if(state.alterPosition)claim=state.alterPosition(claim);positions.push(await sign(claim,presence.privateKey));
  }
  let bundle={capacity,positions};if(state.afterSign)bundle=state.afterSign(bundle);return bundle;
 };
 const opts={db,authority:clinicQueueEvidenceAuthority,capacityKey:resource.publicKey,positionKey:presence.publicKey,readSignedEvidence,
  getVerifiedMap,workplaceSpace,readSceneHead,now};
 const owner=createClinicQueueEvidenceOwner(opts);
 const cmd=(id,op,request,ticket,revision)=>owner.queue.command(id,{op,request,firm,...(op==='register'?{}:{ticket,revision})});
 const count=table=>sql.prepare('SELECT count(*) n FROM '+table).get().n;
 const actualCare=()=>({p:get('people','a'),f:get('firms',firm),deposit:sql.prepare("SELECT deposit FROM bank_accounts WHERE user_id='a'").get().deposit,receipts:count('society_receipts'),links:count('clinic_queue_care_links')});
 const recover=p=>p,atHospital=(f,spot)=>spot.room==='district-'+f.city+'-4:1';
 function commitOriginal(prepared){
  const a=get('people','a'),doctor=get('people','doctor'),f=get('firms',firm),s={now:worldMs,tick:1,people:{a,doctor},firms:[]};s.firms[firm]=f;
  const lease=prepared.lease,care=performFormalClinicCare(s,'a',firm,lease.requestId,prepared.options);
  if(!care.ok)return care;
  sql.exec('BEGIN IMMEDIATE');
  try{
   sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN '+lease.fence.sql+' THEN ? ELSE -1 END,?)').run('a',lease.requestId,JSON.stringify({type:'clinic',firm,request:lease.requestId}),care.delta,...lease.fence.bind,worldVersion+1,worldMs);
   sql.prepare(lease.link.sql).run(...lease.link.bind);
   worldVersion++;put('people','a',a);put('firms',firm,f);updateWorld();sql.exec('COMMIT');return care;
  }catch(e){sql.exec('ROLLBACK');return {ok:false,reason:e.message}}
 }
 return {sql,db,state,owner,cmd,count,get,put,actualCare,opts,recover,atHospital,commitOriginal,close:()=>sql.close()};
}
test('actual packed canonical geometry has general, child, companion, dental distinct; no fabricated capacity',async()=>{
 assert.match(geom.moduleSha256,/^[0-9a-f]{64}$/);assert.equal(geom.spaces.length,3);
 const refs=await Promise.all(geom.spaces.map(s=>clinicGeometryReference(s,s.city*12+4)));
 assert.equal(refs.every(Boolean),true);assert.equal(new Set(refs.map(x=>x.geometrySha)).size,3);
 assert.deepEqual(geom.spaces[0].stations.filter(s=>s.kind==='visitor').map(s=>s.key),['waiting','child','companion','dental-wait']);
 assert.equal(geom.spaces[0].formalPresence,false);
 assert.equal(await clinicGeometryReference(geom.spaces[1],4),null);
});
test('no owner, no actual capacity, wrong equipment/geometry or specialized waiting seat: no writes',async t=>{
 const f=await fixture();t.after(f.close);
 const disabled=createClinicQueueEvidenceOwner({...f.opts,authority:undefined});
 assert.equal((await disabled.queue.command('a',{op:'register',request:'reg-disabled',firm})).reason,'owner-unavailable');
 f.state.capacity=false;assert.equal((await f.cmd('a','register','reg-nocap')).ok,false);f.state.capacity=true;
 f.state.alterCapacity=c=>({...c,waitingStationIds:[room+'/child']});assert.equal((await f.cmd('a','register','reg-child')).ok,false);
 f.state.alterCapacity=c=>({...c,consultations:[{...c.consultations[0],patientStationId:room+'/base-0'}]});assert.equal((await f.cmd('a','register','reg-badslot')).ok,false);
 f.state.alterCapacity=c=>({...c,consultations:[{...c.consultations[0],equipmentReceipt:''}]});assert.equal((await f.cmd('a','register','reg-no-device')).ok,false);
 f.state.alterCapacity=null;f.state.mapCity=1;assert.equal((await f.cmd('a','register','reg-wrongmap')).ok,false);
 assert.equal(f.count('clinic_queue_receipts'),0);assert.equal(f.count('clinic_queue_tickets'),0);
});
test('legacy UID location hint, missing provider, wrong signature/scene/role or stale duty does not grant care',async t=>{
 const f=await fixture();t.after(f.close);
 f.state.positions=false;assert.equal((await f.cmd('a','register','reg-oldpos')).ok,false);f.state.positions=true;
 f.state.provider=false;assert.equal((await f.cmd('a','register','reg-nostaff')).ok,false);f.state.provider=true;
 f.state.afterSign=b=>({...b,positions:b.positions.map((x,i)=>i?x:{...x,payload:{...x.payload,position:[421,250]}})});
 assert.equal((await f.cmd('a','register','reg-tampered')).ok,false);f.state.afterSign=null;
 f.state.alterPosition=p=>p.kind==='provider'?{...p,stationId:room+'/base-1',position:[107,244]}:p;
 assert.equal((await f.cmd('a','register','reg-wrongrole')).ok,false);f.state.alterPosition=null;
 f.state.alterPosition=p=>({...p,sceneLeaseId:'wrong-lease'});
 assert.equal((await f.cmd('a','register','reg-wronglease')).ok,false);f.state.alterPosition=null;
 f.state.forceDifferentScene=true;assert.equal((await f.cmd('a','register','reg-scenes')).ok,false);f.state.forceDifferentScene=false;
 f.state.leaseHeld=false;assert.equal((await f.cmd('a','register','reg-nolease')).ok,false);f.state.leaseHeld=true;
 const d=f.get('people','doctor');f.put('people','doctor',{...d,work:{...d.work,offSite:true}});
 assert.equal((await f.cmd('a','register','reg-awaydoc')).ok,false);
 assert.equal(f.count('clinic_queue_receipts'),0);
});
test('signed owner expiry is enforced by the actual native same-transaction DB wall guard',async t=>{
 const f=await fixture();t.after(f.close);
 f.state.wallOffset=-20000;f.state.leaseUntil=Date.now()-12000;
 assert.equal((await f.cmd('a','register','reg-oldwall')).reason,'queue-conflict-or-unavailable');
 assert.equal(f.count('clinic_queue_tickets'),0);assert.equal(f.count('clinic_queue_receipts'),0);
});
test('valid signed actual mapped staff + equipment owner evidence drives native original clinic and same atomic link exactly once',async t=>{
 const f=await fixture();t.after(f.close);
 const a=await f.cmd('a','register','reg-exactt');assert.equal(a.ok,true,JSON.stringify(a));
 const c=await f.cmd('doctor','call','call-exact',1,0);assert.equal(c.ok,true,JSON.stringify(c));
 const prepare=await f.owner.prepareCare('a',firm,1,{recover:f.recover,atHospital:f.atHospital});
 assert.equal(prepare.ok,true,JSON.stringify(prepare));assert.equal(prepare.lease.expectedProvider.actorId,'doctor');
 const before=f.actualCare();assert.equal(before.deposit,100);assert.equal(before.links,0);
 const care=f.commitOriginal(prepare);assert.equal(care.ok,true,JSON.stringify(care));
 assert.equal(care.receipt.arrivalVerified,true);assert.equal(care.receipt.providerVerified,true);
 const paid=f.actualCare();assert.deepEqual([paid.deposit,paid.p.health,paid.f.stock,paid.links],[88,85,9,1]);
 const complete=await f.cmd('doctor','complete','done-exact',1,1);assert.equal(complete.ok,true,JSON.stringify(complete));assert.equal(complete.ticket.status,'completed');
 assert.equal((await f.cmd('doctor','complete','done-exact',1,1)).replay,true);
 assert.deepEqual(f.actualCare(),paid);
});
test('signed patient evidence loss or role-bound lease expiry fails original care with no new writes',async t=>{
 const f=await fixture();t.after(f.close);
 await f.cmd('a','register','reg-exactt');await f.cmd('doctor','call','call-exact',1,0);
 f.state.patient=false;assert.equal((await f.owner.prepareCare('a',firm,1,{recover:f.recover,atHospital:f.atHospital})).ok,false);
 f.state.patient=true;const prepared=await f.owner.prepareCare('a',firm,1,{recover:f.recover,atHospital:f.atHospital});assert.equal(prepared.ok,true);
 const before=f.actualCare();f.state.wallOffset=20000;assert.equal(f.commitOriginal(prepared).reason,'formal-arrival-unverified');
 assert.deepEqual(f.actualCare(),before);
});
