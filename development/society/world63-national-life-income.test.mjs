import test from 'node:test';
import assert from 'node:assert/strict';
import {incomeBrackets,mergeBrackets,combinedBrackets,closeIncomeMonth,publishedMonth} from './world63-national-life-income.mjs';
import {child} from './offline-district-cycle/national-roster.mjs';
import {distributionStats} from './world63-c38-income-distribution.mjs';

const a={population:3,households:2,periodIncome:980,day:30,incomeDays:30};
const b={population:4,households:1,periodIncome:1000,day:30,incomeDays:30};
const totals={population:7,households:3};
const batch=(report,flags,families,amounts)=>incomeBrackets({families},
 {report,flags,receipts:{periodIncome:Uint16Array.from(amounts)}});

test('population-weighted monthly distribution merges exact incomes and scales across districts',()=>{
 const left=batch(a,[0,0,child],[0,1,3],[200,780]);
 const right=batch(b,[0,0,0,0],[0,4],[1000]);
 const pool=new Map();
 mergeBrackets(pool,left,a);mergeBrackets(pool,right,b);
 const joined=combinedBrackets(pool);
 const expected=distributionStats([{income:200,people:1},{income:600,people:2},{income:400,people:4}]);
 const repooled=new Map();
 mergeBrackets(repooled,joined,{...totals,periodIncome:1980});
 const summary=closeIncomeMonth(30,repooled,totals,1980);
 assert.deepEqual(summary,{...expected,day:30,households:3,periodIncome:1980,zeroIncomePeople:0});
 assert.deepEqual(publishedMonth({...summary,histogram:joined,unapproved:true},59,totals),summary);
 for(const day of [29,60])assert.equal(publishedMonth(summary,day,totals),null);
 assert.throws(()=>closeIncomeMonth(31,repooled,totals,1980),/incomplete-income-month/);
 assert.throws(()=>closeIncomeMonth(30,repooled,totals,1979),/national-month-scope/);
 for(const patch of [{gini:2},{median:-1},{people:8},{mean:0},{s80s20:null},{poverty:NaN},{zeroIncomePeople:8}]){
  assert.equal(publishedMonth({...summary,...patch},30,totals),null);
 }
});
test('refuse partial periods, invalid scales, duplicate brackets, hidden households or wrong district totals',()=>{
 const input=batch(a,[0,0,child],[0,1,3],[200,780]);
 for(const report of [{...a,day:29},{...a,incomeDays:29}])
  assert.throws(()=>batch(report,[0,0,child],[0,1,3],[200,780]),/partial-month/);
 for(const edit of [x=>x[1][0]++,x=>x[0][1]++,x=>x[0][2]++,x=>x[1][0]+=32,
  x=>x.push(x[0]),x=>x.pop(),x=>x[0].push(0),x=>x.reverse()]){
  const rows=structuredClone(input);edit(rows);
  assert.throws(()=>mergeBrackets(new Map(),rows,a));
 }
 const pool=new Map();
 mergeBrackets(pool,batch(a,[0,0,child],[0,1,3],[0,980]),a);
 const summary=closeIncomeMonth(30,pool,a,980);
 assert.equal(summary.zeroIncomePeople,1);
 assert.equal(summary.s80s20,null);
 assert.deepEqual(publishedMonth(summary,30,a),summary);
});

const file=process.env.NATIONAL_PERIOD_FILE;
test('the Worker’s 37 groups reproduce a full monthly SQLite income audit',
 {skip:!file||!process.env.NATIONAL_PERIOD_PROOF},async()=>{
 const {readFileSync}=await import('node:fs');
 const {nationalLayout}=await import('./offline-district-cycle/national-layout.mjs');
 const {openingRoster}=await import('./offline-district-cycle/national-roster.mjs');
 const {censusStore}=await import('./offline-district-cycle/national-store.mjs');
 const {industries}=await import('../../site/city2d-jobs.js');
 const {markets}=await import('../../site/city2d-employment.js');
 const proof=JSON.parse(readFileSync(process.env.NATIONAL_PERIOD_PROOF,'utf8'));
 const layout=await nationalLayout(),store=censusStore(file,layout,markets,industries,{readOnly:true});
 const pool=new Map(),country={population:25000000,households:13227834};
 try{
  assert.equal(layout.length,296);
  for(let i=0;i<296;i+=8){
   const part=new Map(),count={population:0,households:0,periodIncome:0};
   for(const d of layout.slice(i,i+8)){
    const book=openingRoster(d),s=store.read(d,book);
    assert.equal(s.report.day,proof.day);
    mergeBrackets(part,incomeBrackets(book,s),s.report);
    for(const k in count)count[k]+=s.report[k];
   }
   const bytes=JSON.stringify(combinedBrackets(part));
   assert.ok(bytes.length<3*1024*1024);
   mergeBrackets(pool,JSON.parse(bytes),count);
  }
  const actual=closeIncomeMonth(proof.day,pool,country,proof.national.periodIncome);
  for(const k of ['people','households','zeroIncomePeople','periodIncome'])assert.equal(actual[k],proof.national[k]);
  for(const k of ['mean','median','gini','s80s20','poverty'])assert.ok(Math.abs(actual[k]-proof.national[k])<1e-8,k);
 }finally{store.close()}
});
