import test from 'node:test';
import assert from 'node:assert/strict';
import {moveCareers,wage,eligible,attributes} from './national-careers.mjs';
import {resting} from './national-relief.mjs';
import {child} from './national-roster.mjs';

// At origin 1 on day 31, residents 2, 8, 14 and 52 have the normal
// review window. 52 is resting. All other residents are dependents.
function fixture({employees=[2,8],roles=[2,2,3],unit=roles.map(()=>0),sectors=[0],funds=[100],
 demand=120,day=31,seekers=[],fixed=[],experience={},profit=0,bought=0}={}){
 const n=120,d={population:n,places:[{population:n}]};
 const b={places:[{first:0}],capacity:roles.length,units:sectors.length,unit,role:roles,
  sector:unit.map(u=>sectors[u]),unitSector:sectors,sites:roles.map(()=>0),fixed:roles.map((_,r)=>fixed.includes(r)),
  seats:sectors.map((_,u)=>unit.filter(x=>x===u).length),flags:new Uint8Array(n).fill(child)};
 b.rows=Array.from({length:12},(_,s)=>({slots:b.sector.filter(x=>x===s).length}));
 const c={holders:new Uint32Array(b.capacity),experience:new Uint8Array(n),funds:new Float64Array(funds),
  loss:new Uint8Array(b.units),revenue:new Uint32Array(b.units).fill(100+profit),
  payroll:new Uint32Array(b.units).fill(100)};
 for(const i of [...employees,...seekers]){
  b.flags[i]=0;
  c.experience[i]=experience[i]??(i+10);
 }
 employees.forEach((i,r)=>c.holders[r]=i+1);
 const before=c.holders.slice();
 const result=moveCareers(d,b,c,day,{population:demand,bought,soldOut:0},1);
 const expected=new Uint32Array(b.units),seen=new Set();
 for(const [r,id] of c.holders.entries())if(id){
  assert.ok(!seen.has(id));
  seen.add(id);
  assert.equal(result.assignment[id-1],r);
  if(result.events[id-1]){
   assert.equal(before[r],0);
   assert.ok(eligible(attributes(id-1,c.experience[id-1],1),b.sector[r],b.role[r]));
  }
  expected[b.unit[r]]+=wage(b,r);
 }
 assert.deepEqual(result.commitment,expected);
 assert.deepEqual([...c.funds],funds);
 return {...result,holders:[...c.holders]};
}

test('a local incumbent wins a funded promotion without net hiring or reopening the vacated seat',()=>{
 const s=fixture({seekers:[14]});
 assert.deepEqual(s.holders,[3,0,9]);
 assert.equal(s.events[8],2);
 assert.equal(s.advertised,0);
 assert.equal(s.commitment[0],34);
 assert.equal(s.staff[0],2);
 assert.deepEqual(fixture({experience:{2:20}}).holders,[0,9,3]);
});

test('internal review keeps existing demand, loss, qualification, fixed seat, grade and rest rules',()=>{
 for(const options of [{funds:[39]},{demand:60},{day:3},{fixed:[0,1]},{fixed:[2]},
  {experience:{2:5,8:5}},{roles:[1,1,3]},{sectors:[6],bought:2,profit:-1}]){
  assert.deepEqual(fixture(options).holders,[3,9,0]);
 }
 const shift=fixture({employees:[2,52]});
 assert.ok(resting(1,52,31));
 assert.deepEqual(shift.holders,[0,53,3]);
 assert.equal(shift.events[52],0);
 assert.deepEqual(fixture({sectors:[6],bought:2}).holders,[3,0,9]);
 assert.deepEqual(fixture({employees:[8],roles:[2,3],sectors:[4],demand:28}).holders,[9,0]);
});

test('approved growth uses a different original vacancy and never promotes an employee twice',()=>{
 const s=fixture({employees:[2],roles:[2,3,4],seekers:[102],demand:120,funds:[40]});
 assert.deepEqual(s.holders,[0,3,103]);
 assert.equal(s.events[2],2);
 assert.equal(s.events[102],1);
 assert.equal(s.advertised,1);
 assert.equal(s.commitment[0],38);
});

test('voluntary sector transfer needs a funded vacancy and a positive choice without lower pay',()=>{
 const change={employees:[2],sectors:[0,4],unit:[0,1],roles:[2,2],funds:[20,20]};
 const s=fixture(change);
 assert.equal(s.events[2],3);
 assert.deepEqual(s.holders,[0,3]);
 assert.deepEqual([...s.commitment],[0,16]);
 for(const options of [{roles:[2,1]},{roles:[2,4]},{funds:[20,19]},{fixed:[0]},{fixed:[1]},{day:30}]){
  assert.deepEqual(fixture({...change,...options}).holders,[3,0]);
 }
});

test('winning an internal competition closes applications to a preferred external role for today',()=>{
 const s=fixture({employees:[2],roles:[2,3,4],unit:[0,0,1],sectors:[0,4],demand:60,funds:[20,20]});
 assert.equal(s.advertised,1);
 assert.equal(s.events[2],2);
 assert.deepEqual(s.holders,[0,3,0]);
 assert.deepEqual([...s.commitment],[18,0]);
});

test('a review that falls on weekly rest can be taken once on the next workday',()=>{
 const row={employees:[52],roles:[2,3],demand:60};
 for(const day of [31,45]){
  assert.ok(resting(1,52,day));
  assert.deepEqual(fixture({...row,day}).holders,[53,0]);
  assert.deepEqual(fixture({...row,day:day+1}).holders,[0,53]);
  assert.deepEqual(fixture({...row,day:day+2}).holders,[53,0]);
  assert.deepEqual(fixture({...row,day:day+1,fixed:[0]}).holders,[53,0]);
  assert.deepEqual(fixture({...row,day:day+1,employees:[2]}).holders,[3,0]);
 }
});
