import test from 'node:test';
import assert from 'node:assert/strict';
import {create,advance,view} from './model.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {identity,locate,routinePhase,routineScene,roomTile,second} from '../../site/city2d-routine.js';
import {schools} from '../../site/city2d-schools.js';
import {shiftMs} from '../../site/city2d-jobs.js';

const map=()=>expand(region(simulate(0)),0,()=>{});
const stamp=(p,k)=>Math.round((k-routinePhase(p,0).time+1728)*second);
test('a real rostered professor uses the existing school entrance and stays at the school through their shift',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const state=create(0),world=map(),p=identity('civic-26'),c=view(state,'observer').firms;
 assert.equal(c[p.firm].crew[p.slot].index,26);
 assert.match(p.job,/教授/);
 assert.equal(c[p.firm].sector,5);
 const school='district-0-5:1',base='road-966293242:1';
 const come=locate(world,p,stamp(p,62.99),c);
 const home=locate(world,p,stamp(p,1700),c);
 assert.equal(home.room,base);
 assert.equal(world.venues.get(base.split(':')[0]).use,'residential');
 assert.equal(world.venues.get(school.split(':')[0]).use,'education');
 assert.equal(come.room,'street');
 assert.equal(come.entrance,school);
 assert.ok(!blocker('street',come.x,come.y,world,true));
 assert.ok(Math.hypot(come.x-come.door[0],come.y-come.door[1])<2);
 const tile=roomTile(world,school);
 for(const k of [63.01,140,390,647.9]){
  const t=stamp(p,k),at=locate(world,p,t,c);
  assert.equal(at.room,school);
  assert.equal(at.activity,'在岗');
  assert.equal(at.step,0);
  assert.equal(routineScene(world,[tile],school,c,t).filter(q=>q.id===p.id).length,1);
  assert.ok(!routineScene(world,[tile],'street',c,t).some(q=>q.id===p.id));
 }
});

test('baseline school enrollment alone does not supply an ordinary child a physical residence or timetable',()=>{
 const state=create(0);advance(state,6*shiftMs);
 const teacher=identity('civic-25');
 const enrollment=state.npcs[teacher.index].students?.child;
 assert.ok(enrollment&&schools[enrollment.school], 'use the existing model generated enrollment, not a fabricated record');
 // The child school card refers to a real registered site but does not name
 // a distinct person, authoritative home unit, or physical attendance slot.
 assert.equal(enrollment.cid,undefined);
 assert.equal(enrollment.home,undefined);
 assert.equal(enrollment.arrivalMs,undefined);
 assert.equal(teacher.id,'civic-25','do not present the parent as the pupil');
});
