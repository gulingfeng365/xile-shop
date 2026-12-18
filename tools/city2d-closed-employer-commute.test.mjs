import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,routinePhase,locate,second} from '../site/city2d-routine.js';
import {create,view} from '../development/society/model.mjs';

test('closed and sealed workplaces do not send a resident into a school for phantom registration',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const map=expand(region(simulate(0)),0,()=>{});
 const state=create(0),before=JSON.stringify(state),firms=view(state,'closed-workplace-test').firms;
 const clerk=identity('civic-33'),principal=identity('civic-29');
 assert.deepEqual([clerk.name,clerk.job],['徐安','店长']);
 const toWork=29100000,work=32400000,homeAt=27000000;
 const pose=(t,companies=firms,npc=clerk,changes={})=>locate(map,npc,t,companies,changes,true);
 const home=pose(homeAt);
 assert.equal(home.activity,'在家休息');
 assert.equal(routinePhase(clerk,toWork).index,0);assert.equal(routinePhase(clerk,work).index,1);
 assert.equal(pose(toWork).commuting,true);
 assert.equal(pose(work).room,'district-0-6:1');
 assert.equal(pose(work).activity,'在岗');
 assert.equal(pose(17700000,firms,principal).room,'district-0-5:1','verified ordinary school staffing still maps to the school');
 const dinner=Math.round(work+(648-routinePhase(clerk,work).time)*second);
 assert.equal(routinePhase(clerk,dinner+1).index,2);
 for(const change of [{open:false},{sealed:true}]){
  const shut=firms.slice();shut[clerk.firm]={...firms[clerk.firm],...change};
  for(const t of [toWork,work]){
   const resident=pose(t,shut);
   assert.deepEqual([resident.room,resident.x,resident.y],[home.room,home.x,home.y]);
   assert.equal(resident.activity,'单位暂停营业 · 在家等候');
   assert.equal(resident.commuting,false);
   assert.equal(resident.speech.actuallyWalking,false);
   assert.equal(resident.speech.workplace,false);
   assert.doesNotMatch([resident.activity,resident.reply,resident.greeting].join(' '),/求职|登记|大学/);
  }
  assert.equal(pose(work,shut,clerk,{[clerk.id]:{label:'驻足交谈',until:work+5,delay:0,end:work+5}}).activity,'驻足交谈');
  const next=pose(dinner+1,shut);
  assert.equal(next.activity,'前往买晚餐');
  assert.equal(next.room,'street');
  assert.equal(next.destination,'喜乐城面包房');
  assert.ok(Math.hypot(next.x-home.door[0],next.y-home.door[1])<9,'dinner starts at the original home door, not a phantom campus');
 }
 assert.equal(JSON.stringify(state),before,'no school/employment/financial writes or schedule changes');
});
