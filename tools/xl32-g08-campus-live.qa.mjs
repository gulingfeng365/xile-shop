import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSchoolFixture} from './xl32-g08-campus-live-fixture.mjs';
const answers=['红','12','6 公里','核实原单据','注明数据来源','分类并保留分歧','98%','180','5','25%','保留并解释'];
const ok=v=>{assert.equal(v?.ok,true,JSON.stringify(v));return v};
const ids=(process.env.XILE_SCHOOL_CASE??'0,1,2,3,4,5').split(',').map(Number);
for(const index of ids)test('actual campus actions '+index,async t=>{
 const {f,operator,a,site}=await newSchoolFixture(t,index);let v=ok(await operator().view()),n=0;const seen=[];assert.equal(v.next,'teacher-start');
 while(v.next){assert.ok(n<200);const action=v.next,requestId='campus-live-'+String(++n).padStart(7,'0'),request={action,requestId};
  if(action==='answer'){const choice=v.question.choices.findIndex(x=>answers.includes(x));assert.ok(choice>=0);request.selection='answer-'+choice}
  const result=await operator().act(request);if(!result.ok)console.log({action,v,result});v=ok(result);seen.push(action);
  if(n%13===0){f.open();assert.deepEqual(ok(await operator().view()),v)}
 }
 assert.equal(v.intervals,24);assert.equal(v.measured,14400000);assert.equal(v.paid,a.wagePerShift);assert.equal(v.wallet,a.wagePerShift);assert.equal(v.school+v.wallet,100);assert.equal(v.settlements,1);assert.equal(v.graduated,site.kind!=='kindergarten');assert.ok(v.learnerFrames>0);assert.ok(v.learnerArrived);
 console.log({index,n,unique:new Set(seen).size,final:v});
});
