// Local workerd only, with an ephemeral D1 and no credentials, website,
// production binding or remote service. The common identity, placement,
// student registration, class and grade owners write their own records.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campusFixture,students} from './xl32-g08-academic-campus-fixture.mjs';
import {openCampusD1Store} from '../development/society/world63-academic-service-campus-d1.mjs';
import {createCampusService} from '../development/society/world63-academic-service-campus.mjs';
const workplaces=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const valid=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
test('a single local D1 runs the research owner, room reservation and immutable transcript',async t=>{
 const binding='QA_DISPOSABLE_CAMPUS';
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'qa-campus-private',compatibilityDate:'2025-04-01',
  manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:'export default {fetch(){return new Response(null,{status:404})}}'}}},
  env:{[binding]:{type:'d1',id:'88880888-4444-4444-8888-888888888888',dev:{remote:false}}}
 }}]});
 t.after(()=>mf.dispose());
 assert.equal(new URL(await mf.ready).hostname,'127.0.0.1');
 async function localNativeStore(template,scope){
  const db=await mf.getD1Database(binding);
  const ddl=template.sql.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all();
  assert.equal(template.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,0);
  const prepared=ddl.map(x=>db.prepare(x.sql));
  prepared.push(db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode));
  const result=await db.batch(prepared);assert.ok(result.every(r=>r.success));
  return {db};
 }
 const x=await campusFixture(t,workplaces,students.at(-1),localNativeStore);
 const {api,f,read,attend,one,run,slot,scope,scene,transcript,advance,head}=x;
 let n=0,v=valid(await api().view());
 const start={action:v.next,revision:v.revision,requestId:'research-start'};
 assert.equal(valid(await api().act(start)).replayed,false);
 assert.equal(valid(await api().act(start)).replayed,true);
 // An independently scheduled course with a distinct ID and request key
 // may not reuse the same teacher, participant or occupied workstation.
 const alternate='other-course',other={...slot,id:alternate};
 const snapshot=await read();
 await run(`INSERT INTO pop_pilot_campus_slot
   SELECT pilot_id,epoch,?,0,student_cid,teacher_cid,?,person,NULL
   FROM pop_pilot_campus_slot WHERE slot_id=?`,alternate,JSON.stringify(other),slot.id);
 const store=openCampusD1Store(f.db,scope,alternate,async()=>{
  const original=await scene();original.learner.slot=alternate;original.authority.slot=alternate;return original;
 });
 const conflict=createCampusService({map:x.map,workplaces,...store});
 assert.equal(valid(await conflict.view()).phase,'open');
 const rejected=await conflict.act({...start,requestId:'other-start'});
 assert.equal(rejected.ok,false);assert.equal(rejected.reason,'transaction-conflict');
 assert.equal((await one('SELECT count(*) n FROM pop_pilot_campus_seat')).n,1);
 assert.equal((await one('SELECT count(*) n FROM pop_pilot_campus_receipt')).n,1);
 assert.equal((await read()).head.worldVersion,snapshot.head.worldVersion);
 await attend();
 v=valid(await api().view());
 while(v.phase!=='complete'&&n++<14){
  const input={requestId:'operation-'+n,revision:v.revision,action:v.next};
  if(v.question)input.answer=v.question.choices.findIndex(q=>['注明数据来源','98%','保留并解释'].includes(q));
  valid(await api().act(input));v=valid(await api().view());
 }
 assert.equal(v.graduated,true);assert.equal(v.eligibility.score,84);
 const result=await one(`SELECT count(*) events,count(lesson) lessons,
  (SELECT count(*) FROM pop_pilot_campus_seat) seats,
  (SELECT count(*) FROM pop_pilot_economy_receipts WHERE kind='transition') hires,
  (SELECT count(*) FROM pop_pilot_duty_receipt) sharedDutyWrites,
  (SELECT count(*) FROM pop_pilot_economy_receipts WHERE kind='settle') wageWrites
  FROM pop_pilot_campus_receipt`);
 assert.deepEqual(result,{events:8,lessons:1,seats:1,hires:1,sharedDutyWrites:0,wageWrites:0});
 await assert.rejects(()=>run('DELETE FROM pop_pilot_campus_receipt'));
 assert.equal(valid(await api().view()).eligibility.score,84);
 const enrollment=(await read()).learner;
 const auth=async()=>({...enrollment,...await head(),approved:true,formal:false});
 await advance(slot.closeMs-(await head()).worldMs);
 assert.equal((await api().view()).ok,false);
 const transcriptAfterHours=await transcript(auth);
 assert.equal(transcriptAfterHours.grade,84);
 assert.equal(transcriptAfterHours.practice,100);
 assert.equal(await transcript(async()=>({...await auth(),approved:false})),null);
 await run('CREATE TABLE users(id TEXT PRIMARY KEY)');
 assert.equal((await api().view()).ok,false);
 assert.equal(await transcript(auth),null);
 console.log(JSON.stringify({...result,score:v.eligibility.score,specialty:v.eligibility.specialtyCredit,
  nativeD1:true,attendance:'local synthetic adapter',production:false}));
});
