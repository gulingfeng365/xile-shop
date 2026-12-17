import assert from 'node:assert/strict';
import test from 'node:test';
import {advance,create,view} from './model.mjs';
import {campusDay} from './qualifications.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {identity,locate,routineScene} from '../../site/city2d-routine.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {schools} from '../../site/city2d-schools.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

const p=identity('civic-181'),school=schools[54],tick=8,at=tick*shiftMs;
const fallbackHome='road-1057768298:1';
const check=(v,e)=>assert.ok(v,e);
const setup=(enrolled=true)=>{
 const state=create(at);const n=state.npcs[p.index];n.energy=80;
 if(enrolled)n.students={self:{school:school.index,mastery:40,diplomas:[],attend:0,
  coursework:{0:{school:school.index,attend:1,review:0,read:0,practice:0,lastDay:0}}}};
 const map=()=>expand(region(simulate(0)),0,()=>{});
 return {state,n,w:map(),other:map()};
};
test('the original adult learner walks from the original home to physical school, studies off-duty and receives exactly one class',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const {state,n,w,other}=setup(),crew=view(state,'guest',[p.city]).firms;
 const room=school.id+':1',t0=at-15*60_000,end=at+5*60_000;
 const mapTile=w.at(school.i*width,originY(school.j));
 const goal=mapTile.stops[school.id].slice(0,2);
 assert.equal(locate(w,p,at-8*3600_000,crew).activity,'在岗');
 assert.equal(locate(w,p,t0-6*60_000,crew).room,fallbackHome);
 let last,first,seen=0,length=0;
 for(let t=t0-6*60_000;t<t0;t+=1000){
  const q=locate(w,p,t,crew);
  if(q.room!=='street'){assert.equal(seen,0);continue}
  assert.equal(q.entrance,room);assert.ok(!blocker('street',q.x,q.y,w,true));
  const x=Math.round(q.x*1e6)/1e6,y=Math.round(q.y*1e6)/1e6,tile=w.at(x,y);
  assert.ok(pedestrianRoadPlace(tile,x,y)!=='road'||
   [[-4,0],[4,0],[0,-4],[0,4]].some(([dx,dy])=>pedestrianRoadPlace(tile,x+dx,y+dy)==='zebra'));
  if(last){const d=Math.hypot(q.x-last.x,q.y-last.y);assert.ok(d<=32.001);length+=d}
  first??=q;last=q;seen++;
 }
 assert.ok(260<seen&&seen<300);
 assert.ok(length/24>350);
 assert.ok(Math.hypot(first.x-6652147.5,first.y-9140920)<32.01);
 assert.ok(Math.hypot(last.x-goal[0],last.y-goal[1])<32.01);
 const desk=locate(w,p,at,crew);
 assert.equal(desk.campusPilotOnsite,school.index);assert.equal(desk.room,room);
 assert.deepEqual(desk,locate(other,p,at,crew));
 assert.equal(routineScene(w,[mapTile],room,crew,at).filter(q=>q.id===p.id).length,1);
 const returnWalk=locate(w,p,end+60_000,crew);
 assert.equal(returnWalk.activity,'课后步行回家');
 assert.equal(routineScene(w,[w.at(returnWalk.x,returnWalk.y)],'street',crew,end+60_000).filter(q=>q.id===p.id).length,1);
 assert.equal(locate(w,p,end+6*60_000,crew).room,fallbackHome);
 state.tick=tick-2;
 campusDay(state,state.firms[p.firm],p.firm,check);
 assert.equal(n.students.self.coursework[0].attend,1,'old fake 08:00 slot must not write');
 state.tick=tick;
 campusDay(state,state.firms[p.firm],p.firm,check);
 const book=n.students.self;
 assert.equal(book.coursework[0].attend,2);assert.equal(book.diplomas.length,0);
 assert.equal(n.energy,77);
 campusDay(state,state.firms[p.firm],p.firm,check);
 assert.equal(book.coursework[0].attend,2);assert.equal(n.energy,77);
 console.log(JSON.stringify({school:school.name,originalActor:p.id,walkSamples:seen,walkMetres:Math.round(length/24),arrival:'15:45',attendance:'16:00',return:'16:05'}));
});
test('no school is added for an unenrolled role and a blocked entrance cannot produce virtual arrival',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const {state,n}=setup(false);
 campusDay(state,state.firms[p.firm],p.firm,check);
 assert.equal(n.students,undefined);
 const f=setup(),crew=view(f.state,'guest',[p.city]).firms;
 const q=f.w.at(school.i*width,originY(school.j));
 delete q.stops[school.id];
 assert.equal(locate(f.w,p,at,crew).room,fallbackHome);
 // Current health and resting status also cannot be bypassed at the due time.
 f.n.knockedOutUntil=at+1;campusDay(f.state,f.state.firms[p.firm],p.firm,check);
 assert.equal(f.n.students.self.coursework[0].attend,1);
});

test('the normal world advance persists one classroom credit after the rendered visit, with no reenrollment',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const state=create(at-1),n=state.npcs[p.index];
 const existing={school:school.index,mastery:40,diplomas:[],attend:0,
  coursework:{0:{school:school.index,attend:1,review:0,read:0,practice:0,lastDay:0}}};
 n.students={self:existing};
 advance(state,at);
 assert.equal(n.students.self,existing);
 assert.equal(n.students.self.coursework[0].attend,2);
 assert.equal(n.students.self.diplomas.length,0);
 assert.equal(n.students.self.school,school.index);
 advance(state,at+1);
 assert.equal(n.students.self.coursework[0].attend,2);
});
