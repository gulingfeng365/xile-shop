import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {schools,requirements,schoolSites} from '../site/city2d-schools.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {create,act} from '../development/society/model.mjs';
import {answerFor,qualify} from '../development/society/test-applicant.mjs';
const test=national?run:run.skip;
test('six stages and three grades in 63 cities, each with its own entrance',()=>{
 assert.equal(schools.length,1134);assert.equal(schoolSites.size,schools.length);
 const map=expand(region(simulate(0)),0,()=>{});
 for(const q of schools){
  const tile=map.at(q.i*840,originY(q.j));
  assert.ok(tile.stops[q.id]);
  const lot=map.venues.get(q.id);
  assert.equal(lot.schoolIndex,q.index);assert.equal(lot.city,q.city);
  assert.equal(lot.name,q.name);assert.equal(lot.use,'education');
  if(q.grade)assert.ok(q.quality>schools[q.index-1].quality)
 }
});
function family(){
 const s=create(0);
 function school(op,params={},person='self'){
  const student=s.people.a?.students?.[person];
  const spot={room:schools[student?.school]?.id+':1'};
  act(s,'a',{type:'school',person,op,...params},null,spot);
  return s.people.a.students[person]
 }
 return {s,school}
}
test('attendance, retake clock, cross-city admission and independent family records',()=>{
 const {s,school}=family();
 const child=school('enroll',{target:2},'child'),me=school('enroll',{target:0});
 assert.throws(()=>act(s,'a',{type:'school',op:'attend',person:'child'}));
 school('attend');school('attend',{},'child');
 assert.ok(child.mastery>me.mastery);
 assert.throws(()=>school('attend'));
 assert.throws(()=>school('exam',{target:3}));
 school('review');assert.throws(()=>school('exam',{target:6}));
 school('exam',{target:5});
 const mark=answerFor(me.question);school('answer',mark);
 assert.equal(me.school,0);assert.equal(me.diplomas.length,0);
 assert.throws(()=>school('exam',{target:3}));
 s.now+=3600000;school('exam',{target:62*18+3});
 assert.throws(()=>school('answer',mark));
 school('answer',answerFor(me.question));
 assert.equal(me.school,62*18+3);assert.equal(child.school,2);
 assert.equal(requirements(s.firms[0],0,s.people.a).bonus,0)
});
test('complete schooling to doctorate, hiring changes only on graduation and civil exam stays mandatory',async()=>{
 for(let grade=0;grade<3;grade++){
  const {s,school}=family();
  const me=school('enroll',{target:grade}),p=s.people.a;
  for(let stage=0;stage<6;stage++){
   while(me.mastery<88){
    s.now+=86400000;
    if(p.energy<6){if(!p.lease)act(s,'a',{type:'lease',unit:0});act(s,'a',{type:'rest'})}
    school('attend');school('review')
   }
   if(stage===2)assert.equal(requirements(s.firms[0],0,p).bonus,0);
   school('exam',{target:Math.min(5,stage+1)*3+grade});
   school('answer',answerFor(me.question));
   assert.equal(me.diplomas.length,stage+1);
   if(stage===3){
    assert.equal(requirements(s.firms[0],0,p).pass,3-grade);
    assert.equal(requirements(s.firms[4],0,p).pass,2-grade);
    if(grade===2)act(s,'a',{type:'apply',firm:4,role:0});
    else assert.throws(()=>act(s,'a',{type:'apply',firm:4,role:0}))
   }
  }
  assert.ok(me.finished);
  assert.throws(()=>act(s,'a',{type:'apply',firm:0,role:1}));
  await qualify({me:p,firms:s.firms},(type,args)=>{
   act(s,'a',{type,...args});return {me:p}
  },0,1);
  act(s,'a',{type:'apply',firm:0,role:1});
  assert.equal(p.firm,0)
 }
});
test('offline household education follows shared shifts without player attendance',async()=>{
 const {advance}=await import('../development/society/model.mjs');
 const s=create(0);
 advance(s,86400000*3);
 const records=s.npcs.filter(n=>n.students);
 assert.ok(records.length>=756);
 assert.ok(records.some(n=>n.students.self?.diplomas.length));
 assert.ok(records.some(n=>n.students.child?.diplomas.length));
 assert.equal(Object.keys(s.people).length,0)
});
test('a school leaver can qualify for a matching field, work and resume studies without a duplicate diploma',()=>{
 const {s,school}=family();
 const me=school('enroll',{target:2}),p=s.people.a;
 for(const target of [4,7]){
  s.now+=86400000;
  school('attend');school('review');school('exam',{target});
  school('answer',answerFor(me.question))
 }
 assert.equal(me.school,7);
 assert.throws(()=>school('major',{major:8}));
 school('major',{major:0});
 assert.throws(()=>school('practice'));
 act(s,'a',{type:'school',person:'self',op:'practice'},null,{room:schools[7].id+':2'});
 const {choices,ticket}=me.question;
 school('answer',{ticket,answer:choices.indexOf('分类并保留分歧')});
 assert.equal(requirements(s.firms[0],0,p).specialty,0);
 s.now+=86400000;school('attend');school('review');
 school('graduate');school('answer',answerFor(me.question));
 assert.equal(me.graduated,true);
 assert.equal(requirements(s.firms[0],0,p).pass,1);
 assert.equal(requirements(s.firms[1],0,p).pass,2);
 assert.throws(()=>school('graduate'));
 assert.throws(()=>school('major',{major:1}));
 act(s,'a',{type:'apply',firm:6,role:0});
 school('exam',{target:9});school('answer',answerFor(me.question));
 assert.equal(me.school,9);assert.equal(me.diplomas.length,3);
 assert.equal(me.major,undefined);assert.equal(p.firm,6)
});
test('physical stacks check day, floor, distance and track independent household notes',async()=>{
 const {stacks,volume}=await import('../site/city2d-reading.js');
 const s=create(0),id='reader';
 const shelf=stacks[0],spot={...shelf,room:schools[0].id+':3'};
 const book=volume(0,0,1);
 for(const person of ['self','child']){
  const request={type:'school',person,op:'read',campus:0,day:0,index:0,answer:book.correct};
  act(s,id,{type:'school',person,op:'enroll',target:person==='self'?0:1});
  for(const invalid of [null,{...spot,room:schools[0].id+':1'},{...spot,x:420}])
   assert.throws(()=>act(s,id,request,null,invalid));
  for(const patch of [{day:1},{answer:(book.correct+1)%3},{campus:5},{index:-1}]){
   assert.throws(()=>act(s,id,{...request,...patch},null,spot))
  }
  act(s,id,request,null,spot);
  const record=s.people[id].students[person];
  assert.equal(record.mastery,person==='self'?18:16);
  assert.equal(record.reading.title,book.title);
  assert.throws(()=>act(s,id,request,null,spot))
 }
 assert.equal(s.people[id].energy,66);
 s.now=86400000;
 const next=volume(0,1,0);
 act(s,id,{type:'school',person:'child',op:'read',day:1,campus:-1,index:0,answer:next.correct},null,{...shelf,room:'school:3'});
 assert.equal(s.people[id].students.child.mastery,22)
});
test('simulated households share the library rules and do not read twice',async()=>{
 const {campusDay}=await import('../development/society/qualifications.mjs');
 const {advance}=await import('../development/society/model.mjs');
 const {shiftMs}=await import('../site/city2d-jobs.js');
 const s=create(0);
 advance(s,shiftMs*3);
 const actor=s.npcs[18],book=actor.students.self;
 assert.ok(book.reading);
 const previous=structuredClone(book);
 campusDay(s,s.firms[3],3,assert.ok);
 assert.deepEqual(book,previous)
});
