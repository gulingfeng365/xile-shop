import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,view,advance} from './model.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {forecast,access} from './weather.mjs';
test('joint duty, civilians, independent roles, privacy, promotion, protest',()=>{
 const s=create(0);
 const command=(id,type,rest={})=>act(s,id,{type,city:0,call:s.districts[0].call.id,...rest});
 command('team-blue','enlist',{branch:0,role:2});command('team-green','enlist',{branch:1,role:3});
 command('team-red','enlist',{branch:2,role:3});
 assert.throws(()=>command('team-red','appoint'));
 command('team-blue','assist');command('team-green','assist');
 command('civilian','assist',{branch:2});
 assert.throws(()=>command('civilian','assist',{branch:2}));
 command('team-red','assist');
 assert.equal(s.districts[0].call.result,'完成');
 assert.equal(s.people['team-blue'].record[0],1);
 assert.equal(s.people.civilian.service,1);
 assert.ok(!JSON.stringify(view(s,'civilian')).includes('team-green'));
 for(const tick of [6,12]){
  advance(s,tick*shiftMs);
  command('team-green','assist');
  for(const b of [0,1,2])for(let n=0;n<2;n++){
   const q=s.districts[0].call;
   if(q.progress[b]<2)command('other'+b+n,'assist',{branch:b})
  }
 }
 command('team-green','appoint');
 assert.equal(s.people['team-green'].unit.role,4);
 advance(s,18*shiftMs);
 command('team-green','dispatch',{team:2});command('team-red','decline');
 assert.throws(()=>command('team-red','assist'));
 assert.equal(s.people['team-red'].unit.role,3)
});
test('shared flood alert, advance assistance and durable bypass',()=>{
 const s=create(0);
 assert.equal(forecast(5,2).start,9);
 advance(s,shiftMs*5);
 act(s,'worker',{type:'apply',firm:33,role:0});
 act(s,'worker',{type:'start'});act(s,'worker',{type:'duty'});
 act(s,'worker',{type:'buildBypass',city:2});
 act(s,'worker',{type:'prepareRoad',city:2,start:9});
 act(s,'guest',{type:'prepareRoad',city:2,start:9});
 if(s.districts[2].barriers<5)act(s,"helper",{type:"prepareRoad",city:2,start:9});
 advance(s,9*shiftMs);
 assert.ok(access(s,2));
 assert.throws(()=>act(s,'guest',{type:'prepareRoad',city:2,start:9}));
 advance(s,11*shiftMs);assert.ok(view(s,'visitor').weather[2].built);
 assert.equal(s.districts[2].improvement,'高架便桥')
});
