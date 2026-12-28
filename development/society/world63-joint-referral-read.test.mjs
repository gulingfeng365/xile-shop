import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createJointReferralRead,jointReferralReadAuthority} from './world63-joint-referral-read.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
const epoch=shiftScope.epoch,pilot=shiftScope.pilotId;
const ddl=['world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-public-safety-shifts.sql','world63-public-safety-mutual-aid.sql','world63-public-safety-command.sql'].map(p=>readFileSync(new URL('./'+p,import.meta.url),'utf8')).join('\n');
const sourceSchema=/^CREATE (?:TABLE|(?:UNIQUE )?INDEX) [\s\S]*?;/gm;
function fixture(options={}){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 // A replay fixture of the original receipt schema, not an actual service
 // dispatch. Seed snapshots before enabling the original triggers; the
 // adapter under test only reads the fully installed tables and triggers.
 sql.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT); CREATE TABLE pop_pilot_scene_v2_config(pilot_id TEXT,epoch TEXT,version TEXT,employer_id TEXT,capacity INTEGER);');
 for(const m of ddl.matchAll(sourceSchema))sql.exec(m[0]);
 const ins=(table,row)=>sql.prepare('INSERT INTO '+table+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')').run(...Object.values(row));
 ins('pop_pilot_meta',{pilot_id:pilot,epoch,mode:shiftScope.mode});
 ins('pop_pilot_scene_v2_config',{pilot_id:pilot,epoch,version:shiftScope.sceneVersion,employer_id:'pilot:trial-shifts-city1:police',capacity:4});
 const world=90_000_000;
 ins('pop_pilot_duty_head',{epoch_id:epoch,scope:'private-pop-duty-d1-v1',world_version:700,scene_rev:700,world_ms:world,motion_ms:world});
 const source={combined:{phase:'complete',rows:Array(7).fill(null),joint:{supplied:{fire:1,flood:options.noFlood?0:1},stock:{fire:0,flood:0},used:{fire:1,flood:options.noFlood?0:1},handoffs:[]}}};
 ins('pop_pilot_safety_shifts',{epoch,revision:705,body:JSON.stringify(source),elapsed:0});
 ins('pop_pilot_safety_shift_aid',{epoch,agreement:'fixture-aid',requesting_receipt:'request',sending_receipt:'send',receiving:'YD-XL-02-D02/police',sending:'YD-XL-02-D01/police',coordinating:'YD-XL-02/police',incident_site:'district-1-3',door_x:1,door_y:1,starts:1,ends:2,limit_out:1,retained:3});
 ins('pop_pilot_safety_shift_command',{epoch,version:'isolated-command-v1',initial_vest:1,initial_kit:1,surveys:'{}'});
 const roles=[{actor:4901,role:'extra:fire-inspector',shift:9_000_000,group:0,checked:9_100_000,ends:10_300_000},
 {actor:4702,role:'extra:firefighter',shift:10_000_000,group:1,checked:10_100_000,ends:12_300_000},
 {actor:4703,role:'extra:rescue-worker',shift:11_500_000,group:2,checked:11_600_000,ends:14_000_000}];
 const bindings=new Map();
 for(const d of roles){
  if(options.noFlood&&d.actor===4703)continue;
  const b={epoch_id:epoch,actor_index:d.actor,actor_id:'fixture-'+d.actor,cid:'npc-pilot:fixture-'+d.actor,generation:1,identity_rev:1,
   assignment_id:'assign-'+d.actor,assignment_rev:1,employer_id:'pilot:trial-shifts-city1:fire',employer_rev:1,role_key:d.role,shift_group:d.group,origin:'authorized-local-placement'};
  bindings.set(d.actor,b);ins('pop_pilot_duty_binding',b);
  const {actor_id,identity_rev,shift_group,origin,...receiptBase}=b;
  ins('pop_pilot_duty_receipt',{...receiptBase,request_id:'checkin-'+d.actor,shift_start:d.shift,kind:'checkin',reference_key:'desk:'+d.actor,proof_key:'arrival:'+d.actor,performed_at:d.checked});
  ins('pop_pilot_safety_shift_command_claims',{epoch,actor_index:d.actor,cid:b.cid,slot:'desk-'+d.actor,attendance:'checkin-'+d.actor,opens:d.checked,ends:d.ends});
 }
 let seq=10;
 function log(d,op,at,{room='post-1-2:1',doors=2,x=420,y=220,walked=100,phase='arrived',service_ref=null,request_id='req-'+seq}={}){
  const n=seq++;ins('pop_pilot_safety_shift_command_log',{epoch,seq:n,request_id,op,actor_index:d.actor,room,x,y,walked,doors,phase,at_ms:at,vest:1,kit:1,checkouts:0,service_ref,visitor:null});
  if(options.missingAction!==op)ins('pop_pilot_safety_shift_actions',{epoch,seq:n,request_id,op,team:1,actor_index:d.actor,attendance_id:'checkin-'+d.actor,call_number:null,service_ref,world_ms:at,motion_ms:at,stage:'arrived',room,x,y,walked,doors});
  return request_id;
 }
 function incident(kind,index,number,prior,worker,start){
  const offer=start+200000,accept=offer+1,home=start+300000,report=start+400000,dispatch=start+500000,issue=start+600000,arrival=start+700000,consumed=start+800000,complete=consumed+120000,returned=start+1_000_000;
  const ref='response:1:'+number+':'+report;
  const offerId=log(prior,'command-fire-offer',offer),acceptId=log(worker,'command-fire-accept',accept);
  source.combined.joint.handoffs.push({from:index-1,to:index,offeredAt:offer,offerId,acceptedAt:accept,acceptId,homeAt:home});
  log(prior,'command-back',home,{room:'road-home:1'});
  log(worker,'command-crew-dispatch',dispatch);log(worker,'command-crew-issue',issue);
  for(const [op,at] of [['command-crew-arrive',arrival],['command-crew-assist',consumed+120000],['command-crew-complete',complete]])log(worker,op,at,{room:'street',doors:1,x:240,y:680,walked:500});
  const returnId=log(worker,'command-crew-sign-return',returned,{service_ref:ref});
  const b=bindings.get(worker.actor),{actor_id,identity_rev,shift_group,origin,...receiptBase}=b;
  if(options.missingReceipt!==kind)ins('pop_pilot_duty_receipt',{...receiptBase,request_id:'task:'+returnId,shift_start:worker.shift,
   kind:'service',reference_key:ref,proof_key:'activity:'+returnId,performed_at:complete});
  const care={kind:'care-request',state:'pending',visibleInjury:false,healthChanged:false};
  if(options.badCare===kind)delete care.healthChanged;
  source.combined.rows[index]={service:{service:'fire-rescue',phase:'completed',performedAt:complete,payable:false,
   careRequested:true,careProvided:false,missionClosed:false,reference:ref},
   event:{kind,number,dispatchedAt:dispatch,issuedAt:issue,arrivedAt:arrival,consumedAt:consumed,completedAt:complete,returnedAt:returned,
    room:'post-1-2:1',crossedDoors:2,metres:200,care}};
 }
 incident('fire',5,3,roles[0],roles[1],10_000_000);
 if(!options.noFlood)incident('flood',6,4,roles[1],roles[2],12_000_000);
 if(options.noFlood)log(roles[1],'command-back',roles[1].ends,{room:'road-home:1'});
 else log(roles[2],'command-back',roles[2].ends,{room:'road-home:1'});
 if(options.badHandoff)source.combined.joint.handoffs[0].acceptId='wrong';
 sql.prepare('UPDATE pop_pilot_safety_shifts SET body=? WHERE epoch=?').run(JSON.stringify(source),epoch);
 sql.exec(ddl.replace(sourceSchema,''));
 if(options.formalCanary)sql.exec('CREATE TABLE society_world(singleton INTEGER)');
 let raced=false;
 const db={prepare(text){return {bind(...a){return {async first(){const r=sql.prepare(text).get(...a);if(options.race&&!raced&&text.includes('FROM pop_pilot_duty_receipt r')){raced=true;sql.exec('UPDATE pop_pilot_duty_head SET world_version=world_version+1')}return r},async all(){return {results:sql.prepare(text).all(...a)}}}}}}};
 const read=createJointReferralRead({authority:jointReferralReadAuthority,db,scope:shiftScope});
 const count=table=>sql.prepare('SELECT count(*) n FROM '+table).get().n;
 return {sql,db,read,count};
}
test('original duty/stock/handoff/return receipt remains verifiable after both historical shifts ended, repeated read cannot make a medical record',async t=>{
 const f=fixture();t.after(()=>f.sql.close());
 const before=f.count('pop_pilot_duty_receipt');
 const x=await f.read();assert.equal(x.ok,true);
 assert.deepEqual(x.referrals.map(r=>[r.kind,r.status,r.historicalDuty,r.verifiedSourceReceipt]),[
 ['fire','awaiting-authorized-medical-owner',true,true],['flood','awaiting-authorized-medical-owner',true,true]]);
 assert.deepEqual(await f.read(),x);
 assert.equal(x.authorizesCare,false);assert.equal(x.authorizesAdmission,false);assert.equal(x.formalMutationEligible,false);assert.equal(f.count('pop_pilot_duty_receipt'),before);
 assert.doesNotMatch(JSON.stringify(x),/npc-pilot:fixture|checkin-|task:|response:1/);
});
test('zero approved rescue material without service stays waiting for resources; no fabricated staff or action',async t=>{
 const f=fixture({noFlood:true});t.after(()=>f.sql.close());
 const v=await f.read();assert.equal(v.referrals[0].status,'awaiting-authorized-medical-owner');
 assert.equal(v.referrals[1].status,'awaiting-resource');assert.equal(v.referrals[1].verifiedSourceReceipt,undefined);
});
test('missing original durable receipt/action or incomplete non-injury/health affirmations never looks delivered',async t=>{
 for(const options of [{missingReceipt:'fire'},{missingAction:'command-crew-issue'},{badCare:'fire'},{badHandoff:true}]){
  const f=fixture(options);try{const v=await f.read();assert.equal(v.ok,true);assert.notEqual(v.referrals[0].status,'awaiting-authorized-medical-owner');assert.equal(v.referrals[0].medicalCareProvided,false)}finally{f.sql.close()}
 }
});
test('isolation realm, exact reserved authority and final head fencing',async t=>{
 const f=fixture({formalCanary:true});t.after(()=>f.sql.close());
 assert.equal(createJointReferralRead({db:f.db,scope:shiftScope}),null);
 assert.equal(createJointReferralRead({authority:jointReferralReadAuthority,db:f.db,scope:{...shiftScope,mode:'formal'}}),null);
 assert.equal((await f.read()).reason,'isolated-owner-unavailable');
 const r=fixture({race:true});t.after(()=>r.sql.close());assert.equal((await r.read()).reason,'source-snapshot-changed');
});
