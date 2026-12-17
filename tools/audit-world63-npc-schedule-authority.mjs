#!/usr/bin/env node
// CITY_NATIONAL=1 node tools/audit-world63-npc-schedule-authority.mjs
import assert from 'node:assert/strict';
import {create} from '../development/society/model.mjs';
import {campusDay,schooling} from '../development/society/qualifications.mjs';
import {identity,routinePhase,day} from '../site/city2d-routine.js';
import {industries,fixedWorkers,shiftMs} from '../site/city2d-jobs.js';
import {schools,stages} from '../site/city2d-schools.js';
import {localDay} from '../site/city2d-leisure.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const offset=8*3600000,mod=(a,b)=>(a%b+b)%b;
const toClock=ms=>new Date(mod(ms+offset,day)).toISOString().slice(11,19);
const minimum=2*day-offset;
function arriving(p,start){
 const phase=t=>routinePhase(p,t);
 for(let t=start+300000;t<=start+day;t+=300000){
  if(phase(t).index!==1||phase(t-300000).index===1)continue;
  let a=t-300000,b=t;
  while(b-a>1){
   const m=Math.floor((a+b)/2);
   if(phase(m).index===1)b=m;else a=m;
  }
  return {at:b,span:Math.round(phase(b).remainingMs)};
 }
 throw new Error('Missing daily work boundary for '+p.id);
}
const rows=industries.map(q=>({sector:q.name,identities:0,bySlotTemplate:0,knownMorningOverrides:[]}));
const spans=new Map();let dailyRepeat=0,all=0;
const base=[4,0,20,16,12];
for(let i=0;i<fixedWorkers;i++){
 const p=identity('civic-'+i);if(!p)continue;
 const row=rows[p.firm%12],a=arriving(p,minimum),b=arriving(p,minimum+6*day);
 row.identities++;all++;
 const predicted=base[p.slot]*3600000+(63+p.seed%13)*50000;
 if(mod(a.at+offset,day)===predicted)row.bySlotTemplate++;
 else row.knownMorningOverrides.push({id:p.id,starts:toClock(a.at),ends:toClock(a.at+a.span)});
 dailyRepeat+=Number(b.at-a.at===6*day&&b.span===a.span);
 spans.set(a.span,(spans.get(a.span)||0)+1);
}
assert.equal(rows.reduce((n,r)=>n+r.bySlotTemplate+r.knownMorningOverrides.length,0),all);
const check=(ok,why)=>{if(!ok)throw new Error(why??'invalid-school-activity')};
const layoutCount=schools.length,schoolsWithHour=schools.filter(s=>['hours','timetable','schedule','openAt','classStart'].some(k=>Object.hasOwn(s,k))).length;
const seeded=create(0),fi=53,npc=seeded.npcs[fi*5+fi%5];
npc.energy=75; // normal runPeriod energy initialization, without stepping unrelated subsystems
const initiallyEnrolled=seeded.npcs.filter(n=>n.students?.self||n.students?.child).length;
seeded.tick=fi%6-1;
campusDay(seeded,seeded.firms[fi],fi,check);
assert.equal(npc.students,undefined);
seeded.tick++;
campusDay(seeded,seeded.firms[fi],fi,check);
const assigned=npc.students?.child,school=schools[assigned.school];
assert.equal(assigned.coursework[0].attend,1);
const modelLessonAt=seeded.tick*shiftMs;
assert.equal(assigned.attend,localDay(modelLessonAt));
campusDay(seeded,seeded.firms[fi],fi,check);
assert.equal(assigned.coursework[0].attend,1);

const singleActor={energy:70},schoolingClock={now:19*3600000,schoolProjects:{}};
schooling(schoolingClock,singleActor,{op:'enroll',person:'self',target:school.index},null,check);
assert.throws(()=>schooling(schoolingClock,singleActor,{op:'attend',person:'self'},{room:'street'},check),/一楼/);
schooling(schoolingClock,singleActor,{op:'attend',person:'self'},{room:school.id+':1'},check);
assert.throws(()=>schooling(schoolingClock,singleActor,{op:'attend',person:'self'},{room:school.id+':1'},check),/今天已经完成/);
console.log(JSON.stringify({
 identities:all,usesDailySlotTemplate:rows.reduce((n,r)=>n+r.bySlotTemplate,0),dailyRepeatAfter6Days:dailyRepeat,
 workplaceDurationGameMs:Object.fromEntries(spans),industries:rows,
 qualificationsShiftGameMs:shiftMs,schools:{layoutCount,stages,schoolCatalogueRowsWithTimeField:schoolsWithHour,
  initiallyEnrolledInFreshFixture:initiallyEnrolled,npcAdministrativeLedgerWitness:{profile:'civic-'+(fi*5+fi%5),familyMember:'child',school:school.id,
  atLocal:toClock(modelLessonAt),realJoinOrPath:false,attendanceEvents:assigned.coursework[0].attend},
 enrolledPlayerPresenceGateWitness:{atLocal:toClock(schoolingClock.now),room:school.id+':1',sameDaySecondRejected:true}},
 scope:'An existing in-game timetable rule is not a demonstration that a worker physically arrives. The school NPC example is an internal study-state transition called at a matching shift and supplies room internally; it is not a physically observed student trip, and does not prove all online records.'
},null,2));
