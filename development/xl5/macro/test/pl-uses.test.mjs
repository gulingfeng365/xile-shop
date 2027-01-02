import test from 'node:test';
import assert from 'node:assert/strict';
import {accountUses,firstYearUses} from '../src/pl-uses.mjs';
import {observation} from '../fixtures/eurostat.mjs';
import {urls} from '../fixtures/sector-accounts.mjs';
import {report} from '../fixtures/uses.mjs';
import observed from '../fixtures/poland-sectors.json' with {type:'json'};
import reference from '../fixtures/poland-na.json' with {type:'json'};
import operating from '../evidence/industry-operating.json' with {type:'json'};
import bridge from '../evidence/capital-bridge.json' with {type:'json'};
import snapshot from '../evidence/income-uses.json' with {type:'json'};

const ref=reference.years[2025],detail=observed.years[2025];
test('sector, asset and household tables retain their dates, revisions and resident/domestic differences',()=>{
 for(const [key,url] of Object.entries(urls)){
  const q=observed.provenance[key];
  assert.equal(q.url,url);assert.match(q.sha256,/^[0-9a-f]{64}$/);assert.match(q.updated,/^2026-/);
 }
 const rows=Object.entries(observed.years).map(([year,q])=>accountUses(reference.years[year],q));
 assert.deepEqual(rows.map(q=>q.institutionalDifference.P5G),[1e6,0,0]);
 assert.deepEqual(rows.map(q=>q.institutionalDifference.P51G),[1e6,0,2e6]);
 assert.deepEqual(rows.map(q=>q.rounding),[0,100000,0]);
 const q=rows.at(-1);
 assert.equal(q.expenditure,2209033000000);
 assert.equal(q.income.mixed,695073000000);
 assert.equal(q.formation,723380000000);
 assert.equal(q.fixed+q.inventory+q.valuables,q.formation);
 assert.equal(q.domesticMinusResident,3995400000);
 for(const change of [q=>q.recv.D63++,q=>q.recv.D12++,q=>q.paid.P31++,q=>q.recv.B3G++,
   q=>q.investment.P51G++,q=>q.investment.industry.A++,q=>q.sectors.S14.P5G++,q=>delete q.consumption.CP07]){
  const bad=structuredClone(detail);change(bad);assert.throws(()=>accountUses(ref,bad));
 }
});
test('statistical observations require the right account direction, unit, geography and complete data',()=>{
 const position={unit:'CP_MNAC',time:'2025',freq:'A',geo:'PL',direct:'PAID',sector:'S14',na_item:'P31'};
 const id=Object.keys(position);
 const d={id,size:id.map(()=>1),class:'dataset',value:{0:96376.7},
  dimension:Object.fromEntries(id.map(k=>[k,{category:{index:{[position[k]]:0}}}]))};
 const get=(dir='PAID')=>observation(d,'CP_MNAC','2025',{sector:'S14',direct:dir,na_item:'P31'});
 assert.equal(get(),96376700000);
 assert.throws(()=>get('RECV'));
 d.status={0:'p'};assert.throws(()=>get());
 delete d.status;d.dimension.unit.category.index={MIO_EUR:0};assert.throws(()=>get());
});
test('cash funding and unidentified end use remain separate, no distribution is assigned to families',()=>{
 const result=report(),q=result.model;
 assert.deepEqual(result,snapshot);
 assert.equal(q.income.mixed+q.income.operating+q.income.property,0);
 assert.equal(q.capital.fixedFormation,null);
 assert.equal(q.capital.paid,q.capital.unidentifiedUse);
 assert.equal(q.capital.paid,104855675101606);
 assert.equal(q.capital.funds.profits,101884942546387);
 assert.equal(Math.round(result.consumptionGap*100),1903355);
 assert.equal(Math.round(result.wagesAndMixedGap*100),1178763);
 assert.ok(Math.abs(Object.values(result.gap).reduce((n,v)=>n+v,0)-result.consumptionGap)<1e-6);
 const ledger=bridge.scenarios.find(q=>q.policy==='operating');
 for(const mutate of [v=>v.flows[0].fixed++,v=>v.flows[2].household++,v=>v.flows[3].opening++,
   v=>v.flows[3].transferred++,v=>v.flows.reverse(),v=>v.flows.pop()]){
  const bad=structuredClone(ledger);mutate(bad);
  assert.throws(()=>firstYearUses(ref,detail,operating.trial,bad));
 }
});
