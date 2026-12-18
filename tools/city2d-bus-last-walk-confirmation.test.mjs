import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const compareStart=code.indexOf('const displayedLastWalkMetres=')>=0?
 code.indexOf('const displayedLastWalkMetres='):code.indexOf('const sameAutoPlan=');
const offerStart=code.indexOf('function offerAutomaticTrip(');
const offerEnd=code.indexOf("\ntripApproval.addEventListener('close'",offerStart);
assert.ok(compareStart>=0&&offerStart>compareStart&&offerEnd>offerStart);
const run=new Function('samples',`
 let index=0,autoTrip=null;
 const sheet={
  open:false,
  showModal(){this.open=true},
  close(){this.open=false}
 };
 const tripApproval=sheet,tripSummary={},tripConfirm={},tripWalkInstead={};
 const record={walks:[],get open(){return sheet.open},get summary(){return tripSummary.textContent}};
 const world={},x=10,y=10,regionalPlanningAccess=0;
 const regionalBus={planningPending:()=>false},campusFederalValidation=regionalBus;
 const silverRightSurvey={relevant:()=>false},apricotSix=silverRightSurvey;
 const xuelinValidation={state:()=>false},civicValidation={compiled:()=>null,settled:()=>true};
 const canPlanAtFeet=()=>true;
 const sampleAutomaticTrip=()=>({from:{x,y},plan:samples[Math.min(index++,samples.length-1)]});
 const kilometres=x=>x/24000;
 const society={visualReturnScope:()=>'current role',live:()=>true,boardingIssue:()=>null};
 const transportStops=new Map([['杏花北苑西站',{}]]);
 const transitPlatformPoint=()=>({x:60,y:60});
 const startAutoWalk=(point,exact)=>record.walks.push({point,exact});
 let refreshTripPlanning;
 ${code.slice(compareStart,offerEnd)}
 offerAutomaticTrip('选定目的地',12000,8000,new Set(['公交']));
 record.click=()=>tripConfirm.onclick();
 return record;
 `);
const legs=[{from:'杏花北苑西站',to:'杏花北苑',line:{label:'4 路',route:'fixture-4'}},
 {from:'杏花北苑',to:'杏花北苑东站',line:{label:'5 路',route:'fixture-5'}}];
const plan=lastWalkDistance=>({kind:'bus',...legs[0],legs,longEgress:true,lastWalkDistance});

test('same two services with a different displayed last walk require a second confirmation',()=>{
 const r=run([plan(4800),plan(16800),plan(16803)]);
 assert.match(r.summary,/约 200 米/);
 r.click();
 assert.equal(r.open,true);
 assert.equal(r.walks.length,0);
 assert.match(r.summary,/路线有变/);
 assert.match(r.summary,/请再次确认新的末段步行距离/);
 assert.match(r.summary,/约 700 米/);
 r.click();
 assert.equal(r.open,false);
 assert.equal(r.walks.length,1);
 assert.deepEqual(r.walks[0],{point:{name:'杏花北苑西站',x:60,y:60,walkingProof:undefined},exact:true});
});
test('equal or sub-rounding differences do not block boarding-approach start',()=>{
 for(const small of [4800,4806,4798]){
  const r=run([plan(4800),plan(small)]);
  r.click();
  assert.equal(r.open,false);
  assert.equal(r.walks.length,1);
 }
});
test('a rounding threshold crossing is a visible change',()=>{
 const r=run([plan(4806),plan(4813)]);
 r.click();
 assert.equal(r.open,true);
 assert.equal(r.walks.length,0);
 assert.match(r.summary,/约 201 米/);
});
