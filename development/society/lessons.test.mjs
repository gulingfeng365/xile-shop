import test from 'node:test';
import assert from 'node:assert/strict';
import {create,advance,act,view} from './model.mjs';
import {lessonState} from '../../site/city2d-lesson.js';

test('Three shared classrooms, one pen per lesson, proximity, stale choices and absences',()=>{
 const s=create(100);
 for(let city=0;city<3;city++){
  const start=s.now,person='student'+city,peer='neighbor'+city;
  const seat={room:'district-'+city+'-5:2',x:193,y:248};
  const play=(id,choice,phase,spot=seat)=>act(s,id,{type:'lesson',city,start,choice,phase},null,spot);
  assert.throws(()=>play(person,'join',null,{...seat,room:'street'}));
  play(person,'join');
  const q=s.lessons[city];
  assert.deepEqual(lessonState(city,q,s.people[person],s.now,193,248).options,['skip','excuse']);
  assert.throws(()=>play(peer,'kick','floor'));
  advance(s,start+300000);
  play(peer,'throw','floor');
  assert.equal(view(s,person).lessons[city].phase,'thrown');
  assert.throws(()=>play(person,'kick','floor'));
  assert.throws(()=>play(person,'return','thrown'));
  const door={...seat,x:419,y:491};
  assert.throws(()=>play(person,'return','thrown',{...door,room:'district-'+city+'-5:1'}));
  advance(s,start+350000);
  assert.throws(()=>play(person,'return','thrown',{...seat,x:419,y:435}));
  play(person,'return','thrown',door);
  assert.throws(()=>play(peer,'return','thrown',door));
  assert.equal(s.people[person].classTrust,1);
  assert.equal(s.people[peer].classTrust,-2);
  assert.throws(()=>play(peer,'skip'));
  play(person,'skip');
  assert.throws(()=>play(person,'skip'));
  assert.equal(s.people[person].absences,1);
  advance(s,start+3600000);
  play(person,'join');assert.notEqual(s.lessons[city].start,start);
  assert.throws(()=>play(person,'skip'))
 }
});
test('Classroom conflicts require a nearby participant and leave personal and district consequences',()=>{
 const s=create(1),spot={room:'district-0-5:2',x:193,y:248};
 const play=(seat,location)=>act(s,'a',{type:'compete',city:0,kind:'scuffle',seat},null,location);
 assert.throws(()=>play(1,{...spot,room:'street'}));
 assert.throws(()=>play(4,spot));
 assert.throws(()=>play(-1,spot));
 const support=s.districts[0].support;
 play(1,spot);
 assert.equal(s.people.a.contests[0].target,'lesson-0-1');
 assert.equal(s.people.a.classTrust,-4);
 assert.equal(s.districts[0].support,support-1);
 assert.ok(s.people.a.health<100);assert.throws(()=>play(1,spot))
});

test('Window landings match all three actual pavements, not the lobby or upper corridor',async()=>{
 const {address}=await import('../../site/city2d-jobs.js');
 const {region,simulate,originY}=await import('../../site/city2d-region.js');
 const {expand}=await import('../../site/city2d-roam.js');
 const {windowFoot,reactInClass,classmates}=await import('../../site/city2d-lesson.js');
 const w=region(simulate(0));expand(w,0,()=>{});
 for(let city=0;city<3;city++){
  const s=create(0),q=address(city,5),room=q.id+':2';
  const [u,v]=w.at(q.i*840,originY(q.j)).stops[q.id];
  assert.deepEqual(windowFoot(city),[u-54,v]);
  const play=(choice,at,phase)=>act(s,'a',{type:'lesson',city,start:0,choice,phase},null,at);
  const seat={room,x:193,y:248};
  play('join',seat);advance(s,300000);play('window',seat,'floor');
  advance(s,350000);
  const state=lessonState(city,s.lessons[city],s.people.a,s.now,193,248);
  assert.equal(reactInClass(state,classmates(city)[1],0),'你怎么能把我的笔扔到楼下呢？');
  assert.throws(()=>play('return',{room:q.id+':1',x:420,y:490},'window'));
  assert.throws(()=>play('return',{room,x:419,y:491},'window'));
  assert.throws(()=>play('return',{room:'street',x:u-200,y:v},'window'));
  play('excuse',seat);
  assert.ok(!s.people.a.absences);
  play('return',{room:'street',x:u,y:v},'window')
 }
});

test('Reactions depend on impulse, relative fitness and trust, and are stable for one event',async()=>{
 const {reaction}=await import('../../site/city2d-reactions.js');
 const q={role:'owner',key:'1',actor:{fitness:50}};
 const person={id:'neighbor',fitness:65,impulse:.7};
 assert.equal(reaction(person,q),reaction(person,q));
 assert.deepEqual([.01,.5,.999].map(r=>reaction(person,q,r)),['confront','scold','recover']);
 const count=(p,e=q)=>Array.from({length:100},(_,n)=>reaction(p,e,n/100)).filter(k=>k==='confront').length;
 assert.ok(count(person)>count({...person,fitness:30}));
 assert.ok(count(person)>count({...person,impulse:.1}));
 assert.ok(count(person)>count(person,{...q,trust:5}));
 assert.equal(count({...person,health:10}),0);
 assert.equal(count({...person,child:true}),0)
});
