import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {openingRoster,workedFlag} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {incomeByDistrict,initialSavings} from './national-savings.mjs';
import {startCareers} from './national-careers.mjs';
import {openNationalWorkday} from './national-workday.mjs';
import {censusStore} from './national-store.mjs';
import {nationalLayout} from './national-layout.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';

test('audit every resident, household and unit from two isolated, committed district heads',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'audit-homes-')),path=join(dir,'day.db');
 let run,store;
 t.after(()=>{run?.close();store?.close();rmSync(dir,{recursive:true,force:true})});
 run=await openNationalWorkday(path);
 run.advance(1,2);
 const layout=await nationalLayout(),income=await incomeByDistrict();
 store=censusStore(path,layout,markets,industries);
 const rows=[];
 for(const d of layout.slice(0,2)){
  const book=openingRoster(d);Object.assign(book,planWorksites(d,book));
  const state=store.read(d,book);
  const before={cash:initialSavings(d,book,income.get(d.district)),pantry:new Uint8Array(book.families.length-1),
   funds:startCareers(d,book,null).funds};
  const audit=a=>auditDistrict(d,book,state,a);
  const full=audit(before);
  assert.equal(full.verifiedBefore,true);
  assert.equal(audit().verifiedBefore,false);
  assert.deepEqual(audit().counts,full.counts);
  assert.equal(full.counts.people,d.population);
  assert.equal(full.counts.openingPantry,0);
  assert.equal(full.counts.employed,book.posts);
  assert.equal(full.counts.units,book.units);
  assert.equal(full.counts.singleShifts+2*full.counts.doubleShifts,state.report.paidShifts);
  assert.equal(full.counts.longHungry,0);
  rows.push(full);
  if(rows.length>1)continue;

  function corrupt(obj,key,value,pattern=/household audit/){
   const prior=obj[key];
   obj[key]=value;
   assert.throws(()=>audit(before),pattern);
   obj[key]=prior;
  }
  const {careers,receipts,events,report}=state;
  const i=state.flags.findIndex(f=>f&workedFlag);
  corrupt(events,i,events[i]^16,/payroll/);
  corrupt(careers.holders,1,careers.holders[0]);
  corrupt(receipts.packs,0,6);
  corrupt(receipts.spent,0,receipts.spent[0]+1,/quote/);
  corrupt(receipts.shared,0,12);
  corrupt(receipts.benefits,0,1);
  corrupt(receipts.taxByUnit,0,1);
  corrupt(state.pantry,0,2);
  corrupt(report.places[0],'spent',report.places[0].spent+1);
  corrupt(report,'unmet',report.unmet+1);
  corrupt(report,'policy','c38-local-day-v4');
  assert.throws(()=>audit({cash:before.cash}),/vector shape/);

  // Keeping the district sum unchanged must not hide moving money
  // between two different accounts when the opening vectors are present.
  for(const [arr,reason] of [[before.cash,/prior household/],[before.funds,/prior unit/]]){
   const idx=arr.findIndex(x=>x>0),other=(idx+1)%arr.length;
   arr[idx]--;arr[other]++;
   assert.throws(()=>audit(before),reason);
   arr[idx]++;arr[other]--;
  }
  assert.deepEqual(audit(before),full);

  // Synthetic streak counters test the reporting split, not a claim
  // about the previous six dates of this one-day fixture.
  report.day=state.day=7;
  for(const p of report.places)p.day=7;
  for(let i=0;i<state.pressure.length;i++)if(state.pressure[i])state.pressure[i]=7;
  const c=audit().counts;
  assert.ok(c.longHungry>0);
  assert.equal(c.longHungry,c.hungry);
  assert.equal(c.longHungry,c.longMinor+c.longRetired+c.longWorkingAge);
  assert.equal(c.longHungry,c.longWithWages+c.longWithoutWages);
  assert.equal(c.longWithoutWages,c.longWithNoIncome+c.longBenefitOnly);
  assert.equal(c.longHungry,c.longWithJob+c.longWithoutJob);
  assert.equal(c.longHungry,c.longBudgetOnly+c.longStockOnly+c.longMixed);
 }
 const all=summarizeAudits(rows);
 assert.equal(all.counts.districts,2);
 assert.equal(all.counts.people,run.snapshot(1).totals.population);
 assert.equal(all.counts.earned,run.snapshot(1).totals.earned);
 assert.equal(all.verifiedBefore,true);
 assert.throws(()=>summarizeAudits([rows[0],rows[0]]),/summary scope/);
 assert.throws(()=>summarizeAudits([rows[0],{...rows[1],day:2}]),/summary scope/);
 assert.equal(summarizeAudits([rows[0],{...rows[1],verifiedBefore:false}]).verifiedBefore,false);
});
