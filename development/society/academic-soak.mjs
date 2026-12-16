// CITY_NATIONAL=1 node development/society/academic-soak.mjs
// Uses an isolated model with attendance fixtures. No jumps across calendar days.
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {create,advance,act} from './model.mjs';
import {schools,requirements} from '../../site/city2d-schools.js';
import {localDay} from '../../site/city2d-leisure.js';
import {answerFor} from './test-applicant.mjs';
assert.equal(schools.length,1134);
const s=create(0),started=Date.now(),ids=Array.from({length:63},(_,i)=>'candidate'+i);
let last=-1;
while(true){
 const elapsed=Date.now()-started;
 advance(s,elapsed*50);
 const day=localDay(s.now);
 if(day!==last){
  last=day;
  for(const [city,id] of ids.entries()){
   const target=city*18;
   function study(op,params={}){
    const record=s.people[id]?.students?.self;
    act(s,id,{type:'school',op,person:'self',...params},null,{room:schools[record?.school]?.id+':1'})
   }
   if(!day)study('enroll',{target:target+2});
   const student=s.people[id].students.self;
   if(student.finished)continue;
   study('attend');study('review');
   const q=schools[student.school];
   const next=target+(q.stage+1)*3+(q.stage===0?1:0);
   if(q.stage===5&&student.mastery<75)continue;
   study('exam',{target:q.stage===5?q.index:next});
   study('answer',answerFor(student.question));
   assert.equal(student.diplomas.length,q.stage+1,student.comment)
  }
  console.log(JSON.stringify({seconds:elapsed/1000,day,exams:ids.map(id=>s.people[id].students.self.diplomas.length).reduce((a,b)=>a+b),npcRecords:s.npcs.filter(n=>n.students).length}));
  if(ids.every(id=>s.people[id].students.self.finished))break
 }
 await wait(60000)
}
for(const id of ids)assert.equal(requirements(s.firms[0],1,s.people[id]).pass,2);
console.log('All 63 graduated')
