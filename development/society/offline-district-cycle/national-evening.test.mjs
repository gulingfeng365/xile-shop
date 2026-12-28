import test from 'node:test';
import assert from 'node:assert/strict';
import {lastCollection,planEvening,eveningBlocks,tableServings} from './national-evening.mjs';

test('a returning member and an anonymous donor must both arrive before the household prepares its actual food',()=>{
 const members=[
  {minor:false,servings:1,buyer:true,returnAt:1140},
  {minor:false,servings:2,buyer:false,returnAt:1182},
  {minor:true,servings:0,buyer:false,returnAt:0}
 ];
 const last=lastCollection({visits:[[1080,13],[1161,2]]});
 assert.equal(last,1221);
 const plan=planEvening(3,1,members,last);
 assert.deepEqual(plan,{prep:1230,cook:1,meal:1245,study:1270,helper:0,finish:1290,diners:2,portions:3,children:1});
 assert.deepEqual(eveningBlocks(plan,2,members[2]),[[1270,1290,'homework','home']]);
 assert.deepEqual(eveningBlocks(plan,0,members[0]),[[1245,1270,'dinner','home'],[1270,1290,'helping','home']]);
 assert.equal(planEvening(3,1,members).prep,1190);
 assert.equal(planEvening(3,1,members,1410),null);
});

test('chores rotate among adults without adding a meal to a household lacking food',()=>{
 const adults=[0,1].map(()=>({minor:false,servings:1,buyer:false,returnAt:0}));
 assert.notEqual(planEvening(2,5,adults).cook,planEvening(3,5,adults).cook);
 for(const m of adults)m.servings=0;
 const empty=planEvening(2,5,adults);
 assert.equal(empty.diners,0);
 assert.deepEqual(eveningBlocks(empty,0,adults[0]),[]);
 assert.equal(planEvening(1,1,[{...adults[0],minor:true}]),null);
 assert.equal(lastCollection({lastPickup:1190}),1190);
});

test('a paid table follows the diners, including a worker who had lunch and a child who only accompanies',()=>{
 const party=Object.freeze([
  Object.freeze({minor:false,lunch:1,total:1}),
  Object.freeze({minor:false,lunch:0,total:2}),
  Object.freeze({minor:true,lunch:2,total:1}),
  Object.freeze({minor:true,lunch:0,total:1})
 ]);
 assert.deepEqual(tableServings(party,3),[2,1,1,1]);
 assert.deepEqual(tableServings([...party].reverse(),3),[1,1,1,2]);
 assert.deepEqual(party.map(m=>m.total),[1,2,1,1]);
 assert.throws(()=>tableServings(party,4),/meal-count/);
 assert.throws(()=>tableServings([party[0],party[2]],1),/meal-count/);
 assert.throws(()=>tableServings([{...party[0],total:0},party[1]],2),/meal-count/);
});

test('all diner combinations through four members preserve portions, lunch, minors and remaining household food',()=>{
 const choices=[{minor:true,lunch:0,total:1},{minor:true,lunch:2,total:1}];
 for(const lunch of [0,1,2])for(const total of [1,2])choices.push({minor:false,lunch,total});
 function visit(party){
  const sum=party.reduce((n,m)=>n+m.total,0);
  const seats=party.filter(m=>!(m.minor&&m.lunch)).length;
  const home=sum-seats-party.filter(m=>m.lunch).length;
  if(home<0)assert.throws(()=>tableServings(party,seats),/meal-count/);
  else{
   const totals=tableServings(party,seats);
   assert.equal(totals.reduce((n,v)=>n+v,0),sum);
   party.forEach((m,i)=>assert.ok(totals[i]>=(m.lunch&&!m.minor?2:1)&&totals[i]<=(m.minor?1:2)));
  }
  if(party.length<4)for(const member of choices)visit([...party,member]);
 }
 visit([]);
});
