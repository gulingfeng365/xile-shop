import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const fx=JSON.parse(readFileSync(new URL('./fixtures/world63-g10-clinic-r849-native.json',import.meta.url),'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const f=fx.functions;
assert.equal(fx.metadataOnly,true);
assert.equal(fx.productionRows,0);
assert.equal(sha(fx.owner),"586cbbea0ed2f25761fc835dd891b9e6aba8460d109eb1858ee9480c16472c65");
assert.deepEqual(Object.fromEntries(Object.entries(f).map(([k,v])=>[k,sha(v)])),{"F8":"d99857f1483ec77ac109e647b9284a2818358d84862f83d986237ccdbc53dc15","sanitation":"dcf0d9b253530537ff90669b86e304a41b0b53ac78ce79eecda9bd72425ea515","Pe":"31f8e2ae4b83037db6723412b6537eec31a51a726caa276c4662c1ac629243b8","g8":"5836a5a34d88fff03fdf1562cfc628b07955dbf11e571f6f3cf029c37201ee0f","e0":"12d86e67c192ce9ab2633455f6c4c6e4dbf78ca1918bc180c37d843190656e67","a1":"02fb18d74480707c3e2568683516495fbc32242f494748d496f0169dd4306924","en":"4db8b0f4f95180f1e4f2292c79c03ed3b83cb841db2f6008031d2de032aae1c2"});
assert.equal(sha(JSON.stringify(fx.schema)),"5bb7992aa7f40c373bf7765b800b9c02994bcd424b340b956c75b8aebc3a427b");
const ownerSource=readFileSync(new URL('../development/society/world63-formal-clinic.mjs',import.meta.url),'utf8');
assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(ownerSource)+'\0').update(ownerSource).digest('hex'),'a7a04e4350c96147e8c1bd39350f1551cda8cf69');
assert.ok(fx.owner.includes(ownerSource.replaceAll('export function ','function ').trim()));
const scope={structuredClone,
  // Synthetic placement metadata for actual e0; the ID is computed by exact shipped function.
  l2:[[[0,0],[0,0],[0,0]]],O:['fixture-city'],U:Array.from({length:12},()=>({place:'fixture-place'}))};
vm.createContext(scope);
vm.runInContext([f.en,f.F8,f.e0,f.a1,f.Pe,f.g8,fx.owner,f.sanitation,
  'globalThis.native={F8,Pe,g8,clinic:_xlFormalClinic,sanitation:_xlFormalSanitation};'].join('\n'),scope);
const native=scope.native;
const clinic=native.clinic;
const patient='fixture-patient',other='fixture-other',fid=4;
const command=request=>({type:'clinic',firm:fid,request});
const mk=({balance=100,stock=5,frozen=0}={})=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const s of fx.schema.filter(s=>s.type==='table'))db.exec(s.sql);
 for(const s of fx.schema.filter(s=>s.type==='trigger'))db.exec(s.sql);
 for(const [uid,deposit,locked] of [[patient,balance,frozen],[other,100,0]]){
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'fixture-salt','fixture-hash',0,'2000-01-01');
  db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(uid,deposit,uid+'-fixture-card',locked,'2000-01-01');
 }
 const person=cid=>({cid,generation:2,health:10,energy:20,habits:{fixture:{rising:true,level:80,elapsed:3}}});
 const state={format:2,now:100000,tick:2,people:{[patient]:person('fixture-cid-p'),[other]:person('fixture-cid-q')},firms:{[fid]:{sector:4,city:0,open:true,sealed:false,cash:0,stock}}};
 const D1={prepare(sql){return {bind(...params){return {sql,params}}}}};
 const apply=(s)=>{for(const q of s)db.prepare(q.sql).run(...q.params)};
 apply(native.F8(D1,state,1));
 const read=(kind,id)=>JSON.parse(db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get(kind,String(id)).body);
 const version=()=>db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version;
 const readState=()=>({...JSON.parse(db.prepare('SELECT body FROM society_world WHERE singleton=1').get().body),
  people:{[patient]:read('people',patient),[other]:read('people',other)},firms:{[fid]:read('firms',fid)}});
 const info=()=>({patient:read('people',patient),other:read('people',other),firm:read('firms',fid),
  balance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(patient).deposit,
  otherBalance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(other).deposit,
  receipts:db.prepare('SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts ORDER BY version').all(),version:version()});
 const stage=(cmd,{uid=patient,spot={room:'district-0-4:1',x:420,y:250}}={})=>{
  const previous=db.prepare('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?').get(uid,cmd.request);
  if(previous){if(previous.command!==JSON.stringify(cmd))return {error:'request-conflict'};if(version()<previous.version)return {error:'future-receipt'};return {replay:true}}
  const s=readState(),prev=new Map();
  for(const [kind,items] of Object.entries({people:s.people,firms:s.firms}))for(const [id,v] of Object.entries(items))prev.set(kind+'/'+id,JSON.stringify(v));
  const ver=version()+1,r=clinic.performFormalClinicCare(s,uid,cmd.firm,cmd.request,{recover:native.g8,serverSpot:spot,atHospital:native.Pe});
  if(!r.ok)return {error:r.reason};
  native.sanitation.noteFormalHospitalUse(s.firms[cmd.firm],cmd.firm,r);
  return {r,s,prev,ver,commit(){db.exec('BEGIN IMMEDIATE');try{
   // Same receipt SQL and packed F8 statement ordering as the ordinary owner.
   db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(uid,cmd.request,JSON.stringify(cmd),r.delta,ver,s.now);
   apply(native.F8(D1,s,ver,prev));db.exec('COMMIT');return {ok:true,delta:r.delta}
  }catch(err){db.exec('ROLLBACK');throw err}}};
 };
 const send=(cmd,opts)=>{const t=stage(cmd,opts);return t.commit?t.commit():t};
 return {db,read,info,stage,send,close:()=>db.close()};
};
const safe=(s)=>JSON.stringify(s);
test('exact R849 formal owner + actual society_guard/post + actual F8 bank, stock, health, energy, sanitation and visible receipt',()=>{
 const w=mk();try{
 const before=w.info();assert.equal(w.send(command('fixture-a')).delta,-12);const after=w.info();
 assert.equal(after.balance,88);assert.equal(after.firm.stock,4);assert.equal(after.firm.cash,12);assert.equal(after.patient.health,45);assert.equal(after.patient.energy,60);
 assert.equal(after.patient.habits.fixture.level,35);assert.equal(after.firm.formalSanitation.visits,1);assert.equal(after.receipts.length,1);assert.equal(after.receipts[0].delta,-12);
 const visible=clinic.viewFormalClinicReceipts(after.patient);
 assert.equal(visible.length,1);assert.equal(visible[0].requestId,'fixture-a');assert.equal(visible[0].hospitalPresenceVerified,true);
 assert.equal('cid' in visible[0],false);assert.equal('generation' in visible[0],false);
 assert.equal(safe(after.other),safe(before.other));assert.equal(after.otherBalance,before.otherBalance);
 assert.deepEqual(w.send(command('fixture-a')),{replay:true});assert.equal(safe(w.info()),safe(after));
 assert.equal(w.send(command('fixture-b')).delta,-12);assert.equal(w.info().balance,76);assert.equal(w.info().patient.health,80);assert.equal(w.info().firm.stock,3);
 }finally{w.close()}
});
test('actual CAS and receipt unique constraint prevent two staged duplicate commits; stale different snapshot cannot debit',()=>{
 const w=mk();try{
 const c=command('fixture-same'),a=w.stage(c),b=w.stage(c),z=w.stage(command('fixture-different'));
 a.commit();const one=w.info();
 assert.throws(()=>b.commit(),/society_conflict|UNIQUE/);
 assert.throws(()=>z.commit(),/society_conflict/);
 assert.equal(safe(w.info()),safe(one));assert.deepEqual(w.send(c),{replay:true});assert.equal(safe(w.info()),safe(one));
 assert.deepEqual(w.send({...c,firm:16}),{error:'request-conflict'});assert.equal(safe(w.info()),safe(one));
 }finally{w.close()}
});
test('real deposit/frozen bank guards abort all receipt, stock, health and sanitation writes',()=>{
 for(const options of [{balance:11},{frozen:1}]){
 const w=mk(options);try{const before=w.info(),t=w.stage(command('fixture-denied'));
 assert.equal(t.r.delta,-12);assert.throws(()=>t.commit(),/society_bank/);assert.equal(safe(w.info()),safe(before));}finally{w.close()}
 }
});
test('actual owner denies stock empty, wrong real room and street; no financial state change',()=>{
 for(const [options,spot,reason] of [[{stock:0},{room:'district-0-4:1',x:420,y:250},'invalid-state-or-stock'],
 [{},{room:'district-0-5:1',x:420,y:250},'hospital-presence-required'],[{}, {room:'street',x:420,y:250},'hospital-presence-required']]){
 const w=mk(options);try{const before=w.info();assert.deepEqual(w.send(command('fixture-not-care'),{spot}),{error:reason});assert.equal(safe(w.info()),safe(before));}finally{w.close()}
 }
});
test('lost reply, current private receipt verification, same-ID retry, role generation isolation',async()=>{
 const w=mk(),storageMap=new Map();
 const storage=()=>({getItem:k=>storageMap.get(k)??null,setItem:(k,v)=>storageMap.set(k,v),removeItem:k=>storageMap.delete(k)});
 const {createFormalCareRecovery}=await import('./compose-world63-g10-formal-clinic-care-recovery.mjs');
 let counter=0;const make=()=>createFormalCareRecovery({storage,digest:async s=>sha(s),uuid:()=>`clinic-fixture-${++counter}`});
 const ctx={scope:'a'.repeat(64),cid:'fixture-cid-p',generation:2,firm:fid,snapshot:{},scene:1,traffic:1,tab:5},current=()=>true;
 try{
 let m=make(),t=await m.begin(ctx,current);assert.ok(t);assert.equal(await m.begin(ctx,current),null);
 assert.equal(w.send({...t.command,request:t.request}).delta,-12);const before=w.info();m=make();assert.equal(m.retry(ctx,current),null);
 const own={formalClinicReceipts:clinic.viewFormalClinicReceipts(before.patient)};
 assert.equal(await m.confirmRead({...ctx,generation:3},own,current),'unknown');
 assert.equal(await m.confirmRead(ctx,{formalClinicReceipts:[]},current),'retry-ready');const retry=m.retry(ctx,current);assert.equal(retry.request,t.request);
 assert.deepEqual(w.send({...retry.command,request:retry.request}),{replay:true});assert.equal(safe(w.info()),safe(before));
 assert.ok(m.confirmReply(retry,{me:own,replay:true},true));assert.equal(m.read(ctx).state,'empty');
 }finally{w.close()}
});
test('injected failing entity write after actual receipt and bank trigger rolls back all state atomically',()=>{
 const w=mk();try{
 const before=w.info(),staged=w.stage(command('fixture-failed-entity'));
 w.db.exec("CREATE TRIGGER fixture_forced_abort BEFORE INSERT ON society_entities WHEN NEW.kind='people' BEGIN SELECT RAISE(ABORT,'fixture_entity_failure'); END");
 assert.throws(()=>staged.commit(),/fixture_entity_failure/);assert.equal(safe(w.info()),safe(before));
 w.db.exec('DROP TRIGGER fixture_forced_abort');assert.equal(w.send(command('fixture-failed-entity')).delta,-12);
 assert.equal(w.info().balance,88);assert.equal(w.info().receipts.length,1);
 }finally{w.close()}
});

test('an arbitrary host cannot authorize itself by providing its own digest',async()=>{
 const {composeFormalCareRecovery}=await import('./compose-world63-g10-formal-clinic-care-recovery.mjs');
 const host='// unreviewed source';
 assert.throws(()=>composeFormalCareRecovery(host,sha(host)),/wrong verified clinic host/);
});
