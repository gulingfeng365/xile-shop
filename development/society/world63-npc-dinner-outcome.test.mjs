import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,routinePhase,second,day} from '../../site/city2d-routine.js';
import {create,view} from './model.mjs';
import {runErrands} from './daybook.mjs';

test('a named resident sees same-day dinner checkout results, not a projected sale',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const map=expand(region(simulate(0)),0,()=>{});
 const actor=identity('civic-29');
 assert.deepEqual([actor.name,actor.job],['杨安','校长']);
 const at=((714-routinePhase(actor,0).time+1728)%1728||1728)*second;
 const outcome=(funds,verified)=>{
  const s=create(0),p=s.npcs[actor.index],store=s.firms[6];
  p.funds=funds;p.energy=75;
  s.now=at;
  const result=now=>{
   const snapshot=view(s,'audit'),crew=snapshot.firms[actor.firm].crew[actor.slot];
   const pose=locate(map,actor,now,snapshot.firms);
   if(now===s.now)assert.equal(pose.activity,crew.activity);
   assert.equal(pose.room,'district-0-6:1');
   assert.equal(Object.hasOwn(crew,'funds'),false);
   return [pose.activity,pose.groceries];
  };
  // Old markers and foreign-sector receipts are not proof of current dinner.
  p.dinnerMissedAt=at-day;
  p.receipt={at:at-1,sector:4,price:12,place:'旧诊所'};
  const money=store.cash,stock=store.stock;
  assert.deepEqual(result(at),['选购晚餐 · 未确认成交',false]);
  assert.equal(runErrands(s,at-1,at,()=>18),true);
  assert.deepEqual(result(at),[verified?'已购得晚餐':'未购得晚餐',verified]);
  assert.deepEqual([p.funds,p.energy,store.stock,store.cash],
    verified?[funds-18,95,stock-1,money+18]:[funds,75,stock,money]);
  if(verified){
   assert.equal(p.receipt.at,at);
   assert.equal(p.receipt.sector,6);
  }else{
   assert.equal(p.dinnerMissedAt,at);
   assert.equal(p.receipt.sector,4); // keep earlier unrelated receipt intact
  }
  assert.deepEqual(result(at+day),['选购晚餐 · 未确认成交',false]);
  assert.equal(runErrands(s,at-1,at,()=>18),false);
  assert.deepEqual([p.funds,p.energy,store.stock,store.cash],
    verified?[funds-18,95,stock-1,money+18]:[funds,75,stock,money]);
 };
 outcome(0,false);outcome(100,true);
});
