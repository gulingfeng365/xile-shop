import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {unboardedTripCaption} from '../site/city2d-destination-search.js';

const page=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const first=page.indexOf(' function describe(plan,changed=false){',page.indexOf('function offerAutomaticTrip('));
const last=page.indexOf('\n refreshTripPlanning=()=>',first);
assert.ok(first>=0&&last>first);
const caption=new Function('unboardedTripCaption','chosen','plan',`
 const tripConfirm={},tripWalkInstead={},tripSummary={};
 const tripApproval={open:true};
 const busRequested=chosen.has('公交'),name='指定地点',world={},x=0,y=0,regionalPlanningAccess=null;
 const regionalBus={planningPending:()=>false},campusFederalValidation=regionalBus;
 const silverRightSurvey={relevant:()=>false},apricotSix=silverRightSurvey;
 const xuelinValidation={state:()=>false},civicValidation={compiled:()=>null,settled:()=>true};
 ${page.slice(first,last)}
 describe(plan);
 return {label:tripSummary.textContent,canStart:!tripConfirm.hidden,walkInstead:!tripWalkInstead.hidden};
 `);
const describe=(kind,modes)=>caption(unboardedTripCaption,new Set(modes),{kind});

test('unavailable ferry-only and metro-only choices identify the requested mode',()=>{
 for(const mode of ['渡轮','地铁']){
  const s=describe('unavailable',[mode]);
  assert.ok(s.label.includes('（'+mode+'）'));
  assert.doesNotMatch(s.label,/未选择公交/);
  assert.equal(s.canStart,false);
  assert.equal(s.walkInstead,true);
 }
});
test('a walking fallback keeps the original availability and explains the chosen mode',()=>{
 const s=describe('walk',['渡轮','地铁']);
 assert.match(s.label,/步行到 指定地点/);
 assert.ok(s.label.includes('地铁、渡轮'));
 assert.equal(s.canStart,true);
 assert.equal(s.walkInstead,false);
});
test('empty and bus-only mode sets have distinct, truthful descriptions',()=>{
 const none=describe('unavailable',[]);
 const bus=describe('unavailable',['公交']);
 assert.match(none.label,/未选择公共交通方式/);
 assert.match(bus.label,/没找到能接到.*公交路线/);
 assert.equal(none.canStart,false);
 assert.equal(bus.canStart,false);
 assert.equal(unboardedTripCaption('旧调用','walk',false),
  '步行到 旧调用。未选择公交，按已核验的步行路线前往。');
});
