import test from 'node:test';
import assert from 'node:assert/strict';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';
import {incomeByDistrict} from './national-savings.mjs';
import {openingRoster} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {simulateDistrict} from './national-kernel.mjs';
import {collectHome,readBalances} from './national-pocket-report.mjs';

test('a shared bill cannot move pay to a child, a resting partner or a virtual extra balance',()=>{
 const worker={worked:true,ageGroup:'workingAge',job:{pay:20},paidShifts:1,earned:20,openingPocket:10,pocket:25,
  personal:{gross:20,deduction:2,net:18,support:0,pension:0,benefit:0,spent:3}};
 const child={ageGroup:'minor',openingPocket:0,pocket:0,paidShifts:0,earned:0};
 const home={receipt:{openingCash:10,spent:3},members:[worker,child],closingCash:25,earned:20};
 const table=()=>({worked:{people:0,shifts:0},resting:{},minor:{}});
 for(const bad of [
  q=>{q.members[1].pocket=1},q=>q.members[0].absence='rest',
  q=>q.members[0].personal.deduction++,q=>q.closingCash*=2,q=>q.members[0].job.pay++
 ]){
  const changed=structuredClone(home);bad(changed);
  assert.throws(()=>collectHome(table(),changed));
 }
});

test('normal household reader and independent district ledger agree before and after a rotation',
 {skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const layout=await nationalLayout(),i=layout.length-1,d=layout[i];
 const origin=populationIndexInfo().districts[i].ordinalFirst;
 const book=openingRoster(d);Object.assign(book,planWorksites(d,book));
 const plan={moves:new Map([[d.district,{received:0,sent:0,freightPaid:0,freightEarned:0}]])};
 let state=null;
 const income=(await incomeByDistrict()).get(d.district);
 for(const day of [1,2]){
  state=simulateDistrict(d,book,day,state,income,origin,plan,true);state.day=day;
  const result=readBalances(d,book,origin,state);
  assert.equal(result.resting.net,0);assert.equal(result.minor.pocket,0);
  assert.ok(result.worked.people>0&&result.resting.people>0&&result.worked.net>0);
  assert.equal(result.worked.net+result.cover.net,state.report.earned-state.report.contributions);
  if(day===1)assert.equal(result.resting.zeroOpen,0);
 }
});
