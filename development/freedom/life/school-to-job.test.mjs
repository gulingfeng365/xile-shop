import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../society/worker.mjs';
import {sandbox,guest} from '../../society/preview.mjs';
import {readState} from '../../society/storage.mjs';
import {schools,requirements} from '../../../site/city2d-schools.js';
import {answerFor} from '../../society/test-applicant.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';

// CITY_NATIONAL=1 node --test development/freedom/life/school-to-job.test.mjs
test('confirmed schooling changes actual job eligibility through the existing private diploma record',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let worldMs=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
 const player=await guest(env.db),other=await guest(env.db);
 const place=env.db.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)
  ON CONFLICT(actor) DO UPDATE SET room=excluded.room,seen=excluded.seen`);
 let request=0;
 const http=async(body,actor=player)=>{
  const res=await worker.fetch(new Request('http://127.0.0.1/api/world/society',{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);
  return {status:res.status,data:await res.json()};
 };
 const send=async(body,actor)=>{
  const {status,data}=await http(body,actor);
  assert.equal(status,200,JSON.stringify(data));return data;
 };
 const action=(op,extra={})=>({type:'school',person:'self',op,request:'school-job-'+(++request),...extra});
 const learn=async view=>{
  worldMs+=86400000; // One synthetic day per stage; never repeat credits within a day.
  place.run(player.id,'synthetic-student',schools[view.me.students.self.school].id+':1',190,220,0,Date.now());
  await send(action('attend'));
  return send(action('review'));
 };
 const apply={type:'apply',firm:6,role:1};
 const events=async actor=>readParticipantEvents((await readState(env.XILE_DB)).state,actor.id);
 const initial=await send();
 assert.equal(requirements(initial.firms[6],1,initial.me).pass,1);
 assert.equal((await http({...apply,request:'no-diploma'})).status,409);

 let view=await send(action('enroll',{target:2}));
 for(const target of [4,7]){
  await learn(view);
  const paper=(await send(action('exam',{target}))).me.students.self.question;
  view=await send(action('answer',answerFor(paper)));
 }
 assert.equal(view.me.students.self.school,7);
 assert.equal(view.me.students.self.diplomas.length,2);
 assert.equal(requirements(view.firms[6],1,view.me).pass,1);
 assert.equal((await http({...apply,request:'only-junior'})).status,409);

 await learn(view);
 const failedPaper=(await send(action('graduate'))).me.students.self.question;
 const wrong=(answerFor(failedPaper).answer+1)%failedPaper.choices.length;
 const failed=await send(action('answer',{ticket:failedPaper.ticket,answer:wrong}));
 assert.equal(failed.me.students.self.diplomas.length,2);
 assert.equal((await events(player)).length,2);
 worldMs+=3600000;
 const paper=(await send(action('graduate'))).me.students.self.question;
 const graduate=action('answer',{...answerFor(paper),school:999});
 env.db.exec(`CREATE TEMP TRIGGER fail_diploma_event BEFORE INSERT ON society_world
  WHEN json_extract(NEW.body,'$.worldEventRelay.events[2].kind')='school.graduated'
  BEGIN SELECT RAISE(ABORT,'isolated-diploma-save-failed'); END`);
 assert.equal((await http(graduate)).status,503);
 assert.equal((await send()).me.students.self.diplomas.length,2);
 assert.equal((await events(player)).length,2);
 assert.equal((await http({...apply,request:'rolled-back-diploma'})).status,409);
 env.db.exec('DROP TRIGGER fail_diploma_event');
 view=await send(graduate);
 assert.equal(view.me.students.self.diplomas.length,3);
 assert.equal((await send(graduate)).replay,true);
 assert.equal(requirements(view.firms[6],1,view.me).pass,0);
 assert.equal(view.worldEventRelay,undefined);
 assert.deepEqual(await events(other),[]);
 assert.equal((await send(undefined,other)).me.students,undefined);
 assert.deepEqual((await events(player)).map(({kind,data})=>[kind,data]),
  [2,4,7].map(school=>['school.graduated',{school}]));

 view=await send({...apply,request:'confirmed-graduate'});
 assert.equal(view.me.firm,6);
 assert.equal(view.me.role,1);
 assert.equal((await send()).me.role,1);
 assert.deepEqual((await events(player)).at(-1).data,{firm:6,role:1});
});
