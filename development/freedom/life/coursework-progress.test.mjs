import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {schooling} from '../../society/qualifications.mjs';
import {schools} from '../../../site/city2d-schools.js';
import {stacks,volume} from '../../../site/city2d-reading.js';
import {localDay} from '../../../site/city2d-leisure.js';

test('completed in-world study belongs to the actual participant and survives a fresh GET',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 let paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,paused,rate:paused?0:50});
 const player=await guest(env.db),other=await guest(env.db);
 const send=(who,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify({type:'school',person:'child',...body})}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const record=o=>o.me.students.child.coursework[0];
 await ok(player,{op:'enroll',target:0,request:'course-enroll-child'});
 await ok(player,{person:'self',op:'enroll',target:0,request:'course-enroll-self'});
 const review={op:'review',request:'course-review'};
 assert.equal(record(await ok(player,review)).review,1);
 assert.equal(record(await ok(player,review)).review,1);
 assert.notEqual((await send(player,{...review,request:'course-review-again'})).status,200);
 paused=true;
 assert.equal((await send(player,{op:'review',person:'self',request:'course-frozen'})).status,409);
 const p=await ok(player),q=await ok(other);
 assert.deepEqual(record(p),{school:0,attend:0,review:1,read:0,practice:0,lastDay:localDay(p.now)});
 assert.equal(p.me.students.self.coursework,undefined);
 assert.equal(q.me.students?.child,undefined);
});

test('read logs do not grant grades, and older grades are retained after real advancement',()=>{
 const school=schools[2], next=schools[3];
 const state={now:3600000};
 const p={energy:100};
 const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
 const run=(op,a={},spot)=>schooling(state,p,{person:'self',op,...a},spot,check);
 run('enroll',{target:school.index});
 const student=p.students.self, day=localDay(state.now);
 const atShelf={...stacks[0],room:school.id+':3'};
 const answer=volume(0,day,school.index+1).correct;
 assert.throws(()=>run('read',{index:0,campus:school.index,day,answer},{...atShelf,room:'street'}),/图书馆/);
 assert.equal(student.coursework,undefined);
 run('read',{index:0,campus:school.index,day,answer},atShelf);
 assert.equal(student.coursework[0].read,1);
 run('attend',{}, {room:school.id+':1'});
 run('review');
 assert.equal(student.diplomas.length,0);
 run('exam',{target:next.index});
 run('answer',{ticket:student.question.ticket,answer:student.question.choices.indexOf('180')});
 assert.equal(student.diplomas[0].school,school.index);
 assert.equal(student.school,next.index);
 state.now+=86400000;
 run('review');
 assert.equal(student.coursework[0].review,1);
 assert.equal(student.coursework[1].review,1);
 assert.equal(student.coursework[0].school,school.index);
 assert.equal(student.coursework[1].school,next.index);
});
